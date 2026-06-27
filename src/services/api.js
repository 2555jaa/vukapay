import axios from 'axios'

const apiBaseUrl = (() => {
  // Production builds: always use the live Render backend URL.
  if (import.meta.env.PROD) {
    return 'https://vukapay.onrender.com'
  }

  // Development web: use the Vite proxy.
  // (Avoid emulator/localhost fallbacks so production Android never reaches localhost.)
  return '/api'
})()


const api = axios.create({
  baseURL: `${apiBaseUrl}/api`,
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