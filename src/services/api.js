import axios from 'axios'

const apiBaseUrl = (() => {
  const configured = import.meta.env.VITE_API_BASE_URL
  if (configured) return configured

  // Android Emulator (optional convenience)
  // 10.0.2.2 maps to the host machine from the emulator.
  if (typeof navigator !== 'undefined' && navigator.userAgent?.includes('Android')) {
    return 'http://10.0.2.2:5000'
  }

  // Dev fallback (Vite proxy handles /api -> localhost:5000)
  return '/api'
})()

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem('vuka-pay.token')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
      config.headers['x-auth-token'] = token
    }
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== 'undefined') {
      window.localStorage.removeItem('vuka-pay.token')

      // Clear lightweight cached auth artifacts (if they exist)
      window.localStorage.removeItem('vuka-pay.user')
      window.localStorage.removeItem('vuka-pay.balance')

      // Redirect to login
      try {
        window.location.assign('/login')
      } catch {
        // ignore redirect errors
      }
    }

    return Promise.reject(error)
  },
)


export const transferMoney = (data) => api.post('/transactions/transfer', data)

export default api