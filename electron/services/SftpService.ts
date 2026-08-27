import crypto from 'node:crypto'
import { shell } from 'electron'
import { unwatchFile, watchFile } from 'node:fs'
import { chmod as fsChmod, mkdir as fsMkdir, open as fsOpen, readdir, rm, stat as fsStat, utimes } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { basename, join, posix } from 'node:path'
import { tmpdir } from 'node:os'
import type { OpenMode, SFTPWrapper, Stats } from 'ssh2'
import type { DiskSpace, RemoteEdit, RemoteFileContent, SftpEntry, TransferProgress } from '@shared/index'
import { ConnectionManager } from './ConnectionManager'
import { settingsRepo } from '../db/repo'
import { ownerFromLongname } from './sftpOwner'
import { TransferCancelledError } from './transferOutcome'
import {
  copyPositional,
  DEFAULT_CHUNK_SIZE,
  DEFAULT_CONCURRENCY,
  type CopyControls,
  type PositionalReader,
  type PositionalWriter
} from './sftpTransfer'
import { TransferGroup } from './transferGroup'
import { TransferSlots } from './transferSlots'
import { RateMeter } from './transferRate'
import { Bus } from './bus'

/** How often a running transfer reports itself while chunks are arriving. */
const PROGRESS_MS = 200

/**
 * How often a transfer re-reports itself when no chunk has arrived. Progress only ever moved
 * on a completed chunk, so a link that went quiet mid-file left its last rate on screen
 * forever. A tick records the unchanged byte count, which is what lets the rate window decay
 * towards zero instead of standing there lying.
 */
const HEARTBEAT_MS = 1000

/**
 * SFTP channels opened per connection for moving data, on top of the one kept for browsing.
 *
 * Two reasons they are not one channel. Listings used to queue behind a transfer's data
 * packets on the same channel, so opening a folder during a big copy took seconds. And SSH
 * gives each channel its own 2 MiB flow-control window — the ceiling the pipeline runs into
 * — so concurrent files on separate channels get a window each instead of sharing one.
 */
const MAX_TRANSFER_CHANNELS = 4

/** Cap on what the in-app viewer will pull into memory. Bigger files open externally. */
export const MAX_PREVIEW_BYTES = 4 * 1024 * 1024

/** Debounce between an editor saving the temp copy and the upload back to the server. */
const EDIT_SETTLE_MS = 400

function modeToPermissions(mode: number): string {
  const types = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx']
  const o = (mode >> 6) & 7
  const g = (mode >> 3) & 7
  const w = mode & 7
  return types[o] + types[g] + types[w]
}

function entryType(mode: number): SftpEntry['type'] {
  const fmt = mode & 0o170000
  if (fmt === 0o040000) return 'directory'
  if (fmt === 0o120000) return 'symlink'
  if (fmt === 0o100000) return 'file'
  return 'other'
}

// ---- the raw SFTP handle API, promisified ----
// The transfer engine needs positional read/write, which the stream API cannot pipeline.

const sOpen = (sftp: SFTPWrapper, path: string, flags: OpenMode): Promise<Buffer> =>
  new Promise((res, rej) => sftp.open(path, flags, (err, handle) => (err ? rej(err) : res(handle))))

const sClose = (sftp: SFTPWrapper, handle: Buffer): Promise<void> =>
  new Promise((res) => sftp.close(handle, () => res()))

const sUnlink = (sftp: SFTPWrapper, path: string): Promise<void> =>
  new Promise((res) => sftp.unlink(path, () => res()))

const sUtimes = (sftp: SFTPWrapper, path: string, t: number): Promise<void> =>
  new Promise((res) => sftp.utimes(path, t, t, () => res()))

const sChmodQuiet = (sftp: SFTPWrapper, path: string, mode: number): Promise<void> =>
  new Promise((res) => sftp.chmod(path, mode, () => res()))

const sMkdirQuiet = (sftp: SFTPWrapper, path: string): Promise<void> =>
  new Promise((res) => sftp.mkdir(path, () => res())) // EEXIST is a merge, not an error

