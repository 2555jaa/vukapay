import api from './axiosInstance.js'

const transactionService = {
  getTransactions: (params) => api.get('/transactions', { params }),
  sendMoney: (payload) => {
    const idempotencyKey = crypto.randomUUID();
    return api.post('/transactions/send', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey
      }
    });
  },
}

export default transactionService

