import { useEffect, useState } from 'react'
import axios from 'axios'

const API = 'http://localhost:5008/api/clients'

interface Client {
  id: number
  name: string
  code: string
  type: string
  status: string
  contactPerson?: string
  email?: string
  phone?: string
  address?: string
  industry?: string
  abn?: string
  notes?: string
}

interface ClientForm {
  name: string
  code: string
  type: string
  status: string
  contactPerson: string
  email: string
  phone: string
  address: string
  industry: string
  abn: string
  notes: string
}

const blank: ClientForm = {
  name: '', code: '', type: 'Company', status: 'Active',
  contactPerson: '', email: '', phone: '', address: '', industry: '', abn: '', notes: '',
}

const typeColor: Record<string, string> = {
  Individual: '#0284c7', Company: '#7c3aed', Trust: '#d97706',
  Partnership: '#059669', SMSF: '#db2777', Other: '#6b7280',
}
const typeBg: Record<string, string> = {
  Individual: '#e0f2fe', Company: '#ede9fe', Trust: '#fef3c7',
  Partnership: '#d1fae5', SMSF: '#fce7f3', Other: '#f3f4f6',
}
const statusColor: Record<string, string> = {
  Active: '#0f5132', Inactive: '#842029', Prospect: '#856404',
}
const statusBg: Record<string, string> = {
  Active: '#d1e7dd', Inactive: '#f8d7da', Prospect: '#fff3cd',
}

const CLIENT_TYPES = ['Individual', 'Company', 'Trust', 'Partnership', 'SMSF', 'Other']
const CLIENT_STATUSES = ['Active', 'Inactive', 'Prospect']

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Client | null>(null)
  const [form, setForm] = useState<ClientForm>(blank)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const fetchClients = () => {
    setLoading(true)
    const params: Record<string, string> = {}
    if (search) params.search = search
    if (statusFilter !== 'All') params.status = statusFilter
    axios.get<Client[]>(API, { params })
      .then(r => setClients(r.data))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchClients() }, [search, statusFilter]) // eslint-disable-line

  const openCreate = () => {
    setEditing(null)
    setForm(blank)
    setError('')
    setShowModal(true)
  }

  const openEdit = (c: Client) => {
    setEditing(c)
    setForm({
      name: c.name, code: c.code, type: c.type, status: c.status,
      contactPerson: c.contactPerson ?? '', email: c.email ?? '',
      phone: c.phone ?? '', address: c.address ?? '',
      industry: c.industry ?? '', abn: c.abn ?? '', notes: c.notes ?? '',
    })
    setError('')
    setShowModal(true)
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Client name is required'); return }
    setSaving(true)
    setError('')
    try {
      if (editing) {
        await axios.put(`${API}/${editing.id}`, form)
      } else {
        await axios.post(API, form)
      }
      setShowModal(false)
      fetchClients()
    } catch {
      setError('Failed to save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number, name: string) => {
    if (!confirm(`Delete client "${name}"? This cannot be undone.`)) return
    await axios.delete(`${API}/${id}`)
    fetchClients()
  }

  const set = (k: keyof ClientForm, v: string) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div>
      <div className="toolbar">
        <div>
          <h1>Clients</h1>
          <p className="page-subtitle">Manage accounting firm clients</p>
        </div>
        <button className="btn-primary" onClick={openCreate}>+ New Client</button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem', alignItems: 'center' }}>
        <input
          placeholder="Search clients…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ minWidth: 220 }}
        />
        <div className="filter-pills">
          {['All', ...CLIENT_STATUSES].map(s => (
            <button
              key={s}
              className={`pill${statusFilter === s ? ' active' : ''}`}
              onClick={() => setStatusFilter(s)}
            >{s}</button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="table-wrap">
        {loading
          ? <p className="empty">Loading…</p>
          : clients.length === 0
            ? <p className="empty">No clients found.</p>
            : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Client Name</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Contact Person</th>
                    <th>Email</th>
                    <th>Industry</th>
                    <th>ABN</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map(c => (
                    <tr key={c.id}>
                      <td><code style={{ fontSize: '0.8rem', color: '#666' }}>{c.code}</code></td>
                      <td style={{ fontWeight: 600 }}>{c.name}</td>
                      <td>
                        <span style={{
                          padding: '2px 8px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 600,
                          background: typeBg[c.type] ?? '#eee', color: typeColor[c.type] ?? '#333',
                        }}>{c.type}</span>
                      </td>
                      <td>
                        <span style={{
                          padding: '2px 8px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 600,
                          background: statusBg[c.status] ?? '#eee', color: statusColor[c.status] ?? '#333',
                        }}>{c.status}</span>
                      </td>
                      <td>{c.contactPerson ?? '—'}</td>
                      <td style={{ color: '#0284c7' }}>{c.email ?? '—'}</td>
                      <td>{c.industry ?? '—'}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{c.abn ?? '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button className="btn-sm" onClick={() => openEdit(c)}>Edit</button>
                          <button className="btn-sm btn-danger" onClick={() => remove(c.id, c.name)}>Del</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
        }
      </div>

      {/* Modal */}
      {showModal && (
        <div className="form-overlay" onClick={() => setShowModal(false)}>
          <div className="form-modal" onClick={e => e.stopPropagation()}>
            <h2>{editing ? 'Edit Client' : 'New Client'}</h2>
            <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label>Client Name *</label>
                  <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Apex Building Group Pty Ltd" autoFocus />
                </div>
                <div>
                  <label>Client Code</label>
                  <input value={form.code} onChange={e => set('code', e.target.value)} placeholder="Auto-generated if blank" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label>Type</label>
                  <select value={form.type} onChange={e => set('type', e.target.value)}>
                    {CLIENT_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label>Status</label>
                  <select value={form.status} onChange={e => set('status', e.target.value)}>
                    {CLIENT_STATUSES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label>Contact Person</label>
                  <input value={form.contactPerson} onChange={e => set('contactPerson', e.target.value)} placeholder="John Smith" />
                </div>
                <div>
                  <label>Email</label>
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="accounts@client.com.au" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label>Phone</label>
                  <input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="02 9000 0000" />
                </div>
                <div>
                  <label>Industry</label>
                  <input value={form.industry} onChange={e => set('industry', e.target.value)} placeholder="Construction" />
                </div>
              </div>

              <div>
                <label>Address</label>
                <input value={form.address} onChange={e => set('address', e.target.value)} placeholder="123 Main St, Sydney" />
              </div>

              <div>
                <label>ABN</label>
                <input value={form.abn} onChange={e => set('abn', e.target.value)} placeholder="12 345 678 901" />
              </div>

              <div>
                <label>Notes</label>
                <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Optional notes…" />
              </div>

              {error && <div style={{ background: '#f8d7da', color: '#842029', padding: '0.5rem 0.75rem', borderRadius: 6, fontSize: '0.85rem' }}>{error}</div>}

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Client'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
