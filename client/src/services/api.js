import api from './axiosInstance.js'

export const transferMoney = (data) => api.post('/transactions/transfer', data)

export default api
