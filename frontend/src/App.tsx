import { useState } from 'react'
import { Routes, Route, NavLink, Navigate } from 'react-router-dom'
import TasksPage from './pages/TasksPage'
import RolesPage from './pages/RolesPage'
import DocumentsPage from './pages/DocumentsPage'
import BookkeepingPage from './pages/BookkeepingPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import UsersPage from './pages/UsersPage'
import WorkflowPage from './pages/WorkflowPage'
import ClientsPage from './pages/ClientsPage'
import StagesPage from './pages/StagesPage'
import TimeTrackingPage from './pages/TimeTrackingPage'
import TimesheetsPage from './pages/TimesheetsPage'
import { getUser, clearUser } from './auth'
import type { AuthUser } from './auth'
import './App.css'

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(getUser)

  if (!user) {
    return <LoginPage onLogin={u => setUser(u)} />
  }

  const logout = () => { clearUser(); setUser(null) }

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">B&amp;A Doc.It</div>
        <span className="nav-section">Main</span>
        <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>📊 Dashboard</NavLink>
        {user.role === 'Admin' && (
          <NavLink to="/clients" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>🏢 Clients</NavLink>
        )}
        <NavLink to="/tasks" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>✅ Tasks</NavLink>
        {user.role === 'Admin' && (
          <NavLink to="/roles" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>🗂️ Roles</NavLink>
        )}
        {user.role === 'Admin' && (
          <NavLink to="/users" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>👥 Staff</NavLink>
        )}
        <NavLink to="/workflow" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>📋 Workflow</NavLink>
        {(user.role === 'Partner' || user.role === 'Admin') && (
          <NavLink to="/workflow/stages" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
            style={{ paddingLeft: '1.6rem', fontSize: '0.8rem', opacity: 0.85 }}>
            ↳ Stages
          </NavLink>
        )}        <span className="nav-section">Time</span>
        <NavLink to="/time" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>⏱ Time Tracking</NavLink>
        <NavLink to="/timesheets" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>📑 Timesheets</NavLink>        <span className="nav-section">Resources</span>
        <NavLink to="/documents" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>� Inbox</NavLink>
        <NavLink to="/bookkeeping" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>💰 Bookkeeping</NavLink>
        <div style={{ flex: 1 }} />
        <div style={{ padding: '0.5rem 0', borderTop: '1px solid #2a2a4a' }}>
          <div style={{ fontSize: '0.78rem', color: '#888', marginBottom: '0.5rem', padding: '0 0.8rem' }}>
            {user.username} · {user.role}
          </div>
          <button onClick={logout} className="nav-link" style={{ background: 'none', border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', color: '#e94560' }}>
            🚪 Sign Out
          </button>
        </div>
      </nav>
      <main className="content">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/roles" element={user.role === 'Admin' ? <RolesPage /> : <Navigate to="/" replace />} />
          <Route path="/users" element={user.role === 'Admin' ? <UsersPage /> : <Navigate to="/" replace />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/bookkeeping" element={<BookkeepingPage />} />
          <Route path="/workflow" element={<WorkflowPage />} />
          <Route path="/workflow/stages" element={<StagesPage />} />
          <Route path="/clients" element={user.role === 'Admin' ? <ClientsPage /> : <Navigate to="/" replace />} />
          <Route path="/time" element={<TimeTrackingPage />} />
          <Route path="/timesheets" element={<TimesheetsPage />} />
        </Routes>
      </main>
    </div>
  )
}
