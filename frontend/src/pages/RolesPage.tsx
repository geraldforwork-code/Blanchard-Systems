import { useEffect, useState } from 'react'
import axios from 'axios'

const API = 'http://localhost:5008/api/roles'

interface Role {
  id?: number
  name: string
  description?: string
}

const empty: Role = { name: '' }

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Role>(empty)

  const load = () => axios.get<Role[]>(API).then(r => setRoles(r.data)).catch(() => {})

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

  return (
    <div>
      <div className="toolbar">
        <div>
          <h1>Roles</h1>
          <p className="page-subtitle">Define firm departments and positions</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditing(empty); setShowForm(true) }}>+ New Role</button>
      </div>

      {roles.length === 0 && <p className="empty">No roles defined yet.</p>}

      <div className="card-grid">
        {roles.map(r => (
          <div className="card" key={r.id}>
            <h3>{r.name}</h3>
            {r.description && <p>{r.description}</p>}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.8rem' }}>
              <button className="btn-sm" onClick={() => { setEditing(r); setShowForm(true) }}>Edit</button>
              <button className="btn-sm btn-danger" onClick={() => remove(r.id!)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="form-overlay">
          <div className="form-modal">
            <h2>{editing.id ? 'Edit Role' : 'New Role'}</h2>
            <div><label>Name</label><input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></div>
            <div><label>Description</label><textarea value={editing.description ?? ''} onChange={e => setEditing({ ...editing, description: e.target.value })} /></div>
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
