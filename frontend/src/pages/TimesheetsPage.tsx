import { useEffect, useState } from 'react'
import axios from 'axios'
import { getUser } from '../auth'

const BASE           = 'http://localhost:5008/api'
const SHEETS_API     = `${BASE}/timesheets`
const ENTRIES_API    = `${BASE}/timeentries`

// ─── Types ─────────────────────────────────────────────────────────────────────

interface TimesheetSummary {
  id: number
  userId: number
  userName?: string
  periodStart: string
  periodEnd: string
  status: string
  submittedAt?: string
  approvedBy?: string
  approvedAt?: string
  notes?: string
  totalHours: number
  billableHours: number
  entryCount: number
}

interface EntryRow {
  id: number
  date: string
  clientName?: string
  workCodeCode?: string
  workCodeName?: string
  hours: number
  notes?: string
  isBillable: boolean
  status: string
}

interface TimesheetDetail extends TimesheetSummary {
  entries: EntryRow[]
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

const fmtHours = (h: number) => {
  const hrs  = Math.floor(h)
  const mins = Math.round((h - hrs) * 60)
  if (hrs === 0) return `${mins}m`
  if (mins === 0) return `${hrs}h`
  return `${hrs}h ${mins}m`
}

const fmtDate = (iso: string) =>
  new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  Draft:     { bg: '#f3f4f6', color: '#6b7280' },
  Submitted: { bg: '#fef3c7', color: '#d97706' },
  Approved:  { bg: '#d1fae5', color: '#059669' },
  Rejected:  { bg: '#fee2e2', color: '#dc2626' },
}

