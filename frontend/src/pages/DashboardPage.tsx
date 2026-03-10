import { useEffect, useState } from 'react'
import axios from 'axios'
import { NavLink } from 'react-router-dom'
import { getUser } from '../auth'

const API          = 'http://localhost:5008/api/dashboard/summary'
const WORKFLOW_API = 'http://localhost:5008/api/workflow'

interface Summary {
  totalTasks: number
  totalDocuments: number
  totalRoles: number
  totalIncome: number
  totalExpenses: number
  balance: number
  totalBinders: number
  overdueBindersCount: number
  totalClients: number
  activeClients: number
  totalStaff: number
  taskCounts: { status: string; count: number }[]
  recentTasks: { id: number; title: string; status: string; priority: string; dueDate?: string }[]
  bindersByStatus: { status: string; count: number }[]
  recentBinders: { id: number; title: string; status: string; clientName?: string; dueDate?: string; assignedToName?: string }[]
}

interface Binder {
  id: number
  title: string
  status: string
  clientName?: string
  period?: string
  dueDate: string
  assignedToId?: number
  assignedToName?: string
}

const STAGE_STYLE: Record<string, { bg: string; color: string }> = {
  Preparation: { bg: '#ede9fe', color: '#7c3aed' },
  Review:      { bg: '#e0f2fe', color: '#0284c7' },
  Approval:    { bg: '#fef3c7', color: '#d97706' },
  Complete:    { bg: '#d1fae5', color: '#059669' },
  OnHold:      { bg: '#f3f4f6', color: '#6b7280' },
}

const STAGE_ORDER = ['Preparation', 'Review', 'Approval', 'Complete', 'OnHold']

// ── Member dashboard ────────────────────────────────────────────────────────

