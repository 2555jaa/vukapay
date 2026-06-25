import { get, run, all, withTransaction } from '../../database.js'
import { buildTransactionsListQuery } from '../services/transactionsList.js'

const normalizeReceiver = (value) => String(value ?? '').trim().toLowerCase()

export const listTransactions = async (req, res) => {
  const { page, pageSize, search, sortBy, sortDir } = req.query
  const userId = req.user.id

  try {
    const { sql, params, countSql, countParams } = buildTransactionsListQuery({
      userId,
      page,
      pageSize,
      search,
      sortBy,
      sortDir,
    })

    const rows = await all(sql, params)
    const [countRow] = await all(countSql, countParams)

    const total = countRow?.total ?? 0
    return res.json({
      data: rows,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    })
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch transactions', error: error?.message })
  }
}

export const sendMoney = async (req, res) => {
  const senderId = req.user.id
  // The validation middleware normalizes the receiver into a single `receiver` field.
  const { receiver, amount, note } = req.body

  const receiverLookup = normalizeReceiver(receiver)

  // Defensive parsing (zod should have already validated, but enforce invariants here too)
  const numericAmount = Number(amount)
  if (isNaN(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ message: 'Amount must be a valid positive number.' })
  }

  try {
    const result = await withTransaction(async () => {
      const sender = await get('SELECT * FROM users WHERE id = ?', [senderId])
      if (!sender) {
        throw new Error('Sender account not found.')
      }

      if (sender.account_status !== 'active' || sender.wallet_status !== 'active') {
        throw new Error('Sender account or wallet is not active.')
      }

      const receiverUser = await get(
        `SELECT * FROM users
         WHERE (email IS NOT NULL AND LOWER(email) = ?)
            OR (phone IS NOT NULL AND LOWER(phone) = ?)
         LIMIT 1`,
        [receiverLookup, receiverLookup],
      )

      if (!receiverUser) {
        throw new Error('Receiver account not found.')
      }

      if (receiverUser.id === sender.id) {
        throw new Error('You cannot send money to yourself.')
      }

      if (receiverUser.account_status === 'disabled' || receiverUser.wallet_status !== 'active') {
        throw new Error('Receiver account or wallet cannot receive transfers.')
      }

      if (sender.balance < numericAmount) {
        throw new Error('Insufficient funds')
      }

      await run('UPDATE users SET balance = balance - ? WHERE id = ?', [numericAmount, sender.id])
      await run('UPDATE users SET balance = balance + ? WHERE id = ?', [numericAmount, receiverUser.id])

      const txRef = `P2P-${Date.now()}-${sender.id}`
      const insertResult = await run(
        `INSERT INTO transactions (sender_id, receiver_id, amount, status, note, tx_ref, type)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [sender.id, receiverUser.id, numericAmount, 'completed', note || null, txRef, 'transfer'],
      )

      const transaction = await get('SELECT * FROM transactions WHERE id = ?', [insertResult.lastID])

      return { message: 'Transfer successful', transaction }
    })

    return res.status(201).json(result)
  } catch (error) {
    return res.status(error.message.includes('Insufficient funds') ? 400 : 500).json({ message: 'Transfer failed.', error: error?.message })
  }
}
