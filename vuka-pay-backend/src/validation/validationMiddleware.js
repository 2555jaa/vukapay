import { registerSchema, loginSchema, transferSchema, paginationQuerySchema } from './zod.js'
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
