import api from './axiosInstance.js'

const transactionService = {
  getTransactions: (params) => api.get('/transactions', { params }),
  sendMoney: (payload) => api.post('/transactions/send', payload),
}

export default transactionService

