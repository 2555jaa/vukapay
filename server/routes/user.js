import express from 'express'
import { requireAuth } from './routesMiddleware/requireAuth.js'
import { getBalance, getProfile, updateSettings } from '../src/controllers/userController.js'

const router = express.Router()

router.get('/balance', requireAuth, getBalance)
router.get('/profile', requireAuth, getProfile)
router.patch('/settings', requireAuth, updateSettings)

export default router

