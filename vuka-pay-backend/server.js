import 'dotenv/config'
import { startServer } from './src/app.js'

startServer().catch((error) => {
  console.error('Failed to start server:', error?.message || error)
  process.exit(1)
})

