import { createClient } from 'redis'

export let isRedisConnected = false;

export const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  socket: {
    reconnectStrategy: (retries) => {
      if (retries > 3) {
        console.warn('Redis reconnection limit reached. Falling back to local memory mode.')
        return false // Stop retrying
      }
      return 1000 // wait 1s before retrying
    }
  }
})

redisClient.on('error', (err) => {
  // Suppress verbose reconnect errors during local dev
  isRedisConnected = false;
})

redisClient.on('connect', () => {
  console.log('Connected to Redis')
  isRedisConnected = true;
})

export const connectRedis = async () => {
  try {
    await redisClient.connect()
  } catch (err) {
    console.warn('Failed to connect to Redis on startup. Operating in local memory fallback mode.')
    isRedisConnected = false;
  }
}
