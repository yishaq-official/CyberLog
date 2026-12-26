import axios from 'axios'

const rawBaseUrl = import.meta.env.VITE_API_URL?.trim()
export const API_BASE_URL = (rawBaseUrl || 'http://localhost:3000').replace(
  /\/+$/,
  '',
)

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function getApiErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | {
          message?: unknown
          error?: unknown
          details?: Array<{ path?: unknown; message?: unknown }>
        }
      | undefined
    if (Array.isArray(data?.details) && data.details.length > 0) {
      const formatted = data.details
        .filter(
          (d) =>
            typeof d?.message === 'string' && d.message.trim().length > 0,
        )
        .map((d) =>
          typeof d.path === 'string' && d.path
            ? `${d.path}: ${d.message}`
            : String(d.message),
        )
      if (formatted.length > 0) {
        const base =
          typeof data.message === 'string' && data.message.trim()
            ? `${data.message}: `
            : ''
        return `${base}${formatted.join(' · ')}`
      }
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message
    }
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error
    }
    if (err.code === 'ECONNABORTED') {
      return 'Request timed out. Check that the server is running.'
    }
    if (!err.response) {
      return 'Unable to reach CyberLog API. Verify the backend server is running.'
    }
  }
  return fallback
}

/**
 * Only permit relative in-app paths for post-login redirects (prevents open redirects).
 */
export function sanitizeRedirectPath(target: unknown): string {
  if (
    typeof target === 'string' &&
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.includes('\\')
  ) {
    return target
  }
  return '/'
}
