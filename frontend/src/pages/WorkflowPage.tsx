import { useEffect, useState, useMemo } from 'react'
import axios from 'axios'
import { getUser } from '../auth'

const API        = 'http://localhost:5008/api/workflow'
const USERS_API  = 'http://localhost:5008/api/users'
const STAGES_API = 'http://localhost:5008/api/stages'

// ─── Types ────────────────────────────────────────────────────────────────────

type BinderType = 'WorkingPapers' | 'TaxReturn' | 'Audit' | 'Compilation' | 'Other'

interface WorkflowStage {
  id: number
  name: string
  order: number
  color: string
  textColor: string
}

interface Binder {
  id: number
  title: string
  type: BinderType
  status: string
  clientName?: string
  period?: string
  notes?: string
  dueDate: string
  assignedToId?: number
  assignedToName?: string
  createdAt: string
  updatedAt: string
  caseWareFilePath?: string
  caseWareClientCode?: string
  caseWareEngagementId?: string
  caseWareLastSyncAt?: string
}

interface BinderHistoryEntry {
  id: number
  fromStatus: string
  toStatus: string
  assignedToId?: number
  assignedToName?: string
  actionNote?: string
  changedBy?: string
  changedAt: string
}

interface BinderDetail extends Binder {
  history: BinderHistoryEntry[]
}

interface StaffUser { id: number; username: string; displayName?: string }

// ─── Constants ────────────────────────────────────────────────────────────────

const BINDER_TYPES: BinderType[] = ['WorkingPapers', 'TaxReturn', 'Audit', 'Compilation', 'Other']

const TYPE_LABELS: Record<BinderType, string> = {
  WorkingPapers: 'Working Papers',
  TaxReturn:     'Tax Return',
  Audit:         'Audit',
  Compilation:   'Compilation',
  Other:         'Other',
}

const emptyForm = {
  title: '', type: 'WorkingPapers' as BinderType,
  clientName: '', period: '', notes: '',
  dueDate: new Date().toISOString().slice(0, 10),
  assignedToId: '',
  caseWareFilePath: '', caseWareClientCode: '', caseWareEngagementId: '',
}

const FALLBACK_STYLE = { bg: '#f3f4f6', color: '#374151' }

// ─── Component ────────────────────────────────────────────────────────────────

