import express from 'express'
import { requireAuth } from './routesMiddleware/requireAuth.js'
import { idempotency } from './routesMiddleware/idempotency.js'
import { sendMoney, listTransactions } from '../src/controllers/transactionsController.js'
import { validateTransfer, validateTransactionsListQuery } from '../src/validation/validationMiddleware.js'
import { sendMoneyLimiter } from '../src/middleware/security.js'

const router = express.Router()

router.get('/',     requireAuth, validateTransactionsListQuery, listTransactions)

// idempotency() sits between auth and business logic:
// - requireAuth ensures we have a valid user
// - idempotency() rejects duplicates before they reach the DB
// - validateTransfer validates the body shape
// - sendMoney executes the transfer
router.post('/send', requireAuth, sendMoneyLimiter, idempotency(), validateTransfer, sendMoney)

export default router
