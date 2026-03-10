import { useEffect, useState } from 'react'
import axios from 'axios'
import { getUser } from '../auth'

const API = 'http://localhost:5008/api/tasks'

type Priority = 'Low' | 'Medium' | 'High'
type Status = 'Pending' | 'InProgress' | 'Completed' | 'Cancelled'

interface BandTask {
  id?: number
  title: string
  description?: string
  status: Status
  priority: Priority
  dueDate?: string
  assignedTo?: string
}

const empty: BandTask = { title: '', status: 'Pending', priority: 'Medium' }

export default function TasksPage() {
  const user = getUser()
  const [tasks, setTasks] = useState<BandTask[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<BandTask>(empty)

  const load = () => axios.get<BandTask[]>(API).then(r => {
    const all = r.data
    setTasks(user?.role === 'Member'
      ? all.filter(t => t.assignedTo === user.username)
      : all)
  }).catch(() => {})

  useEffect(() => { load() }, [])

  const save = async () => {
    if (editing.id) await axios.put(`${API}/${editing.id}`, editing)
    else await axios.post(API, editing)
    setShowForm(false)
    setEditing(empty)
    load()
  }

  const remove = async (id: number) => {
    await axios.delete(`${API}/${id}`)
    load()
  }

  const statusClass: Record<Status, string> = {
    Pending: 'badge badge-pending',
    InProgress: 'badge badge-inprogress',
    Completed: 'badge badge-completed',
    Cancelled: 'badge badge-cancelled',
  }

  return (
    <div>
      <div className="toolbar">
        <div>
          <h1>Tasks</h1>
          <p className="page-subtitle">Track and manage engagement tasks</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditing(empty); setShowForm(true) }}>+ New Task</button>
      </div>

      {tasks.length === 0 && <p className="empty">No tasks yet. Create one to get started.</p>}

      <div className="card-grid">
        {tasks.map(t => (
          <div className="card" key={t.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <h3>{t.title}</h3>
              <span className={`badge badge-${t.priority.toLowerCase()}`}>{t.priority}</span>
            </div>
            {t.description && <p>{t.description}</p>}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className={statusClass[t.status]}>{t.status}</span>
              {t.assignedTo && <span style={{ fontSize: '0.8rem', color: '#666' }}>👤 {t.assignedTo}</span>}
              {t.dueDate && <span style={{ fontSize: '0.8rem', color: '#666' }}>📅 {t.dueDate.slice(0, 10)}</span>}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.8rem' }}>
              <button className="btn-sm" onClick={() => { setEditing(t); setShowForm(true) }}>Edit</button>
              <button className="btn-sm btn-danger" onClick={() => remove(t.id!)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="form-overlay">
          <div className="form-modal">
            <h2>{editing.id ? 'Edit Task' : 'New Task'}</h2>
            <div><label>Title</label><input value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} /></div>
            <div><label>Description</label><textarea value={editing.description ?? ''} onChange={e => setEditing({ ...editing, description: e.target.value })} /></div>
            <div className="form-row">
              <div><label>Status</label>
                <select value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value as Status })}>
                  {['Pending', 'InProgress', 'Completed', 'Cancelled'].map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div><label>Priority</label>
                <select value={editing.priority} onChange={e => setEditing({ ...editing, priority: e.target.value as Priority })}>
                  {['Low', 'Medium', 'High'].map(p => <option key={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div><label>Assigned To</label><input value={editing.assignedTo ?? ''} onChange={e => setEditing({ ...editing, assignedTo: e.target.value })} /></div>
              <div><label>Due Date</label><input type="date" value={editing.dueDate?.slice(0, 10) ?? ''} onChange={e => setEditing({ ...editing, dueDate: e.target.value })} /></div>
            </div>
            <div className="form-actions">
              <button className="btn-sm" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="btn-primary" onClick={save}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
