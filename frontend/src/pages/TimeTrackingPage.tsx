import { useEffect, useState, useRef } from 'react'
import axios from 'axios'
import { getUser } from '../auth'

const BASE         = 'http://localhost:5008/api'
const ENTRIES_API  = `${BASE}/timeentries`
const BINDERS_API  = `${BASE}/workflow`
const WORKCODES_API = `${BASE}/workcodes?activeOnly=true`

// ─── Types ─────────────────────────────────────────────────────────────────────

interface WorkCode {
  id: number; code: string; name: string; defaultRate: number
}

interface Binder {
  id: number; title: string; clientName?: string; status: string
}

interface TimeEntry {
  id: number
  userId: number
  userName?: string
  binderId?: number
  clientName?: string
  workCodeId?: number
  workCodeName?: string
  workCodeCode?: string
  date: string
  hours: number
  notes?: string
  isBillable: boolean
  status: string
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

const fmtHours = (h: number) => {
  const hrs  = Math.floor(h)
  const mins = Math.round((h - hrs) * 60)
  if (hrs === 0) return `${mins}m`
  if (mins === 0) return `${hrs}h`
  return `${hrs}h ${mins}m`
}

const toISO = (d: Date) => d.toISOString().slice(0, 10)

// Returns Monday of the week containing d
const weekStart = (d: Date) => {
  const mon = new Date(d)
  mon.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return mon
}

// ─── Empty form ────────────────────────────────────────────────────────────────

const emptyForm = (userId: number) => ({
  userId,
  binderId:   '',
  clientName: '',
  workCodeId: '',
  date:       toISO(new Date()),
  hours:      '',
  minutes:    '',
  notes:      '',
  isBillable: true,
})

// ─── Component ─────────────────────────────────────────────────────────────────

export default function TimeTrackingPage() {
  const user = getUser()!

  const [entries,   setEntries]   = useState<TimeEntry[]>([])
  const [binders,   setBinders]   = useState<Binder[]>([])
  const [workCodes, setWorkCodes] = useState<WorkCode[]>([])
  const [loading,   setLoading]   = useState(true)
  const [saving,    setSaving]    = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  // Date filter — default to current week
  const [viewDate, setViewDate] = useState(toISO(new Date()))

  // Entry form (add / edit)
  const [form,      setForm]    = useState(emptyForm(user.id))
  const [editId,    setEditId]  = useState<number | null>(null)
  const [showForm,  setShowForm] = useState(false)

  // Live timer
  const [timerRunning, setTimerRunning] = useState(false)
  const [timerSeconds, setTimerSeconds] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // ── Fetch data ──────────────────────────────────────────────────────────────

  const fetchEntries = async (week: string) => {
    setLoading(true)
    try {
      const [entriesRes, bindersRes, codesRes] = await Promise.all([
        axios.get<TimeEntry[]>(`${ENTRIES_API}?userId=${user.id}&weekOf=${week}`),
        binders.length === 0 ? axios.get<Binder[]>(BINDERS_API) : Promise.resolve(null),
        workCodes.length === 0 ? axios.get<WorkCode[]>(WORKCODES_API) : Promise.resolve(null),
      ])
      setEntries(entriesRes.data)
      if (bindersRes)   setBinders(bindersRes.data)
      if (codesRes)     setWorkCodes(codesRes.data)
    } catch {
      setError('Could not load time entries.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchEntries(viewDate) }, [viewDate])

  // ── Timer ───────────────────────────────────────────────────────────────────

  const startTimer = () => {
    setTimerRunning(true)
    timerRef.current = setInterval(() => setTimerSeconds(s => s + 1), 1000)
  }

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    setTimerRunning(false)
    // Convert seconds → prefill hours/minutes in form
    const totalMins = Math.round(timerSeconds / 60)
    setForm(f => ({ ...f, hours: String(Math.floor(totalMins / 60)), minutes: String(totalMins % 60) }))
    setTimerSeconds(0)
    setShowForm(true)
  }

  const resetTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    setTimerRunning(false)
    setTimerSeconds(0)
  }

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current) }, [])

  const timerDisplay = () => {
    const h = Math.floor(timerSeconds / 3600)
    const m = Math.floor((timerSeconds % 3600) / 60)
    const s = timerSeconds % 60
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
  }

  // ── Save entry ──────────────────────────────────────────────────────────────

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const hrs  = parseFloat(form.hours  || '0')
    const mins = parseFloat(form.minutes || '0')
    const total = Math.round((hrs + mins / 60) * 100) / 100
    if (total <= 0) { setError('Enter hours or minutes greater than zero.'); return }

    setSaving(true)
    setError(null)
    try {
      const payload = {
        userId:     user.id,
        binderId:   form.binderId   ? parseInt(form.binderId)   : null,
        clientName: form.clientName || null,
        workCodeId: form.workCodeId ? parseInt(form.workCodeId) : null,
        date:       form.date,
        hours:      total,
        notes:      form.notes || null,
        isBillable: form.isBillable,
      }
      if (editId !== null) {
        await axios.put(`${ENTRIES_API}/${editId}`, payload)
      } else {
        await axios.post(ENTRIES_API, payload)
      }
      setForm(emptyForm(user.id))
      setEditId(null)
      setShowForm(false)
      fetchEntries(viewDate)
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Failed to save entry.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (entry: TimeEntry) => {
    const hrs  = Math.floor(entry.hours)
    const mins = Math.round((entry.hours - hrs) * 60)
    setForm({
      userId:     user.id,
      binderId:   entry.binderId ? String(entry.binderId) : '',
      clientName: entry.clientName ?? '',
      workCodeId: entry.workCodeId ? String(entry.workCodeId) : '',
      date:       entry.date.slice(0, 10),
      hours:      String(hrs),
      minutes:    String(mins),
      notes:      entry.notes ?? '',
      isBillable: entry.isBillable,
    })
    setEditId(entry.id)
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this time entry?')) return
    try {
      await axios.delete(`${ENTRIES_API}/${id}`)
      fetchEntries(viewDate)
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Delete failed.')
    }
  }

  // ── Week navigation ─────────────────────────────────────────────────────────

  const changeWeek = (delta: number) => {
    const d = new Date(viewDate)
    d.setDate(d.getDate() + delta * 7)
    setViewDate(toISO(d))
  }

  const mon = weekStart(new Date(viewDate + 'T00:00:00'))
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon)
    d.setDate(mon.getDate() + i)
    return d
  })

  const totalWeekHours = entries.reduce((s, e) => s + e.hours, 0)
  const billableHours  = entries.filter(e => e.isBillable).reduce((s, e) => s + e.hours, 0)

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* ── Header ── */}
      <div className="toolbar" style={{ marginBottom: '1.5rem' }}>
        <div>
          <h1>Time Tracking</h1>
          <p className="page-subtitle">Record your time against projects and work codes</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditId(null); setForm(emptyForm(user.id)); setShowForm(v => !v) }}>
          + Log Time
        </button>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: '1rem' }}>{error}
          <button onClick={() => setError(null)} style={{ marginLeft: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }}>✕</button>
        </div>
      )}

      {/* ── Live Timer ── */}
      <div className="card" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Live Timer</div>
          <div style={{ fontFamily: 'monospace', fontSize: '2.2rem', fontWeight: 800, letterSpacing: 2, color: timerRunning ? 'var(--accent)' : 'var(--text)' }}>
            {timerDisplay()}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          {!timerRunning
            ? <button className="btn-primary"    onClick={startTimer}>▶ Start</button>
            : <button className="btn-danger"     onClick={stopTimer}>⏹ Stop & Log</button>
          }
          <button className="btn-secondary" onClick={resetTimer} disabled={timerSeconds === 0 && !timerRunning}>↺ Reset</button>
        </div>
        <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Week Total</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0284c7' }}>{fmtHours(totalWeekHours)}</div>
          <div style={{ fontSize: '0.75rem', color: '#059669' }}>{fmtHours(billableHours)} billable</div>
        </div>
      </div>

      {/* ── Log Time Form ── */}
      {showForm && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1.2rem' }}>{editId !== null ? 'Edit Entry' : 'Log Time'}</h3>
          <form onSubmit={handleSave}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>

              <div className="form-group">
                <label>Date *</label>
                <input type="date" className="form-input" value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required />
              </div>

              <div className="form-group">
                <label>Binder / Project</label>
                <select className="form-input" value={form.binderId}
                  onChange={e => {
                    const bid = e.target.value
                    const b = binders.find(b => String(b.id) === bid)
                    setForm(f => ({ ...f, binderId: bid, clientName: b?.clientName ?? f.clientName }))
                  }}>
                  <option value="">— Manual client name —</option>
                  {binders.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.title}{b.clientName ? ` (${b.clientName})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Client Name</label>
                <input type="text" className="form-input" placeholder="e.g. Apex Building Group"
                  value={form.clientName}
                  onChange={e => setForm(f => ({ ...f, clientName: e.target.value }))} />
              </div>

              <div className="form-group">
                <label>Work Code</label>
                <select className="form-input" value={form.workCodeId}
                  onChange={e => setForm(f => ({ ...f, workCodeId: e.target.value }))}>
                  <option value="">— Select work code —</option>
                  {workCodes.map(wc => (
                    <option key={wc.id} value={wc.id}>{wc.code} — {wc.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Hours</label>
                <input type="number" className="form-input" min="0" max="24" step="1"
                  placeholder="0" value={form.hours}
                  onChange={e => setForm(f => ({ ...f, hours: e.target.value }))} />
              </div>

              <div className="form-group">
                <label>Minutes</label>
                <input type="number" className="form-input" min="0" max="59" step="5"
                  placeholder="0" value={form.minutes}
                  onChange={e => setForm(f => ({ ...f, minutes: e.target.value }))} />
              </div>

            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label>Notes</label>
              <input type="text" className="form-input" placeholder="What work was performed?"
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 500 }}>
                <input type="checkbox" checked={form.isBillable}
                  onChange={e => setForm(f => ({ ...f, isBillable: e.target.checked }))} />
                Billable time
              </label>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setEditId(null) }}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editId !== null ? 'Update Entry' : 'Log Time'}</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── Week Grid ── */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0 }}>Week of {mon.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}</h3>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button className="btn-secondary" style={{ padding: '4px 10px' }} onClick={() => changeWeek(-1)}>← Prev</button>
            <button className="btn-secondary" style={{ padding: '4px 10px' }} onClick={() => setViewDate(toISO(new Date()))}>Today</button>
            <button className="btn-secondary" style={{ padding: '4px 10px' }} onClick={() => changeWeek(1)}>Next →</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.5rem' }}>
          {weekDays.map(day => {
            const iso  = toISO(day)
            const dayEntries = entries.filter(e => e.date.slice(0, 10) === iso)
            const dayHours   = dayEntries.reduce((s, e) => s + e.hours, 0)
            const isToday    = iso === toISO(new Date())
            const dayName    = day.toLocaleDateString('en-AU', { weekday: 'short' })
            const dayNum     = day.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })

            return (
              <div key={iso} style={{
                background: isToday ? '#eff6ff' : '#f9fafb',
                border: `1px solid ${isToday ? '#93c5fd' : 'var(--border)'}`,
                borderRadius: 8, padding: '0.6rem',
                minHeight: 80,
              }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isToday ? '#1d4ed8' : 'var(--text-muted)', marginBottom: 2 }}>{dayName}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text)', marginBottom: 4 }}>{dayNum}</div>
                {dayHours > 0 && (
                  <div style={{ fontWeight: 800, color: '#0284c7', fontSize: '0.9rem' }}>{fmtHours(dayHours)}</div>
                )}
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {dayEntries.length > 0 ? `${dayEntries.length} entr${dayEntries.length === 1 ? 'y' : 'ies'}` : '—'}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Entry List ── */}
      <div className="card">
        <h3 style={{ marginBottom: '1rem' }}>This Week's Entries</h3>
        {loading && <p className="empty">Loading…</p>}
        {!loading && entries.length === 0 && <p className="empty">No time entries this week. Start the timer or click Log Time.</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {entries.map((entry, i) => {
            const isLast = i === entries.length - 1
            return (
              <div key={entry.id} style={{
                display: 'grid',
                gridTemplateColumns: '90px 1fr auto auto auto',
                gap: '0.75rem', alignItems: 'center',
                padding: '0.75rem 0',
                borderBottom: isLast ? 'none' : '1px solid var(--border)',
              }}>
                {/* Date */}
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {new Date(entry.date + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}
                </div>

                {/* Details */}
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.87rem' }}>
                    {entry.clientName ?? <span style={{ color: 'var(--text-muted)' }}>No client</span>}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: 2 }}>
                    {entry.workCodeCode && (
                      <span style={{ padding: '1px 8px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700, background: '#ede9fe', color: '#7c3aed' }}>
                        {entry.workCodeCode} · {entry.workCodeName}
                      </span>
                    )}
                    {entry.notes && (
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{entry.notes}</span>
                    )}
                  </div>
                </div>

                {/* Billable badge */}
                <div>
                  {entry.isBillable
                    ? <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700, background: '#d1fae5', color: '#059669' }}>Billable</span>
                    : <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700, background: '#f3f4f6', color: '#6b7280' }}>Non-bill</span>
                  }
                </div>

                {/* Hours */}
                <div style={{ fontWeight: 800, fontSize: '1rem', color: '#0284c7', minWidth: 50, textAlign: 'right' }}>
                  {fmtHours(entry.hours)}
                </div>

                {/* Actions - only for Draft entries */}
                {entry.status === 'Draft' && (
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button onClick={() => handleEdit(entry)}
                      style={{ padding: '3px 10px', borderRadius: 6, border: '1px solid var(--border)', background: '#f9fafb', cursor: 'pointer', fontSize: '0.78rem' }}>
                      Edit
                    </button>
                    <button onClick={() => handleDelete(entry.id)}
                      style={{ padding: '3px 10px', borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer', fontSize: '0.78rem' }}>
                      ✕
                    </button>
                  </div>
                )}
                {entry.status !== 'Draft' && (
                  <div>
                    <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700,
                      background: entry.status === 'Approved' ? '#d1fae5' : '#fef3c7',
                      color: entry.status === 'Approved' ? '#059669' : '#d97706' }}>
                      {entry.status}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