export default function WorkflowPage() {
  const authUser = getUser()
  const isAdmin  = authUser?.role === 'Admin'
  const isPartner = authUser?.role === 'Partner'
  const isMember = authUser?.role === 'Member'
  const [binders,     setBinders]     = useState<Binder[]>([])
  const [staff,       setStaff]       = useState<StaffUser[]>([])
  const [stages,      setStages]      = useState<WorkflowStage[]>([])
  const [showForm,    setShowForm]    = useState(false)
  const [editingId,   setEditingId]   = useState<number | null>(null)
  const [form,        setForm]        = useState(emptyForm)
  const [saveError,   setSaveError]   = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('All')
  const [detailBinder, setDetailBinder] = useState<BinderDetail | null>(null)
  const [showRoute,   setShowRoute]   = useState<Binder | null>(null)
  const [routeForm,   setRouteForm]   = useState({ status: '', assignedToId: '', note: '' })

  // ── Stage helpers ──────────────────────────────────────────────────────────────────
  const sortedStages = useMemo(() => [...stages].sort((a, b) => a.order - b.order), [stages])
  const stageMap     = useMemo(() => {
    const m: Record<string, WorkflowStage> = {}
    stages.forEach(s => { m[s.name] = s })
    return m
  }, [stages])
  const stageStyle = (name: string) => {
    const s = stageMap[name]
    return s ? { bg: s.color, color: s.textColor } : FALLBACK_STYLE
  }
  const nextStage = (current: string): string | null => {
    const idx = sortedStages.findIndex(s => s.name === current)
    if (idx === -1 || idx >= sortedStages.length - 1) return null
    return sortedStages[idx + 1].name
  }

  const applyBinderData = (data: Binder[]) =>
    setBinders(isMember ? data.filter(x => x.assignedToId === authUser?.id) : data)

  const reloadBinders = async () => {
    const res = await axios.get<Binder[]>(API).catch(() => ({ data: [] as Binder[] }))
    applyBinderData(res.data)
  }

  const load = async () => {
    const [b, u, s] = await Promise.all([
      axios.get<Binder[]>(API).catch(() => ({ data: [] as Binder[] })),
      axios.get<StaffUser[]>(USERS_API).catch(() => ({ data: [] as StaffUser[] })),
      axios.get<WorkflowStage[]>(STAGES_API).catch(() => ({ data: [] as WorkflowStage[] })),
    ])
    applyBinderData(b.data)
    setStaff(u.data)
    setStages(s.data)
  }

  useEffect(() => { load() }, [])

  const staffName = (u: StaffUser) => u.displayName || u.username

  const openNew = () => {
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
    setShowForm(true)
  }

  const openEdit = (b: Binder) => {
    setEditingId(b.id)
    setForm({
      title: b.title, type: b.type,
      clientName: b.clientName ?? '', period: b.period ?? '',
      notes: b.notes ?? '', dueDate: b.dueDate.slice(0, 10),
      assignedToId: b.assignedToId?.toString() ?? '',
      caseWareFilePath:     b.caseWareFilePath     ?? '',
      caseWareClientCode:   b.caseWareClientCode   ?? '',
      caseWareEngagementId: b.caseWareEngagementId ?? '',
    })
    setSaveError('')
    setShowForm(true)
  }

  const save = async () => {
    if (!form.title.trim()) { setSaveError('Title is required'); return }
    if (!form.dueDate)      { setSaveError('Due date is required'); return }
    setSaveError('')
    try {
      const payload = {
        title:       form.title.trim(),
        type:        form.type,
        clientName:  form.clientName || null,
        period:      form.period || null,
        notes:       form.notes || null,
        dueDate:     new Date(form.dueDate).toISOString(),
        assignedToId: form.assignedToId ? parseInt(form.assignedToId) : null,
        caseWareFilePath:     form.caseWareFilePath     || null,
        caseWareClientCode:   form.caseWareClientCode   || null,
        caseWareEngagementId: form.caseWareEngagementId || null,
      }
      if (editingId) {
        await axios.put(`${API}/${editingId}`, payload)
      } else {
        await axios.post(API, payload)
      }
      setShowForm(false)
      reloadBinders()
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) setSaveError(err.response?.data?.message ?? 'Failed to save')
      else setSaveError('Failed to save')
    }
  }

  const remove = async (id: number) => {
    if (!confirm('Delete this binder?')) return
    await axios.delete(`${API}/${id}`)
    reloadBinders()
  }

  const openDetail = async (id: number) => {
    const res = await axios.get<BinderDetail>(`${API}/${id}`)
    setDetailBinder(res.data)
  }

  const openRoute = (b: Binder) => {
    setShowRoute(b)
    setRouteForm({
      status:      b.status,
      assignedToId: b.assignedToId?.toString() ?? '',
      note:        '',
    })
  }

  const submitRoute = async () => {
    if (!showRoute) return
    await axios.post(`${API}/${showRoute.id}/route`, {
      status:      routeForm.status || null,
      assignedToId: routeForm.assignedToId === ''  ? null
                  : routeForm.assignedToId === '0' ? 0
                  : parseInt(routeForm.assignedToId),
      note:        routeForm.note || null,
    })
    setShowRoute(null)
    reloadBinders()
  }

  const advanceStatus = async (b: Binder) => {
    const next = nextStage(b.status)
    if (!next) return
    await axios.post(`${API}/${b.id}/route`, { status: next, assignedToId: null, note: `Advanced to ${next}` })
    reloadBinders()
  }

  const filtered = filterStatus === 'All'
    ? binders
    : binders.filter(b => b.status === filterStatus)

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div>
      {/* ── Header ── */}
      <div className="toolbar">
        <div>
          <h1>Workflow</h1>
          <p className="page-subtitle">Assign, track, and route binders through review stages</p>
        </div>
        {!isMember && <button className="btn-primary" onClick={openNew}>+ New Binder</button>}
      </div>

      {/* ── Status filter pills ── */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {(['All', ...sortedStages.map(s => s.name)]).map(s => {
          const st = s !== 'All' ? stageStyle(s) : null
          return (
            <button key={s} onClick={() => setFilterStatus(s)}
              style={{
                padding: '4px 12px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 600,
                background: filterStatus === s
                  ? (s === 'All' ? 'var(--accent)' : st!.bg)
                  : '#f3f4f6',
                color: filterStatus === s
                  ? (s === 'All' ? '#fff' : st!.color)
                  : '#6b7280',
                border: filterStatus === s ? '1.5px solid currentColor' : '1.5px solid transparent',
                cursor: 'pointer',
              }}>
              {s}
              {s !== 'All' && (
                <span style={{ marginLeft: 5, fontWeight: 800 }}>
                  {binders.filter(b => b.status === s).length}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* ── Binders table ── */}
      {filtered.length === 0 && (
        isMember && binders.length === 0
          ? <p className="empty">No binders are currently assigned to you. Contact your manager to have work assigned.</p>
          : <p className="empty">No binders{filterStatus !== 'All' ? ` in ${filterStatus}` : ''} yet.</p>
      )}

      {filtered.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Binder</th>
                <th>Type</th>
                <th>Client / Period</th>
                <th>Assigned To</th>
                <th>Status</th>
                <th>Due</th>
                <th>CaseWare</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(b => {
                const isOverdue = new Date(b.dueDate) < new Date() && b.status !== 'Complete'
                const next = nextStage(b.status)
                const st = stageStyle(b.status)
                return (
                  <tr key={b.id}>
                    <td>
                      <span
                        style={{ fontWeight: 600, cursor: 'pointer', color: 'var(--accent)' }}
                        onClick={() => openDetail(b.id)}>
                        {b.title}
                      </span>
                    </td>
                    <td className="text-muted">{TYPE_LABELS[b.type]}</td>
                    <td>
                      {b.clientName && <div style={{ fontWeight: 500, fontSize: '0.85rem' }}>{b.clientName}</div>}
                      {b.period     && <div className="text-muted" style={{ fontSize: '0.75rem' }}>{b.period}</div>}
                      {!b.clientName && !b.period && <span className="text-muted">—</span>}
                    </td>
                    <td>
                      {b.assignedToName
                        ? <div className="user-cell" style={{ gap: '0.4rem' }}>
                            <div className="avatar" style={{ width: 28, height: 28, fontSize: '0.75rem' }}>
                              {b.assignedToName.charAt(0).toUpperCase()}
                            </div>
                            <span style={{ fontSize: '0.83rem' }}>{b.assignedToName}</span>
                          </div>
                        : <span className="text-muted">Unassigned</span>}
                    </td>
                    <td>
                      <span className="badge" style={{ background: st.bg, color: st.color }}>{b.status}</span>
                    </td>
                    <td style={{ color: isOverdue ? '#dc2626' : undefined, fontWeight: isOverdue ? 600 : undefined, fontSize: '0.83rem' }}>
                      {b.dueDate.slice(0, 10)}{isOverdue ? ' ⚠' : ''}
                    </td>
                    <td>
                      {b.caseWareFilePath ? (
                        <a
                          href={`caseware:open?file=${encodeURIComponent(b.caseWareFilePath)}`}
                          title={b.caseWareFilePath}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem',
                            color: '#0ea5e9', fontWeight: 600, textDecoration: 'none',
                            background: '#e0f2fe', padding: '2px 8px', borderRadius: 99 }}
                        >
                          📂 {b.caseWareClientCode ?? 'Open'}
                        </a>
                      ) : (
                        <span style={{ color: '#d1d5db', fontSize: '0.75rem' }}>—</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        {!isMember && next && (
                          <button className="btn-sm" title={`Advance to ${next}`}
                            onClick={() => advanceStatus(b)}
                            style={{ background: '#dbeafe', color: '#1e40af', borderColor: '#bfdbfe' }}>
                            → {next}
                          </button>
                        )}
                        <button className="btn-sm" onClick={() => openRoute(b)}>Route</button>
                        {!isMember && <button className="btn-sm" onClick={() => openEdit(b)}>Edit</button>}
                        {isAdmin && <button className="btn-sm btn-danger" onClick={() => remove(b.id)}>Delete</button>}
                        {isMember && <button className="btn-sm" onClick={() => openDetail(b.id)}>View</button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Create / Edit Modal ── */}
      {showForm && (
        <div className="form-overlay">
          <div className="form-modal">
            <h2>{editingId ? 'Edit Binder' : 'New Binder'}</h2>

            <div>
              <label>Title *</label>
              <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Smith Family Tax Return FY2025" />
            </div>

            <div className="form-row">
              <div>
                <label>Type</label>
                <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as BinderType })}>
                  {BINDER_TYPES.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                </select>
              </div>
              <div>
                <label>Due Date *</label>
                <input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} />
              </div>
            </div>

            <div className="form-row">
              <div>
                <label>Client Name</label>
                <input value={form.clientName} onChange={e => setForm({ ...form, clientName: e.target.value })}
                  placeholder="e.g. Acme Corp" />
              </div>
              <div>
                <label>Period</label>
                <input value={form.period} onChange={e => setForm({ ...form, period: e.target.value })}
                  placeholder="e.g. FY2025, Q1 2026" />
              </div>
            </div>

            <div>
              <label>Assign To</label>
              <select value={form.assignedToId} onChange={e => setForm({ ...form, assignedToId: e.target.value })}>
                <option value="">— Unassigned —</option>
                {staff.map(u => <option key={u.id} value={u.id}>{staffName(u)}</option>)}
              </select>
            </div>

            <div>
              <label>Notes</label>
              <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                placeholder="Any initial notes…" />
            </div>

            {/* CaseWare Integration */}
            <div style={{
              border: '1px solid #bae6fd', borderRadius: 8, padding: '0.85rem',
              background: '#f0f9ff',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '1rem' }}>📂</span>
                <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0369a1' }}>CaseWare Integration</span>
              </div>
              <div className="form-row">
                <div>
                  <label style={{ color: '#0369a1' }}>Client Code</label>
                  <input
                    value={form.caseWareClientCode}
                    onChange={e => setForm({ ...form, caseWareClientCode: e.target.value })}
                    placeholder="e.g. SMITH001"
                  />
                </div>
                <div>
                  <label style={{ color: '#0369a1' }}>Engagement ID</label>
                  <input
                    value={form.caseWareEngagementId}
                    onChange={e => setForm({ ...form, caseWareEngagementId: e.target.value })}
                    placeholder="e.g. ENG-2025-042"
                  />
                </div>
              </div>
              <div style={{ marginTop: '0.5rem' }}>
                <label style={{ color: '#0369a1' }}>CaseWare File Path</label>
                <input
                  value={form.caseWareFilePath}
                  onChange={e => setForm({ ...form, caseWareFilePath: e.target.value })}
                  placeholder="\\\\server\\CaseWare\\FY2025\\Smith.ac  or  C:\\CW\\files\\smith.ac"
                  style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
                />
                <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: 3 }}>
                  UNC path or local path to the .ac file. Saving generates a <code>caseware:</code> deep-link in the table.
                </div>
              </div>
            </div>

            {saveError && <div className="form-error">{saveError}</div>}

            <div className="form-actions">
              <button className="btn-sm" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="btn-primary" onClick={save}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Route Modal ── */}
      {showRoute && (
        <div className="form-overlay">
          <div className="form-modal" style={{ maxWidth: 520 }}>
            <h2>Route Binder</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '-0.4rem', marginBottom: '0.25rem' }}>
              {showRoute.title}
            </p>

            {/* Dynamic stage pipeline */}
            <div>
              <label style={{ display: 'block', marginBottom: '0.6rem' }}>Select Stage</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 0, flexWrap: 'wrap', rowGap: '0.4rem' }}>
                {sortedStages.map((stage, i) => {
                  const isSelected = routeForm.status === stage.name
                  const isCurrent  = showRoute.status === stage.name
                  return (
                    <div key={stage.id} style={{ display: 'flex', alignItems: 'center' }}>
                      <button
                        onClick={() => setRouteForm({ ...routeForm, status: stage.name })}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 8,
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all 0.15s',
                          background: isSelected ? stage.color : '#f3f4f6',
                          color: isSelected ? stage.textColor : '#9ca3af',
                          border: isSelected
                            ? `2px solid ${stage.textColor}`
                            : isCurrent
                            ? `2px dashed ${stage.textColor}`
                            : '2px solid transparent',
                          boxShadow: isSelected ? '0 2px 8px rgba(0,0,0,0.10)' : 'none',
                        }}
                      >
                        {stage.name}
                        {isCurrent && !isSelected && (
                          <span style={{ display: 'block', fontSize: '0.62rem', color: stage.textColor, fontWeight: 500, marginTop: 1 }}>current</span>
                        )}
                        {isSelected && (
                          <span style={{ display: 'block', fontSize: '0.62rem', marginTop: 1, opacity: 0.8 }}>✓</span>
                        )}
                      </button>
                      {i < sortedStages.length - 1 && (
                        <div style={{ width: 16, textAlign: 'center', color: '#d1d5db', fontSize: '0.85rem', flexShrink: 0 }}>→</div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <label>Reassign To</label>
              <select value={routeForm.assignedToId} onChange={e => setRouteForm({ ...routeForm, assignedToId: e.target.value })}>
                <option value="">— No change —</option>
                <option value="0">— Unassign —</option>
                {staff.map(u => <option key={u.id} value={u.id}>{staffName(u)}</option>)}
              </select>
            </div>

            <div>
              <label>Note</label>
              <textarea value={routeForm.note} onChange={e => setRouteForm({ ...routeForm, note: e.target.value })}
                placeholder="Optional routing note…" />
            </div>

            <div className="form-actions">
              <button className="btn-sm" onClick={() => setShowRoute(null)}>Cancel</button>
              <button className="btn-primary" onClick={submitRoute}>Route</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Detail / History Drawer ── */}
      {detailBinder && (
        <div className="form-overlay" onClick={() => setDetailBinder(null)}>
          <div className="form-modal" style={{ maxWidth: 580 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ marginBottom: 2 }}>{detailBinder.title}</h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {TYPE_LABELS[detailBinder.type]}
                  {detailBinder.clientName ? ` · ${detailBinder.clientName}` : ''}
                  {detailBinder.period     ? ` · ${detailBinder.period}` : ''}
                </p>
              </div>
              <button className="btn-sm" onClick={() => setDetailBinder(null)}>✕</button>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
              <span className="badge" style={{ background: stageStyle(detailBinder.status).bg, color: stageStyle(detailBinder.status).color }}>
                {detailBinder.status}
              </span>
              {detailBinder.assignedToName && (
                <span className="badge badge-inprogress">👤 {detailBinder.assignedToName}</span>
              )}
              <span className="badge" style={{ background: '#f3f4f6', color: '#374151' }}>
                Due {detailBinder.dueDate.slice(0,10)}
              </span>
            </div>

            {detailBinder.notes && (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', borderLeft: '3px solid var(--border)', paddingLeft: '0.7rem' }}>
                {detailBinder.notes}
              </p>
            )}

            {/* CaseWare card */}
            {(detailBinder.caseWareFilePath || detailBinder.caseWareClientCode || detailBinder.caseWareEngagementId) && (
              <div style={{
                border: '1px solid #bae6fd', borderRadius: 8, padding: '0.75rem 1rem',
                background: '#f0f9ff', display: 'flex', flexDirection: 'column', gap: '0.4rem',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.82rem', color: '#0369a1' }}>
                    📂 CaseWare File
                  </span>
                  {detailBinder.caseWareLastSyncAt && (
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      Last linked {new Date(detailBinder.caseWareLastSyncAt).toLocaleDateString('en-AU')}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.82rem' }}>
                  {detailBinder.caseWareClientCode && (
                    <span><span style={{ color: '#64748b' }}>Client Code: </span><strong>{detailBinder.caseWareClientCode}</strong></span>
                  )}
                  {detailBinder.caseWareEngagementId && (
                    <span><span style={{ color: '#64748b' }}>Engagement: </span><strong>{detailBinder.caseWareEngagementId}</strong></span>
                  )}
                </div>
                {detailBinder.caseWareFilePath && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: 2 }}>
                    <code style={{ fontSize: '0.75rem', color: '#334155', background: '#e0f2fe', padding: '2px 6px', borderRadius: 4, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {detailBinder.caseWareFilePath}
                    </code>
                    <a
                      href={`caseware:open?file=${encodeURIComponent(detailBinder.caseWareFilePath)}`}
                      style={{ padding: '4px 12px', background: '#0ea5e9', color: '#fff', borderRadius: 6, fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}
                    >
                      Open in CaseWare
                    </a>
                  </div>
                )}
              </div>
            )}

            <div>
              <p style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '0.6rem' }}>
                Audit Trail
              </p>
              {detailBinder.history.length === 0 && (
                <p className="text-muted" style={{ fontSize: '0.83rem' }}>No history yet.</p>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 280, overflowY: 'auto' }}>
                {detailBinder.history.map(h => (
                  <div key={h.id} style={{ background: '#f9fafb', borderRadius: 8, padding: '0.6rem 0.8rem', fontSize: '0.82rem', borderLeft: `3px solid ${stageStyle(h.toStatus).bg}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <span>
                        <span style={{ background: stageStyle(h.fromStatus).bg, color: stageStyle(h.fromStatus).color, padding: '1px 6px', borderRadius: 99, fontWeight: 600, fontSize: '0.74rem' }}>{h.fromStatus}</span>
                        {' → '}
                        <span style={{ background: stageStyle(h.toStatus).bg, color: stageStyle(h.toStatus).color, padding: '1px 6px', borderRadius: 99, fontWeight: 600, fontSize: '0.74rem' }}>{h.toStatus}</span>
                        {h.assignedToName && <span className="text-muted"> · 👤 {h.assignedToName}</span>}
                      </span>
                      <span className="text-muted">{new Date(h.changedAt).toLocaleString()}</span>
                    </div>
                    {h.actionNote && <div style={{ color: 'var(--text-muted)' }}>{h.actionNote}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
