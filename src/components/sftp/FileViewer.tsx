import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, ArrowDownToLine, Copy, ExternalLink, FileQuestion, Loader2, Pencil, Search, WrapText, X
} from 'lucide-react'
import type { SftpEntry } from '@shared/index'
import { formatBytes } from '@/utils/formatBytes'
import { imageMimeFor, looksTextual, previewKindFor, type PreviewKind } from '@/utils/filePreview'
import { useUiStore } from '@/store/useUiStore'
import { cn } from '@/utils/cn'

interface Loaded {
  kind: PreviewKind
  bytes: Uint8Array
  text: string
  truncated: boolean
  size: number
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/**
 * Reads a remote file without downloading it anywhere the user has to clean up.
 *
 * Double-clicking used to drop a copy into whichever local folder the left pane happened to
 * be showing, which is a surprising place to leave a file you only wanted to look at. Text
 * and images are rendered from memory and never touch the disk; anything else is copied to
 * a scratch directory and handed to the system app that already knows how to open it.
 */
export function FileViewer({
  tabId,
  entry,
  onClose,
  onEdit
}: {
  tabId: string
  entry: SftpEntry
  onClose: () => void
  onEdit: () => void
}) {
  const notify = useUiStore((s) => s.notify)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [wrap, setWrap] = useState(false)
  const [find, setFind] = useState('')
  const [opening, setOpening] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  const guess = previewKindFor(entry.name)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    let live = true
    // Nothing to read for a format we would only hand to another program anyway.
    if (guess === 'pdf' || guess === 'binary') {
      setLoaded({ kind: guess, bytes: new Uint8Array(0), text: '', truncated: false, size: entry.size })
      return
    }
    ;(async () => {
      try {
        const res = await window.ternix.sftp.readFile(tabId, entry.path)
        if (!live) return
        const bytes = decodeBase64(res.base64)
        // The name was only ever a guess. The bytes decide.
        const kind: PreviewKind = guess === 'image' ? 'image' : looksTextual(bytes) ? 'text' : 'binary'
        setLoaded({
          kind,
          bytes,
          text: kind === 'text' ? new TextDecoder().decode(bytes) : '',
          truncated: res.truncated,
          size: res.size
        })
      } catch (e: any) {
        if (live) setError(e.message)
      }
    })()
    return () => {
      live = false
    }
  }, [tabId, entry.path, entry.size, guess])

  const imageUrl = useMemo(() => {
    if (loaded?.kind !== 'image') return ''
    const mime = imageMimeFor(entry.name) || 'image/png'
    let bin = ''
    for (const b of loaded.bytes) bin += String.fromCharCode(b)
    return `data:${mime};base64,${btoa(bin)}`
  }, [loaded, entry.name])

  const lines = useMemo(() => (loaded?.kind === 'text' ? loaded.text.split('\n') : []), [loaded])
  const matches = useMemo(() => {
    if (!find || loaded?.kind !== 'text') return new Set<number>()
    const needle = find.toLowerCase()
    const hit = new Set<number>()
    lines.forEach((l, i) => l.toLowerCase().includes(needle) && hit.add(i))
    return hit
  }, [find, lines, loaded])

  const openExternally = async () => {
    setOpening(true)
    try {
      const local = await window.ternix.sftp.downloadTemp(tabId, entry.path)
      await window.ternix.system.openPath(local)
      onClose()
    } catch (e: any) {
      notify(e.message, 'error')
    } finally {
      setOpening(false)
    }
  }

  const copyAll = () => {
    if (!loaded?.text) return
    window.ternix.system.writeClipboard(loaded.text)
    notify('Copied to clipboard', 'success')
  }

  const saveAs = async () => {
    if (!loaded?.text) return
    const at = await window.ternix.system.saveFile(entry.name, loaded.text)
    if (at) notify(`Saved to ${at}`, 'success')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6" onMouseDown={onClose}>
      <div
        className="bg-surface border border-border rounded-panel shadow-2xl flex flex-col w-full h-full max-w-[1100px] max-h-[92vh]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border shrink-0">
          <span className="text-[13px] font-semibold text-text truncate">{entry.name}</span>
          <span className="text-[11px] text-muted shrink-0">{formatBytes(loaded?.size ?? entry.size)}</span>
          {loaded?.truncated && (
            <span className="flex items-center gap-1 text-[11px] text-warning shrink-0" title="Only the beginning of this file was read">
              <AlertTriangle size={11} /> preview only
            </span>
          )}
          <div className="flex-1" />

          {loaded?.kind === 'text' && (
            <>
              <div className="flex items-center gap-1 rounded-input border border-border px-2 py-0.5">
                <Search size={11} className="text-muted shrink-0" />
                <input
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                  placeholder="Find"
                  spellCheck={false}
                  className="bg-transparent text-[11px] text-text outline-none w-28"
                />
                {find && <span className="text-[10px] text-muted tabular-nums shrink-0">{matches.size}</span>}
              </div>
              <ViewerBtn title="Wrap lines" active={wrap} onClick={() => setWrap((v) => !v)}>
                <WrapText size={14} />
              </ViewerBtn>
              <ViewerBtn title="Copy all" onClick={copyAll}>
                <Copy size={14} />
              </ViewerBtn>
              <ViewerBtn title="Save a copy…" onClick={saveAs}>
                <ArrowDownToLine size={14} />
              </ViewerBtn>
              <ViewerBtn title="Edit on the server" onClick={onEdit}>
                <Pencil size={14} />
              </ViewerBtn>
            </>
          )}
          <ViewerBtn title="Open with the system app" onClick={openExternally}>
            {opening ? <Loader2 size={14} className="animate-spin" /> : <ExternalLink size={14} />}
          </ViewerBtn>
          <ViewerBtn title="Close (Esc)" onClick={onClose}>
            <X size={14} />
          </ViewerBtn>
        </div>

        <div ref={bodyRef} className="flex-1 min-h-0 overflow-auto bg-bg rounded-b-panel">
          {error ? (
            <Centered>
              <AlertTriangle size={22} className="text-danger opacity-70" />
              <div className="text-[12px] text-danger whitespace-pre-line text-center">{error}</div>
            </Centered>
          ) : !loaded ? (
            <Centered>
              <Loader2 size={20} className="animate-spin text-muted opacity-60" />
              <span className="text-[11px] text-muted">Reading {entry.name}…</span>
            </Centered>
          ) : loaded.kind === 'image' ? (
            <div className="min-h-full flex items-center justify-center p-4">
              <img src={imageUrl} alt={entry.name} className="max-w-full max-h-full object-contain" />
            </div>
          ) : loaded.kind === 'text' ? (
            <table className="w-full border-separate border-spacing-0 font-mono text-[12px]">
              <tbody>
                {lines.map((line, i) => (
                  <tr key={i} className={cn(matches.has(i) && 'bg-warning/20')}>
                    <td className="select-none text-right align-top text-muted opacity-50 pr-3 pl-3 w-px tabular-nums sticky left-0 bg-bg">
                      {i + 1}
                    </td>
                    <td className={cn('text-text pr-4 align-top', wrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre')}>
                      {line || ' '}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Centered>
              <FileQuestion size={26} className="text-border" />
              <div className="text-[12px] text-muted text-center max-w-sm">
                {loaded.kind === 'pdf'
                  ? 'PDFs open in whichever reader this machine already uses.'
                  : `Ternix has no viewer for ${entry.name}. It can be opened with the program this system associates with it.`}
              </div>
              <button className="tx-btn-ghost border border-border" onClick={openExternally} disabled={opening}>
                {opening ? <Loader2 size={13} className="animate-spin" /> : <ExternalLink size={13} />}
                Open with the system app
              </button>
              <div className="text-[10px] text-muted opacity-60">Copied to a temporary folder, not to your local pane.</div>
            </Centered>
          )}
        </div>
      </div>
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="h-full flex flex-col items-center justify-center gap-3 p-6">{children}</div>
}

function ViewerBtn({
  children,
  title,
  onClick,
  active,
  disabled
}: {
  children: React.ReactNode
  title: string
  onClick: () => void
  active?: boolean
  disabled?: boolean
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'p-1.5 rounded-input hover:bg-surface-2 shrink-0 disabled:opacity-40',
        active ? 'text-accent' : 'text-muted hover:text-text'
      )}
    >
      {children}
    </button>
  )
}
