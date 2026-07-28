import api from './axiosInstance.js'

const withdrawService = {
  withdraw: (payload) => api.post('/withdraw/withdraw', payload),
}

export default withdrawService

