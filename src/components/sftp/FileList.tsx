import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownUp, ArrowUp, Eye, EyeOff, FolderPlus, HardDrive, Loader2, RefreshCw, RotateCcw, Search, WifiOff, X
} from 'lucide-react'
import type { DiskSpace, SftpEntry } from '@shared/index'
import type { MenuItem } from '@/components/ui/ContextMenu'
import { useContextMenu } from '@/components/ui/ContextMenu'
import { sortEntries, type SftpSort } from '@/utils/sftpSort'
import { DRAG_PAYLOAD_TYPE, DRAG_SIDE_TYPE, dropEffectFor } from '@/utils/sftpDrag'
import { formatBytes } from '@/utils/formatBytes'
import { cn } from '@/utils/cn'
import { FileRow } from './FileRow'

export interface DragPayload {
  side: 'local' | 'remote'
  // Only name and path are ever read, which lets an OS drop supply plain paths.
  entries: Pick<SftpEntry, 'name' | 'path'>[]
}

/** The keyboard-driven actions a pane needs from its owner. */
export interface PaneActions {
  remove: (entries: SftpEntry[]) => void
  rename: (entry: SftpEntry) => void
}

// A "stack of cards" drag image for multi-file drags. Returns an off-screen node
// the caller must remove after setDragImage reads it.
function buildStackGhost(count: number): HTMLElement {
  const wrap = document.createElement('div')
  wrap.style.cssText = 'position:fixed;top:-1000px;left:-1000px;width:150px;height:44px;'
  for (let i = 2; i >= 0; i--) {
    const card = document.createElement('div')
    card.style.cssText =
      `position:absolute;left:${i * 4}px;top:${i * 4}px;width:140px;height:30px;` +
      'border-radius:6px;background:var(--tx-surface-2,#333);border:1px solid var(--tx-accent,#6cf);'
    wrap.appendChild(card)
  }
  const badge = document.createElement('div')
  badge.textContent = `${count} items`
  badge.style.cssText =
    'position:absolute;left:8px;top:6px;font:600 12px sans-serif;color:var(--tx-text,#eee);' +
    'line-height:18px;padding:0 6px;'
  wrap.appendChild(badge)
  return wrap
}

