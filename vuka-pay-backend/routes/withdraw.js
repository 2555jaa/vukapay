import express from 'express'
import { requireAuth } from './routesMiddleware/requireAuth.js'
import { withdraw } from '../src/controllers/withdrawController.js'

const router = express.Router()

router.post('/withdraw', requireAuth, withdraw)

export default router

