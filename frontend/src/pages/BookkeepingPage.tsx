import { useEffect, useState } from 'react'
import axios from 'axios'

const API = 'http://localhost:5008/api/bookkeeping'

type TxType = 'Income' | 'Expense'

interface Entry {
  id?: number
  type: TxType
  description: string
  amount: number
  category?: string
  date: string
  reference?: string
  notes?: string
}

interface Summary { totalIncome: number; totalExpenses: number; balance: number }

const empty: Entry = { type: 'Income', description: '', amount: 0, date: new Date().toISOString().slice(0, 10) }

const CATEGORIES = ['Gig Fee', 'Equipment', 'Travel', 'Studio', 'Marketing', 'Merchandise', 'Other']

export default function BookkeepingPage() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Entry>(empty)
  const [saveError, setSaveError] = useState('')

  const load = async () => {
    const [e, s] = await Promise.all([
      axios.get<Entry[]>(API).catch(() => ({ data: [] as Entry[] })),
      axios.get<Summary>(`${API}/summary`).catch(() => ({ data: null })),
    ])
    setEntries(e.data)
    setSummary(s.data)
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!editing.description.trim()) { setSaveError('Description is required'); return }
    if (!editing.date) { setSaveError('Date is required'); return }
    setSaveError('')
    try {
      if (editing.id) await axios.put(`${API}/${editing.id}`, editing)
      else await axios.post(API, editing)
      setShowForm(false)
      setEditing(empty)
      load()
    } catch {
      setSaveError('Failed to save. Please check the backend is running.')
    }
  }

  const remove = async (id: number) => {
    await axios.delete(`${API}/${id}`)
    load()
  }

  const fmt = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

  return (
    <div>
      <div className="toolbar">
        <div>
          <h1>Bookkeeping</h1>
          <p className="page-subtitle">Track income and expenses</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditing(empty); setShowForm(true) }}>+ New Entry</button>
      </div>

      {summary && (
        <div className="summary-bar">
          <div className="summary-card"><div className="label">Total Income</div><div className={`value value-income`}>{fmt(summary.totalIncome)}</div></div>
          <div className="summary-card"><div className="label">Total Expenses</div><div className="value value-expense">{fmt(summary.totalExpenses)}</div></div>
          <div className="summary-card"><div className="label">Balance</div><div className="value value-balance">{fmt(summary.balance)}</div></div>
        </div>
      )}

      {entries.length === 0 && <p className="empty">No entries yet.</p>}

      <div className="card-grid">
        {entries.map(e => (
          <div className="card" key={e.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <h3>{e.description}</h3>
              <span className={`badge badge-${e.type.toLowerCase()}`}>{e.type}</span>
            </div>
            <p style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '0.4rem' }}>{fmt(e.amount)}</p>
            <p>{e.date.slice(0, 10)}{e.category ? ` · ${e.category}` : ''}</p>
            {e.reference && <p style={{ color: '#888', fontSize: '0.8rem' }}>Ref: {e.reference}</p>}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.8rem' }}>
              <button className="btn-sm" onClick={() => { setEditing(e); setShowForm(true) }}>Edit</button>
              <button className="btn-sm btn-danger" onClick={() => remove(e.id!)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="form-overlay">
          <div className="form-modal">
            <h2>{editing.id ? 'Edit Entry' : 'New Entry'}</h2>
            <div className="form-row">
              <div><label>Type</label>
                <select value={editing.type} onChange={e => setEditing({ ...editing, type: e.target.value as TxType })}>
                  <option>Income</option>
                  <option>Expense</option>
                </select>
              </div>
              <div><label>Date</label><input type="date" value={editing.date} onChange={e => setEditing({ ...editing, date: e.target.value })} /></div>
            </div>
            <div><label>Description</label><input value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })} /></div>
            <div className="form-row">
              <div><label>Amount ($)</label><input type="number" min="0" step="0.01" value={editing.amount} onChange={e => setEditing({ ...editing, amount: parseFloat(e.target.value) || 0 })} /></div>
              <div><label>Category</label>
                <select value={editing.category ?? ''} onChange={e => setEditing({ ...editing, category: e.target.value })}>
                  <option value="">-- select --</option>
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div><label>Reference</label><input value={editing.reference ?? ''} onChange={e => setEditing({ ...editing, reference: e.target.value })} /></div>
            <div><label>Notes</label><textarea value={editing.notes ?? ''} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></div>
            {saveError && <div style={{ background: '#f8d7da', color: '#842029', padding: '0.5rem 0.8rem', borderRadius: 6, fontSize: '0.85rem' }}>{saveError}</div>}
            <div className="form-actions">
              <button className="btn-sm" onClick={() => { setShowForm(false); setSaveError('') }}>Cancel</button>
              <button className="btn-primary" onClick={save}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
