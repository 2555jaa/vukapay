import axios from 'axios'

/**
 * Axios instance for all Vuka Pay API calls.
 *
 * Authentication strategy (post-security hardening):
 *   JWTs are now stored in HttpOnly cookies set by the backend on login.
 *   The browser (and Capacitor WebView) sends these cookies automatically
 *   with every request because `withCredentials: true` is set below.
 *
 *   There is NO manual token reading or localStorage involved in auth.
 *   The 401 interceptor handles session expiry by resetting app state.
 */

// In local development, Vite proxies /api to the Express server so we use a
// relative base URL. In production (or when an explicit env var is set) we
// use the full origin so the browser can send cookies to the correct domain.
const apiBaseUrl =
  (typeof window !== 'undefined' && import.meta.env.VITE_API_BASE_URL) ||
  (import.meta.env.PROD ? 'https://vukapay.onrender.com' : '')

const api = axios.create({
  baseURL: apiBaseUrl ? `${apiBaseUrl}/api` : '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  // Required for HttpOnly cookies to be sent cross-origin and for the browser
  // to accept Set-Cookie headers from the backend.
  withCredentials: true,
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      // The HttpOnly cookie has expired or is missing.
      // If we are already on an auth-related endpoint (e.g. checking session /auth/me,
      // logging in /auth/login), we do NOT redirect. The client code handles these errors.
      // Otherwise, redirect the user back to the root page to sign in again.
      const requestUrl = error.config?.url || ''
      const isAuthRequest = requestUrl.includes('/auth/')

      if (!isAuthRequest) {
        if (typeof window !== 'undefined') {
          try {
            window.location.href = '/'
          } catch {
            // ignore navigation errors in non-browser environments
          }
        }
      }
    }
    return Promise.reject(error)
  },
)

export default api