export function FileList({
  title,
  side,
  pane,
  actions,
  onOpenEntry,
  onMkdir,
  onDropTransfer,
  contextItems
}: {
  title: string
  side: 'local' | 'remote'
  pane: ReturnType<typeof import('@/hooks/useSftp').usePane>
  actions: PaneActions
  onOpenEntry: (entry: SftpEntry) => void
  onMkdir: () => void
  onDropTransfer: (payload: DragPayload, targetDir: string) => void
  contextItems: (entries: SftpEntry[], side: 'local' | 'remote') => MenuItem[]
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [anchor, setAnchor] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<SftpSort>('default')
  const [dropTarget, setDropTarget] = useState(false)
  const [filter, setFilter] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [cursor, setCursor] = useState(-1)
  const [space, setSpace] = useState<DiskSpace | null>(null)
  const { open, element } = useContextMenu()

  const [pathInput, setPathInput] = useState(pane.path)
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Display order. Everything below works off `rows`, never pane.entries, so that
  // shift-range selection, Ctrl+A and the arrow keys all follow what is on screen.
  const sorted = useMemo(() => sortEntries(pane.entries, sortBy), [pane.entries, sortBy])
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return q ? sorted.filter((e) => e.name.toLowerCase().includes(q)) : sorted
  }, [sorted, filter])

  // A drag cancelled with Escape fires dragend on the source and no drop anywhere, so the
  // pane it was last over would keep its highlight. Both events are listened for globally
  // because neither is guaranteed to reach this pane.
  useEffect(() => {
    const clear = () => setDropTarget(false)
    window.addEventListener('dragend', clear)
    window.addEventListener('drop', clear)
    return () => {
      window.removeEventListener('dragend', clear)
      window.removeEventListener('drop', clear)
    }
  }, [])

  // Reset per-folder state whenever the folder changes.
  useEffect(() => {
    setPathInput(pane.path)
    setSelected(new Set())
    setAnchor(null)
    setCursor(-1)
    setFilter('')
  }, [pane.path])

  // Free space for the footer. Refreshed with the listing, since that is when it can have
  // changed from under us (a transfer just landed, something was deleted).
  useEffect(() => {
    let live = true
    if (!pane.path) {
      setSpace(null)
      return
    }
    const query =
      side === 'local'
        ? window.ternix.localfs.diskSpace(pane.path)
        : pane.tabId
          ? window.ternix.sftp.diskSpace(pane.tabId, pane.path)
          : Promise.resolve(null)
    query.then((s) => live && setSpace(s)).catch(() => live && setSpace(null))
    return () => {
      live = false
    }
  }, [side, pane.path, pane.tabId, pane.entries])

  const focusSearch = useCallback((seed?: string) => {
    setSearchOpen(true)
    if (seed !== undefined) setFilter(seed)
    // The input only exists once the box has expanded.
    requestAnimationFrame(() => searchRef.current?.focus())
  }, [])

  const closeSearch = useCallback(() => {
    setFilter('')
    setSearchOpen(false)
    scrollRef.current?.focus()
  }, [])

  /** Keep the keyboard cursor on screen as it moves. */
  const revealCursor = (index: number): void => {
    requestAnimationFrame(() => {
      scrollRef.current?.querySelector(`[data-row="${index}"]`)?.scrollIntoView({ block: 'nearest' })
    })
  }

  // Click select with ctrl/cmd (toggle) and shift (range) modifiers.
  const handleSelect = (entry: SftpEntry, e: React.MouseEvent) => {
    const paths = rows.map((x) => x.path)
    setCursor(paths.indexOf(entry.path))
    if (e.shiftKey && anchor) {
      const a = paths.indexOf(anchor)
      const b = paths.indexOf(entry.path)
      if (a !== -1 && b !== -1) {
        const [lo, hi] = a < b ? [a, b] : [b, a]
        setSelected((prev) => {
          const n = new Set(e.ctrlKey || e.metaKey ? prev : [])
          for (let i = lo; i <= hi; i++) n.add(paths[i])
          return n
        })
        return
      }
    }
    setSelected((prev) => {
      const n = new Set(e.ctrlKey || e.metaKey ? prev : [])
      n.has(entry.path) ? n.delete(entry.path) : n.add(entry.path)
      return n
    })
    setAnchor(entry.path)
  }

  // The rows an action operates on: the whole selection if the target is part of
  // it, otherwise just the target (which also becomes the new selection).
  const targetsFor = (entry: SftpEntry): SftpEntry[] => {
    if (selected.has(entry.path) && selected.size > 1) return rows.filter((x) => selected.has(x.path))
    return [entry]
  }

  /** Move the keyboard cursor, extending the selection when Shift is held. */
  const moveCursor = (to: number, extend: boolean): void => {
    const next = Math.max(0, Math.min(rows.length - 1, to))
    if (!rows.length) return
    setCursor(next)
    revealCursor(next)
    if (extend && anchor) {
      const a = rows.findIndex((x) => x.path === anchor)
      if (a !== -1) {
        const [lo, hi] = a < next ? [a, next] : [next, a]
        setSelected(new Set(rows.slice(lo, hi + 1).map((x) => x.path)))
        return
      }
    }
    setSelected(new Set([rows[next].path]))
    setAnchor(rows[next].path)
  }

  const onListKeyDown = (e: React.KeyboardEvent): void => {
    const mod = e.ctrlKey || e.metaKey
    const at = cursor >= 0 && cursor < rows.length ? rows[cursor] : null

    /**
     * Keys this pane handles must not also reach the window-level hotkey handler. Ctrl+F
     * would otherwise open the terminal's find box as well as this filter, and a bare
     * letter would hit its "typing with focus lost — focus the terminal" rule and yank the
     * caret out of the pane. Anything not consumed here still bubbles, so Ctrl+T, Ctrl+P
     * and the rest go on working while the file list has focus.
     */
    const consume = (): void => {
      e.preventDefault()
      e.stopPropagation()
    }

    if (mod && !e.shiftKey && e.key.toLowerCase() === 'a') {
      consume()
      setSelected(new Set(rows.map((x) => x.path)))
      return
    }
    // Ctrl+Shift+F is the app-wide "toggle the SFTP panel" binding — leave it alone.
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'f') {
      consume()
      focusSearch()
      return
    }
    switch (e.key) {
      case 'ArrowDown':
        consume()
        return moveCursor(cursor + 1, e.shiftKey)
      case 'ArrowUp':
        consume()
        return moveCursor(cursor <= 0 ? 0 : cursor - 1, e.shiftKey)
      case 'Home':
        consume()
        return moveCursor(0, e.shiftKey)
      case 'End':
        consume()
        return moveCursor(rows.length - 1, e.shiftKey)
      case 'Enter':
        if (at) {
          consume()
          onOpenEntry(at)
        }
        return
      case 'Backspace':
        consume()
        return pane.up()
      case 'ArrowLeft':
        if (e.altKey) {
          consume()
          pane.up()
        }
        return
      case 'Delete':
        if (at) {
          consume()
          actions.remove(targetsFor(at))
        }
        return
      case 'F2':
        if (at) {
          consume()
          actions.rename(at)
        }
        return
      case ' ':
        if (at) {
          consume()
          setSelected((prev) => {
            const n = new Set(prev)
            n.has(at.path) ? n.delete(at.path) : n.add(at.path)
            return n
          })
        }
        return
      case 'Escape':
        if (filter || searchOpen) {
          consume()
          closeSearch()
        }
        return
    }
    // Typing a letter goes to the filter rather than doing type-ahead: in a folder with two
    // thousand entries, narrowing the list beats jumping around inside it.
    if (e.key.length === 1 && !mod && !e.altKey) {
      consume()
      focusSearch(filter + e.key)
    }
  }

  const startDrag = (entry: SftpEntry, e: React.DragEvent) => {
    const entries = targetsFor(entry)
    e.dataTransfer.setData(DRAG_PAYLOAD_TYPE, JSON.stringify({ side, entries } satisfies DragPayload))
    e.dataTransfer.setData(DRAG_SIDE_TYPE[side], '1')
    // A transfer copies; it never moves the source. Saying so lets the platform pick a
    // sensible default cursor even before dragover gets a chance to set dropEffect.
    e.dataTransfer.effectAllowed = 'copy'
    if (entries.length > 1) {
      const ghost = buildStackGhost(entries.length)
      document.body.appendChild(ghost)
      e.dataTransfer.setDragImage(ghost, 12, 12)
      setTimeout(() => ghost.remove(), 0)
    }
  }

  // Both dragenter and dragover have to preventDefault(), or the element is not a drop
  // target at all — and dropEffect has to be set on every event, or Linux draws the
  // crossed-circle cursor. See dropEffectFor.
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    const effect = dropEffectFor(e.dataTransfer.types, side)
    e.dataTransfer.dropEffect = effect
    setDropTarget(effect === 'copy')
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDropTarget(false)
    const raw = e.dataTransfer.getData(DRAG_PAYLOAD_TYPE)
    if (raw) {
      const payload = JSON.parse(raw) as DragPayload
      if (payload.side !== side) onDropTransfer(payload, pane.path)
      return
    }
    // A drop from outside the app. Only the remote pane can act on it — uploading
    // is the one thing we can do with an OS path. SftpService.upload recurses into
    // directories on its own, so a dropped folder needs no special handling here.
    if (side !== 'remote') return
    const entries = Array.from(e.dataTransfer.files)
      .map((f) => ({ name: f.name, path: window.ternix.system.getPathForFile(f) }))
      .filter((x) => x.path)
    if (entries.length) onDropTransfer({ side: 'local', entries }, pane.path)
  }

  return (
    // The drop target is the whole pane, toolbar and status strip included. When only the
    // file list took drops, dragging between the two panes crossed a few pixels of
    // non-target chrome and the cursor flicked to "no drop" on the way past.
    <div
      className={cn('flex flex-col flex-1 min-h-0 overflow-hidden', dropTarget && 'ring-1 ring-inset ring-accent')}
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropTarget(false)
      }}
      onDrop={onDrop}
    >
      <div className="h-8 flex items-center gap-1 px-2 border-b border-border bg-surface shrink-0">
        <span className="text-[11px] uppercase text-muted font-semibold mr-1">{title}</span>
        <button className="text-muted hover:text-text p-1" title="Up (Backspace)" onClick={pane.up}><ArrowUp size={13} /></button>
        <button className="text-muted hover:text-text p-1" title="Refresh" onClick={pane.refresh}><RefreshCw size={13} /></button>
        <button className="text-muted hover:text-text p-1" title="New folder" onClick={onMkdir}><FolderPlus size={13} /></button>
        <button className="text-muted hover:text-text p-1" title="Toggle hidden" onClick={() => pane.setShowHidden(!pane.showHidden)}>
          {pane.showHidden ? <Eye size={13} /> : <EyeOff size={13} />}
        </button>
        <button
          className="text-muted hover:text-text p-1"
          title="Sort"
          onClick={(e) =>
            open(e, [
              { label: 'Default' + (sortBy === 'default' ? ' ✓' : ''), onClick: () => setSortBy('default') },
              // Re-picking the active sort unchecks it and falls back to the server's order.
              ...(['name', 'modified'] as const).map((s) => ({
                label: (s === 'name' ? 'Name (A–Z)' : 'Date modified') + (sortBy === s ? ' ✓' : ''),
                onClick: () => setSortBy(sortBy === s ? 'default' : s)
              }))
            ])
          }
        >
          <ArrowDownUp size={13} />
        </button>
        {pane.loading && <Loader2 size={13} className="animate-spin text-muted ml-1" />}
        {'retry' in pane && pane.error && (
          <button className="text-muted hover:text-warning p-1" title="Retry" onClick={(pane as any).retry}>
            <RotateCcw size={12} />
          </button>
        )}
        <span className="ml-auto text-[10px] text-muted opacity-50">Drag files to transfer</span>
      </div>

      {/* Path, with the filter tucked in beside it — collapsed to its icon until wanted. */}
      <div className="flex items-stretch border-b border-border">
        <input
          className="flex-1 min-w-0 px-2 py-1 text-[11px] text-muted font-mono truncate text-left bg-transparent outline-none focus:text-text hover:text-text"
          value={pathInput}
          onChange={(e) => setPathInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') pane.list(pathInput)
          }}
          onBlur={() => setPathInput(pane.path)}
          spellCheck={false}
        />
        <div
          className={cn(
            'flex items-center shrink-0 overflow-hidden transition-[width] duration-200 ease-out',
            searchOpen || filter ? 'w-44 border-l border-border' : 'w-7'
          )}
        >
          <button
            className={cn('p-1.5 shrink-0', filter ? 'text-accent' : 'text-muted hover:text-text')}
            title="Filter this folder (Ctrl+F)"
            onClick={() => (searchOpen || filter ? closeSearch() : focusSearch())}
          >
            <Search size={13} />
          </button>
          <input
            ref={searchRef}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Escape') closeSearch()
              if (e.key === 'Enter' || e.key === 'ArrowDown') {
                e.preventDefault()
                scrollRef.current?.focus()
                moveCursor(0, false)
              }
            }}
            placeholder="Filter…"
            spellCheck={false}
            tabIndex={searchOpen || filter ? 0 : -1}
            className="flex-1 min-w-0 bg-transparent text-[11px] text-text outline-none pr-1"
          />
          {(searchOpen || filter) && (
            <button className="p-1 text-muted hover:text-text shrink-0" title="Clear (Esc)" onClick={closeSearch}>
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto outline-none" tabIndex={0} onKeyDown={onListKeyDown}>
        {pane.loading && !pane.path ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-muted py-6">
            <Loader2 size={20} className="animate-spin opacity-50" />
            <span className="text-[11px] opacity-60">Opening SFTP session…</span>
          </div>
        ) : pane.error ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 px-3 text-center py-6">
            <WifiOff size={22} className="text-danger opacity-60" />
            <div className="text-[11px] text-danger leading-relaxed whitespace-pre-line">{pane.error}</div>
            {'retry' in pane && (
              <button
                className="flex items-center gap-1 px-3 py-1 text-[11px] rounded border border-border text-muted hover:text-text transition-colors"
                onClick={(pane as any).retry}
              >
                <RotateCcw size={11} /> Retry
              </button>
            )}
          </div>
        ) : rows.length === 0 && filter ? (
          <div className="flex flex-col items-center justify-center h-full gap-1 text-muted py-6">
            <Search size={18} className="opacity-40" />
            <span className="text-[11px] opacity-70">Nothing here matches &ldquo;{filter}&rdquo;</span>
          </div>
        ) : (
          <table className="w-full">
            <tbody>
              {rows.map((entry, i) => (
                <FileRow
                  key={entry.path}
                  index={i}
                  entry={entry}
                  selected={selected.has(entry.path)}
                  cursor={i === cursor}
                  onOpen={() => onOpenEntry(entry)}
                  onSelect={(e) => handleSelect(entry, e)}
                  onContext={(e) => {
                    if (!selected.has(entry.path)) {
                      setSelected(new Set([entry.path]))
                      setAnchor(entry.path)
                    }
                    setCursor(i)
                    open(e, contextItems(targetsFor(entry), side))
                  }}
                  onDragStart={(e) => startDrag(entry, e)}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="h-6 flex items-center gap-2 px-2 border-t border-border text-[10px] text-muted shrink-0">
        <span className="truncate">
          {filter ? `${rows.length} of ${sorted.length} items` : `${rows.length} items`}
          {selected.size > 0 ? ` · ${selected.size} selected` : ''}
        </span>
        {space && (
          <span className="ml-auto flex items-center gap-1 shrink-0" title={`${formatBytes(space.free)} free of ${formatBytes(space.total)}`}>
            <HardDrive size={10} className="opacity-60" />
            {formatBytes(space.free)} free
          </span>
        )}
      </div>
      {element}
    </div>
  )
}
