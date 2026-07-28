import { 
  registerSchema, loginSchema, transferSchema, paginationQuerySchema, 
  forgotPasswordSchema, resetPasswordSchema, paymentChargeSchema, 
  withdrawSchema, adminStatusSchema, adminNotificationSchema, 
  adminSettingsSchema, adminCreateSchema, adminUpdateSchema 
} from './zod.js'
import { validateRequest, validateQuery } from '../middleware/validateRequest.js'
import { normalizeRegisterLegacyPayload } from './registerNormalizeLegacy.js'

export const validateRegister = [normalizeRegisterLegacyPayload, validateRequest(registerSchema)]
export const validateLogin = validateRequest(loginSchema)


// Transfer payload validation: supports { receiver, amount, note } and also legacy keys.
export const validateTransfer = (req, res, next) => {
  // Normalize legacy keys into transferSchema-compatible keys
  if (req.body && typeof req.body === 'object') {
    const receiver = req.body.receiver || req.body.receiverEmail || req.body.receiver_email || req.body.receiverPhone || req.body.emailOrPhone;
    req.body = {
      receiver,
      amount: req.body.amount,
      note: req.body.note,
    }
  }
  return validateRequest(transferSchema)(req, res, next)
}

export const validateTransactionsListQuery = validateQuery(paginationQuerySchema)

export const validateForgotPassword = validateRequest(forgotPasswordSchema)
export const validateResetPassword  = validateRequest(resetPasswordSchema)

export const validatePaymentCharge = validateRequest(paymentChargeSchema)
export const validateWithdraw = validateRequest(withdrawSchema)

export const validateAdminStatus = validateRequest(adminStatusSchema)
export const validateAdminNotification = validateRequest(adminNotificationSchema)
export const validateAdminSettings = validateRequest(adminSettingsSchema)
export const validateAdminCreate = validateRequest(adminCreateSchema)
export const validateAdminUpdate = validateRequest(adminUpdateSchema)
