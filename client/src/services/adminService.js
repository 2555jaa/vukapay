import axios from 'axios'

const ADMIN_TOKEN_KEY = 'vuka-pay.admin.token'
const ADMIN_CSRF_KEY = 'vuka-pay.admin.csrf'

const apiBaseUrl = typeof window !== 'undefined' && import.meta.env.PROD
  ? 'https://vukapay.onrender.com'
  : ''

const adminApi = axios.create({
  baseURL: `${apiBaseUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
})

adminApi.interceptors.request.use((config) => {
  if (typeof window === 'undefined') return config
  const token = window.localStorage.getItem(ADMIN_TOKEN_KEY)
  const csrf = window.localStorage.getItem(ADMIN_CSRF_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  if (csrf) config.headers['x-admin-csrf-token'] = csrf
  return config
})

export default {
  login: (payload) => adminApi.post('/admin/login', payload),
  logout: () => adminApi.post('/admin/logout'),
  me: () => adminApi.get('/admin/me'),
  dashboard: () => adminApi.get('/admin/dashboard'),

  users: (params) => adminApi.get('/admin/users', { params }),
  setUserStatus: (id, payload) => adminApi.patch(`/admin/users/${id}/status`, payload),
  deleteUser: (id) => adminApi.post(`/admin/users/${id}/delete`),

  wallets: () => adminApi.get('/admin/wallets'),
  setWalletStatus: (id, payload) => adminApi.patch(`/admin/wallets/${id}/status`, payload),
  walletHistory: (id) => adminApi.get(`/admin/wallets/${id}/history`),

  transactions: (params) => adminApi.get('/admin/transactions', { params }),
  transactionById: (id) => adminApi.get(`/admin/transactions/${id}`),

  exportTransactionsCsv: (params) => adminApi.get('/admin/transactions/export.csv', { params }),
  exportTransactionsXls: (params) => adminApi.get('/admin/transactions/export.xls', { params }),

  settings: () => adminApi.get('/admin/settings'),
  updateSettings: (payload) => adminApi.patch('/admin/settings', payload),

  auditLogs: () => adminApi.get('/admin/audit-logs'),

  admins: () => adminApi.get('/admin/admins'),
  createAdmin: (payload) => adminApi.post('/admin/admins', payload),
  setAdminStatus: (id, payload) => adminApi.patch(`/admin/admins/${id}`, payload),
}

