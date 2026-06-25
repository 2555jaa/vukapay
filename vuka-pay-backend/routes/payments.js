import express from 'express'
import { requireAuth } from './routesMiddleware/requireAuth.js'
import { chargePayment, handleWebhook } from '../src/controllers/paymentsController.js'

const router = express.Router()

// Authenticated deposit/charge endpoint
router.post('/charge', requireAuth, chargePayment)

// Webhook is public (Flutterwave callback)
router.post('/webhook', handleWebhook)

export default router

