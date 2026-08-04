import api from './axiosInstance.js'

const withdrawService = {
  withdraw: (payload) => {
    const idempotencyKey = crypto.randomUUID()
    return api.post('/withdraw/withdraw', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    })
  },
}

export default withdrawService


