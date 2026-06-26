import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config({ path: path.join(__dirname, '.env') })

// This backend uses Postgres via ./pg.js.
// SQLite support has been removed.
//
// This file is intentionally kept only to avoid breaking any legacy imports.
// Any attempt to use it will fail loudly.

const REMOVED_ERR = 'SQLite database module removed. Use pg.js (Postgres) instead.'

// Backwards-compatible re-export of the Postgres adapter.
// This prevents legacy imports from failing the server at startup.
import { get, all, run, withTransaction, initDb } from './pg.js'

export const db = null
export { run, get, all, withTransaction, initDb }


