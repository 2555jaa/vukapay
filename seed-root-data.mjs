#!/usr/bin/env node
/**
 * Seed root database with demo data
 * Usage: node seed-root-data.mjs [count]
 */

import 'dotenv/config'
import bcrypt from 'bcrypt'
import crypto from 'crypto'
import { initDb, all, get, run } from './database.js'

const DEMO_USER_COUNT = parseInt(process.argv[2] || '50', 10)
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
    const balance = Math.floor(Math.random() * 1000000) + 50000 // 50k to 1M TZS

    try {
      const result = await run(
        `INSERT INTO users (full_name, email, phone, password_hash, balance, currency, role, account_status, wallet_status, created_at)
         VALUES (?, ?, ?, ?, ?, 'TZS', 'user', 'active', 'active', datetime('now', '-' || ? || ' days'))`,
        [fullName, email, phone, passwordHash, balance, Math.floor(Math.random() * 30)]
      )
      userIds.push(result.lastID)
      if ((i + 1) % 5 === 0) console.log(`  Created ${i + 1}/${DEMO_USER_COUNT} users`)
    } catch (err) {
      console.warn(`  Skipped user ${email}: ${err.message}`)
    }
  }

  console.log(`\nCreating transactions...`)
  let transactionCount = 0
  const txCount = Math.min(Math.floor(userIds.length * 2.5), 150)
  
  console.log(`  userIds count: ${userIds.length}, txCount: ${txCount}`)

  for (let i = 0; i < txCount; i++) {
    const senderIdx = i % userIds.length
    const receiverIdx = (i + 1 + Math.floor(Math.random() * (userIds.length - 1))) % userIds.length
    
    const senderId = userIds[senderIdx]
    const receiverId = userIds[receiverIdx]

    const amount = Math.floor(Math.random() * 500000) + 5000 // 5k to 500k TZS
    const types = ['transfer', 'payment', 'withdrawal', 'deposit']
    const type = types[Math.floor(Math.random() * types.length)]
    const statuses = ['completed', 'completed', 'completed', 'pending', 'failed'] // Weighted toward completed
    const status = statuses[Math.floor(Math.random() * statuses.length)]
    const daysAgo = Math.floor(Math.random() * 90)
    const txRef = generateTxRef()

    try {
      await run(
        `INSERT INTO transactions (tx_ref, sender_id, receiver_id, amount, type, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-' || ? || ' days'))`,
        [txRef, senderId, receiverId, amount, type, status, daysAgo]
      )
      transactionCount++
    } catch (err) {
      console.warn(`  Tx failed [${i}]: ${err.message}`)
    }
  }

  console.log(`  Created ${transactionCount} transactions`)

  // Create default system settings
  console.log(`\nSetting up system settings...`)
  const settings = [
    ['app_name', 'Vuka Pay'],
    ['support_email', 'support@vuka-pay.com'],
    ['support_phone', '+255123456789'],
    ['daily_transfer_limit', '5000000'],
    ['single_transfer_limit', '1000000'],
    ['maintenance_mode', 'false'],
  ]

  for (const [key, value] of settings) {
    try {
      await run(
        `INSERT INTO system_settings (key, value) VALUES (?, ?)`,
        [key, value]
      )
    } catch (err) {
      // Ignore duplicates
    }
  }

  console.log('\n✅ Database seeded successfully!')
  console.log(`   Users: ${userIds.length}`)
  console.log(`   Transactions: ${transactionCount}`)
  console.log(`   System settings: ${settings.length}`)
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