/**
 * ssh2 splits any request larger than the negotiated maximum into a *chained* sequence —
 * each piece waits for the previous one's reply — which quietly halves the pipeline depth.
 * OpenSSH allows 254 KiB, but other servers advertise as little as ~32 KB, so clamp to what
 * this channel actually negotiated. The fields are ssh2 internals; fall back if they move.
 */
function chunkFor(sftp: SFTPWrapper): number {
  const s = sftp as unknown as { _maxWriteLen?: number; _maxReadLen?: number }
  const limit = Math.min(s._maxWriteLen ?? Infinity, s._maxReadLen ?? Infinity)
  return Number.isFinite(limit) && limit > 0 ? Math.min(DEFAULT_CHUNK_SIZE, limit) : DEFAULT_CHUNK_SIZE
}

function remoteReader(sftp: SFTPWrapper, handle: Buffer): PositionalReader {
  return {
    read: (buf, off, len, pos) =>
      new Promise((res, rej) =>
        sftp.read(handle, buf, off, len, pos, (err, bytesRead) => (err ? rej(err) : res(bytesRead ?? 0)))
      )
  }
}

function remoteWriter(sftp: SFTPWrapper, handle: Buffer): PositionalWriter {
  return {
    write: (buf, off, len, pos) =>
      new Promise((res, rej) => sftp.write(handle, buf, off, len, pos, (err) => (err ? rej(err) : res())))
  }
}

function localReader(fh: FileHandle): PositionalReader {
  return { read: async (buf, off, len, pos) => (await fh.read(buf, off, len, pos)).bytesRead }
}

function localWriter(fh: FileHandle): PositionalWriter {
  return {
    write: async (buf, off, len, pos) => {
      // A short write is all but impossible on a local file, but a partial one would leave
      // a hole that nothing else fills in — the chunk's position is never revisited.
      for (let done = 0; done < len; ) {
        const { bytesWritten } = await fh.write(buf, off + done, len - done, pos + done)
        if (bytesWritten <= 0) throw new Error('local write made no progress')
        done += bytesWritten
      }
    }
  }
}

/** Collects a whole (small) file in memory, for the previewer. */
function bufferWriter(target: Buffer): PositionalWriter {
  return {
    write: async (buf, off, len, pos) => {
      buf.copy(target, pos, off, off + len)
    }
  }
}

interface ActiveTransfer {
  paused: boolean
  cancelled: boolean
  pauseFn?: () => void
  resumeFn?: () => void
  destroyFn?: () => void
}

interface EditSession extends RemoteEdit {
  timer: NodeJS.Timeout | null
  dir: string
}

/** What `runTransfer` needs in order to move one file and narrate it. */
interface TransferSpec {
  direction: 'upload' | 'download'
  filename: string
  localPath: string
  remotePath: string
  total: number
  group?: TransferGroup
  start: (onBytes: (n: number) => void) => { done: Promise<void>; controls: CopyControls }
}

class SftpServiceImpl {
  /** One channel per connection for listings and metadata, kept clear of transfer traffic. */
  private browsers = new Map<string, SFTPWrapper>()
  /** Per connection, a channel per concurrency slot. */
  private lanes = new Map<string, Array<SFTPWrapper | undefined>>()
  private transfers = new Map<string, ActiveTransfer>()
  private edits = new Map<string, EditSession>()
  private slots = new TransferSlots(() => this.maxConcurrent())

  // ---- settings ----

  private maxConcurrent(): number {
    return Math.max(1, Number(settingsRepo.get('transfer.maxConcurrent') ?? '3') || 3)
  }
  private preserveTimestamps(): boolean {
    return settingsRepo.get('transfer.preserveTimestamps') !== 'false'
  }
  private preserveMode(): boolean {
    // Windows has no mode bits worth carrying either way, and reports every file as 0o666.
    return process.platform !== 'win32' && settingsRepo.get('transfer.preserveMode') !== 'false'
  }

  // ---- channels ----

  private async newChannel(tabId: string): Promise<SFTPWrapper> {
    const backend = ConnectionManager.get(tabId)
    const client = backend?.getSshClient?.()
    if (!client) throw new Error('No SSH connection for this tab')
    const sftp = await new Promise<SFTPWrapper>((resolve, reject) => {
      client.sftp((err, s) => (err ? reject(err) : resolve(s)))
    })
    // A dead channel must never be handed out again, and an 'error' with no listener would
    // take the whole process down.
    const forget = (): void => this.forget(tabId, sftp)
    sftp.once('close', forget)
    sftp.once('error', forget)
    return sftp
  }

