#!/usr/bin/env node
/**
 * Seed admin user for backend database
 * Usage: ADMIN_EMAIL=email@example.com ADMIN_PASSWORD=password node scripts/seed-admin.mjs
 */

import 'dotenv/config'
import bcrypt from 'bcryptjs'

import { get, initDb, run } from '../config/db.js'

const name = process.env.ADMIN_NAME || 'Vuka Pay Super Admin'
const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD || ''

if (!email || !password) {
  console.error('ADMIN_EMAIL and ADMIN_PASSWORD are required.')
  process.exit(1)
}

if (password.length < 10) {
  console.error('ADMIN_PASSWORD must be at least 10 characters.')
  process.exit(1)
}

await initDb()

const existing = await get('SELECT id, email FROM admins WHERE email = ? LIMIT 1', [email])
if (existing) {
  console.log(`✅ Admin already exists: ${existing.email}`)
  process.exit(0)
}

const passwordHash = await bcrypt.hash(password, 12)
await run(
  `INSERT INTO admins (name, email, password_hash, role, status, active, verified)
   VALUES (?, ?, ?, 'SUPER_ADMIN', 'active', 1, 1)`,
  [name, email, passwordHash],
)

console.log(`✅ Super admin created: ${email}`)
console.log(`   Password: ${password}`)
