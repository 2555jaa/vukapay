import api from './axiosInstance.js'

const authService = {
  register:       (payload) => api.post('/auth/register', payload),
  login:          (payload) => api.post('/auth/login', payload),
  logout:         ()        => api.post('/auth/logout'),
  getMe:          ()        => api.get('/auth/me'),

  // Two-step secure password reset (VULN-01 fix)
  // Step 1: request a reset token for the given contact
  forgotPassword: (payload) => api.post('/auth/forgot', payload),
  // Step 2: submit the received token + new password
  resetPassword:  (payload) => api.post('/auth/reset', payload),
}

export default authService
