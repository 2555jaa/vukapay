import { get, run, all, withTransaction } from '../../config/db.js'
import { buildTransactionsListQuery } from '../backend-services/transactionsList.js'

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
    console.error('[Transaction Error]:', error)
    return res.status(500).json({ message: 'An internal server error occurred.' })
  }
}

export const sendMoney = async (req, res) => {
  const senderId = req.user.id
  // The validation middleware normalizes the receiver into a single `receiver` field.
  const { receiver, amount, note } = req.body

  const receiverLookup = normalizeReceiver(receiver)

  // Convert amount to strict integer (cents) to eliminate floating-point drift
  const safeAmount = Math.round(Number(amount) * 100)
  if (isNaN(safeAmount) || safeAmount <= 0) {
    return res.status(400).json({ message: 'Amount must be a valid positive number.' })
  }

  // 0.5% fee using safe integer division
  const fee = Math.floor((safeAmount * 5) / 1000)
  const totalDeduction = safeAmount + fee

  try {
    const result = await withTransaction(async (tx) => {
      // ---------------------------------------------------------------------------
      // Step 1: Resolve receiver identity BEFORE acquiring locks (read-only lookup)
      // ---------------------------------------------------------------------------
      const receiverUser = await tx.get(
        `SELECT id, account_status, wallet_status FROM users
         WHERE (email IS NOT NULL AND LOWER(email) = ?)
            OR (phone IS NOT NULL AND LOWER(phone) = ?)
         LIMIT 1`,
        [receiverLookup, receiverLookup],
      )

      if (!receiverUser) throw new Error('Receiver account not found.')
      if (receiverUser.id === senderId) throw new Error('You cannot send money to yourself.')
      if (receiverUser.account_status === 'disabled' || receiverUser.wallet_status !== 'active') {
        throw new Error('Receiver account or wallet cannot receive transfers.')
      }

      // ---------------------------------------------------------------------------
      // Step 2: Lock both rows in ascending ID order to prevent deadlocks.
      //         InnoDB acquires row-level locks for the duration of the transaction.
      // ---------------------------------------------------------------------------
      const [firstId, secondId] = [senderId, receiverUser.id].sort((a, b) => a - b)

      const firstRow  = await tx.get('SELECT id, balance, account_status, wallet_status FROM users WHERE id = ? FOR UPDATE', [firstId])
      const secondRow = await tx.get('SELECT id, balance, account_status, wallet_status FROM users WHERE id = ? FOR UPDATE', [secondId])

      // Map locked rows back to sender / receiver
      const sender   = firstRow.id  === senderId      ? firstRow  : secondRow
      const receiver = firstRow.id  === receiverUser.id ? firstRow  : secondRow

      if (!sender) throw new Error('Sender account not found.')
      if (sender.account_status !== 'active' || sender.wallet_status !== 'active') {
        throw new Error('Sender account or wallet is not active.')
      }
      if (sender.balance < totalDeduction) throw new Error('Insufficient funds')

      // ---------------------------------------------------------------------------
      // Step 3: Atomic balance update + transaction record
      // ---------------------------------------------------------------------------
      await tx.run('UPDATE users SET balance = balance - ? WHERE id = ?', [totalDeduction, sender.id])
      await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [safeAmount, receiver.id])

      const txRef = `P2P-${Date.now()}-${sender.id}`
      const insertResult = await tx.run(
        `INSERT INTO transactions (sender_id, receiver_id, amount, fee, status, note, tx_ref, type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sender.id, receiver.id, safeAmount, fee, 'completed', note || null, txRef, 'transfer'],
      )

      const transaction = await tx.get('SELECT * FROM transactions WHERE id = ?', [insertResult.insertId])

      return { message: 'Transfer successful', transaction }
    })

    return res.status(201).json(result)
  } catch (error) {
    console.error('[Transfer Error]:', error)
    const isInsufficient = error.message === 'Insufficient funds'
    return res.status(isInsufficient ? 400 : 500).json({ 
      message: isInsufficient ? 'Insufficient funds' : 'An internal server error occurred.'
    })
  }
}
