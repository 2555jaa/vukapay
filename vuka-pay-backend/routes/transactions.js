import express from 'express'
import { requireAuth } from './routesMiddleware/requireAuth.js'
import { sendMoney, listTransactions } from '../src/controllers/transactionsController.js'
import { validateTransfer, validateTransactionsListQuery } from '../src/validation/validationMiddleware.js'
import { sendMoneyLimiter } from '../src/middleware/security.js'

const router = express.Router()

router.get('/', requireAuth, validateTransactionsListQuery, listTransactions)
router.post('/send', requireAuth, sendMoneyLimiter, validateTransfer, sendMoney)

export default router

