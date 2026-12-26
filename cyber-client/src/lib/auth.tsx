import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api } from './api'

export type UserRole = 'member' | 'moderator' | 'admin'

export interface AuthUser {
  id: string
  email: string
  name: string
  emailVerified: boolean
  image: string | null
  role: UserRole
  handle: string | null
  bio: string
}

interface SignInInput {
  email: string
  password: string
  rememberMe: boolean
}

interface SignUpInput {
  name: string
  email: string
  password: string
}

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  refreshSession: () => Promise<AuthUser | null>
  signIn: (input: SignInInput) => Promise<AuthUser | null>
  signUp: (input: SignUpInput) => Promise<AuthUser | null>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<void>
  resendVerificationEmail: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshSession = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const response = await api.get<{ user: AuthUser }>('/api/v1/auth/me')
      setUser(response.data.user)
      return response.data.user
    } catch {
      setUser(null)
      return null
    }
  }, [])

  useEffect(() => {
    let active = true
    api
      .get<{ user: AuthUser }>('/api/v1/auth/me')
      .then((response) => {
        if (active) setUser(response.data.user)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const signIn = useCallback(
    async ({ email, password, rememberMe }: SignInInput) => {
      await api.post('/api/auth/sign-in/email', {
        email,
        password,
        rememberMe,
      })
      return refreshSession()
    },
    [refreshSession],
  )

  const signUp = useCallback(
    async ({ name, email, password }: SignUpInput) => {
      await api.post('/api/auth/sign-up/email', {
        name,
        email,
        password,
        callbackURL: `${window.location.origin}/dashboard`,
      })
      return refreshSession()
    },
    [refreshSession],
  )

  const signOut = useCallback(async () => {
    try {
      await api.post('/api/auth/sign-out', {})
    } finally {
      setUser(null)
    }
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    await api.post('/api/auth/request-password-reset', {
      email,
      redirectTo: `${window.location.origin}/login`,
    })
  }, [])

  const resendVerificationEmail = useCallback(async (email: string) => {
    await api.post('/api/auth/send-verification-email', {
      email,
      callbackURL: `${window.location.origin}/dashboard`,
    })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      refreshSession,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      resendVerificationEmail,
    }),
    [
      user,
      loading,
      refreshSession,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      resendVerificationEmail,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