  private forget(tabId: string, sftp: SFTPWrapper): void {
    if (this.browsers.get(tabId) === sftp) this.browsers.delete(tabId)
    const lanes = this.lanes.get(tabId)
    if (lanes) for (let i = 0; i < lanes.length; i++) if (lanes[i] === sftp) lanes[i] = undefined
  }

  private async browser(tabId: string): Promise<SFTPWrapper> {
    const existing = this.browsers.get(tabId)
    if (existing) return existing
    const sftp = await this.newChannel(tabId)
    this.browsers.set(tabId, sftp)
    return sftp
  }

  /** The data channel for a concurrency slot. Slots are unique, so lanes are too. */
  private async lane(tabId: string, slot: number): Promise<SFTPWrapper> {
    const index = slot % MAX_TRANSFER_CHANNELS
    let lanes = this.lanes.get(tabId)
    if (!lanes) this.lanes.set(tabId, (lanes = []))
    const existing = lanes[index]
    if (existing) return existing
    const sftp = await this.newChannel(tabId)
    lanes[index] = sftp
    return sftp
  }

  async open(tabId: string): Promise<void> {
    await this.browser(tabId)
  }

  close(tabId: string): void {
    for (const [id, e] of this.edits) if (e.tabId === tabId) this.stopEdit(id)
    for (const sftp of [this.browsers.get(tabId), ...(this.lanes.get(tabId) ?? [])]) {
      try {
        sftp?.end()
      } catch {
        /* already gone */
      }
    }
    this.browsers.delete(tabId)
    this.lanes.delete(tabId)
  }

  // ---- browsing ----

  async realpath(tabId: string, p: string): Promise<string> {
    const sftp = await this.browser(tabId)
    return new Promise((resolve, reject) => sftp.realpath(p || '.', (err, abs) => (err ? reject(err) : resolve(abs))))
  }

  async listDir(tabId: string, remotePath: string): Promise<SftpEntry[]> {
    const sftp = await this.browser(tabId)
    const dir = remotePath || '.'
    const list = await new Promise<any[]>((resolve, reject) => {
      sftp.readdir(dir, (err, l) => (err ? reject(err) : resolve(l)))
    })
    return list.map((item) => {
      const attrs: Stats = item.attrs
      return {
        name: item.filename,
        path: posix.join(dir, item.filename),
        type: entryType(attrs.mode),
        size: attrs.size ?? 0,
        mode: attrs.mode,
        permissions: modeToPermissions(attrs.mode),
        modified: (attrs.mtime ?? 0) * 1000,
        ...ownerFromLongname(item.longname, { owner: String(attrs.uid ?? ''), group: String(attrs.gid ?? '') })
      }
    })
  }

  async stat(tabId: string, remotePath: string): Promise<SftpEntry> {
    const sftp = await this.browser(tabId)
    const attrs = await new Promise<Stats>((resolve, reject) => sftp.stat(remotePath, (err, st) => (err ? reject(err) : resolve(st))))
    return {
      name: basename(remotePath),
      path: remotePath,
      type: entryType(attrs.mode),
      size: attrs.size ?? 0,
      mode: attrs.mode,
      permissions: modeToPermissions(attrs.mode),
      modified: (attrs.mtime ?? 0) * 1000,
      owner: String(attrs.uid ?? ''),
      group: String(attrs.gid ?? '')
    }
  }

  async mkdir(tabId: string, remotePath: string): Promise<void> {
    const sftp = await this.browser(tabId)
    await new Promise<void>((resolve, reject) => sftp.mkdir(remotePath, (err) => (err ? reject(err) : resolve())))
  }

  async delete(tabId: string, remotePath: string, isDir: boolean): Promise<void> {
    const sftp = await this.browser(tabId)
    if (!isDir) {
      await new Promise<void>((resolve, reject) => sftp.unlink(remotePath, (err) => (err ? reject(err) : resolve())))
      return
    }
    // rmdir only removes empty dirs — clear contents first (recursively).
    for (const e of await this.listDir(tabId, remotePath)) {
      await this.delete(tabId, e.path, e.type === 'directory')
    }
    await new Promise<void>((resolve, reject) => sftp.rmdir(remotePath, (err) => (err ? reject(err) : resolve())))
  }

