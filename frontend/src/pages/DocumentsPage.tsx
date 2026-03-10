import { useEffect, useState, useRef, useCallback } from 'react'
import axios from 'axios'
import { getUser } from '../auth'

const API       = 'http://localhost:5008/api/documents'
const USERS_API = 'http://localhost:5008/api/users'

// ── Types ──────────────────────────────────────────────────────────────────

interface Doc {
  id: number
  title: string
  fileType?: string
  fileSizeBytes?: number
  uploadedAt: string
  uploadedBy?: string
  clientName?: string
  inboxStatus: string
  forwardedTo?: string
  forwardedBy?: string
  filePath?: string
  folder?: string | null
}

interface User {
  id: number
  username: string
  displayName?: string
}

// ── Helpers ────────────────────────────────────────────────────────────────

const fmtSize = (b?: number | null) =>
  !b ? '—'
  : b < 1024 ? `${b} B`
  : b < 1048576 ? `${(b / 1024).toFixed(0)} KB`
  : `${(b / 1048576).toFixed(1)} MB`

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' })

const relTime = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)  return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7)  return `${d}d ago`
  return fmtDate(iso)
}

const STATUS_BADGE: Record<string, { bg: string; color: string }> = {
  New:       { bg: '#dbeafe', color: '#1e40af' },
  Forwarded: { bg: '#ede9fe', color: '#5b21b6' },
  Archived:  { bg: '#f3f4f6', color: '#6b7280' },
}

// ── Component ──────────────────────────────────────────────────────────────

