export const validateRequest = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body)
  if (!result.success) {
    return res.status(400).json({
      message: 'Invalid request payload',
      errors: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
  }
  req.body = result.data
  return next()
}

export const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query)
  if (!result.success) {
    return res.status(400).json({
      message: 'Invalid query parameters',
      errors: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
  }
  req.query = result.data
  return next()
}

