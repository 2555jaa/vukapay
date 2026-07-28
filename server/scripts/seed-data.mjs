#!/usr/bin/env node
/**
 * Seed database with demo data
 * Usage: node scripts/seed-data.mjs [count]
 * Example: node scripts/seed-data.mjs 50
 */

import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { initDb, get, run } from '../config/db.js'

const DEMO_USER_COUNT = parseInt(process.argv[2] || '20', 10)
const DEMO_TRANSACTIONS_PER_USER = 3

// Demo data
const firstNames = ['John', 'Jane', 'Michael', 'Sarah', 'David', 'Emma', 'James', 'Olivia', 'Robert', 'Sophia', 'William', 'Ava', 'Richard', 'Isabella', 'Joseph', 'Mia', 'Thomas', 'Charlotte', 'Charles', 'Amelia']
const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin']
const domains = ['gmail.com', 'yahoo.com', 'outlook.com', 'example.com']

function generatePhoneNumber() {
  return `+255${Math.floor(Math.random() * 900000000 + 100000000)}`
}

function generateEmail() {
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)].toLowerCase()
  const lastName = lastNames[Math.floor(Math.random() * lastNames.length)].toLowerCase()
  const domain = domains[Math.floor(Math.random() * domains.length)]
  const randomNum = Math.floor(Math.random() * 100)
  return `${firstName}.${lastName}${randomNum}@${domain}`
}

function generateTxRef() {
  return `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`
}

async function seedDatabase() {
  console.log('Initializing database...')
  await initDb()

  console.log('Checking existing demo users...')
  const existingCount = await get("SELECT COUNT(*) AS count FROM users WHERE email LIKE '%@example.com%'")
  if (existingCount && existingCount.count > 0) {
    console.log(`Found ${existingCount.count} demo users. Skipping seed.`)
    return
  }

  console.log(`Creating ${DEMO_USER_COUNT} demo users...`)
  const userIds = []
  const passwordHash = await bcrypt.hash('TestPassword123', 12)

  for (let i = 0; i < DEMO_USER_COUNT; i++) {
    const firstName = firstNames[Math.floor(Math.random() * firstNames.length)]
    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)]
    const fullName = `${firstName} ${lastName}`
    const email = generateEmail()
    const phone = generatePhoneNumber()
    // 50k to 1M TZS, now in cents (* 100)
    const balance = (Math.floor(Math.random() * 1000000) + 50000) * 100

    try {
      const result = await run(
        `INSERT INTO users (full_name, email, phone, password_hash, balance, currency, role, account_status, wallet_status, created_at) 
         VALUES (?, ?, ?, ?, ?, 'TZS', 'user', 'active', 'active', DATE_SUB(NOW(), INTERVAL ? DAY))`,
        [fullName, email, phone, passwordHash, balance, Math.floor(Math.random() * 30)],
      )
      userIds.push(result.insertId)
      if ((i + 1) % 5 === 0) console.log(`  Created ${i + 1}/${DEMO_USER_COUNT} users`)
    } catch (err) {
      console.warn(`  Skipped user ${email}: ${err.message}`)
    }
  }

  console.log(`\nCreating transactions...`)
  let transactionCount = 0
  const txCount = Math.min(Math.floor(userIds.length * 2.5), 150)

  for (let i = 0; i < txCount; i++) {
    const senderIdx = i % userIds.length
    let receiverIdx = (i + 1 + Math.floor(Math.random() * (userIds.length - 2))) % userIds.length
    if (receiverIdx >= senderIdx) receiverIdx++ // Avoid sending to self
    const senderId = userIds[senderIdx]
    const receiverId = userIds[receiverIdx] || userIds[0]

    // 5k to 500k TZS, now in cents (* 100)
    const amount = (Math.floor(Math.random() * 500000) + 5000) * 100
    // Generate a random fee, e.g., 0.5% (like p2p) or 1% (like withdrawal)
    const fee = Math.floor((amount * 5) / 1000)
    const types = ['transfer', 'payment', 'withdrawal', 'deposit']
    const type = types[Math.floor(Math.random() * types.length)]
    const statuses = ['completed', 'completed', 'completed', 'pending', 'failed'] // Weighted toward completed
    const status = statuses[Math.floor(Math.random() * statuses.length)]
    const daysAgo = Math.floor(Math.random() * 90)
    const txRef = generateTxRef()

    try {
      await run(
        `INSERT INTO transactions (tx_ref, sender_id, receiver_id, amount, fee, note, status, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))`,
        [txRef, senderId, receiverId, amount, fee, `Note for ${type}`, status, daysAgo],
      )
      transactionCount++
    } catch (err) {
      // Ignore duplicate tx_ref errors
    }
  }

  console.log(`  Created ${transactionCount} transactions`)

  // Create default system settings
  console.log(`\nSetting up system settings...`)
  const settings = [
    ['app_name', 'Vuka Pay'],
    ['support_email', 'support@vuka-pay.com'],
    ['support_phone', '+255620252433'],
    ['daily_transfer_limit', '5000000'],
    ['single_transfer_limit', '1000000'],
    ['maintenance_mode', 'false'],
  ]

  for (const [key, value] of settings) {
    try {
      await run(
        `INSERT INTO system_settings (\`key\`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = value`,
        [key, value],
      )
    } catch (err) {
      // Ignore duplicates
    }
  }

  console.log('\n✅ Database seeded successfully!')
  console.log(`   Users: ${userIds.length}`)
  console.log(`   Transactions: ${transactionCount}`)
  console.log(`   System settings: ${settings.length}`)
  console.log('\nTo create a super admin, run:')
  console.log('   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=SecurePass123 node scripts/seed-admin.mjs')
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