  async rename(tabId: string, oldPath: string, newPath: string): Promise<void> {
    const sftp = await this.browser(tabId)
    await new Promise<void>((resolve, reject) => sftp.rename(oldPath, newPath, (err) => (err ? reject(err) : resolve())))
  }

  async chmod(tabId: string, remotePath: string, mode: number): Promise<void> {
    const sftp = await this.browser(tabId)
    await new Promise<void>((resolve, reject) => sftp.chmod(remotePath, mode, (err) => (err ? reject(err) : resolve())))
  }

  /**
   * Free space on the filesystem holding `remotePath`, or null when the server does not
   * offer OpenSSH's statvfs extension (ssh2 throws rather than calling back in that case).
   */
  async diskSpace(tabId: string, remotePath: string): Promise<DiskSpace | null> {
    const sftp = await this.browser(tabId)
    try {
      return await new Promise<DiskSpace | null>((resolve) => {
        sftp.ext_openssh_statvfs(remotePath || '.', (err, st: any) => {
          if (err || !st) return resolve(null)
          const unit = Number(st.f_frsize) || Number(st.f_bsize) || 0
          const total = Number(st.f_blocks) * unit
          const free = Number(st.f_bavail) * unit
          resolve(Number.isFinite(total) && total > 0 ? { free, total } : null)
        })
      })
    } catch {
      return null
    }
  }

  // ---- previewing / opening ----

  /**
   * Pull (up to) `maxBytes` of a remote file into memory for the in-app viewer. Piped
   * through the same engine as a transfer: a 4 MB preview one request at a time would take
   * a hundred round trips.
   */
  async readFile(tabId: string, remotePath: string, maxBytes = MAX_PREVIEW_BYTES): Promise<RemoteFileContent> {
    const sftp = await this.browser(tabId)
    const st = await this.stat(tabId, remotePath)
    const want = Math.max(0, Math.min(st.size, maxBytes))
    const buf = Buffer.alloc(want)
    if (want > 0) {
      const handle = await sOpen(sftp, remotePath, 'r')
      try {
        await copyPositional(remoteReader(sftp, handle), bufferWriter(buf), {
          size: want,
          chunkSize: chunkFor(sftp),
          concurrency: DEFAULT_CONCURRENCY,
          onBytes: () => {}
        }).done
      } finally {
        await sClose(sftp, handle)
      }
    }
    return { base64: buf.toString('base64'), size: st.size, truncated: st.size > want }
  }

  /** Copy a remote file into a scratch directory and hand back the local path. */
  async downloadTemp(tabId: string, remotePath: string): Promise<string> {
    const dir = join(tmpdir(), 'ternix-open', crypto.randomUUID().slice(0, 8))
    await fsMkdir(dir, { recursive: true })
    const localPath = join(dir, basename(remotePath) || 'file')
    await this.downloadFile(tabId, remotePath, localPath)
    return localPath
  }

  // ---- editing a remote file in place ----

  /** Strips the fields that only make sense in this process — a Timeout cannot cross IPC. */
  private static publicEdit({ timer: _timer, dir: _dir, ...rest }: EditSession): RemoteEdit {
    return rest
  }

  listEdits(): RemoteEdit[] {
    return [...this.edits.values()].map(SftpServiceImpl.publicEdit)
  }

  private emitEdits(): void {
    Bus.emit('sftp:edits', this.listEdits())
  }

  private setEditStatus(id: string, status: RemoteEdit['status'], error?: string): void {
    const e = this.edits.get(id)
    if (!e) return
    e.status = status
    e.error = error
    if (status === 'saved') e.savedAt = Date.now()
    this.emitEdits()
  }

