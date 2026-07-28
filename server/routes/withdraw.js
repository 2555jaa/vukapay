import express from 'express'
import { requireAuth } from './routesMiddleware/requireAuth.js'
import { idempotency } from './routesMiddleware/idempotency.js'
import { withdraw } from '../src/controllers/withdrawController.js'
import { validateWithdraw } from '../src/validation/validationMiddleware.js'

const router = express.Router()

// idempotency() prevents double-withdrawals from network retries or double-taps
router.post('/withdraw', requireAuth, idempotency(), validateWithdraw, withdraw)

export default router
