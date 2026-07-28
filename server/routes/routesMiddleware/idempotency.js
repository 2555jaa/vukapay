import { redisClient, isRedisConnected } from '../../config/redis.js'

const localFallbackCache = new Set()

/**
 * Idempotency middleware for financial write operations.
 *
 * Requires an `Idempotency-Key` header on every POST request.
 * Callers (frontend, mobile app) must generate a UUID per user-initiated action
 * and include it as:
 *   Idempotency-Key: <uuid>
 *
 * Behaviour:
 *   - First request with a key   → processed normally.
 *   - Duplicate key              → 409 Conflict.
 *   - No key on a POST           → 400 Bad Request.
 *
 * Storage: Redis-backed store with a 24-hour TTL, falling back to local memory if Redis is unavailable.
 */

export const idempotency = () => async (req, res, next) => {
  if (req.method !== 'POST') return next()

  const idempotencyKey = req.headers['idempotency-key']

  if (!idempotencyKey || typeof idempotencyKey !== 'string' || idempotencyKey.trim() === '') {
    return res.status(400).json({
      message: 'Missing required Idempotency-Key header. Generate a unique UUID for each payment attempt.',
    })
  }

  const key = idempotencyKey.trim()

  if (!isRedisConnected) {
    if (localFallbackCache.has(key)) {
      return res.status(409).json({ message: 'A request with this Idempotency-Key is already being processed.' })
    }
    localFallbackCache.add(key)
    setTimeout(() => localFallbackCache.delete(key), 86400000)
    return next()
  }

  try {
    const existing = await redisClient.get(key)
    
    if (existing) {
      return res.status(409).json({
        message: 'A request with this Idempotency-Key is already being processed.',
      })
    }

    await redisClient.set(key, 'processed', { EX: 86400 })
    return next()
  } catch (error) {
    console.error('[Idempotency Error]:', error)
    // If Redis fails, we should probably allow the request to proceed, or block it. 
    // Usually, blocking it is safer to prevent double spend, but returning 500 is standard.
    return res.status(500).json({ message: 'Internal server error processing idempotency.' })
  }
}
