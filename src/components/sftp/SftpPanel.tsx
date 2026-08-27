import { useEffect, useState } from 'react'
import { X, ServerOff, Pencil, Loader2, CircleCheck, CircleAlert, ExternalLink } from 'lucide-react'
import type { RemoteEdit, SftpEntry } from '@shared/index'
import type { MenuItem } from '@/components/ui/ContextMenu'
import { useTabStore } from '@/store/useTabStore'
import { useUiStore, type ConflictAction } from '@/store/useUiStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { usePane } from '@/hooks/useSftp'
import { FileList, type DragPayload, type PaneActions } from './FileList'
import { FileViewer } from './FileViewer'
import { PermissionsEditor } from './PermissionsEditor'
import { TransferQueue } from '@/components/sidebar/TransferQueue'
import { posixJoin, localJoin } from '@/utils/path'
import { cn } from '@/utils/cn'

export function SftpPanel() {
  const toggleSftp = useUiStore((s) => s.toggleSftp)
  const notify = useUiStore((s) => s.notify)
  const tabId = useTabStore((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId)
    const pane = tab?.panes.find((p) => p.protocol === 'ssh' && p.state === 'connected')
    return pane?.id ?? null
  })

  const local = usePane('local', null)
  const remote = usePane('remote', tabId)
  const [chmodTarget, setChmodTarget] = useState<SftpEntry | null>(null)
  const [viewing, setViewing] = useState<SftpEntry | null>(null)
  const [edits, setEdits] = useState<RemoteEdit[]>([])

  // Files open in an external editor, pushed back on every save. Owned by the main process
  // so they survive this panel being closed and reopened.
  useEffect(() => {
    window.ternix.sftp.listEdits().then(setEdits).catch(() => {})
    return window.ternix.sftp.onEdits(setEdits)
  }, [])

  if (!tabId) {
    return (
      <div className="h-full bg-surface flex flex-col">
        <Header onClose={toggleSftp} />
        <div className="flex-1 flex flex-col items-center justify-center text-muted gap-2">
          <ServerOff size={32} className="text-border" />
          <div className="text-[13px]">Connect to an SSH session to browse files.</div>
        </div>
      </div>
    )
  }

  /**
   * Apply transfer.conflict when the destination already contains `name`. Returns the name
   * to write as, or null to skip. `decided` carries a "do this for the rest" answer across
   * the batch so a thirty-file drop asks at most once.
   */
  const resolveName = async (
    existing: Set<string>,
    name: string,
    remaining: number,
    decided: { action: ConflictAction | null }
  ): Promise<string | null> => {
    if (!existing.has(name)) return name

    const renamed = (): string => {
      const dot = name.lastIndexOf('.')
      const stem = dot > 0 ? name.slice(0, dot) : name
      const ext = dot > 0 ? name.slice(dot) : ''
      let i = 1
      while (existing.has(`${stem} (${i})${ext}`)) i++
      return `${stem} (${i})${ext}`
    }

    const apply = (action: ConflictAction): string | null => {
      if (action === 'overwrite') return name
      if (action === 'rename') return renamed()
      return null // skip, or cancel
    }

    if (decided.action) return apply(decided.action)

    const policy = useSettingsStore.getState().get('transfer.conflict')
    if (policy === 'overwrite' || policy === 'skip' || policy === 'rename') return apply(policy)

    return new Promise((res) => {
      useUiStore.getState().openDialog({
        kind: 'transferConflict',
        name,
        remaining,
        onResolve: (action, applyToAll) => {
          if (applyToAll || action === 'cancel') decided.action = action
          res(apply(action))
        }
      })
    })
  }

  const transfer = async (payload: DragPayload, targetDir: string) => {
    const toRemote = payload.side === 'local' // upload; else download
    // Names already in the destination — reused across the batch for conflict checks.
    const existing = new Set(
      (toRemote ? await window.ternix.sftp.listDir(tabId, targetDir) : await window.ternix.localfs.listDir(targetDir)).map((e) => e.name)
    )
    const decided: { action: ConflictAction | null } = { action: null }
    for (const [i, entry] of payload.entries.entries()) {
      if (decided.action === 'cancel') break
      try {
        const finalName = await resolveName(existing, entry.name, payload.entries.length - i - 1, decided)
        if (!finalName) {
          notify(`Skipped ${entry.name}`, 'info')
          continue
        }
        existing.add(finalName)
        if (toRemote) {
          notify(`Uploading ${entry.name}…`, 'info')
          await window.ternix.sftp.upload(tabId, entry.path, posixJoin(targetDir, finalName))
        } else {
          notify(`Downloading ${entry.name}…`, 'info')
          await window.ternix.sftp.download(tabId, entry.path, localJoin(targetDir, finalName))
        }
      } catch (e: any) {
        notify(e.message, 'error')
      }
    }
    ; (toRemote ? remote : local).refresh()
  }

  const openEntry = (side: 'local' | 'remote') => (entry: SftpEntry) => {
    if (entry.type === 'directory') (side === 'local' ? local : remote).list(entry.path)
    else if (side === 'local') window.ternix.system.openPath(entry.path)
    // Remote files are shown, not silently copied into whatever folder the left pane is on.
    else setViewing(entry)
  }

  const startEdit = async (entry: SftpEntry) => {
    try {
      await window.ternix.sftp.startEdit(tabId, entry.path)
      notify(`Editing ${entry.name} — saves go straight to the server`, 'success')
      setViewing(null)
    } catch (e: any) {
      notify(e.message, 'error')
    }
  }

  const removeEntries = (side: 'local' | 'remote', entries: SftpEntry[]) => {
    const pane = side === 'local' ? local : remote
    const single = entries.length === 1 ? entries[0] : null
    const many = entries.length
    if (!many) return
    useUiStore.getState().openDialog({
      kind: 'confirm',
      title: 'Delete',
      message: single ? `Delete "${single.name}"?` : `Delete ${many} items?`,
      danger: true,
      onConfirm: async () => {
        // Deleting a remote directory walks it recursively, so say what's happening.
        notify(single ? `Deleting "${single.name}"…` : `Deleting ${many} items…`, 'info')
        let failed = 0
        for (const entry of entries) {
          try {
            if (side === 'local') await window.ternix.localfs.delete(entry.path, entry.type === 'directory')
            else await window.ternix.sftp.delete(tabId, entry.path, entry.type === 'directory')
          } catch (e: any) {
            failed++
            notify(e.message, 'error')
          }
        }
        pane.refresh()
        // Don't paper over an error toast with a success one.
        if (!failed) notify(single ? `Deleted "${single.name}"` : `Deleted ${many} items`, 'success')
      }
    })
  }

  const renameEntry = (side: 'local' | 'remote', target: SftpEntry) => {
    const pane = side === 'local' ? local : remote
    useUiStore.getState().openDialog({
      kind: 'prompt',
      title: 'Rename',
      label: 'New name',
      defaultValue: target.name,
      onSubmit: async (name) => {
        if (!name || name === target.name) return
        const dir = side === 'local' ? target.path.slice(0, target.path.length - target.name.length) : target.path.replace(/[^/]+$/, '')
        const next = side === 'local' ? localJoin(dir, name) : posixJoin(dir.replace(/\/$/, ''), name)
        try {
          if (side === 'local') await window.ternix.localfs.rename(target.path, next)
          else await window.ternix.sftp.rename(tabId, target.path, next)
          pane.refresh()
          notify(`Renamed to "${name}"`, 'success')
        } catch (e: any) {
          notify(e.message, 'error')
        }
      }
    })
  }

  const actionsFor = (side: 'local' | 'remote'): PaneActions => ({
    remove: (entries) => removeEntries(side, entries),
    rename: (entry) => renameEntry(side, entry)
  })

  const contextItems = (entries: SftpEntry[], side: 'local' | 'remote'): MenuItem[] => {
    const single = entries.length === 1 ? entries[0] : null
    const many = entries.length
    const items: MenuItem[] = []
    if (side === 'remote') {
      if (single && single.type !== 'directory') {
        items.push({ label: 'View', onClick: () => setViewing(single) })
        items.push({ label: 'Edit on the server…', onClick: () => startEdit(single) })
      }
      items.push({ label: single ? 'Download' : `Download ${many} items`, onClick: () => transfer({ side: 'remote', entries }, useSettingsStore.getState().get('transfer.downloadDir') || local.path) })
      if (single) items.push({ label: 'Edit permissions (chmod)', onClick: () => setChmodTarget(single) })
    } else {
      items.push({ label: single ? 'Upload' : `Upload ${many} items`, onClick: () => transfer({ side: 'local', entries }, remote.path) })
      if (single) items.push({ label: 'Open', onClick: () => window.ternix.system.openPath(single.path) })
    }
    if (single) {
      items.push({ label: 'Copy path', onClick: () => { window.ternix.system.writeClipboard(single.path); notify('Path copied', 'success') } })
      items.push({ label: 'Rename', onClick: () => renameEntry(side, single) })
    }
    items.push({ separator: true })
    items.push({ label: single ? 'Delete' : `Delete ${many} items`, danger: true, onClick: () => removeEntries(side, entries) })
    return items
  }

  return (
    <div className="h-full bg-surface flex flex-col min-h-0 overflow-hidden">
      <Header onClose={toggleSftp} />
      {/* Vertical stack: LOCAL on top, REMOTE below, each with its own scroller */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <FileList title="Local" side="local" pane={local} actions={actionsFor('local')} onOpenEntry={openEntry('local')} onMkdir={mkdir('local')} onDropTransfer={transfer} contextItems={contextItems} />
        <div className="h-px bg-border shrink-0" />
        <FileList title="Remote" side="remote" pane={remote} actions={actionsFor('remote')} onOpenEntry={openEntry('remote')} onMkdir={mkdir('remote')} onDropTransfer={transfer} contextItems={contextItems} />
      </div>
      {edits.length > 0 && <EditStrip edits={edits} onRefresh={() => remote.refresh()} />}
      {/* The queue sizes to its content (capped + internally scrolled) so it only takes the
          room it needs, leaving the rest to the file lists. */}
      <div className="border-t border-border shrink-0">
        <TransferQueue />
      </div>
      {viewing && (
        <FileViewer tabId={tabId} entry={viewing} onClose={() => setViewing(null)} onEdit={() => startEdit(viewing)} />
      )}
      {chmodTarget && (
        <PermissionsEditor
          initialMode={chmodTarget.mode}
          name={chmodTarget.name}
          onClose={() => setChmodTarget(null)}
          onApply={async (mode) => {
            try {
              await window.ternix.sftp.chmod(tabId, chmodTarget.path, mode)
              remote.refresh()
              notify('Permissions updated', 'success')
            } catch (e: any) {
              notify(e.message, 'error')
            }
          }}
        />
      )}
    </div>
  )

  function mkdir(side: 'local' | 'remote') {
    return () => {
      useUiStore.getState().openDialog({
        kind: 'prompt',
        title: 'New folder',
        label: 'Folder name',
        onSubmit: async (name) => {
          if (!name) return
          const pane = side === 'local' ? local : remote
          const target = side === 'local' ? localJoin(pane.path, name) : posixJoin(pane.path, name)
          try {
            if (side === 'local') await window.ternix.localfs.mkdir(target)
            else await window.ternix.sftp.mkdir(tabId!, target)
            pane.refresh()
          } catch (e: any) {
            notify(e.message, 'error')
          }
        }
      })
    }
  }
}

