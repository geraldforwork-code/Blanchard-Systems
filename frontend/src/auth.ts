export interface AuthUser {
  id: number
  username: string
  role: string
  displayName?: string
}

const KEY = 'banda_user'

export const getUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const setUser = (user: AuthUser) => {
  localStorage.setItem(KEY, JSON.stringify(user))
}

export const clearUser = () => {
  localStorage.removeItem(KEY)
}

export const isLoggedIn = () => getUser() !== null
