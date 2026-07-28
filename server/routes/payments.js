import express from 'express'
import { requireAuth } from './routesMiddleware/requireAuth.js'
import { chargePayment, handleWebhook } from '../src/controllers/paymentsController.js'
import { validatePaymentCharge } from '../src/validation/validationMiddleware.js'

const router = express.Router()

// Authenticated deposit/charge endpoint
router.post('/charge', requireAuth, validatePaymentCharge, chargePayment)

// Webhook is public (Flutterwave callback)
router.post('/webhook', handleWebhook)

export default router