export default function DocumentsPage() {
  const authUser = getUser()

  const [docs, setDocs]           = useState<Doc[]>([])
  const [users, setUsers]         = useState<User[]>([])
  const [selected, setSelected]   = useState<Doc | null>(null)
  const [search, setSearch]       = useState('')
  const [dragging, setDragging]   = useState(false)
  const [uploading, setUploading] = useState<string[]>([])
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set())
  const [merging, setMerging]     = useState(false)
  const [mergeTitle, setMergeTitle] = useState('')
  const [showMergeModal, setShowMergeModal] = useState(false)

  const [scanFolder, setScanFolder] = useState<string | null>(null)
  const [scanCopied, setScanCopied] = useState(false)
  const [activeFolder, setActiveFolder] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')
  const [newFolderInput, setNewFolderInput] = useState('')
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [draggingDocId, setDraggingDocId] = useState<number | null>(null)
  const [dragOverFolder, setDragOverFolder] = useState<string | null | undefined>(undefined)
  const [localFolders, setLocalFolders] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(`banda_folders_${getUser()?.username}`) ?? '[]') }
    catch { return [] }
  })

  const dragCount = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)

  const loadDocs = useCallback(() => {
    const p = new URLSearchParams()
    if (authUser?.username) p.set('uploadedBy', authUser.username)
    if (authUser?.displayName) p.set('forwardedTo', authUser.displayName)
    if (authUser?.username) p.set('forwardedToUser', authUser.username)
    axios.get<Doc[]>(`${API}?${p.toString()}`).then(r => setDocs(r.data)).catch(() => {})
  }, [authUser?.username, authUser?.displayName])

  useEffect(() => { loadDocs() }, [loadDocs])

  // Fetch scan drop folder path once on mount
  useEffect(() => {
    if (authUser?.username) {
      axios.get<{ path: string }>(`${API}/scan-folder?username=${encodeURIComponent(authUser.username)}`)
        .then(r => setScanFolder(r.data.path))
        .catch(() => {})
    }
  }, [authUser?.username])

  // Lazy-load users only when a file is selected (needed for Forward dropdown)
  useEffect(() => {
    if (selected && users.length === 0) {
      axios.get<User[]>(USERS_API).then(r => setUsers(r.data)).catch(() => {})
    }
  }, [selected])

  // ── Upload ────────────────────────────────────────────────────────────────

  const uploadFiles = async (files: FileList | File[]) => {
    const pdfs = Array.from(files).filter(
      f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    )
    if (!pdfs.length) return
    for (const file of pdfs) {
      setUploading(prev => [...prev, file.name])
      try {
        const fd = new FormData()
        fd.append('file', file)
        const params = authUser?.username ? `?uploadedBy=${encodeURIComponent(authUser.username)}` : ''
        await axios.post(`${API}/upload${params}`, fd)
      } catch (e) {
        console.error('Upload failed:', file.name, e)
      }
      setUploading(prev => prev.filter(n => n !== file.name))
    }
    loadDocs()
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    dragCount.current = 0
    setDragging(false)
    uploadFiles(e.dataTransfer.files)
  }
  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    if (++dragCount.current === 1) setDragging(true)
  }
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    if (--dragCount.current === 0) setDragging(false)
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  const patch = async (doc: Doc, changes: Partial<Doc>) => {
    const r = await axios.put<Doc>(`${API}/${doc.id}`, { ...doc, ...changes })
    setDocs(prev => prev.map(d => d.id === doc.id ? r.data : d))
    if (selected?.id === doc.id) setSelected(r.data)
  }

  const removeDoc = async (doc: Doc) => {
    if (!confirm(`Delete "${doc.title}.pdf"?\nThis cannot be undone.`)) return
    await axios.delete(`${API}/${doc.id}`)
    setDocs(prev => prev.filter(d => d.id !== doc.id))
    if (selected?.id === doc.id) setSelected(null)
  }

  const toggleCheck = (id: number) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const mergePdfs = async () => {
    if (!mergeTitle.trim()) return
    setMerging(true)
    try {
      await axios.post(`${API}/merge`, {
        ids: Array.from(checkedIds),
        title: mergeTitle.trim(),
        uploadedBy: authUser?.username ?? null,
      })
      setCheckedIds(new Set())
      setMergeTitle('')
      setShowMergeModal(false)
      loadDocs()
    } catch {
      alert('Merge failed. Please try again.')
    } finally {
      setMerging(false)
    }
  }

  // ── Folder helpers ────────────────────────────────────────────────────────
  const saveLocalFolders = (folders: string[]) => {
    setLocalFolders(folders)
    localStorage.setItem(`banda_folders_${authUser?.username}`, JSON.stringify(folders))
  }

  const addFolder = (name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    const next = Array.from(new Set([...localFolders, trimmed])).sort()
    saveLocalFolders(next)
    setActiveFolder(trimmed)
  }

  // ── Derived ───────────────────────────────────────────────────────────────
  const derivedFolders = Array.from(
    new Set(docs.map(d => d.folder).filter((f): f is string => !!f))
  ).sort()
  const allFolders = Array.from(new Set([...localFolders, ...derivedFolders])).sort()
  const unfiledCount = docs.filter(d => !d.folder).length

  // Drop a dragged file onto a folder
  const dropOnFolder = async (targetFolder: string | null) => {
    if (draggingDocId === null) return
    const doc = docs.find(d => d.id === draggingDocId)
    if (!doc || doc.folder === targetFolder) return
    await patch(doc, { folder: targetFolder })
  }

  const filtered = docs
    .filter(d => !search || d.title.toLowerCase().includes(search.toLowerCase()))
    .filter(d => {
      if (activeFolder === null) return true
      if (activeFolder === '__unfiled__') return !d.folder
      return d.folder === activeFolder
    })
    .sort((a, b) =>
      sortDir === 'desc'
        ? new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
        : new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()
    )

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 48px)', overflow: 'hidden', position: 'relative' }}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={e => e.preventDefault()}
      onDrop={onDrop}
    >

      {/* ══ Drag overlay ══════════════════════════════════════════════════ */}
      {dragging && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 200,
          background: 'rgba(37,99,235,0.08)',
          border: '3px dashed #2563eb', boxSizing: 'border-box',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none',
        }}>
          <div style={{ textAlign: 'center', color: '#2563eb' }}>
            <div style={{ fontSize: '4rem', lineHeight: 1 }}>📥</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: '0.6rem' }}>Drop PDF files to add to Inbox</div>
          </div>
        </div>
      )}

      {/* ══ Header ════════════════════════════════════════════════════════ */}
      <div style={{
        background: '#fff', borderBottom: '1px solid #e5e7eb',
        padding: '0.65rem 1.25rem', display: 'flex', alignItems: 'center',
        gap: '0.75rem', flexShrink: 0,
      }}>
        <span style={{ fontSize: '1.3rem' }}>📥</span>
        <div style={{ flex: 1 }}>
          <span style={{ fontWeight: 800, fontSize: '1rem', color: '#111827' }}>Inbox</span>
          <span style={{ marginLeft: '0.6rem', fontSize: '0.75rem', color: '#9ca3af' }}>
            {docs.length} file{docs.length !== 1 ? 's' : ''} &nbsp;·&nbsp; drag &amp; drop PDF files anywhere
          </span>
        </div>
        <input
          placeholder="🔍  Search files…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ width: 180, fontSize: '0.82rem' }}
        />
        <input
          type="file" accept=".pdf,application/pdf" multiple
          ref={fileInput} style={{ display: 'none' }}
          onChange={e => { if (e.target.files) uploadFiles(e.target.files); e.target.value = '' }}
        />
        <button className="btn-primary" style={{ whiteSpace: 'nowrap' }}
          onClick={() => fileInput.current?.click()}>
          ⬆️ Upload PDF
        </button>
      </div>

      {/* ══ Scan drop folder banner ══════════════════════════════════════ */}
      {scanFolder && (
        <div style={{
          background: '#f0fdf4', borderBottom: '1px solid #bbf7d0',
          padding: '0.35rem 1.25rem', display: 'flex', alignItems: 'center',
          gap: '0.55rem', flexShrink: 0, flexWrap: 'wrap',
        }}>
          <span style={{ fontSize: '0.75rem' }}>📠</span>
          <span style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 600 }}>Scan-to-Inbox folder:</span>
          <code style={{
            fontSize: '0.72rem', color: '#14532d',
            background: '#dcfce7', padding: '1px 8px', borderRadius: 4,
            fontFamily: 'Consolas, monospace', wordBreak: 'break-all',
          }}>{scanFolder}</code>
          <button
            onClick={() => {
              navigator.clipboard.writeText(scanFolder).then(() => {
                setScanCopied(true)
                setTimeout(() => setScanCopied(false), 2000)
              })
            }}
            style={{
              fontSize: '0.7rem', padding: '1px 8px', cursor: 'pointer',
              background: scanCopied ? '#16a34a' : '#fff',
              color: scanCopied ? '#fff' : '#16a34a',
              border: '1px solid #86efac', borderRadius: 5,
              transition: 'all 0.2s',
            }}
          >{scanCopied ? '✓ Copied' : '📋 Copy'}</button>
          <span style={{ fontSize: '0.7rem', color: '#6b7280' }}>— configure your MFP/scanner to drop PDFs here</span>
        </div>
      )}

      {/* ══ Upload progress banner ════════════════════════════════════════ */}
      {uploading.length > 0 && (
        <div style={{
          background: '#eff6ff', borderBottom: '1px solid #bfdbfe',
          padding: '0.4rem 1.25rem', display: 'flex', gap: '1rem',
          flexWrap: 'wrap', flexShrink: 0,
        }}>
          {uploading.map(name => (
            <span key={name} style={{ fontSize: '0.78rem', color: '#1e40af' }}>
              ⏳ Uploading <strong>{name}</strong>…
            </span>
          ))}
        </div>
      )}

      {/* ══ Content ═══════════════════════════════════════════════════════ */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* ── Folder sidebar ──────────────────────────────────────────── */}
        <div style={{
          width: 155, flexShrink: 0, borderRight: '1px solid #e5e7eb',
          display: 'flex', flexDirection: 'column', background: '#f8fafc',
        }}>
          <div style={{
            padding: '0.4rem 0.75rem', borderBottom: '1px solid #e5e7eb',
            fontSize: '0.68rem', fontWeight: 700, color: '#9ca3af',
            textTransform: 'uppercase', letterSpacing: '0.06em', background: '#f3f4f6',
          }}>Folders</div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {([
              { key: null as string | null, label: 'All Files', icon: '📁',
                count: docs.filter(d => !search || d.title.toLowerCase().includes(search.toLowerCase())).length },
              ...allFolders.map(f => ({ key: f, label: f, icon: '📂',
                count: docs.filter(d => d.folder === f && (!search || d.title.toLowerCase().includes(search.toLowerCase()))).length })),
              ...(allFolders.length > 0
                ? [{ key: '__unfiled__' as string | null, label: 'Unfiled', icon: '📄', count: unfiledCount }]
                : []),
            ] as { key: string | null; label: string; icon: string; count: number }[]).map(item => {
              // Only real named folders + Unfiled accept drops; 'All Files' does not
              const isDropTarget = item.key !== null
              const isDragOver = dragOverFolder === item.key
              return (
              <div
                key={item.key ?? '__all__'}
                onClick={() => setActiveFolder(item.key)}
                onDragOver={e => { if (!isDropTarget || draggingDocId === null) return; e.preventDefault(); setDragOverFolder(item.key) }}
                onDragLeave={() => setDragOverFolder(undefined)}
                onDrop={e => { e.preventDefault(); setDragOverFolder(undefined); dropOnFolder(item.key === '__unfiled__' ? null : item.key) }}
                style={{
                  padding: '0.42rem 0.75rem', borderBottom: '1px solid #f0f0f0',
                  borderLeft: `3px solid ${isDragOver ? '#f59e0b' : activeFolder === item.key ? '#2563eb' : 'transparent'}`,
                  background: isDragOver ? '#fef3c7' : activeFolder === item.key ? '#eff6ff' : 'transparent',
                  cursor: 'pointer', userSelect: 'none',
                  display: 'flex', alignItems: 'center', gap: '0.3rem',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => { if (activeFolder !== item.key && !isDragOver) (e.currentTarget as HTMLDivElement).style.background = '#f9fafb' }}
                onMouseLeave={e => { if (activeFolder !== item.key && !isDragOver) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
              >
                <span style={{ fontSize: '0.85rem', lineHeight: 1 }}>{isDragOver ? '📂' : item.icon}</span>
                <span style={{ fontSize: '0.77rem', color: '#374151', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
                <span style={{ fontSize: '0.67rem', color: '#9ca3af', flexShrink: 0 }}>{item.count}</span>
              </div>
              )
            })}
          </div>
          <div style={{ borderTop: '1px solid #e5e7eb', padding: '0.35rem 0.6rem' }}>
            {showNewFolder ? (
              <form onSubmit={e => { e.preventDefault(); addFolder(newFolderInput); setNewFolderInput(''); setShowNewFolder(false) }}>
                <input
                  autoFocus value={newFolderInput}
                  onChange={e => setNewFolderInput(e.target.value)}
                  onBlur={() => { if (!newFolderInput.trim()) setShowNewFolder(false) }}
                  onKeyDown={e => { if (e.key === 'Escape') { setShowNewFolder(false); setNewFolderInput('') } }}
                  placeholder="Folder name…"
                  style={{ width: '100%', fontSize: '0.74rem', padding: '2px 5px', boxSizing: 'border-box' }}
                />
              </form>
            ) : (
              <button
                onClick={() => setShowNewFolder(true)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', width: '100%',
                  textAlign: 'left', fontSize: '0.74rem', color: '#6b7280', padding: '1px 3px' }}
              >＋ New Folder</button>
            )}
          </div>
        </div>

        {/* ── File explorer panel ─────────────────────────────────────── */}
        <div style={{
          width: 290, flexShrink: 0, borderRight: '1px solid #e5e7eb',
          display: 'flex', flexDirection: 'column', background: '#fafafa',
        }}>

          {/* Column header */}
          <div style={{
            padding: '0.45rem 0.85rem', borderBottom: '1px solid #e5e7eb',
            fontSize: '0.7rem', fontWeight: 700, color: '#9ca3af',
            textTransform: 'uppercase', letterSpacing: '0.06em', background: '#f3f4f6',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem',
          }}>
            {checkedIds.size >= 2 ? (
              <>
                <span style={{ color: '#92400e' }}>{checkedIds.size} selected</span>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button
                    style={{ fontSize: '0.68rem', padding: '2px 8px', background: '#d97706', color: '#fff', border: 'none', borderRadius: 5, cursor: 'pointer', fontWeight: 700 }}
                    onClick={() => {
                      const names = docs.filter(d => checkedIds.has(d.id)).map(d => d.title).join(' + ')
                      setMergeTitle(names.length > 60 ? names.slice(0, 57) + '...' : names)
                      setShowMergeModal(true)
                    }}
                  >🔗 Combine</button>
                  <button
                    style={{ fontSize: '0.68rem', padding: '2px 6px', background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
                    onClick={() => setCheckedIds(new Set())}
                  >✕</button>
                </div>
              </>
            ) : (
              <>
                <span>Name</span>
                <button
                  onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: '0.66rem', color: '#6b7280', fontWeight: 700, padding: '0 2px' }}
                  title="Sort by date received"
                >{sortDir === 'desc' ? '↓ Newest' : '↑ Oldest'}</button>
                <span>Size</span>
              </>
            )}
          </div>

          {filtered.length === 0 ? (
            <div style={{
              flex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              color: '#9ca3af', padding: '2rem', textAlign: 'center',
            }}>
              <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>📂</div>
              <div style={{ fontWeight: 600, color: '#374151', fontSize: '0.9rem' }}>
                {search ? 'No files match' : 'Inbox is empty'}
              </div>
              <div style={{ fontSize: '0.77rem', marginTop: 4, lineHeight: 1.6 }}>
                {search
                  ? 'Try a different search term'
                  : <>Drag PDF files onto this window<br />or click <strong>Upload PDF</strong></>
                }
              </div>
            </div>
          ) : (
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {filtered.map(doc => {
                const isActive = selected?.id === doc.id
                const isChecked = checkedIds.has(doc.id)
                const st = STATUS_BADGE[doc.inboxStatus] ?? STATUS_BADGE.New
                return (
                  <div
                    key={doc.id}
                    draggable
                    onDragStart={e => { setDraggingDocId(doc.id); e.dataTransfer.effectAllowed = 'move' }}
                    onDragEnd={() => setDraggingDocId(null)}
                    onClick={() => { setSelected(doc); toggleCheck(doc.id) }}
                    style={{
                      padding: '0.6rem 0.85rem', borderBottom: '1px solid #f0f0f0',
                      borderLeft: `3px solid ${isChecked ? '#d97706' : isActive ? '#2563eb' : 'transparent'}`,
                      background: isChecked ? '#fffbeb' : isActive ? '#eff6ff' : '#fff',
                      cursor: 'grab', userSelect: 'none',
                      display: 'flex', gap: '0.5rem', alignItems: 'flex-start',
                      opacity: draggingDocId === doc.id ? 0.45 : 1,
                    }}
                    onMouseEnter={e => { if (!isActive && !isChecked) (e.currentTarget as HTMLDivElement).style.background = '#f9fafb' }}
                    onMouseLeave={e => { if (!isActive && !isChecked) (e.currentTarget as HTMLDivElement).style.background = '#fff' }}
                  >
                    <span style={{ fontSize: '1.3rem', lineHeight: 1, marginTop: 2, flexShrink: 0 }}>📄</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontWeight: 600, fontSize: '0.82rem', color: '#111827',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {doc.title}<span style={{ color: '#9ca3af', fontWeight: 400 }}>.pdf</span>
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 2 }}>
                        {relTime(doc.uploadedAt)}
                      </div>
                      {doc.inboxStatus !== 'New' && (
                        <span style={{
                          marginTop: 3, display: 'inline-block',
                          padding: '1px 6px', borderRadius: 99, fontSize: '0.64rem', fontWeight: 700,
                          background: st.bg, color: st.color,
                        }}>
                          {doc.inboxStatus === 'Forwarded'
                            ? doc.uploadedBy === authUser?.username || doc.forwardedBy === (authUser?.displayName ?? authUser?.username)
                              ? `↗ to ${doc.forwardedTo ?? 'someone'}`
                              : `↙ from ${doc.forwardedBy ?? doc.uploadedBy ?? '?'}`
                            : doc.inboxStatus}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#9ca3af', flexShrink: 0, marginTop: 3 }}>
                      {fmtSize(doc.fileSizeBytes)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* ── PDF preview area ────────────────────────────────────────── */}
        {selected ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

            {/* Toolbar */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.5rem 1rem', background: '#f9fafb',
              borderBottom: '1px solid #e5e7eb', flexShrink: 0, flexWrap: 'wrap',
            }}>
              <span style={{ fontSize: '1rem' }}>📄</span>
              <span style={{
                fontWeight: 700, fontSize: '0.85rem', color: '#111827',
                flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                minWidth: 0,
              }}>
                {selected.title}.pdf
              </span>
              <span style={{ fontSize: '0.72rem', color: '#9ca3af', whiteSpace: 'nowrap' }}>
                {fmtSize(selected.fileSizeBytes)}
              </span>
              <span style={{ color: '#e5e7eb' }}>|</span>
              <span style={{ fontSize: '0.72rem', color: '#9ca3af', whiteSpace: 'nowrap' }}>
                {fmtDate(selected.uploadedAt)}
              </span>
              <span style={{ color: '#e5e7eb' }}>|</span>

              {/* Origin / forwarded-from indicator */}
              {(() => {
                const senderName = selected.forwardedBy ?? selected.uploadedBy
                const isReceived = selected.inboxStatus === 'Forwarded' &&
                  selected.forwardedBy !== (authUser?.displayName ?? authUser?.username) &&
                  selected.uploadedBy !== authUser?.username &&
                  senderName
                return isReceived ? (
                  <>
                    <span style={{
                      fontSize: '0.72rem', color: '#5b21b6', fontWeight: 600, whiteSpace: 'nowrap',
                      background: '#ede9fe', padding: '1px 8px', borderRadius: 99,
                    }}>
                      ↙ from {senderName}
                    </span>
                    <span style={{ color: '#e5e7eb' }}>|</span>
                  </>
                ) : null
              })()}

              {/* Forward */}
              <select
                value=""
                onChange={e => {
                  if (e.target.value) {
                    patch(selected, {
                      forwardedTo: e.target.value,
                      forwardedBy: authUser?.displayName ?? authUser?.username,
                      inboxStatus: 'Forwarded',
                    })
                    e.currentTarget.value = ''
                  }
                }}
                style={{ fontSize: '0.78rem', padding: '0.22rem 0.4rem', maxWidth: 160 }}
                title="Forward to a co-worker"
              >
                <option value="" disabled>↗️ Forward to…</option>
                {users.map(u => (
                  <option key={u.id} value={u.displayName ?? u.username}>
                    {u.displayName ?? u.username}
                  </option>
                ))}
              </select>

              {/* Folder assignment */}
              <select
                value={selected.folder ?? ''}
                onChange={e => patch(selected, { folder: e.target.value || null })}
                style={{ fontSize: '0.78rem', padding: '0.22rem 0.4rem', maxWidth: 140 }}
                title="Move to folder"
              >
                <option value="">📁 No folder</option>
                {allFolders.map(f => <option key={f} value={f}>📂 {f}</option>)}
              </select>

              {/* Print — opens in new tab so browser PDF controls handle printing */}
              <button
                className="btn-sm"
                onClick={() => window.open(`${API}/${selected.id}/file`, '_blank')}
                title="Open PDF in new tab to print"
              >🖨️ Print</button>

              {/* Archive / Restore */}
              {selected.inboxStatus !== 'Archived' ? (
                <button
                  className="btn-sm"
                  style={{ color: '#6b7280' }}
                  onClick={() => patch(selected, { inboxStatus: 'Archived' })}
                >📦 Archive</button>
              ) : (
                <button
                  className="btn-sm"
                  style={{ background: '#dbeafe', color: '#1e40af', border: '1px solid #93c5fd' }}
                  onClick={() => patch(selected, { inboxStatus: 'New' })}
                >↩ Restore</button>
              )}

              {/* Delete */}
              <button className="btn-sm btn-danger" onClick={() => removeDoc(selected)}>
                🗑️ Delete
              </button>

              {/* Close */}
              <button
                onClick={() => setSelected(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', fontSize: '1rem', padding: '0 2px', marginLeft: 2 }}
              >✕</button>
            </div>

            {/* PDF viewer */}
            {selected.filePath ? (
              <iframe
                key={selected.id}
                src={`${API}/${selected.id}/file`}
                style={{ flex: 1, border: 'none', width: '100%' }}
                title={selected.title}
              />
            ) : (
              <div style={{
                flex: 1, display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', color: '#9ca3af',
              }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📄</div>
                <div style={{ fontWeight: 600, color: '#374151' }}>No file attached</div>
                <div style={{ fontSize: '0.8rem', marginTop: 4 }}>
                  This record has no PDF file stored
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Empty state — drop hint */
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            color: '#9ca3af', background: '#fafafa', gap: '0.5rem',
          }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>📂</div>
            <div style={{ fontWeight: 600, fontSize: '1rem', color: '#374151' }}>
              Select a PDF to preview
            </div>
            <div style={{ fontSize: '0.82rem' }}>
              or drag &amp; drop PDF files anywhere on this page to add them
            </div>
          </div>
        )}
      </div>

      {/* ══ Merge title modal ═════════════════════════════════════════════ */}
      {showMergeModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 400,
          background: 'rgba(0,0,0,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            background: '#fff', borderRadius: 12, padding: '1.75rem',
            width: '100%', maxWidth: 420, boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
          }}>
            <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.05rem' }}>🔗 Merge PDFs</h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.8rem', color: '#6b7280' }}>
              Merging {checkedIds.size} files. Enter a name for the merged PDF:
            </p>
            <div style={{ marginBottom: '0.5rem', fontSize: '0.75rem', color: '#6b7280' }}>
              {docs.filter(d => checkedIds.has(d.id)).map((d, i) => (
                <span key={d.id}>{i > 0 && <span style={{ color: '#d97706', margin: '0 4px' }}>+</span>}{d.title}.pdf</span>
              ))}
            </div>
            <input
              value={mergeTitle}
              onChange={e => setMergeTitle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && mergePdfs()}
              placeholder="Merged document title"
              style={{ width: '100%', marginBottom: '1rem', boxSizing: 'border-box' }}
              autoFocus
            />
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button className="btn-sm" onClick={() => setShowMergeModal(false)} disabled={merging}>Cancel</button>
              <button
                className="btn-primary"
                style={{ fontSize: '0.85rem' }}
                onClick={mergePdfs}
                disabled={!mergeTitle.trim() || merging}
              >
                {merging ? 'Merging…' : '🔗 Merge & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
