import { useEffect, useState } from 'react'
import axios from 'axios'
import { getUser } from '../auth'

const API = 'http://localhost:5008/api/stages'

interface WorkflowStage {
  id: number
  name: string
  order: number
  color: string
  textColor: string
  createdAt: string
}

interface StageForm {
  name: string
  order: string
  color: string
  textColor: string
}

const PRESET_COLORS: { bg: string; text: string; label: string }[] = [
  { bg: '#dbeafe', text: '#1e40af', label: 'Blue' },
  { bg: '#fef3c7', text: '#92400e', label: 'Yellow' },
  { bg: '#ede9fe', text: '#5b21b6', label: 'Purple' },
  { bg: '#d1fae5', text: '#065f46', label: 'Green' },
  { bg: '#fee2e2', text: '#991b1b', label: 'Red' },
  { bg: '#f3f4f6', text: '#374151', label: 'Gray' },
  { bg: '#fce7f3', text: '#9d174d', label: 'Pink' },
  { bg: '#e0f2fe', text: '#075985', label: 'Sky' },
  { bg: '#fef9c3', text: '#713f12', label: 'Amber' },
  { bg: '#dcfce7', text: '#14532d', label: 'Lime' },
]

const emptyForm: StageForm = { name: '', order: '', color: '#f3f4f6', textColor: '#374151' }

function authHeaders() {
  const user = getUser()
  return user ? { 'X-User-Role': user.role } : {}
}

