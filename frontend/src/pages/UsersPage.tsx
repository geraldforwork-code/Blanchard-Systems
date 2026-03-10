import { useEffect, useState } from 'react'
import axios from 'axios'

const API = 'http://localhost:5008/api/users'
const ROLES_API = 'http://localhost:5008/api/roles'

interface UserRow {
  id: number
  username: string
  displayName?: string
  email?: string
  systemRole: string
  roleId?: number
  roleName?: string
  createdAt: string
}

interface BandRole { id: number; name: string }

const emptyForm = { username: '', password: '', displayName: '', email: '', systemRole: 'Member', roleId: '' }

const SYSTEM_ROLES = ['Admin', 'Member']

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([])
  const [roles, setRoles] = useState<BandRole[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saveError, setSaveError] = useState('')

  const load = async () => {
    const [u, r] = await Promise.all([
      axios.get<UserRow[]>(API).catch(() => ({ data: [] as UserRow[] })),
      axios.get<BandRole[]>(ROLES_API).catch(() => ({ data: [] as BandRole[] })),
    ])
    setUsers(u.data)
    setRoles(r.data)
  }

  useEffect(() => { load() }, [])

  const openNew = () => { setEditingId(null); setForm(emptyForm); setSaveError(''); setShowForm(true) }
  const openEdit = (u: UserRow) => {
    setEditingId(u.id)
    setForm({ username: u.username, password: '', displayName: u.displayName ?? '', email: u.email ?? '', systemRole: u.systemRole, roleId: u.roleId?.toString() ?? '' })
    setSaveError('')
    setShowForm(true)
  }

  const save = async () => {
    if (!editingId && !form.username.trim()) { setSaveError('Username is required'); return }
    if (!editingId && !form.password.trim()) { setSaveError('Password is required'); return }
    setSaveError('')
    try {
      if (editingId) {
        await axios.put(`${API}/${editingId}`, {
          displayName: form.displayName || null,
          email: form.email || null,
          systemRole: form.systemRole,
          roleId: form.roleId ? parseInt(form.roleId) : null,
          password: form.password || null,
        })
      } else {
        await axios.post(API, {
          username: form.username,
          password: form.password,
          displayName: form.displayName || null,
          email: form.email || null,
          systemRole: form.systemRole,
          roleId: form.roleId ? parseInt(form.roleId) : null,
        })
      }
      setShowForm(false)
      load()
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) setSaveError(err.response?.data?.message ?? 'Failed to save')
      else setSaveError('Failed to save')
    }
  }

  const remove = async (id: number) => {
    if (!confirm('Delete this user?')) return
    await axios.delete(`${API}/${id}`)
    load()
  }

  return (
    <div>
      <div className="toolbar">
        <div>
          <h1>Users</h1>
          <p className="page-subtitle">Manage staff members and their positions</p>
        </div>
        <button className="btn-primary" onClick={openNew}>+ New User</button>
      </div>

      {users.length === 0 && <p className="empty">No users yet.</p>}

      <div className="table-wrap">
        {users.length > 0 && (
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Department / Position</th>
                <th>System Role</th>
                <th>Joined</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>
                    <div className="user-cell">
                      <div className="avatar">{(u.displayName || u.username).charAt(0).toUpperCase()}</div>
                      <div>
                        <div className="user-name">{u.displayName || u.username}</div>
                        <div className="user-sub">@{u.username}</div>
                      </div>
                    </div>
                  </td>
                  <td className="text-muted">{u.email ?? '—'}</td>
                  <td>
                    {u.roleName
                      ? <span className="badge badge-inprogress">{u.roleName}</span>
                      : <span className="text-muted">—</span>}
                  </td>
                  <td>
                    <span className={`badge ${u.systemRole === 'Admin' ? 'badge-high' : 'badge-low'}`}>{u.systemRole}</span>
                  </td>
                  <td className="text-muted">{u.createdAt.slice(0, 10)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                      <button className="btn-sm" onClick={() => openEdit(u)}>Edit</button>
                      <button className="btn-sm btn-danger" onClick={() => remove(u.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <div className="form-overlay">
          <div className="form-modal">
            <h2>{editingId ? 'Edit User' : 'New User'}</h2>

            {!editingId && (
              <div><label>Username *</label>
                <input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} placeholder="e.g. john_doe" />
              </div>
            )}
            <div className="form-row">
              <div><label>Display Name</label>
                <input value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} placeholder="Full name" />
              </div>
              <div><label>Email</label>
                <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" />
              </div>
            </div>
            <div className="form-row">
              <div><label>Department / Position</label>
                <select value={form.roleId} onChange={e => setForm({ ...form, roleId: e.target.value })}>
                  <option value="">— No role —</option>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div><label>System Role</label>
                <select value={form.systemRole} onChange={e => setForm({ ...form, systemRole: e.target.value })}>
                  {SYSTEM_ROLES.map(r => <option key={r}>{r}</option>)}
                </select>
              </div>
            </div>
            <div><label>{editingId ? 'New Password (leave blank to keep)' : 'Password *'}</label>
              <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={editingId ? 'Leave blank to keep current' : 'Set a password'} />
            </div>

            {saveError && <div className="form-error">{saveError}</div>}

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
