import { useState } from 'react'
import axios from 'axios'
import { setUser } from '../auth'
import type { AuthUser } from '../auth'

const API = 'http://localhost:5008/api/auth'

interface Props {
  onLogin: (user: AuthUser) => void
}

export default function LoginPage({ onLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password.trim()) { setError('Username and password are required'); return }
    setLoading(true)
    setError('')
    try {
      const res = await axios.post<AuthUser>(`${API}/${mode}`, { username, password })
      setUser(res.data)
      onLogin(res.data)
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message ?? 'An error occurred. Please try again.')
      } else {
        setError('An error occurred. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', background: '#1a1a2e'
    }}>
      <div style={{
        background: '#fff', borderRadius: 14, padding: '2.5rem 2rem',
        width: '100%', maxWidth: 380, boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#e94560', letterSpacing: 1 }}>
            B&amp;A Doc.It
          </div>
          <div style={{ color: '#888', fontSize: '0.9rem', marginTop: 4 }}>
            Accounting Practice Management
          </div>
        </div>

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#444' }}>Username</label>
            <input
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Enter your username"
              autoFocus
            />
          </div>
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#444' }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
          </div>

          {error && (
            <div style={{
              background: '#f8d7da', color: '#842029', padding: '0.6rem 0.8rem',
              borderRadius: 6, fontSize: '0.85rem'
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ marginTop: '0.5rem', padding: '0.7rem', fontSize: '1rem' }}
          >
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '1.2rem', fontSize: '0.85rem', color: '#888' }}>
          {mode === 'login' ? (
            <>Don't have an account?{' '}
              <span style={{ color: '#e94560', cursor: 'pointer', fontWeight: 600 }}
                onClick={() => { setMode('register'); setError('') }}>Register</span>
            </>
          ) : (
            <>Already have an account?{' '}
              <span style={{ color: '#e94560', cursor: 'pointer', fontWeight: 600 }}
                onClick={() => { setMode('login'); setError('') }}>Sign In</span>
            </>
          )}
        </div>

        {mode === 'login' && (
          <div style={{ textAlign: 'center', marginTop: '0.8rem', fontSize: '0.78rem', color: '#bbb' }}>
            Default: <strong>admin</strong> / <strong>admin123</strong>
          </div>
        )}
      </div>
    </div>
  )
}
