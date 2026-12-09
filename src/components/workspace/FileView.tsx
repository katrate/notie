import { useState, useEffect, useMemo, useCallback } from 'react'
import { useProjectStore } from '../../stores/projectStore'
import { useToastStore } from '../../stores/toastStore'
import { Tooltip } from '../Tooltip'

export interface FileItem {
  id: string
  name: string      // stored filename (timestamp-prefixed, relative)
  originalName: string
  addedAt: string
  size: number
}

// Map common extensions to Material Symbols icons
function getFileIcon(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || ''
  const iconMap: Record<string, string> = {
    pdf: 'picture_as_pdf',
    doc: 'description',
    docx: 'description',
    xls: 'table_chart',
    xlsx: 'table_chart',
    ppt: 'slideshow',
    pptx: 'slideshow',
    txt: 'text_snippet',
    csv: 'table_rows',
    json: 'code',
    xml: 'code',
    js: 'javascript',
    ts: 'javascript',
    jsx: 'javascript',
    tsx: 'javascript',
    py: 'code',
    rs: 'code',
    go: 'code',
    java: 'code',
    cpp: 'code',
    c: 'code',
    h: 'code',
    html: 'html',
    css: 'css',
    scss: 'css',
    sass: 'css',
    md: 'article',
    yaml: 'data_object',
    yml: 'data_object',
    toml: 'data_object',
    zip: 'folder_zip',
    tar: 'folder_zip',
    gz: 'folder_zip',
    rar: 'folder_zip',
    '7z': 'folder_zip',
    exe: 'terminal',
    dmg: 'install_desktop',
    app: 'install_desktop',
    iso: 'disc',
    mp3: 'audio_file',
    wav: 'audio_file',
    flac: 'audio_file',
    ogg: 'audio_file',
    mp4: 'video_file',
    mov: 'video_file',
    avi: 'video_file',
    mkv: 'video_file',
    png: 'image',
    jpg: 'image',
    jpeg: 'image',
    gif: 'image',
    webp: 'image',
    svg: 'image',
    ico: 'image',
    bmp: 'image',
  }
  return iconMap[ext] || 'insert_drive_file'
}

// Format bytes to human-readable
function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return `${Math.floor(days / 30)}mo ago`
}

