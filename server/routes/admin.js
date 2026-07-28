import express from 'express'

import {
  adminLogin,
  adminLogout,
  createAdmin,
  exportTransactionsCsv,
  exportTransactionsExcel,
  getAdminProfile,
  getDashboard,
  getSettings,
  getTransactionDetails,
  getUserDetails,
  getWalletHistory,
  listAdmins,
  listAllTransactions,
  listAuditLogs,
  listNotifications,
  listUsers,
  listWallets,
  updateAdmin,
  updateNotification,
  updateSettings,
  deleteUser,
  updateUserStatus,
  updateWalletStatus,
} from '../src/controllers/adminController.js'

import { adminAuthLimiter, adminLimiter } from '../src/middleware/security.js'
import {
  ADMIN_PERMISSIONS,
  requireAdminAuth,
  requireAdminCsrf,
  requirePermission,
} from './routesMiddleware/requireAdmin.js'

import {
  validateAdminStatus,
  validateAdminNotification,
  validateAdminSettings,
  validateAdminCreate,
  validateAdminUpdate,
} from '../src/validation/validationMiddleware.js'

const router = express.Router()

router.post('/login', adminAuthLimiter, adminLogin)

router.use(adminLimiter)
router.use(requireAdminAuth)
router.use(requireAdminCsrf)

router.get('/me', getAdminProfile)
router.post('/logout', adminLogout)
router.get('/dashboard', getDashboard)
router.get('/notifications', listNotifications)
router.patch('/notifications/:id', validateAdminNotification, updateNotification)

router.get('/users', requirePermission(ADMIN_PERMISSIONS.VIEW_USERS), listUsers)
router.get('/users/:id', requirePermission(ADMIN_PERMISSIONS.VIEW_USERS), getUserDetails)
router.patch('/users/:id/status', requirePermission(ADMIN_PERMISSIONS.FREEZE_WALLETS), validateAdminStatus, updateUserStatus)
router.post('/users/:id/delete', requirePermission(ADMIN_PERMISSIONS.VIEW_USERS), deleteUser)

router.get('/wallets', requirePermission(ADMIN_PERMISSIONS.VIEW_USERS), listWallets)

router.get('/wallets/:id/history', requirePermission(ADMIN_PERMISSIONS.VIEW_USERS), getWalletHistory)
router.patch('/wallets/:id/status', requirePermission(ADMIN_PERMISSIONS.FREEZE_WALLETS), validateAdminStatus, updateWalletStatus)

router.get('/transactions', requirePermission(ADMIN_PERMISSIONS.VIEW_TRANSACTIONS), listAllTransactions)
router.get('/transactions/export.csv', requirePermission(ADMIN_PERMISSIONS.VIEW_TRANSACTIONS), exportTransactionsCsv)
router.get('/transactions/export.xls', requirePermission(ADMIN_PERMISSIONS.VIEW_TRANSACTIONS), exportTransactionsExcel)
router.get('/transactions/:id', requirePermission(ADMIN_PERMISSIONS.VIEW_TRANSACTIONS), getTransactionDetails)

router.get('/audit-logs', requirePermission(ADMIN_PERMISSIONS.MANAGE_SETTINGS), listAuditLogs)
router.get('/settings', requirePermission(ADMIN_PERMISSIONS.MANAGE_SETTINGS), getSettings)
router.patch('/settings', requirePermission(ADMIN_PERMISSIONS.MANAGE_SETTINGS), validateAdminSettings, updateSettings)

router.get('/admins', requirePermission(ADMIN_PERMISSIONS.MANAGE_ADMINS), listAdmins)
router.post('/admins', requirePermission(ADMIN_PERMISSIONS.MANAGE_ADMINS), validateAdminCreate, createAdmin)
router.patch('/admins/:id', requirePermission(ADMIN_PERMISSIONS.MANAGE_ADMINS), validateAdminUpdate, updateAdmin)

export default router