/**
 * The files currently open in an external editor. Without something on screen there is no
 * way to tell that a save is still being pushed to a server, or that a push failed — and no
 * way to stop watching short of closing the app.
 */
function EditStrip({ edits, onRefresh }: { edits: RemoteEdit[]; onRefresh: () => void }) {
  const notify = useUiStore((s) => s.notify)
  return (
    <div className="border-t border-border shrink-0 max-h-24 overflow-y-auto">
      <div className="flex items-center gap-1.5 px-3 py-1 text-[11px] uppercase tracking-wide text-muted font-semibold">
        <Pencil size={11} /> Editing
      </div>
      {edits.map((e) => (
        <div key={e.editId} className="flex items-center gap-2 px-3 py-1 hover:bg-surface-2 group">
          <EditStatusIcon status={e.status} />
          <span className="text-[12px] text-text truncate flex-1" title={e.remotePath}>{e.name}</span>
          <span className={cn('text-[10px] shrink-0', e.status === 'error' ? 'text-danger' : 'text-muted')}>
            {e.status === 'error'
              ? (e.error ?? 'save failed')
              : e.status === 'uploading'
                ? 'saving…'
                : e.savedAt
                  ? `saved ${new Date(e.savedAt).toLocaleTimeString()}`
                  : 'watching'}
          </span>
          <button
            className="text-muted hover:text-text opacity-0 group-hover:opacity-100 shrink-0"
            title="Open in the editor again"
            onClick={() => window.ternix.system.openPath(e.localPath)}
          >
            <ExternalLink size={12} />
          </button>
          <button
            className="text-muted hover:text-danger opacity-0 group-hover:opacity-100 shrink-0"
            title="Stop editing and discard the local copy"
            onClick={async () => {
              await window.ternix.sftp.stopEdit(e.editId)
              notify(`Stopped editing ${e.name}`, 'info')
              onRefresh()
            }}
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}

function EditStatusIcon({ status }: { status: RemoteEdit['status'] }) {
  if (status === 'uploading') return <Loader2 size={12} className="animate-spin text-accent shrink-0" />
  if (status === 'error') return <CircleAlert size={12} className="text-danger shrink-0" />
  if (status === 'saved') return <CircleCheck size={12} className="text-success shrink-0" />
  return <Pencil size={12} className="text-muted shrink-0" />
}

function Header({ onClose }: { onClose: () => void }) {
  return (
    <div className="h-9 flex items-center justify-between px-3 border-b border-border bg-bg shrink-0">
      <span className="text-[11px] uppercase tracking-wide text-muted font-semibold">SFTP File Manager</span>
      <button className="text-muted hover:text-text" onClick={onClose}><X size={14} /></button>
    </div>
  )
}