  /**
   * Open a remote file for editing: a temp copy goes to the OS's default editor, and every
   * save it makes is pushed straight back to the server. Polling rather than fs.watch —
   * plenty of editors save by writing a new file and renaming it over the old one, which
   * fs.watch reports inconsistently across platforms and sometimes not at all.
   */
  async startEdit(tabId: string, remotePath: string): Promise<RemoteEdit> {
    // Already open: bring the editor back rather than starting a second watcher on it.
    for (const e of this.edits.values()) {
      if (e.tabId === tabId && e.remotePath === remotePath) {
        await shell.openPath(e.localPath)
        return SftpServiceImpl.publicEdit(e)
      }
    }

    const editId = crypto.randomUUID()
    const dir = join(tmpdir(), 'ternix-edit', editId.slice(0, 8))
    await fsMkdir(dir, { recursive: true })
    // Keep the real filename so the editor picks the right syntax highlighting.
    const localPath = join(dir, basename(remotePath) || 'file')
    await this.downloadFile(tabId, remotePath, localPath)

    const session: EditSession = {
      editId,
      tabId,
      remotePath,
      localPath,
      name: basename(remotePath),
      status: 'watching',
      savedAt: null,
      timer: null,
      dir
    }
    this.edits.set(editId, session)

    watchFile(localPath, { interval: 700 }, (curr, prev) => {
      if (curr.mtimeMs === prev.mtimeMs && curr.size === prev.size) return
      // Coalesce: an editor may touch the file several times while writing it out.
      if (session.timer) clearTimeout(session.timer)
      session.timer = setTimeout(() => {
        session.timer = null
        void this.pushEdit(editId)
      }, EDIT_SETTLE_MS)
    })

    this.emitEdits()
    await shell.openPath(localPath)
    return SftpServiceImpl.publicEdit(session)
  }

  private async pushEdit(editId: string): Promise<void> {
    const session = this.edits.get(editId)
    if (!session) return
    this.setEditStatus(editId, 'uploading')
    try {
      await this.putQuiet(session.tabId, session.localPath, session.remotePath)
      this.setEditStatus(editId, 'saved')
    } catch (err: any) {
      this.setEditStatus(editId, 'error', err?.message ?? String(err))
    }
  }

  stopEdit(editId: string): void {
    const session = this.edits.get(editId)
    if (!session) return
    if (session.timer) clearTimeout(session.timer)
    unwatchFile(session.localPath)
    this.edits.delete(editId)
    void rm(session.dir, { recursive: true, force: true }).catch(() => {
      /* best effort — it is a temp dir */
    })
    this.emitEdits()
  }

  /** An upload with no queue row: saving an edited file should not read as a transfer. */
  private async putQuiet(tabId: string, localPath: string, remotePath: string): Promise<void> {
    const slot = await this.slots.acquire()
    try {
      const sftp = await this.lane(tabId, slot)
      const st = await fsStat(localPath)
      const fh = await fsOpen(localPath, 'r')
      const handle = await sOpen(sftp, remotePath, 'w')
      try {
        await copyPositional(localReader(fh), remoteWriter(sftp, handle), {
          size: st.size,
          chunkSize: chunkFor(sftp),
          concurrency: DEFAULT_CONCURRENCY,
          onBytes: () => {}
        }).done
      } finally {
        await sClose(sftp, handle)
        await fh.close().catch(() => {})
      }
    } finally {
      this.slots.release(slot)
    }
  }

  // ---- transfers ----

  async download(tabId: string, remotePath: string, localPath: string): Promise<string> {
    const st = await this.stat(tabId, remotePath)
    if (st.type === 'directory') return this.downloadDir(tabId, remotePath, localPath)
    return this.downloadFile(tabId, remotePath, localPath, undefined, st)
  }

  async upload(tabId: string, localPath: string, remotePath: string): Promise<string> {
    if ((await fsStat(localPath)).isDirectory()) return this.uploadDir(tabId, localPath, remotePath)
    return this.uploadFile(tabId, localPath, remotePath)
  }

