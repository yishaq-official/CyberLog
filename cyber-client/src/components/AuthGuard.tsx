import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'

interface AuthGuardProps {
  children: ReactNode
}

export function AuthGuard({ children }: AuthGuardProps) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="auth-guard-loading" role="status" aria-live="polite">
        <span className="pulse-dot" aria-hidden="true" />
        <span className="mono">Verifying session...</span>
      </div>
    )
  }

  if (!user) {
    const nextPath = `${location.pathname}${location.search}`
    return <Navigate to="/login" state={{ from: nextPath }} replace />
  }

  return <>{children}</>
}
