import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { backend } from '../lib/backend'
import type { User } from '../lib/types'

interface AuthState {
  user: User | null
  loading: boolean
}

const AuthContext = createContext<AuthState>({ user: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, loading: true })

  useEffect(() => {
    let alive = true
    backend.getCurrentUser().then((user) => alive && setState({ user, loading: false }))
    const off = backend.onAuthChange((user) => setState({ user, loading: false }))
    return () => {
      alive = false
      off()
    }
  }, [])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
