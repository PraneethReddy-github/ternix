// Shared domain models — imported by both the Electron main process and the React renderer.
// Keep this file dependency-free so it can be bundled into either side.

export type Protocol = 'ssh' | 'telnet' | 'serial' | 'rdp' | 'vnc' | 'local'
export type AuthType = 'password' | 'key' | 'agent' | 'keyboard-interactive' | 'none'
export type TunnelType = 'local' | 'remote' | 'dynamic'
export type Parity = 'none' | 'even' | 'odd' | 'mark' | 'space'
export type FlowControl = 'none' | 'rtscts' | 'xon/xoff'

export interface Group {
  id: number
  name: string
  parent_id: number | null
  sort_order: number
  color: string | null
  icon: string | null
  created_at: string
}

/**
 * A saved connection. Secret fields (`password`, `passphrase`, `vncPassword`) are only
 * ever present in plaintext transiently in the renderer when the user types them; the
 * main process encrypts them into the *_enc BLOB columns and never returns plaintext.
 */
export interface Session {
  id: number
  group_id: number | null
  name: string
  protocol: Protocol
  host: string | null
  port: number | null
  username: string | null
  auth_type: AuthType | null
  hasPassword: boolean // whether an encrypted password is stored (plaintext never leaves main)
  ssh_key_id: number | null
  hasPassphrase: boolean
  // SSH
  jump_host_id: number | null
  keepalive_interval: number
  keepalive_count_max: number
  x11_forwarding: boolean
  agent_forwarding: boolean
  compression: boolean
  server_alive_interval: number
  // Serial
  baud_rate: number
  data_bits: number
  stop_bits: number
  parity: Parity
  flow_control: FlowControl
  com_port: string | null
  // RDP
  rdp_domain: string | null
  rdp_width: number
  rdp_height: number
  rdp_color_depth: number
  rdp_fullscreen: boolean
  // VNC
  hasVncPassword: boolean
  // Terminal prefs
  terminal_encoding: string
  terminal_cols: number | null
  terminal_rows: number | null
  env_vars: Record<string, string>
  startup_commands: string[]
  notes: string | null
  tags: string[]
  last_connected: string | null
  connect_count: number
  sort_order: number
  color: string | null
  icon: string | null
  created_at: string
  updated_at: string
}

/** Payload used to create/update a session. Plaintext secrets allowed here (input only). */
export interface SessionInput extends Partial<Omit<Session, 'id' | 'hasPassword' | 'hasPassphrase' | 'hasVncPassword'>> {
  name: string
  protocol: Protocol
  password?: string | null
  passphrase?: string | null
  vncPassword?: string | null
  clearPassword?: boolean
  clearPassphrase?: boolean
  /** Transient (import only): the original SSH key file path, resolved to a vault key at commit time. Never persisted. */
  importKeyPath?: string | null
  /** Transient (import only): the source app's folder path (e.g. `DEV` or `QA\Lab`), resolved to a group at commit time. Never persisted. */
  importGroupPath?: string | null
}

export interface SshKey {
  id: number
  name: string
  key_type: string
  public_key: string | null
  fingerprint: string | null
  comment: string | null
  created_at: string
  usedBy?: number // number of sessions referencing this key
}

export interface KeyGenerateOptions {
  name: string
  type: 'ed25519' | 'rsa' | 'ecdsa'
  bits?: number // rsa: 2048/4096, ecdsa: 256/384/521
  comment?: string
  passphrase?: string
}

export interface Snippet {
  id: number
  name: string
  description: string | null
  command: string
  tags: string[]
  is_global: boolean
  session_id: number | null
  created_at: string
}

export interface Tunnel {
  id: number
  session_id: number
  name: string | null
  tunnel_type: TunnelType
  local_host: string
  local_port: number
  remote_host: string | null
  remote_port: number | null
  auto_start: boolean
  created_at: string
}

export interface ActiveTunnel extends Tunnel {
  status: 'active' | 'pending' | 'failed'
  bytesTransferred: number
  error?: string
  tabId?: string
}

export interface ConnectionLogEntry {
  id: number
  session_id: number | null
  session_name: string | null
  host: string | null
  connected_at: string | null
  disconnected_at: string | null
  duration_seconds: number | null
  disconnect_reason: string | null
}