  private async downloadFile(
    tabId: string,
    remotePath: string,
    localPath: string,
    group?: TransferGroup,
    meta?: Pick<SftpEntry, 'size' | 'modified' | 'mode'>
  ): Promise<string> {
    const slot = await this.slots.acquire()
    try {
      const sftp = await this.lane(tabId, slot)
      const st = meta ?? (await this.stat(tabId, remotePath))
      const fh = await fsOpen(localPath, 'w')
      let handle: Buffer | null = null
      let failure: unknown = null
      try {
        handle = await sOpen(sftp, remotePath, 'r')
        await this.runTransfer({
          direction: 'download',
          filename: basename(remotePath),
          localPath,
          remotePath,
          total: st.size,
          group,
          start: (onBytes) =>
            copyPositional(remoteReader(sftp, handle!), localWriter(fh), {
              size: st.size,
              chunkSize: chunkFor(sftp),
              concurrency: DEFAULT_CONCURRENCY,
              onBytes
            })
        })
      } catch (err) {
        failure = err
      } finally {
        if (handle) await sClose(sftp, handle)
        await fh.close().catch(() => {})
      }
      if (failure) {
        // Chunks land out of order, so an interrupted download is not a short file — it is a
        // full-length one with holes in it. Leaving that behind would look like a real file.
        await rm(localPath, { force: true }).catch(() => {})
        throw failure
      }
      if (this.preserveTimestamps() && st.modified) {
        await utimes(localPath, new Date(st.modified), new Date(st.modified)).catch(() => {})
      }
      if (this.preserveMode() && st.mode) await fsChmod(localPath, st.mode & 0o777).catch(() => {})
      return localPath
    } finally {
      this.slots.release(slot)
    }
  }

  private async uploadFile(tabId: string, localPath: string, remotePath: string, group?: TransferGroup): Promise<string> {
    const slot = await this.slots.acquire()
    try {
      const sftp = await this.lane(tabId, slot)
      const st = await fsStat(localPath)
      const fh = await fsOpen(localPath, 'r')
      let handle: Buffer | null = null
      let failure: unknown = null
      try {
        handle = await sOpen(sftp, remotePath, 'w')
        await this.runTransfer({
          direction: 'upload',
          filename: basename(localPath),
          localPath,
          remotePath,
          total: st.size,
          group,
          start: (onBytes) =>
            copyPositional(localReader(fh), remoteWriter(sftp, handle!), {
              size: st.size,
              chunkSize: chunkFor(sftp),
              concurrency: DEFAULT_CONCURRENCY,
              onBytes
            })
        })
      } catch (err) {
        failure = err
      } finally {
        if (handle) await sClose(sftp, handle)
        await fh.close().catch(() => {})
      }
      if (failure) {
        await sUnlink(sftp, remotePath)
        throw failure
      }
      if (this.preserveTimestamps()) await sUtimes(sftp, remotePath, Math.floor(st.mtimeMs / 1000))
      // Carries the executable bit, which is the half of this anyone notices: a script that
      // arrives non-executable is a script that does not run.
      if (this.preserveMode()) await sChmodQuiet(sftp, remotePath, st.mode & 0o777)
      return remotePath
    } finally {
      this.slots.release(slot)
    }
  }

  // ---- folder transfers ----

  private async downloadDir(tabId: string, remoteDir: string, localDir: string): Promise<string> {
    const g = this.newGroup('download', basename(remoteDir) || remoteDir, localDir, remoteDir)
    try {
      const dirs: string[] = []
      const files: Array<{ remote: string; local: string; meta: SftpEntry }> = []
      const walk = async (r: string, l: string): Promise<void> => {
        dirs.push(l)
        for (const e of await this.listDir(tabId, r)) {
          const dest = join(l, e.name)
          if (e.type === 'directory') await walk(e.path, dest)
          else files.push({ remote: e.path, local: dest, meta: e })
        }
      }
      await walk(remoteDir, localDir)
      g.group.plan(files.reduce((sum, f) => sum + f.meta.size, 0), files.length)
      for (const d of dirs) await fsMkdir(d, { recursive: true })
      // The listing already told us each file's size and mtime — re-stat'ing every one of
      // them would be an extra round trip per file for nothing.
      const failures = await this.runQueue(files, g.group, (f) =>
        this.downloadFile(tabId, f.remote, f.local, g.group, f.meta)
      )
      return this.finishGroup(g, localDir, files.length, failures)
    } catch (err: any) {
      g.finish(err?.message ?? String(err))
      throw err
    }
  }

