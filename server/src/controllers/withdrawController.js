import { withTransaction } from '../../config/db.js'
import { initiateTransfer } from '../backend-services/flutterwave.js'

// Minimal withdraw placeholder: checks balance + creates a pending withdrawal.
// If you later connect Flutterwave payouts, this is where the payout call will go.
export const withdraw = async (req, res) => {
  const userId = req.user.id

  const { phone, amount, provider, currency, network } = req.body
  const targetPhone = phone
  // Convert amount to strict integer (cents) to eliminate floating-point drift
  const safeAmount = Math.round(Number(amount) * 100)

  if (!phone || isNaN(safeAmount) || safeAmount <= 0) {
    return res.status(400).json({ message: 'Phone and a valid amount are required.' })
  }

  // 1% withdrawal fee using safe integer division
  const fee = Math.floor((safeAmount * 10) / 1000)
  const totalDeduction = safeAmount + fee

  try {
    const result = await withTransaction(async (tx) => {
      // FOR UPDATE acquires an InnoDB row-level exclusive lock on the user row.
      // This prevents any concurrent withdrawal / transfer from reading a stale
      // balance before this transaction commits or rolls back.
      const user = await tx.get(
        'SELECT id, balance, account_status, wallet_status FROM users WHERE id = ? FOR UPDATE',
        [userId],
      )
      if (!user) throw new Error('User not found.')
      if (user.account_status !== 'active' || user.wallet_status !== 'active') {
        throw new Error('Account or wallet is not active.')
      }
      if (user.balance < totalDeduction) throw new Error('Insufficient funds')

      // Deduct balance atomically inside the lock — no concurrent request can
      // read a balance that hasn't yet been updated.
      await tx.run('UPDATE users SET balance = balance - ? WHERE id = ?', [totalDeduction, userId])

      const txRef = `VUKA-WD-${Date.now()}-${userId}`
      await tx.run(
        `INSERT INTO transactions (sender_id, receiver_id, amount, fee, note, tx_ref, status, type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, 0, safeAmount, fee, `Withdrawal via ${provider || network || 'provider'}`, txRef, 'pending', 'withdrawal'],
      )

      return {
        message: 'Withdrawal initiated. You will receive confirmation shortly.',
        transactionId: txRef,
      }
    })

    // Proceed with third-party external API payout call outside the initial database lock
    try {
      await initiateTransfer({
        account_bank: provider || network || 'MPS', // Example mapping
        account_number: targetPhone,
        amount: safeAmount / 100, // Flutterwave usually expects standard currency, not cents!
        currency: currency || 'TZS',
        narration: `Withdrawal via ${provider || network || 'provider'}`,
        reference: result.transactionId,
      })

      // If successful, update the status to 'completed'
      await withTransaction(async (tx) => {
        await tx.run('UPDATE transactions SET status = ? WHERE tx_ref = ?', ['completed', result.transactionId])
      })

      return res.status(200).json(result)
    } catch (payoutError) {
      // THE PAYOUT REJECTED OR FAILED - Execute Compensatory Transaction!
      console.error('Payout failed, executing compensatory refund:', payoutError.message)
      
      await withTransaction(async (tx) => {
        // Lock the user row again
        const user = await tx.get('SELECT id, balance FROM users WHERE id = ? FOR UPDATE', [userId])
        
        if (user) {
          // Refund the exact deducted amount (amount + fee)
          await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [totalDeduction, userId])
        }

        // Mark the transaction as failed/reversed
        await tx.run('UPDATE transactions SET status = ?, note = ? WHERE tx_ref = ?', ['failed', `Reversed: ${payoutError.message}`, result.transactionId])
      })

      return res.status(502).json({
        message: 'Withdrawal failed at provider. Your funds have been reversed to your wallet.',
      })
    }
  } catch (error) {
    console.error('[Withdrawal Error]:', error)
    return res.status(error.message === 'Insufficient funds' ? 400 : 500).json({
      message: error.message === 'Insufficient funds' ? 'Insufficient funds' : 'An internal server error occurred.',
    })
  }
}
