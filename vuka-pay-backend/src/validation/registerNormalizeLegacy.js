// Middleware to normalize legacy frontend registration payload into backend schema keys.
// Frontend (legacy) shape used in src/pages/Register.jsx:
//   { firstName, lastName, contact, pin, currency }
// Backend expects (zod registerSchema):
//   { full_name, email?, phone?, password, currency? }

export const normalizeRegisterLegacyPayload = (req, res, next) => {
  if (!req.body || typeof req.body !== 'object') return next()

  const hasBackendKeys =
    typeof req.body.full_name === 'string' ||
    typeof req.body.password === 'string' ||
    typeof req.body.email === 'string' ||
    typeof req.body.phone === 'string'

  // If the client already sends backend keys, don't touch payload.
  if (hasBackendKeys) return next()

  const firstName = req.body.firstName
  const lastName = req.body.lastName
  const contact = req.body.contact
  const pin = req.body.pin

  const full_name = `${firstName ?? ''} ${lastName ?? ''}`.trim()
  const password = pin

  const isEmail = typeof contact === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim())

  const email = isEmail ? contact.trim() : undefined
  const phone = !isEmail && typeof contact === 'string' ? contact.trim() : undefined

  req.body = {
    full_name: full_name || undefined,
    email,
    phone,
    password,
    currency: req.body.currency,
  }

  return next()
}

