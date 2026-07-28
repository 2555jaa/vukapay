export const apiError = (message, status = 400, extra = {}) => ({
  status,
  message,
  ...extra,
})