export default function StagesPage() {
  const user = getUser()
  const isPartner = user?.role === 'Partner' || user?.role === 'Admin'

  const [stages,    setStages]    = useState<WorkflowStage[]>([])
  const [showForm,  setShowForm]  = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form,      setForm]      = useState<StageForm>(emptyForm)
  const [error,     setError]     = useState('')
  const [moving,    setMoving]    = useState<number | null>(null)

  const load = async () => {
    const res = await axios.get<WorkflowStage[]>(API).catch(() => ({ data: [] as WorkflowStage[] }))
    setStages(res.data)
  }

  useEffect(() => { load() }, [])

  const openNew = () => {
    setEditingId(null)
    setForm({ ...emptyForm, order: String((stages.length > 0 ? Math.max(...stages.map(s => s.order)) : 0) + 1) })
    setError('')
    setShowForm(true)
  }

  const openEdit = (s: WorkflowStage) => {
    setEditingId(s.id)
    setForm({ name: s.name, order: String(s.order), color: s.color, textColor: s.textColor })
    setError('')
    setShowForm(true)
  }

  const save = async () => {
    if (!form.name.trim()) { setError('Stage name is required'); return }
    setError('')
    try {
      const payload = {
        name:      form.name.trim(),
        order:     form.order ? parseInt(form.order) : undefined,
        color:     form.color,
        textColor: form.textColor,
      }
      if (editingId) {
        await axios.put(`${API}/${editingId}`, payload, { headers: authHeaders() })
      } else {
        await axios.post(API, payload, { headers: authHeaders() })
      }
      setShowForm(false)
      load()
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) setError(err.response?.data?.message ?? 'Failed to save')
      else setError('Failed to save')
    }
  }

  const remove = async (id: number) => {
    if (!confirm('Delete this stage? Existing binders with this status will keep their status value.')) return
    await axios.delete(`${API}/${id}`, { headers: authHeaders() })
    load()
  }

  const move = async (stage: WorkflowStage, direction: 'up' | 'down') => {
    const sorted = [...stages].sort((a, b) => a.order - b.order)
    const idx = sorted.findIndex(s => s.id === stage.id)
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= sorted.length) return

    setMoving(stage.id)
    const swapStage = sorted[swapIdx]
    const items = [
      { id: stage.id,    order: swapStage.order },
      { id: swapStage.id, order: stage.order },
    ]
    await axios.post(`${API}/reorder`, items, { headers: authHeaders() })
    await load()
    setMoving(null)
  }

  const applyPreset = (preset: { bg: string; text: string }) => {
    setForm({ ...form, color: preset.bg, textColor: preset.text })
  }

  const sorted = [...stages].sort((a, b) => a.order - b.order)

  return (
    <div>
      <div className="toolbar">
        <div>
          <h1>Workflow Stages</h1>
          <p className="page-subtitle">Define the stages binders move through in the workflow pipeline</p>
        </div>
        {isPartner && (
          <button className="btn-primary" onClick={openNew}>+ New Stage</button>
        )}
      </div>

      {!isPartner && (
        <div style={{
          background: '#fef9c3', border: '1px solid #fde047', borderRadius: 10,
          padding: '0.85rem 1.1rem', fontSize: '0.85rem', color: '#713f12',
          display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem',
        }}>
          🔒 Stage management is restricted to the <strong>Partner</strong> role.
          Stage names displayed here are used as status options when routing binders.
        </div>
      )}

      {/* Pipeline preview */}
      {sorted.length > 0 && (
        <div style={{
          background: '#f9fafb', border: '1px solid var(--border)', borderRadius: 10,
          padding: '1rem 1.2rem', marginBottom: '1.5rem',
        }}>
          <p style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)', marginBottom: '0.7rem' }}>
            Pipeline Preview
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 0, flexWrap: 'wrap', rowGap: '0.5rem' }}>
            {sorted.map((s, i) => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center' }}>
                <span style={{
                  background: s.color, color: s.textColor,
                  padding: '5px 14px', borderRadius: 99, fontSize: '0.8rem', fontWeight: 700,
                  border: `1.5px solid ${s.textColor}33`,
                }}>
                  {s.name}
                </span>
                {i < sorted.length - 1 && (
                  <span style={{ color: '#d1d5db', fontSize: '0.9rem', margin: '0 4px' }}>→</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stages list */}
      {sorted.length === 0 && (
        <p className="empty">No stages defined yet. {isPartner ? 'Create one to get started.' : ''}</p>
      )}

      {sorted.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 48 }}>Order</th>
                <th>Stage Name</th>
                <th>Colour</th>
                <th>Preview</th>
                {isPartner && <th></th>}
              </tr>
            </thead>
            <tbody>
              {sorted.map((s, idx) => (
                <tr key={s.id}>
                  <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {s.order}
                  </td>
                  <td style={{ fontWeight: 600 }}>{s.name}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        display: 'inline-block', width: 16, height: 16,
                        borderRadius: 4, background: s.color, border: '1px solid #0002',
                      }} />
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                        {s.color} / {s.textColor}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span style={{
                      background: s.color, color: s.textColor,
                      padding: '3px 12px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 700,
                    }}>
                      {s.name}
                    </span>
                  </td>
                  {isPartner && (
                    <td>
                      <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'flex-end' }}>
                        <button className="btn-sm" title="Move up"
                          disabled={idx === 0 || moving === s.id}
                          onClick={() => move(s, 'up')}
                          style={{ padding: '3px 8px' }}>↑</button>
                        <button className="btn-sm" title="Move down"
                          disabled={idx === sorted.length - 1 || moving === s.id}
                          onClick={() => move(s, 'down')}
                          style={{ padding: '3px 8px' }}>↓</button>
                        <button className="btn-sm" onClick={() => openEdit(s)}>Edit</button>
                        <button className="btn-sm btn-danger" onClick={() => remove(s.id)}>Delete</button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit modal */}
      {showForm && (
        <div className="form-overlay">
          <div className="form-modal" style={{ maxWidth: 440 }}>
            <h2>{editingId ? 'Edit Stage' : 'New Stage'}</h2>

            <div>
              <label>Stage Name *</label>
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Partner Review, Manager Sign-Off…"
                autoFocus
              />
            </div>

            <div>
              <label>Order</label>
              <input
                type="number"
                value={form.order}
                onChange={e => setForm({ ...form, order: e.target.value })}
                placeholder="1, 2, 3…"
                style={{ width: 90 }}
              />
            </div>

            {/* Colour presets */}
            <div>
              <label>Colour</label>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.6rem' }}>
                {PRESET_COLORS.map(p => (
                  <button
                    key={p.bg}
                    title={p.label}
                    onClick={() => applyPreset(p)}
                    style={{
                      width: 28, height: 28, borderRadius: 6, cursor: 'pointer',
                      background: p.bg, border: form.color === p.bg ? `2.5px solid ${p.text}` : '2px solid #0002',
                    }}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Background</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <input type="color" value={form.color}
                      onChange={e => setForm({ ...form, color: e.target.value })}
                      style={{ width: 40, height: 30, padding: 2, border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer' }} />
                    <input value={form.color} onChange={e => setForm({ ...form, color: e.target.value })}
                      style={{ width: 90, fontFamily: 'monospace', fontSize: '0.82rem' }} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Text</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <input type="color" value={form.textColor}
                      onChange={e => setForm({ ...form, textColor: e.target.value })}
                      style={{ width: 40, height: 30, padding: 2, border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer' }} />
                    <input value={form.textColor} onChange={e => setForm({ ...form, textColor: e.target.value })}
                      style={{ width: 90, fontFamily: 'monospace', fontSize: '0.82rem' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Preview */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Preview:</span>
              <span style={{
                background: form.color, color: form.textColor,
                padding: '4px 16px', borderRadius: 99, fontSize: '0.82rem', fontWeight: 700,
              }}>
                {form.name || 'Stage Name'}
              </span>
            </div>

            {error && <div className="form-error">{error}</div>}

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