  private async uploadDir(tabId: string, localDir: string, remoteDir: string): Promise<string> {
    const g = this.newGroup('upload', basename(localDir) || localDir, localDir, remoteDir)
    try {
      const dirs: string[] = []
      const files: Array<{ local: string; remote: string; size: number }> = []
      // Async throughout: the sync walk this replaced blocked the main process, so a folder
      // with a lot of files froze the whole window before a byte had moved.
      const walk = async (l: string, r: string): Promise<void> => {
        dirs.push(r)
        for (const name of await readdir(l)) {
          const src = join(l, name)
          let st
          try {
            st = await fsStat(src) // follows symlinks, as the sync walk did
          } catch {
            continue // unreadable entry or a broken link — nothing to copy
          }
          if (st.isDirectory()) await walk(src, posix.join(r, name))
          else files.push({ local: src, remote: posix.join(r, name), size: st.size })
        }
      }
      await walk(localDir, remoteDir)
      g.group.plan(files.reduce((sum, f) => sum + f.size, 0), files.length)
      const sftp = await this.browser(tabId)
      for (const d of dirs) await sMkdirQuiet(sftp, d)
      const failures = await this.runQueue(files, g.group, (f) => this.uploadFile(tabId, f.local, f.remote, g.group))
      return this.finishGroup(g, remoteDir, files.length, failures)
    } catch (err: any) {
      g.finish(err?.message ?? String(err))
      throw err
    }
  }

  /**
   * Run `work` over every item, `maxConcurrent` at a time. Bounded on purpose: mapping the
   * whole list into promises up front queued one waiter per file, so a tree with tens of
   * thousands of files built tens of thousands of pending promises before moving a byte.
   */
  private async runQueue<T>(items: T[], group: TransferGroup, work: (item: T) => Promise<unknown>): Promise<string[]> {
    const failures: string[] = []
    let next = 0
    const width = Math.max(1, Math.min(this.maxConcurrent(), items.length))
    await Promise.all(
      Array.from({ length: width }, async () => {
        for (;;) {
          if (group.cancelled) return
          const i = next++
          if (i >= items.length) return
          try {
            await work(items[i])
          } catch (err: any) {
            if (!(err instanceof TransferCancelledError)) failures.push(err?.message ?? String(err))
          }
        }
      })
    )
    return failures
  }

  private finishGroup(
    g: ReturnType<SftpServiceImpl['newGroup']>,
    result: string,
    total: number,
    failures: string[]
  ): string {
    if (g.group.cancelled) {
      g.finish()
      throw new TransferCancelledError(g.group.current || result)
    }
    if (failures.length) {
      const message = `${failures.length} of ${total} file(s) failed: ${failures[0]}`
      g.finish(message)
      throw new Error(message)
    }
    g.finish()
    return result
  }

  /** A folder as a single queue row, with its own aggregate rate and ETA. */
  private newGroup(
    direction: 'upload' | 'download',
    filename: string,
    localPath: string,
    remotePath: string
  ): { group: TransferGroup; finish: (error?: string) => void } {
    const transferId = crypto.randomUUID()
    const meter = new RateMeter()
    const startedAt = Date.now()
    meter.reset(startedAt, 0)
    let lastEmit = 0
    let error: string | undefined

    const emit = (final: boolean): void => {
      const now = Date.now()
      if (!final && now - lastEmit < PROGRESS_MS) return
      lastEmit = now
      meter.record(now, group.transferred)
      const bps = group.status === 'active' ? meter.rate() : 0
      const eta = bps > 0 ? Math.max(0, group.total - group.transferred) / bps : 0
      Bus.emit('sftp:progress', {
        transferId,
        direction,
        filename,
        localPath,
        remotePath,
        transferred: group.transferred,
        total: group.total,
        bytesPerSecond: bps,
        etaSeconds: Math.round(eta),
        status: group.status,
        error,
        folder: { files: group.files, done: group.done, failed: group.failed, current: group.current }
      } satisfies TransferProgress)
    }

    const group = new TransferGroup(emit)
    const heartbeat = setInterval(() => {
      if (group.status === 'active') emit(false)
    }, HEARTBEAT_MS)
    heartbeat.unref()

    this.transfers.set(transferId, {
      paused: false,
      cancelled: false,
      pauseFn: () => group.pause(),
      resumeFn: () => group.resume(),
      destroyFn: () => group.cancel()
    })
    emit(true)

    return {
      group,
      finish: (message?: string) => {
        error = message
        clearInterval(heartbeat)
        this.transfers.delete(transferId)
        group.settle(message)
      }
    }
  }