export interface Recording {
  id: number
  session_id: number | null
  session_name: string | null
  started_at: string
  duration_ms: number | null
  cast_path: string | null
}

export interface KnownHost {
  id: number
  host: string
  port: number
  key_type: string
  fingerprint: string
  created_at: string
}

// ---- Terminal / connection runtime ----

/** An installed shell offered by the "+" button's right-click menu. */
export interface ShellProfile {
  /** Label shown in the menu — the distro name for WSL, the binary name on Unix. */
  name: string
  shell: string
  args?: string[]
}

/** A published GitHub release, shown as "What's new" on the Updates page. */
export interface ReleaseNotes {
  version: string
  name: string
  /** Raw markdown from the release body. */
  body: string
  publishedAt: string | null
  url: string
}

export interface SpawnOptions {
  tabId: string
  sessionId?: number | null // null/undefined => local shell
  cols: number
  rows: number
  localShell?: { shell?: string; args?: string[]; cwd?: string }
  agentDirectory?: string
  /** Which agent to start in `agentDirectory`. Defaults to Claude Code. */
  agentKind?: AgentKind
  /** Resume an earlier conversation: Claude's session id, or true for Codex's latest in the folder. */
  agentResume?: string | boolean
}

export type AgentKind = 'claude' | 'codex'

/** What a local pane is doing on this machine: its folder, git branch and open ports. */
export interface PaneContext {
  cwd?: string
  branch?: string
  ports: number[]
}

export interface AgentActivity {
  status: 'pending' | 'working' | 'attention' | 'finished' | 'failed'
  sequence: number
  /** Claude Code's conversation id, so a restored pane can resume it. */
  sessionId?: string
}

/** Why a spawn failed: the host may come back, a refused login won't, a cancelled prompt was the user's call. */
export type SpawnFailure = 'unreachable' | 'refused' | 'cancelled'

export interface SpawnResult {
  tabId: string
  protocol: Protocol
  ok: boolean
  error?: string
  failure?: SpawnFailure
  banner?: string
  agentActivity?: AgentActivity
}

export interface VncOpenResult {
  protocol: 'vnc'
  wsUrl: string
  password: string | null
  /** Only some auth schemes use one (ARD, VeNCrypt, MS-Logon) — null for classic VNC auth. */
  username: string | null
}

export interface RdpOpenResult {
  protocol: 'rdp'
  wsUrl: string
  token: string
}
export interface GuacdStatus {
  available: boolean
  host: string
  port: number
}

export interface HostKeyPrompt {
  tabId: string
  host: string
  port: number
  keyType: string
  fingerprint: string
  changed: boolean
  oldFingerprint?: string
}

export type HostKeyDecision = 'accept' | 'always' | 'reject'

export interface KeyboardInteractivePrompt {
  tabId: string
  name: string
  instructions: string
  prompts: { prompt: string; echo: boolean }[]
}

/** Emitted by main when a session is missing credentials at connect time. */
export interface CredentialRequest {
  tabId: string
  sessionId: number
  sessionName: string
  host: string | null
  username: string | null
  /** Keys already in the vault, offered as quick-pick options. */
  vaultKeys: { id: number; name: string; key_type: string; fingerprint: string | null }[]
}

/** Sent from renderer back to main with the user's chosen credentials. */
export type CredentialResponse =
  | { type: 'password'; password: string; save: boolean }
  | { type: 'key'; keyId: number; save: boolean }
  | { type: 'cancel' }

// ---- SFTP ----

export interface SftpEntry {
  name: string
  path: string
  type: 'file' | 'directory' | 'symlink' | 'other'
  size: number
  mode: number
  permissions: string // e.g. "rwxr-xr-x"
  modified: number // epoch ms
  owner: string
  group: string
}

export interface TransferProgress {
  transferId: string
  direction: 'upload' | 'download'
  filename: string
  localPath: string
  remotePath: string
  transferred: number
  total: number
  bytesPerSecond: number
  etaSeconds: number
  status: 'pending' | 'active' | 'paused' | 'done' | 'error' | 'cancelled'
  error?: string
  /**
   * Set when this row stands for a whole folder rather than a single file. A folder is one
   * row with one aggregate rate and ETA — a tree used to queue a row per file.
   */
  folder?: { files: number; done: number; failed: number; current: string }
}