export function FileView() {
  const { pages, activePageId, updatePageContent } = useProjectStore()
  const activePage = pages.find(p => p.id === activePageId)

  const [files, setFiles] = useState<FileItem[]>([])
  const [search, setSearch] = useState('')
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [zoomLevel, setZoomLevel] = useState(100) // percentage, 50-200

  // Sync from page content
  useEffect(() => {
    if (activePage?.content && Array.isArray(activePage.content)) {
      setFiles(activePage.content as FileItem[])
    } else {
      setFiles([])
    }
  }, [activePage?.content, activePageId])

  const saveFiles = (newFiles: FileItem[]) => {
    setFiles(newFiles)
    if (activePageId) updatePageContent(activePageId, newFiles)
  }

  // Resolve stored name to full path
  const resolvePath = async (stored: string): Promise<string> => {
    if (stored.startsWith('/') || stored.includes(':/') || stored.includes(':\\') || stored.startsWith('\\\\')) {
      return stored
    }
    const api = window.electronAPI
    if (!api) return stored
    return api.resolveAttachmentPath(stored)
  }

  const handleAddFiles = async () => {
    try {
      const api = window.electronAPI
      if (!api) { useToastStore.getState().toast('File system not available.', 'error'); return }
      const selected = await api.openFileDialog({ multiple: true, title: 'Select files' })
      if (!selected || selected.length === 0) return

      const attachContext = {
        pageId: activePageId,
        projectId: useProjectStore.getState().activeProjectId,
      }
      const newFiles: FileItem[] = []
      for (const srcPath of selected) {
        const result = await api.attachFile(srcPath, attachContext)
        const origName = srcPath.split(/[\\/]/).pop() || result.name
        newFiles.push({
          id: `file_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          name: result.name,
          originalName: origName,
          addedAt: new Date().toISOString(),
          size: result.size,
        })
      }

      saveFiles([...newFiles, ...files])
      useToastStore.getState().toast(
        `${newFiles.length} file${newFiles.length !== 1 ? 's' : ''} added.`,
        'success'
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('add files error:', msg)
      useToastStore.getState().toast(`Failed to add files: ${msg}`, 'error')
    }
  }

  const handleOpenFile = async (file: FileItem) => {
    try {
      const api = window.electronAPI
      if (!api) { useToastStore.getState().toast('File system not available.', 'error'); return }
      const fullPath = await resolvePath(file.name)
      const fileExists = await api.fileExists(fullPath)
      if (!fileExists) {
        useToastStore.getState().toast(
          `File "${file.originalName}" not found. It may have been moved or deleted.`,
          'error'
        )
        return
      }
      await api.openPath(fullPath)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('openPath error:', msg, 'file:', file.name)
      useToastStore.getState().toast(`Failed to open file: ${msg}`, 'error')
    }
  }

  const handleDeleteFile = (fileId: string) => {
    const updated = files.filter(f => f.id !== fileId)
    saveFiles(updated)
    useToastStore.getState().toast('File removed from list.', 'info')
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return files
    const q = search.toLowerCase()
    return files.filter(f =>
      f.originalName.toLowerCase().includes(q)
    )
  }, [files, search])

  // Keyboard shortcuts for zoom
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return
    if (e.key === '-' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      setZoomLevel(z => Math.max(50, z - 10))
    }
    if (e.key === '=' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      setZoomLevel(z => Math.min(200, z + 10))
    }
    if (e.key === '0' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      setZoomLevel(100)
    }
  }, [])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Computed item size based on zoom
  const scaleFactor = zoomLevel / 100

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5 flex-shrink-0">
        <span className="material-symbols-outlined text-[22px] text-primary">folder</span>
        <h2 className="text-lg font-bold text-on-surface">Files</h2>
        <span className="text-[11px] text-on-surface-variant/60">{files.length} file{files.length !== 1 ? 's' : ''}</span>

        {/* Zoom controls */}
        <div className="flex items-center gap-0.5 ml-2">
          <Tooltip label="List view">
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-primary/15 text-primary' : 'text-on-surface-variant hover:bg-on-surface/10'}`}
            >
              <span className="material-symbols-outlined text-[14px]">view_list</span>
            </button>
          </Tooltip>
          <Tooltip label="Grid view">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-primary/15 text-primary' : 'text-on-surface-variant hover:bg-on-surface/10'}`}
            >
              <span className="material-symbols-outlined text-[14px]">grid_view</span>
            </button>
          </Tooltip>
          <div className="w-px h-4 bg-outline/10 mx-1" />
          <Tooltip label="Zoom out (Ctrl+-)">
            <button
              onClick={() => setZoomLevel(z => Math.max(50, z - 10))}
              disabled={zoomLevel <= 50}
              className="p-1 rounded-lg text-on-surface-variant hover:text-primary hover:bg-primary/10 transition-colors disabled:opacity-30"
            >
              <span className="material-symbols-outlined text-[14px]">zoom_out</span>
            </button>
          </Tooltip>
          <span className="text-[10px] text-on-surface-variant/60 min-w-[30px] text-center tabular-nums select-none">{zoomLevel}%</span>
          <Tooltip label="Zoom in (Ctrl+=)">
            <button
              onClick={() => setZoomLevel(z => Math.min(200, z + 10))}
              disabled={zoomLevel >= 200}
              className="p-1 rounded-lg text-on-surface-variant hover:text-primary hover:bg-primary/10 transition-colors disabled:opacity-30"
            >
              <span className="material-symbols-outlined text-[14px]">zoom_in</span>
            </button>
          </Tooltip>
          <input
            type="range"
            min={50}
            max={200}
            value={zoomLevel}
            onChange={e => setZoomLevel(Number(e.target.value))}
            className="w-16 md:w-20 h-1 accent-primary cursor-pointer ml-1"
            title="Zoom level"
            aria-label="Zoom level"
          />
          <div className="w-px h-4 bg-outline/10 ml-2 mr-1" />
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <span className="material-symbols-outlined text-[14px] absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">search</span>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search files..."
              className="w-36 md:w-48 bg-surface/50 border border-outline/20 focus:border-primary/50 rounded-lg pl-8 pr-3 py-1.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant/40"
            />
          </div>

          <button
            onClick={handleAddFiles}
            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-medium hover:opacity-90 transition-all shadow-sm flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[14px]">add</span>
            Add Files
          </button>
        </div>
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto min-h-0 pr-1">
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-on-surface-variant">
            <div className="w-16 h-16 rounded-2xl bg-surface/50 border border-outline/10 flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-[32px] opacity-40">folder_open</span>
            </div>
            {search ? (
              <p className="text-sm opacity-60">No results for "{search}"</p>
            ) : (
              <>
                <p className="text-sm font-medium opacity-60 mb-1">No files yet</p>
                <p className="text-xs opacity-40">Add files from your system to get started</p>
              </>
            )}
          </div>
        ) : (
          <>
            {viewMode === 'list' ? (
              /* ── List view (zoom via computed sizes) ── */
              <div className="flex flex-col" style={{ gap: `${4 * scaleFactor}px` }}>
                {filtered.map(file => (
                  <div
                    key={file.id}
                    className="flex items-center rounded-xl border border-outline/5 bg-surface/20 hover:bg-surface/40 hover:border-outline/15 transition-all duration-150 group cursor-pointer"
                    style={{ padding: `${12 * scaleFactor}px ${16 * scaleFactor}px`, gap: `${12 * scaleFactor}px` }}
                    onMouseEnter={() => setHoveredId(file.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onDoubleClick={() => handleOpenFile(file)}
                  >
                    {/* File icon */}
                    <div className="rounded-xl bg-primary/10 flex items-center justify-center shrink-0"
                      style={{ width: `${40 * scaleFactor}px`, height: `${40 * scaleFactor}px` }}
                    >
                      <span className="material-symbols-outlined text-primary" style={{ fontSize: `${22 * scaleFactor}px` }}>
                        {getFileIcon(file.originalName)}
                      </span>
                    </div>

                    {/* File info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-on-surface truncate" style={{ fontSize: `${14 * scaleFactor}px` }}>{file.originalName}</p>
                      <p className="text-on-surface-variant/60" style={{ fontSize: `${11 * scaleFactor}px`, marginTop: `${2 * scaleFactor}px` }}>
                        {formatSize(file.size)} · {timeAgo(file.addedAt)}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className={`flex items-center transition-all duration-150 ${hoveredId === file.id ? 'opacity-100' : 'opacity-0'}`} style={{ gap: `${4 * scaleFactor}px` }}>
                      <Tooltip label="Open file">
                        <button
                          onClick={() => handleOpenFile(file)}
                          className="rounded-lg hover:bg-primary/10 text-on-surface-variant hover:text-primary transition-colors"
                          style={{ padding: `${6 * scaleFactor}px` }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: `${16 * scaleFactor}px` }}>open_in_new</span>
                        </button>
                      </Tooltip>
                      <Tooltip label="Remove from list">
                        <button
                          onClick={() => handleDeleteFile(file.id)}
                          className="rounded-lg hover:bg-red-500/15 text-on-surface-variant hover:text-red-400 transition-colors"
                          style={{ padding: `${6 * scaleFactor}px` }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: `${16 * scaleFactor}px` }}>delete</span>
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* ── Grid view ── */
              <div className="grid gap-3" style={{
                gridTemplateColumns: `repeat(auto-fill, minmax(${140 * scaleFactor}px, 1fr))`
              }}>
                {filtered.map(file => (
                  <div
                    key={file.id}
                    className="flex flex-col items-center gap-2 p-4 rounded-xl border border-outline/5 bg-surface/20 hover:bg-surface/40 hover:border-outline/15 transition-all duration-150 group cursor-pointer"
                    onMouseEnter={() => setHoveredId(file.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onDoubleClick={() => handleOpenFile(file)}
                  >
                    {/* File icon */}
                    <div className="rounded-xl bg-primary/10 flex items-center justify-center"
                      style={{ width: `${48 * scaleFactor}px`, height: `${48 * scaleFactor}px` }}
                    >
                      <span className="material-symbols-outlined text-primary" style={{ fontSize: `${32 * scaleFactor}px` }}>
                        {getFileIcon(file.originalName)}
                      </span>
                    </div>

                    {/* File name */}
                    <p className="font-medium text-on-surface text-center leading-tight line-clamp-2"
                      style={{ fontSize: `${12 * scaleFactor}px`, maxWidth: `${120 * scaleFactor}px` }}
                    >
                      {file.originalName}
                    </p>
                    <p className="text-on-surface-variant/60" style={{ fontSize: `${10 * scaleFactor}px` }}>
                      {formatSize(file.size)}
                    </p>

                    {/* Actions */}
                    <div className={`flex items-center gap-1 mt-1 transition-all duration-150 ${hoveredId === file.id ? 'opacity-100' : 'opacity-0'}`}>
                      <Tooltip label="Open file">
                        <button
                          onClick={() => handleOpenFile(file)}
                          className="p-1 rounded-lg hover:bg-primary/10 text-on-surface-variant hover:text-primary transition-colors"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: `${14 * scaleFactor}px` }}>open_in_new</span>
                        </button>
                      </Tooltip>
                      <Tooltip label="Remove from list">
                        <button
                          onClick={() => handleDeleteFile(file.id)}
                          className="p-1 rounded-lg hover:bg-red-500/15 text-on-surface-variant hover:text-red-400 transition-colors"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: `${14 * scaleFactor}px` }}>delete</span>
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
