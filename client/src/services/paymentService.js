import api from './axiosInstance.js'

const paymentService = {
  charge: (payload) => api.post('/payments/charge', payload),
  webhook: (payload) => api.post('/payments/webhook', payload),
}

export default paymentService

