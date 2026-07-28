import { z } from 'zod'

export const registerSchema = z.object({
  full_name: z.string().trim().min(1, 'Full name is required').max(100),
  email: z.string().trim().email('Invalid email').optional().nullable(),
  phone: z.string().trim().min(6, 'Invalid phone').optional().nullable(),
  password: z.string().min(4, 'Password/PIN must be at least 4 characters').max(100),
})

export const loginSchema = z.object({
  emailOrPhone: z.string().trim().min(1, 'Email or phone is required').optional(),
  email: z.string().trim().email('Invalid email').optional(),
  phone: z.string().trim().min(6, 'Invalid phone').optional(),
  password: z.string().min(1, 'Password is required').max(100),
})

export const transferSchema = z.object({
  receiver: z.string({ required_error: 'Receiver is required' }).trim().min(1, 'Receiver is required'),
  // Coerce numeric strings from frontend into numbers and require > 0
  amount: z.coerce.number({ invalid_type_error: 'Amount must be a number' }).positive('Amount must be greater than 0'),
  note: z.string().trim().max(500).optional().nullable(),
})

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(1000).optional().nullable(),
  sortBy: z.enum(['date', 'amount']).default('date'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
})

// ---------------------------------------------------------------------------
// Password reset schemas
// ---------------------------------------------------------------------------
export const forgotPasswordSchema = z.object({
  emailOrPhone: z.string().trim().min(1, 'Email or phone is required'),
})

export const resetPasswordSchema = z.object({
  emailOrPhone: z.string().trim().min(1, 'Email or phone is required'),
  token: z.string().trim().min(1, 'Reset token is required'),
  newPassword: z.string().min(4, 'New password must be at least 4 characters').max(100),
})

export const paymentChargeSchema = z.object({
  amount: z.coerce.number().positive(),
  phone: z.string().trim().min(1, 'Phone is required'),
  network: z.string().trim().optional(),
  provider: z.string().trim().optional(),
})

export const withdrawSchema = z.object({
  amount: z.coerce.number().positive(),
  phone: z.string().trim().min(1, 'Phone is required'),
  provider: z.string().trim().optional(),
  currency: z.string().trim().optional(),
  network: z.string().trim().optional(),
})

export const adminStatusSchema = z.object({
  status: z.string().trim().min(1),
})

export const adminNotificationSchema = z.object({
  is_read: z.boolean(),
})

export const adminSettingsSchema = z.record(z.any())

export const adminCreateSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  password: z.string().min(4),
  role: z.string().optional(),
})

export const adminUpdateSchema = z.object({
  name: z.string().trim().optional(),
  email: z.string().trim().email().optional(),
  role: z.string().optional(),
  status: z.string().optional(),
})

