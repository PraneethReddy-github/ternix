// The shape of `window.ternix` exposed by the preload contextBridge.
// Imported by the renderer for full type-safety and by preload.ts to assert the contract.

import type {
  Group,
  Session,
  SessionInput,
  SshKey,
  KeyGenerateOptions,
  Snippet,
  Tunnel,
  ActiveTunnel,
  ConnectionLogEntry,
  Recording,
  SpawnOptions,
  SpawnResult,
  SftpEntry,
  TransferProgress,
  RemoteFileContent,
  RemoteEdit,
  DiskSpace,
  MobileStatus,
  CloudflaredStatus,
  VaultStatus,
  HostKeyPrompt,
  HostKeyDecision,
  KeyboardInteractivePrompt,
  CredentialRequest,
  CredentialResponse,
  VncOpenResult,
  RdpOpenResult,
  GuacdStatus,
  ImportSource,
  ExportTarget,
  ImportResult,
  TerminalTheme,
  ShellProfile,
  ReleaseNotes,
  PaneContext,
  AgentKind
} from './index'
import type { TearoffPayload } from './ui'
import type { AgentActivity } from './index'

export interface TernixApi {
  groups: {
    list(): Promise<Group[]>
    create(data: Partial<Group> & { name: string }): Promise<Group>
    update(id: number, data: Partial<Group>): Promise<Group>
    delete(id: number): Promise<void>
  }
  sessions: {
    list(): Promise<Session[]>
    get(id: number): Promise<Session | null>
    create(data: SessionInput): Promise<Session>
    update(id: number, data: SessionInput): Promise<Session>
    delete(id: number): Promise<void>
    duplicate(id: number): Promise<Session>
    reorder(updates: { id: number; group_id: number | null; sort_order: number }[]): Promise<void>
  }
  terminal: {
    spawn(opts: SpawnOptions): Promise<SpawnResult>
    write(tabId: string, data: string): void
    resize(tabId: string, cols: number, rows: number): void
    kill(tabId: string): Promise<void>
    /** Folder, git branch and listening ports of local panes; `dirs` maps pane id to a known folder. */
    context(dirs: Record<string, string | null>): Promise<Record<string, PaneContext>>
    /** Why the agent can't start (not installed), or null when it can. */
    agentMissing(kind: AgentKind): Promise<string | null>
    onData(tabId: string, cb: (data: string) => void): () => void
    onExit(tabId: string, cb: (info: { code: number; reason?: string; clean?: boolean }) => void): () => void
    onStatus(tabId: string, cb: (status: { state: string; message?: string }) => void): () => void
    onAgentActivity(tabId: string, cb: (activity: AgentActivity) => void): () => void
    onHostKeyPrompt(cb: (p: HostKeyPrompt) => void): () => void
    respondHostKey(tabId: string, decision: HostKeyDecision): void
    onKbInteractive(cb: (p: KeyboardInteractivePrompt) => void): () => void
    respondKbInteractive(tabId: string, responses: string[], cancelled?: boolean): void
    onNeedsCredentials(cb: (req: CredentialRequest) => void): () => void
    respondCredentials(tabId: string, response: CredentialResponse): void
    latency(tabId: string): Promise<number | null>
    probe(sessionId: number): Promise<boolean | null>
  }
  remote: {
    openVnc(tabId: string, sessionId: number): Promise<VncOpenResult>
    openRdp(tabId: string, sessionId: number, width: number, height: number): Promise<RdpOpenResult>
    guacdStatus(): Promise<GuacdStatus>
    launchNative(sessionId: number): Promise<string>
    close(tabId: string): Promise<void>
  }
  sftp: {
    open(tabId: string): Promise<void>
    listDir(tabId: string, remotePath: string): Promise<SftpEntry[]>
    realpath(tabId: string, remotePath: string): Promise<string>
    cwd(tabId: string): Promise<string | null>
    download(tabId: string, remotePath: string, localPath: string): Promise<string>
    upload(tabId: string, localPath: string, remotePath: string): Promise<string>
    mkdir(tabId: string, remotePath: string): Promise<void>
    delete(tabId: string, remotePath: string, isDir: boolean): Promise<void>
    rename(tabId: string, oldPath: string, newPath: string): Promise<void>
    chmod(tabId: string, remotePath: string, mode: number): Promise<void>
    stat(tabId: string, remotePath: string): Promise<SftpEntry>
    pause(transferId: string): Promise<void>
    resume(transferId: string): Promise<void>
    cancel(transferId: string): Promise<void>
    onProgress(cb: (p: TransferProgress) => void): () => void
    /** Free space where `remotePath` lives, or null if the server does not report it. */
    diskSpace(tabId: string, remotePath: string): Promise<DiskSpace | null>
    /** Read a remote file into memory for the viewer, capped at the preview limit. */
    readFile(tabId: string, remotePath: string): Promise<RemoteFileContent>
    /** Copy a remote file to a scratch dir and return the local path, for opening externally. */
    downloadTemp(tabId: string, remotePath: string): Promise<string>
    /** Open a remote file in the OS editor; every save is pushed back to the server. */
    startEdit(tabId: string, remotePath: string): Promise<RemoteEdit>
    stopEdit(editId: string): Promise<void>
    listEdits(): Promise<RemoteEdit[]>
    onEdits(cb: (edits: RemoteEdit[]) => void): () => void
  }
  localfs: {
    listDir(localPath: string): Promise<SftpEntry[]>
    home(): Promise<string>
    mkdir(localPath: string): Promise<void>
    delete(localPath: string, isDir: boolean): Promise<void>
    rename(oldPath: string, newPath: string): Promise<void>
    /** Free space on the volume holding `localPath`, or null if it cannot be read. */
    diskSpace(localPath: string): Promise<DiskSpace | null>
  }
  keys: {
    list(): Promise<SshKey[]>
    generate(opts: KeyGenerateOptions): Promise<SshKey>
    import(pem: string, name: string, passphrase?: string): Promise<SshKey>
    importFromDir(): Promise<SshKey[]>
    delete(id: number): Promise<void>
    getPublic(id: number): Promise<string>
    exportPrivate(id: number, masterPassword: string): Promise<string>
    deploy(keyId: number, sessionId: number): Promise<void>
  }
  snippets: {
    list(): Promise<Snippet[]>
    create(data: Partial<Snippet> & { name: string; command: string }): Promise<Snippet>
    update(id: number, data: Partial<Snippet>): Promise<Snippet>
    delete(id: number): Promise<void>
    import(json: string): Promise<number>
    export(): Promise<string>
  }
  tunnels: {
    listForSession(sessionId: number): Promise<Tunnel[]>
    create(data: Partial<Tunnel> & { session_id: number; tunnel_type: string; local_port: number }): Promise<Tunnel>
    update(id: number, data: Partial<Tunnel>): Promise<Tunnel>
    delete(id: number): Promise<void>
    start(tunnelId: number, tabId: string): Promise<ActiveTunnel>
    stop(tunnelId: number): Promise<void>
    listActive(): Promise<ActiveTunnel[]>
    onUpdate(cb: (tunnels: ActiveTunnel[]) => void): () => void
  }
  recordings: {
    list(): Promise<Recording[]>
    start(tabId: string, sessionId: number | null, sessionName: string): Promise<number>
    stop(tabId: string): Promise<void>
    read(id: number): Promise<string>
    delete(id: number): Promise<void>
    isRecording(tabId: string): Promise<boolean>
  }
  broadcast: {
    write(tabIds: string[], data: string): void
  }
  log: {
    list(sessionId?: number): Promise<ConnectionLogEntry[]>
    clear(): Promise<void>
  }
  settings: {
    get(key: string): Promise<string | null>
    set(key: string, value: string): Promise<void>
    getAll(): Promise<Record<string, string>>
  }
  vault: {
    status(): Promise<VaultStatus>
    setMasterPassword(oldPw: string | null, newPw: string): Promise<void>
    unlock(password: string): Promise<boolean>
    lock(): Promise<void>
    removeMasterPassword(currentPw: string): Promise<void>
    activity(): Promise<void>
    onLocked(cb: () => void): () => void
  }
  themes: {
    listCustom(): Promise<TerminalTheme[]>
    saveCustom(theme: TerminalTheme): Promise<void>
    deleteCustom(id: string): Promise<void>
  }
  importExport: {
    import(source: ImportSource, payload: string): Promise<ImportResult>
    commitImport(sessions: SessionInput[], located?: Record<string, string>): Promise<number>
    inspectKey(absPath: string): Promise<{ encrypted: boolean; fingerprint: string | null } | null>
    export(target: ExportTarget, includeKeys: boolean, masterPassword?: string): Promise<string>
  }
  system: {
    /** Absolute path of a dragged-in File, or '' if it isn't a real on-disk file. Synchronous. */
    getPathForFile(file: File): string
    listSerialPorts(): Promise<{ path: string; manufacturer?: string }[]>
    /** Shells installed on this machine, for the "+" button's right-click menu. */
    listShells(): Promise<ShellProfile[]>
    openPath(path: string): Promise<void>
    showItemInFolder(path: string): Promise<void>
    selectDirectory(): Promise<string | null>
    selectFile(filters?: { name: string; extensions: string[] }[]): Promise<string | null>
    readFile(path: string): Promise<string>
    saveFile(defaultName: string, content: string): Promise<string | null>
    readClipboard(): Promise<string>
    writeClipboard(text: string): Promise<void>
    writeClipboardHtml(html: string, text: string): Promise<void>
    platform(): Promise<NodeJS.Platform>
    version(): Promise<string>
  }
  window: {
    minimize(): void
    maximize(): void
    close(): void
    isMaximized(): Promise<boolean>
    toggleFullscreen(): void
    onMaximizeChange(cb: (maximized: boolean) => void): () => void
    /** Tab tear-off: open a new Ternix window that adopts the given tab. */
    openTab(payload: TearoffPayload): void
    /** Called once on boot — returns the tab this window was opened to adopt, if any. */
    getTearoffTab(): Promise<TearoffPayload | null>
    /** Tab dragged out of this window: hand it to the Ternix window it was dropped on. False if none took it. */
    dropTab(payload: TearoffPayload): Promise<boolean>
    /** This window accepted a tab dragged from another Ternix window. */
    tabDropped(): void
    /** Another window handed this one a tab to adopt. */
    onAdoptTab(cb: (payload: TearoffPayload) => void): () => void
  }
  updates: {
    check(): Promise<{ available: boolean; version?: string; error?: string }>
    notes(version?: string): Promise<ReleaseNotes | null>
    download(): Promise<void>
    install(): void
    onStatus(cb: (s: { event: string; info?: any }) => void): () => void
  }
  stats: {
    fetch(tabId: string | null): Promise<any>
  }
  mobile: {
    status(): Promise<MobileStatus>
    start(port: number): Promise<MobileStatus>
    stop(): Promise<MobileStatus>
    /** Mint a single-use 256-bit pairing secret for the QR, invalidating any previous one. */
    pairing(): Promise<{ secret: string; expiresAt: number }>
    clearPairing(): Promise<void>
    revokeDevice(id: string): Promise<MobileStatus>
    startTunnel(): Promise<MobileStatus>
    stopTunnel(): Promise<MobileStatus>
    onStatus(cb: (s: MobileStatus) => void): () => void
    cloudflaredStatus(): Promise<CloudflaredStatus>
    /** Download the platform's cloudflared build into the app data dir. */
    installCloudflared(): Promise<CloudflaredStatus>
    uninstallCloudflared(): Promise<CloudflaredStatus>
    onCloudflared(cb: (s: CloudflaredStatus) => void): () => void
  }
}

declare global {
  interface Window {
    ternix: TernixApi
  }
}