function MemberDashboard() {
  const authUser = getUser()
  const [binders, setBinders] = useState<Binder[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    axios.get<Binder[]>(WORKFLOW_API)
      .then(r => setBinders(r.data.filter(b => b.assignedToId === authUser?.id)))
      .catch(() => setError(true))
  }, [])

  if (error) return <div><h1>Dashboard</h1><p className="empty">Could not load your binders. Is the backend running?</p></div>
  if (!binders) return <div><h1>Dashboard</h1><p className="empty">Loading…</p></div>

  const now = new Date()
  const active   = binders.filter(b => b.status !== 'Complete')
  const overdue  = active.filter(b => new Date(b.dueDate) < now)
  const upcoming = [...active].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()).slice(0, 8)

  const pipelineMap: Record<string, number> = {}
  binders.forEach(b => { pipelineMap[b.status] = (pipelineMap[b.status] ?? 0) + 1 })
  const pipeline = STAGE_ORDER.filter(s => pipelineMap[s]).map(s => ({ status: s, count: pipelineMap[s] }))
  const maxCount = Math.max(...pipeline.map(p => p.count), 1)

  return (
    <div>
      {/* ── Header ── */}
      <div className="toolbar">
        <div>
          <h1>My Dashboard</h1>
          <p className="page-subtitle">
            Welcome back, {authUser?.displayName ?? authUser?.username} — your assigned work
          </p>
        </div>
        <NavLink to="/workflow" className="btn-primary" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          📋 Open Workflow
        </NavLink>
      </div>

      {/* ── Stat row ── */}
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1.5rem' }}>
        {[
          { label: 'Assigned Binders', value: binders.length,  color: '#0284c7' },
          { label: 'Active Binders',   value: active.length,   color: 'var(--accent)' },
          { label: 'Overdue',          value: overdue.length,  color: overdue.length > 0 ? '#dc2626' : '#6b7280' },
        ].map(c => (
          <NavLink key={c.label} to="/workflow" className="stat-card">
            <div className="stat-label">{c.label}</div>
            <div className="stat-value" style={{ color: c.color }}>{c.value}</div>
          </NavLink>
        ))}
      </div>

      {/* ── 2-col layout ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '1.5rem', alignItems: 'start' }}>

        {/* My pipeline */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
            <h3 style={{ margin: 0 }}>My Pipeline</h3>
            <NavLink to="/workflow" style={{ fontSize: '0.78rem', color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
              View all →
            </NavLink>
          </div>
          {pipeline.length === 0 && <p className="empty" style={{ margin: 0 }}>No binders assigned to you yet</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {pipeline.map(b => {
              const st = STAGE_STYLE[b.status] ?? { bg: '#eee', color: '#333' }
              const pct = Math.round((b.count / maxCount) * 100)
              return (
                <div key={b.status}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ padding: '2px 10px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 700, background: st.bg, color: st.color }}>
                      {b.status}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: st.color }}>{b.count}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: '#f0f2f8', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: st.color, borderRadius: 99, transition: 'width 0.4s ease' }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* My upcoming deadlines */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
            <h3 style={{ margin: 0 }}>My Upcoming Deadlines</h3>
            <NavLink to="/workflow" style={{ fontSize: '0.78rem', color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
              View all →
            </NavLink>
          </div>
          {upcoming.length === 0 && <p className="empty" style={{ margin: 0 }}>No active binders assigned to you</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {upcoming.map((b, i) => {
              const due = new Date(b.dueDate)
              const isOverdue = due < now
              const st = STAGE_STYLE[b.status] ?? { bg: '#eee', color: '#333' }
              return (
                <div key={b.id} style={{
                  display: 'grid', gridTemplateColumns: '1fr auto',
                  gap: '0.5rem 1rem', alignItems: 'center',
                  padding: '0.7rem 0',
                  borderBottom: i < upcoming.length - 1 ? '1px solid var(--border)' : 'none',
                }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.87rem', marginBottom: 3 }}>{b.title}</div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ padding: '1px 8px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700, background: st.bg, color: st.color }}>
                        {b.status}
                      </span>
                      {b.clientName && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>🏢 {b.clientName}</span>
                      )}
                      {b.period && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{b.period}</span>
                      )}
                    </div>
                  </div>
                  <div style={{
                    textAlign: 'right', fontSize: '0.78rem', fontWeight: 700,
                    color: isOverdue ? '#dc2626' : '#374151',
                    background: isOverdue ? '#fef2f2' : '#f9fafb',
                    padding: '4px 10px', borderRadius: 8,
                    border: isOverdue ? '1px solid #fecaca' : '1px solid #e5e7eb',
                    whiteSpace: 'nowrap',
                  }}>
                    {isOverdue ? '⚠  ' : '📅 '}{due.toLocaleDateString('en-AU')}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

      </div>
    </div>
  )
}

// ── Admin / Partner dashboard ────────────────────────────────────────────────

function ManagerDashboard() {
  const [data, setData] = useState<Summary | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    axios.get<Summary>(API).then(r => setData(r.data)).catch(() => setError(true))
  }, [])

  if (error) return <div><h1>Dashboard</h1><p className="empty">Could not load summary. Is the backend running?</p></div>
  if (!data) return <div><h1>Dashboard</h1><p className="empty">Loading…</p></div>

  const totalActive = data.totalBinders - (data.bindersByStatus.find(b => b.status === 'Complete')?.count ?? 0)
  const sortedStages = [...data.bindersByStatus].sort(
    (a, b) => (STAGE_ORDER.indexOf(a.status) ?? 99) - (STAGE_ORDER.indexOf(b.status) ?? 99)
  )
  const maxCount = Math.max(...sortedStages.map(s => s.count), 1)

  return (
    <div>
      <div className="toolbar">
        <div>
          <h1>Dashboard</h1>
          <p className="page-subtitle">Workflow overview</p>
        </div>
        <NavLink to="/workflow" className="btn-primary" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          📋 Open Workflow
        </NavLink>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: '1.5rem' }}>
        {[
          { label: 'Total Binders',  value: data.totalBinders, link: '/workflow', color: '#0284c7' },
          { label: 'Active Binders', value: totalActive,        link: '/workflow', color: 'var(--accent)',
            sub: data.overdueBindersCount > 0 ? `${data.overdueBindersCount} overdue` : undefined },
          { label: 'Active Clients', value: data.activeClients, link: '/clients',  color: '#059669' },
          { label: 'Staff Members',  value: data.totalStaff,    link: '/users',    color: '#7c3aed' },
        ].map(c => (
          <NavLink key={c.label} to={c.link} className="stat-card">
            <div className="stat-label">{c.label}</div>
            <div className="stat-value" style={{ color: c.color }}>{c.value}</div>
            {'sub' in c && c.sub && (
              <div style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 600, marginTop: 2 }}>{c.sub}</div>
            )}
          </NavLink>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '1.5rem', alignItems: 'start' }}>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
            <h3 style={{ margin: 0 }}>Binder Pipeline</h3>
            <NavLink to="/workflow" style={{ fontSize: '0.78rem', color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
              View all →
            </NavLink>
          </div>
          {sortedStages.length === 0 && <p className="empty" style={{ margin: 0 }}>No binders yet</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {sortedStages.map(b => {
              const st = STAGE_STYLE[b.status] ?? { bg: '#eee', color: '#333' }
              const pct = Math.round((b.count / maxCount) * 100)
              return (
                <div key={b.status}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ padding: '2px 10px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 700, background: st.bg, color: st.color }}>
                      {b.status}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: st.color }}>{b.count}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: '#f0f2f8', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: st.color, borderRadius: 99, transition: 'width 0.4s ease' }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
            <h3 style={{ margin: 0 }}>Upcoming Deadlines</h3>
            <NavLink to="/workflow" style={{ fontSize: '0.78rem', color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
              View all →
            </NavLink>
          </div>
          {(!data.recentBinders || data.recentBinders.length === 0) && (
            <p className="empty" style={{ margin: 0 }}>No upcoming deadlines</p>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {(data.recentBinders ?? []).map((b, i) => {
              const due = b.dueDate ? new Date(b.dueDate) : null
              const isOverdue = due ? due < new Date() : false
              const st = STAGE_STYLE[b.status] ?? { bg: '#eee', color: '#333' }
              return (
                <div key={b.id} style={{
                  display: 'grid', gridTemplateColumns: '1fr auto',
                  gap: '0.5rem 1rem', alignItems: 'center',
                  padding: '0.7rem 0',
                  borderBottom: i < data.recentBinders.length - 1 ? '1px solid var(--border)' : 'none',
                }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.87rem', marginBottom: 3 }}>{b.title}</div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ padding: '1px 8px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700, background: st.bg, color: st.color }}>
                        {b.status}
                      </span>
                      {b.clientName && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>🏢 {b.clientName}</span>
                      )}
                      {b.assignedToName && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>👤 {b.assignedToName}</span>
                      )}
                    </div>
                  </div>
                  {due && (
                    <div style={{
                      textAlign: 'right', fontSize: '0.78rem', fontWeight: 700,
                      color: isOverdue ? '#dc2626' : '#374151',
                      background: isOverdue ? '#fef2f2' : '#f9fafb',
                      padding: '4px 10px', borderRadius: 8,
                      border: isOverdue ? '1px solid #fecaca' : '1px solid #e5e7eb',
                      whiteSpace: 'nowrap',
                    }}>
                      {isOverdue ? '⚠  ' : '📅 '}{due.toLocaleDateString('en-AU')}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

      </div>
    </div>
  )
}

// ── Entry point ──────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const user = getUser()
  return user?.role === 'Member' ? <MemberDashboard /> : <ManagerDashboard />
}
