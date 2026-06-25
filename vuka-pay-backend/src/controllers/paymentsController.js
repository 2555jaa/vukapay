import { get as dbGet, run as dbRun } from '../../database.js'
import { initiateMomoTanzaniaCharge, verifyTransaction } from '../services/api.js'



// Deposit/Charge endpoint
export const chargePayment = async (req, res) => {
  const { phoneNumber, phone, amount, network, provider, currency } = req.body
  const targetPhone = phoneNumber || phone
  const targetNetwork = network || provider

  // vuka-pay-backend uses req.user.id
  const userId = req.user.id

  if (!targetPhone || !amount || !targetNetwork) {
    return res
      .status(400)
      .json({ message: 'Phone/Network, amount, and network are required.' })
  }

  try {
    const user = await dbGet('SELECT email, full_name FROM users WHERE id = ?', [userId])

    if (!user) {
      return res.status(404).json({ message: 'User not found.' })
    }

    const txRef = `VUKA-${Date.now()}-${userId}`

    // Record pending deposit transaction
    await dbRun(
      'INSERT INTO transactions (sender_id, receiver_id, amount, note, tx_ref, status) VALUES (?, ?, ?, ?, ?, ?)',
      [0, userId, amount, `Deposit via ${targetNetwork}`, txRef, 'pending']
    )

    const flwResponse = await initiateMomoTanzaniaCharge({
      phoneNumber: targetPhone,
      amount,
      currency: currency || 'TZS',
      email: user.email,
      fullName: user.full_name,
      txRef,
      network: targetNetwork,
    })

    return res.status(200).json({
      message: 'Payment initiated. Please check your phone for the PIN prompt.',
      data: flwResponse,
    })
  } catch (error) {
    return res.status(500).json({ message: error?.message || 'Failed to initiate payment' })
  }
}

// Flutterwave webhook
export const handleWebhook = async (req, res) => {
  const secretHash = process.env.FLW_WEBHOOK_HASH
  const signature = req.headers['verif-hash']

  if (!signature || signature !== secretHash) {
    return res.status(401).end()
  }

  const payload = req.body
  const { tx_ref, status, id, amount } = payload.data || payload

  try {
    const transaction = await dbGet('SELECT * FROM transactions WHERE tx_ref = ?', [tx_ref])
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.status !== 'pending') {
      return res.status(200).json({ message: 'Already processed' })
    }

    if (status === 'successful') {
      const verification = await verifyTransaction(id)

      if (verification?.status === 'success' && verification?.data?.amount >= transaction.amount) {
        await dbRun('BEGIN TRANSACTION')
        try {
          await dbRun('UPDATE transactions SET status = ? WHERE tx_ref = ?', [
            'completed',
            tx_ref,
          ])

          await dbRun('UPDATE users SET balance = balance + ? WHERE id = ?', [
            amount,
            transaction.receiver_id,
          ])

          await dbRun('COMMIT')
        } catch (dbErr) {
          await dbRun('ROLLBACK')
          throw dbErr
        }
      }
    } else if (status === 'failed') {
      await dbRun('UPDATE transactions SET status = ? WHERE tx_ref = ?', ['failed', tx_ref])
    }

    return res.status(200).send('Webhook Received')
  } catch (error) {
    console.error('Webhook processing error:', error?.message)
    return res.status(500).send('Internal Server Error')
  }
}