const toISO = (d: Date) => d.toISOString().slice(0, 10)
const weekStart = (d: Date) => {
  const mon = new Date(d)
  mon.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return mon
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function TimesheetsPage() {
  const user = getUser()!
  const isManager = user.role === 'Admin' || user.role === 'Partner'

  const [sheets,    setSheets]   = useState<TimesheetSummary[]>([])
  const [detail,    setDetail]   = useState<TimesheetDetail | null>(null)
  const [loading,   setLoading]  = useState(true)
  const [error,     setError]    = useState<string | null>(null)
  const [busyId,    setBusyId]   = useState<number | null>(null)

  // "Transfer" modal state
  const [transferWeek, setTransferWeek] = useState(toISO(weekStart(new Date())))
  const [transferNote, setTransferNote] = useState('')
  const [showTransfer, setShowTransfer] = useState(false)

  // Reject modal
  const [rejectId,   setRejectId]   = useState<number | null>(null)
  const [rejectNote, setRejectNote] = useState('')

  // Staff filter (manager view)
  const [filterStatus, setFilterStatus] = useState<string>('')

  // ── Fetch ────────────────────────────────────────────────────────────────────

  const fetchSheets = async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = isManager
        ? {}
        : { userId: String(user.id) }
      if (filterStatus) params.status = filterStatus
      const qs = new URLSearchParams(params).toString()
      const res = await axios.get<TimesheetSummary[]>(`${SHEETS_API}${qs ? '?' + qs : ''}`)
      setSheets(res.data)
    } catch {
      setError('Could not load timesheets.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchSheets() }, [filterStatus])

  const openDetail = async (id: number) => {
    if (detail?.id === id) { setDetail(null); return }
    try {
      const res = await axios.get<TimesheetDetail>(`${SHEETS_API}/${id}`)
      setDetail(res.data)
    } catch {
      setError('Could not load timesheet detail.')
    }
  }

  // ── Transfer draft entries → new timesheet ────────────────────────────────

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusyId(-1)
    setError(null)
    try {
      await axios.post(SHEETS_API, {
        userId:      user.id,
        periodStart: transferWeek,
        notes:       transferNote || null,
      })
      setShowTransfer(false)
      setTransferNote('')
      fetchSheets()
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Failed to create timesheet.')
    } finally {
      setBusyId(null)
    }
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  const handleSubmit = async (id: number) => {
    if (!confirm('Submit this timesheet for approval?')) return
    setBusyId(id)
    try {
      await axios.put(`${SHEETS_API}/${id}/submit`)
      fetchSheets()
      if (detail?.id === id) {
        const res = await axios.get<TimesheetDetail>(`${SHEETS_API}/${id}`)
        setDetail(res.data)
      }
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Submit failed.')
    } finally {
      setBusyId(null)
    }
  }

  // ── Approve ────────────────────────────────────────────────────────────────

  const handleApprove = async (id: number) => {
    if (!confirm('Approve this timesheet?')) return
    setBusyId(id)
    try {
      await axios.put(`${SHEETS_API}/${id}/approve`, { approvedBy: user.displayName ?? user.username, note: '' })
      fetchSheets()
      if (detail?.id === id) {
        const res = await axios.get<TimesheetDetail>(`${SHEETS_API}/${id}`)
        setDetail(res.data)
      }
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Approve failed.')
    } finally {
      setBusyId(null)
    }
  }

  // ── Reject ─────────────────────────────────────────────────────────────────

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectId) return
    setBusyId(rejectId)
    try {
      await axios.put(`${SHEETS_API}/${rejectId}/reject`, { approvedBy: user.displayName ?? user.username, note: rejectNote })
      setRejectId(null)
      setRejectNote('')
      fetchSheets()
      if (detail?.id === rejectId) setDetail(null)
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Reject failed.')
    } finally {
      setBusyId(null)
    }
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this timesheet? Entries will be returned to Draft.')) return
    setBusyId(id)
    try {
      await axios.delete(`${SHEETS_API}/${id}`)
      setDetail(null)
      fetchSheets()
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Delete failed.')
    } finally {
      setBusyId(null)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div className="toolbar" style={{ marginBottom: '1.5rem' }}>
        <div>
          <h1>Timesheets</h1>
          <p className="page-subtitle">
            {isManager ? 'Review and approve staff timesheets' : 'Submit your weekly time for approval'}
          </p>
        </div>
        {!isManager && (
          <button className="btn-primary" onClick={() => setShowTransfer(true)}>
            📤 Transfer to Timesheet
          </button>
        )}
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: '1rem' }}>{error}
          <button onClick={() => setError(null)} style={{ marginLeft: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }}>✕</button>
        </div>
      )}

      {/* ── Transfer Modal ── */}
      {showTransfer && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ minWidth: 360, maxWidth: 460, width: '100%' }}>
            <h3 style={{ marginBottom: '1rem' }}>Transfer Draft Entries</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.2rem' }}>
              All Draft time entries for the selected week will be grouped into a new timesheet.
            </p>
            <form onSubmit={handleTransfer}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Week starting (Monday)</label>
                <input type="date" className="form-input" value={transferWeek}
                  onChange={e => setTransferWeek(e.target.value)} required />
              </div>
              <div className="form-group" style={{ marginBottom: '1.2rem' }}>
                <label>Notes (optional)</label>
                <input type="text" className="form-input" placeholder="Any notes for this timesheet"
                  value={transferNote} onChange={e => setTransferNote(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowTransfer(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={busyId === -1}>
                  {busyId === -1 ? 'Creating…' : 'Create Timesheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Reject Modal ── */}
      {rejectId !== null && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ minWidth: 360, maxWidth: 460, width: '100%' }}>
            <h3 style={{ marginBottom: '1rem' }}>Return Timesheet for Revision</h3>
            <form onSubmit={handleReject}>
              <div className="form-group" style={{ marginBottom: '1.2rem' }}>
                <label>Reason / notes for staff *</label>
                <input type="text" className="form-input" placeholder="e.g. Missing work codes on 3 entries"
                  value={rejectNote} onChange={e => setRejectNote(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" onClick={() => setRejectId(null)}>Cancel</button>
                <button type="submit" className="btn-danger" disabled={busyId === rejectId}>
                  {busyId === rejectId ? 'Returning…' : 'Return to Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Filter bar (manager) ── */}
      {isManager && (
        <div className="card" style={{ marginBottom: '1.2rem', display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Filter:</span>
          {['', 'Draft', 'Submitted', 'Approved'].map(s => (
            <button key={s}
              onClick={() => setFilterStatus(s)}
              style={{
                padding: '4px 14px', borderRadius: 99, border: 'none', cursor: 'pointer',
                fontWeight: 600, fontSize: '0.78rem',
                background: filterStatus === s ? 'var(--accent)' : '#f0f2f8',
                color: filterStatus === s ? '#fff' : 'var(--text)',
              }}>
              {s || 'All'}
            </button>
          ))}
        </div>
      )}

      {/* ── Timesheet List ── */}
      {loading && <p className="empty">Loading…</p>}
      {!loading && sheets.length === 0 && (
        <p className="empty">No timesheets found. {!isManager && 'Use "Transfer to Timesheet" to create your first one.'}</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {sheets.map(sheet => {
          const st   = STATUS_STYLE[sheet.status] ?? STATUS_STYLE.Draft
          const isOpen = detail?.id === sheet.id

          return (
            <div key={sheet.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {/* Summary row */}
              <div
                style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto', gap: '1rem', alignItems: 'center', padding: '1rem 1.2rem', cursor: 'pointer' }}
                onClick={() => openDetail(sheet.id)}>

                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {isManager && sheet.userName && <span style={{ color: '#0284c7', marginRight: 6 }}>{sheet.userName}</span>}
                    Week of {fmtDate(sheet.periodStart)}
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 400, marginLeft: 6 }}>
                      — {fmtDate(sheet.periodEnd)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.6rem', marginTop: 4, flexWrap: 'wrap' }}>
                    <span style={{ padding: '1px 10px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700, background: st.bg, color: st.color }}>
                      {sheet.status}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{sheet.entryCount} entries</span>
                    {sheet.notes && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>{sheet.notes}</span>
                    )}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0284c7' }}>{fmtHours(sheet.totalHours)}</div>
                  <div style={{ fontSize: '0.72rem', color: '#059669' }}>{fmtHours(sheet.billableHours)} billable</div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: '0.5rem' }} onClick={e => e.stopPropagation()}>
                  {!isManager && sheet.status === 'Draft' && (
                    <>
                      <button className="btn-primary" style={{ padding: '4px 12px', fontSize: '0.78rem' }}
                        disabled={busyId === sheet.id} onClick={() => handleSubmit(sheet.id)}>
                        {busyId === sheet.id ? '…' : '📤 Submit'}
                      </button>
                      <button style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer', fontSize: '0.78rem' }}
                        disabled={busyId === sheet.id} onClick={() => handleDelete(sheet.id)}>
                        ✕
                      </button>
                    </>
                  )}
                  {isManager && sheet.status === 'Submitted' && (
                    <>
                      <button className="btn-primary" style={{ padding: '4px 12px', fontSize: '0.78rem', background: '#059669' }}
                        disabled={busyId === sheet.id} onClick={() => handleApprove(sheet.id)}>
                        {busyId === sheet.id ? '…' : '✓ Approve'}
                      </button>
                      <button style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer', fontSize: '0.78rem' }}
                        disabled={busyId === sheet.id} onClick={() => setRejectId(sheet.id)}>
                        ↩ Reject
                      </button>
                    </>
                  )}
                </div>

                <div style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>{isOpen ? '▲' : '▼'}</div>
              </div>

              {/* Detail panel */}
              {isOpen && detail && (
                <div style={{ borderTop: '1px solid var(--border)', padding: '1rem 1.2rem', background: '#fafbfc' }}>
                  {detail.entries.length === 0 && <p className="empty" style={{ margin: 0 }}>No entries in this timesheet.</p>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                    {detail.entries.map((e, i) => (
                      <div key={e.id} style={{
                        display: 'grid', gridTemplateColumns: '90px 1fr auto auto',
                        gap: '0.75rem', alignItems: 'center',
                        padding: '0.6rem 0',
                        borderBottom: i < detail.entries.length - 1 ? '1px solid var(--border)' : 'none',
                      }}>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          {new Date(e.date + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{e.clientName ?? <em style={{ color: 'var(--text-muted)' }}>No client</em>}</div>
                          <div style={{ display: 'flex', gap: '0.5rem', marginTop: 2 }}>
                            {e.workCodeCode && (
                              <span style={{ padding: '1px 8px', borderRadius: 99, fontSize: '0.7rem', fontWeight: 700, background: '#ede9fe', color: '#7c3aed' }}>
                                {e.workCodeCode} · {e.workCodeName}
                              </span>
                            )}
                            {e.notes && <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{e.notes}</span>}
                          </div>
                        </div>
                        <div>
                          {e.isBillable
                            ? <span style={{ padding: '1px 8px', borderRadius: 99, fontSize: '0.7rem', fontWeight: 700, background: '#d1fae5', color: '#059669' }}>Billable</span>
                            : <span style={{ padding: '1px 8px', borderRadius: 99, fontSize: '0.7rem', fontWeight: 700, background: '#f3f4f6', color: '#6b7280' }}>Non-bill</span>
                          }
                        </div>
                        <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0284c7', textAlign: 'right' }}>
                          {fmtHours(e.hours)}
                        </div>
                      </div>
                    ))}
                  </div>
                  {detail.entries.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--border)', marginTop: '0.6rem', paddingTop: '0.6rem', display: 'flex', justifyContent: 'flex-end', gap: '2rem' }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Total: <strong>{fmtHours(detail.totalHours)}</strong></span>
                      <span style={{ fontSize: '0.82rem', color: '#059669' }}>Billable: <strong>{fmtHours(detail.billableHours)}</strong></span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
