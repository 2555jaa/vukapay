import { get as dbGet, run as dbRun } from '../../database.js'


// Minimal withdraw placeholder: checks balance + creates a pending withdrawal.
// If you later connect Flutterwave payouts, this is where the payout call will go.
export const withdraw = async (req, res) => {
  const userId = req.user.id

  const { phone, amount, provider, currency, network } = req.body
  const targetPhone = phone
  const numericAmount = Number(amount)

  if (!targetPhone || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ message: 'Phone and a valid amount are required.' })
  }

  try {
    const user = await dbGet('SELECT balance FROM users WHERE id = ?', [userId])
    if (!user) return res.status(404).json({ message: 'User not found.' })

    if (user.balance < numericAmount) {
      return res.status(400).json({ message: 'Insufficient balance.' })
    }

    await dbRun('BEGIN TRANSACTION')
    try {
      // Deduct balance immediately to prevent double-withdraw
      await dbRun('UPDATE users SET balance = balance - ? WHERE id = ?', [numericAmount, userId])

      const txRef = `VUKA-WD-${Date.now()}-${userId}`

      await dbRun(
        'INSERT INTO transactions (sender_id, receiver_id, amount, note, tx_ref, status) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, 0, numericAmount, `Withdrawal via ${provider || network || 'provider'}`, txRef, 'pending']
      )

      await dbRun('COMMIT')

      return res.status(200).json({
        message: 'Withdrawal initiated. You will receive confirmation shortly.',
        transactionId: txRef,
      })
    } catch (dbErr) {
      await dbRun('ROLLBACK')
      throw dbErr
    }
  } catch (error) {
    return res.status(500).json({ message: error?.message || 'Withdrawal failed.' })
  }
}