/** Up to `MAX_PREVIEW_BYTES` of a remote file, for the in-app viewer. */
export interface RemoteFileContent {
  base64: string
  /** The file's real size, which may be larger than what was returned. */
  size: number
  truncated: boolean
}

/**
 * A remote file opened for editing: a temp copy is handed to the OS editor and pushed back
 * to the server on every save.
 */
export interface RemoteEdit {
  editId: string
  tabId: string
  remotePath: string
  localPath: string
  name: string
  status: 'watching' | 'uploading' | 'saved' | 'error'
  savedAt: number | null
  error?: string
}

/** Free and total bytes of a filesystem, for the file-manager footers. */
export interface DiskSpace {
  free: number
  total: number
}

// ---- IPC envelope ----

/** Every IPC handler returns this envelope instead of throwing. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

export interface VaultStatus {
  locked: boolean
  hasMasterPassword: boolean
  usingKeychain: boolean
}

// ---- Theme ----

export interface TerminalTheme {
  id: string
  name: string
  type: 'dark' | 'light'
  // xterm.js ITheme tokens
  background: string
  foreground: string
  cursor: string
  cursorAccent: string
  selectionBackground: string
  black: string
  red: string
  green: string
  yellow: string
  blue: string
  magenta: string
  cyan: string
  white: string
  brightBlack: string
  brightRed: string
  brightGreen: string
  brightYellow: string
  brightBlue: string
  brightMagenta: string
  brightCyan: string
  brightWhite: string
  // UI chrome tokens
  ui: {
    bg: string
    surface: string
    surface2: string
    border: string
    accent: string
    accentMuted: string
    text: string
    muted: string
    success: string
    warning: string
    danger: string
  }
}

// ---- Import / Export ----

export type ImportSource = 'putty' | 'winscp' | 'sshconfig' | 'csv' | 'ternix' | 'mobaxterm' | 'tabby'
export type ExportTarget = 'ternix' | 'csv' | 'sshconfig' | 'mobaxterm' | 'tabby'

/** A distinct SSH key file referenced by imported sessions, with its resolution status. */
export interface ImportKeyRef {
  path: string // original raw path from the foreign config (e.g. file://C:\Users\…\ubuntu24)
  name: string // suggested vault name (the file's basename)
  status: 'vault' | 'found' | 'missing' // already in vault | readable on disk | not found locally
  encrypted?: boolean // key file is passphrase-protected (passphrase requested at connect time)
  keyId?: number | null // vault key id when status === 'vault'
}

export interface ImportResult {
  imported: number
  skipped: number
  sessions: SessionInput[]
  keyRefs?: ImportKeyRef[] // distinct key files referenced by the parsed sessions
}

// ---- Phone access ----

/** A phone that has completed pairing. The bearer token itself is never stored in the clear. */
export interface MobileDevice {
  id: string
  name: string
  createdAt: number
  lastSeen: number
}

export interface MobileStatus {
  running: boolean
  port: number
  /** One entry per non-loopback IPv4 address the phone could reach on the same network. */
  lanUrls: string[]
  tunnelUrl: string | null
  tunnelError: string | null
  tunnelRunning: boolean
  /** True while the tunnel is being brought up — cloudflared install included. */
  tunnelStarting: boolean
  devices: MobileDevice[]
  clients: number
}

/** State of the `cloudflared` binary that backs the HTTPS tunnel. */
export interface CloudflaredStatus {
  installed: boolean
  /** Absolute path to the binary in use, or null when none was found. */
  path: string | null
  /** True when the binary is the copy Ternix downloaded rather than a system one. */
  managed: boolean
  /** False on platforms Cloudflare publishes no build for. */
  supported: boolean
  installing: boolean
  /** Download progress 0–100 while `installing`. */
  progress: number
}

/** A one-tap command the phone shows above the keyboard. Stored as JSON in settings. */
export interface MobileQuickCommand {
  label: string
  command: string
}