  // ---- one file ----

  pause(transferId: string): void {
    this.transfers.get(transferId)?.pauseFn?.()
  }
  resume(transferId: string): void {
    this.transfers.get(transferId)?.resumeFn?.()
  }
  cancel(transferId: string): void {
    this.transfers.get(transferId)?.destroyFn?.()
  }

  private async runTransfer(spec: TransferSpec): Promise<void> {
    const { group } = spec
    const transferId = crypto.randomUUID()
    const state: ActiveTransfer = { paused: false, cancelled: false }

    let transferred = 0
    const startedAt = Date.now()
    let lastEmit = startedAt
    let started = false
    // Windowed, not an average over the whole transfer: see RateMeter for why an average
    // freezes on a large file and stops agreeing with the live figures in the status bar.
    const meter = new RateMeter()
    meter.reset(startedAt, 0)

    // A file inside a folder transfer has no row of its own — the folder speaks for it.
    const emit = (status: TransferProgress['status'], error?: string): void => {
      if (group) return
      const now = Date.now()
      const bps = status === 'active' ? meter.rate() : 0
      const remaining = Math.max(0, spec.total - transferred)
      const eta = bps > 0 ? remaining / bps : 0
      Bus.emit('sftp:progress', {
        transferId,
        direction: spec.direction,
        filename: spec.filename,
        localPath: spec.localPath,
        remotePath: spec.remotePath,
        transferred,
        total: spec.total,
        bytesPerSecond: bps,
        etaSeconds: Math.round(eta),
        status,
        error
      } satisfies TransferProgress)
      if (status === 'active') lastEmit = now
    }

    // Assigned synchronously below, before any pause/resume can arrive over IPC.
    let controls: CopyControls | undefined

    state.pauseFn = () => {
      if (state.paused || state.cancelled) return
      state.paused = true
      controls?.pause()
      emit('paused')
    }
    state.resumeFn = () => {
      if (!state.paused || state.cancelled) return
      state.paused = false
      // Do not let the rate window span the pause — the first sample after would divide the
      // bytes moved since by however long the transfer sat idle, and read as ~0 B/s.
      meter.reset(Date.now(), transferred)
      controls?.resume()
      emit('active')
    }
    state.destroyFn = () => {
      // Set here rather than in cancel(), so a folder cancelling its children lands in the
      // same place as the user cancelling one file.
      state.cancelled = true
      controls?.cancel(new TransferCancelledError(spec.filename))
    }

    this.transfers.set(transferId, state)
    group?.adopt(state, spec.filename)
    emit('pending')

    const heartbeat = setInterval(() => {
      if (group || !started || state.paused || state.cancelled) return
      if (Date.now() - lastEmit < HEARTBEAT_MS) return // chunks are already driving it
      meter.record(Date.now(), transferred)
      emit('active')
    }, HEARTBEAT_MS)
    heartbeat.unref()

    try {
      let firstChunk = true
      const run = spec.start((n) => {
        transferred += n
        started = true
        const now = Date.now()
        meter.record(now, transferred)
        group?.addBytes(n)
        // The first chunk always reports. Without it a transfer that finishes inside the
        // throttle window never leaves 'pending' — so it never showed a rate, and the Pause
        // button (which only appears on an active row) never appeared at all.
        if (firstChunk || now - lastEmit > PROGRESS_MS) {
          firstChunk = false
          emit('active')
        }
      })
      controls = run.controls
      if (state.cancelled) controls.cancel(new TransferCancelledError(spec.filename))
      else if (state.paused) controls.pause()
      await run.done
      transferred = spec.total
      emit('done')
      group?.release(state, 'done')
    } catch (err: any) {
      if (state.cancelled) {
        emit('cancelled')
        group?.release(state, 'cancelled')
        throw err instanceof TransferCancelledError ? err : new TransferCancelledError(spec.filename)
      }
      emit('error', err?.message ?? String(err))
      group?.release(state, 'failed')
      throw err
    } finally {
      clearInterval(heartbeat)
      this.transfers.delete(transferId)
    }
  }
}

export const SftpService = new SftpServiceImpl()
