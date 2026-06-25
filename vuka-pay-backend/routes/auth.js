import express from 'express'
import { login, register } from '../src/controllers/authController.js'
import { validateLogin, validateRegister } from '../src/validation/validationMiddleware.js'
import { authLimiter } from '../src/middleware/security.js'

const router = express.Router()

router.post('/register', authLimiter, validateRegister, register)

router.post('/login', authLimiter, validateLogin, login)

export default router

