import api from './axiosInstance.js'

const userService = {
  getProfile: () => api.get('/user/profile'),
  getBalance: () => api.get('/user/balance'),
}

export default userService

