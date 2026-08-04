import api from './axiosInstance.js'

const userService = {
  getProfile: () => api.get('/user/profile'),
  getBalance: () => api.get('/user/balance'),
  updateSettings: (settings) => api.patch('/user/settings', { settings }),
}

export default userService

