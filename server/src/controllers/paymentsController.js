import { get as dbGet, run as dbRun, withTransaction } from '../../config/db.js'
import { initiateMomoTanzaniaCharge, verifyTransaction } from '../backend-services/flutterwave.js'

// ---------------------------------------------------------------------------
// POST /api/payments/charge  — Initiate a MoMo deposit via Flutterwave
// ---------------------------------------------------------------------------
export const chargePayment = async (req, res) => {
  const { phoneNumber, phone, amount, network, provider, currency } = req.body
  const targetPhone   = phoneNumber || phone
  const targetNetwork = network || provider
  const userId        = req.user.id

  // Convert amount to strict integer (cents) to eliminate floating-point drift
  const safeAmount = Math.round(Number(amount) * 100)

  if (!targetPhone || isNaN(safeAmount) || safeAmount <= 0 || !targetNetwork) {
    return res.status(400).json({ message: 'Phone, valid amount, and network are required.' })
  }

  try {
    // User lookup is read-only — no balance mutation, so no lock needed here.
    const user = await dbGet('SELECT id, email, full_name FROM users WHERE id = ?', [userId])
    if (!user) return res.status(404).json({ message: 'User not found.' })

    const txRef = `VUKA-${Date.now()}-${userId}`

    // Record the pending deposit before calling Flutterwave. If the API call
    // fails we can still reconcile via the webhook.
    await dbRun(
      `INSERT INTO transactions (sender_id, receiver_id, amount, note, tx_ref, status, type)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [0, userId, safeAmount, `Deposit via ${targetNetwork}`, txRef, 'pending', 'deposit'],
    )

    const flwResponse = await initiateMomoTanzaniaCharge({
      phoneNumber: targetPhone,
      amount,
      currency: currency || 'TZS',
      email:    user.email,
      fullName: user.full_name,
      txRef,
      network:  targetNetwork,
    })

    return res.status(200).json({
      message: 'Payment initiated. Please check your phone for the PIN prompt.',
      data:    flwResponse,
    })
  } catch (error) {
    return res.status(500).json({ message: error?.message || 'Failed to initiate payment' })
  }
}

// ---------------------------------------------------------------------------
// POST /api/payments/webhook  — Flutterwave webhook handler
//
// Race-condition hardening:
//   • The transaction row is fetched with FOR UPDATE inside a DB transaction,
//     so duplicate webhook deliveries cannot both pass the status==='pending'
//     check and credit the user twice.
//   • The user balance is credited inside the same transaction, under the
//     same lock, ensuring atomicity.
// ---------------------------------------------------------------------------
export const handleWebhook = async (req, res) => {
  const secretHash = process.env.FLW_WEBHOOK_HASH
  const signature  = req.headers['verif-hash']

  if (!signature || signature !== secretHash) {
    return res.status(401).end()
  }

  const payload               = req.body
  const { tx_ref, status, id, amount } = payload.data || payload

  try {
    await withTransaction(async (tx) => {
      // Lock the transaction row exclusively. If two webhook deliveries arrive
      // simultaneously, only one will acquire the lock; the other waits and
      // then sees status !== 'pending' and exits cleanly.
      const transaction = await tx.get(
        'SELECT * FROM transactions WHERE tx_ref = ? FOR UPDATE',
        [tx_ref],
      )

      if (!transaction) {
        // Nothing to do — respond 200 so Flutterwave stops retrying.
        return
      }

      // Idempotency guard: already processed (success or failure)
      if (transaction.status !== 'pending') return

      if (status === 'successful') {
        const verification = await verifyTransaction(id)
        
        // Flutterwave returns standard currency (e.g. 10.50), convert back to cents for comparison
        const verifiedSafeAmount = Math.round(Number(verification?.data?.amount) * 100)

        if (
          verification?.status === 'success' &&
          verifiedSafeAmount >= transaction.amount
        ) {
          // Lock the recipient row before crediting
          await tx.get(
            'SELECT id FROM users WHERE id = ? FOR UPDATE',
            [transaction.receiver_id],
          )

          await tx.run(
            'UPDATE transactions SET status = ?, provider = ? WHERE tx_ref = ?',
            ['completed', String(id), tx_ref],
          )
          await tx.run(
            'UPDATE users SET balance = balance + ? WHERE id = ?',
            [transaction.amount, transaction.receiver_id],
          )
        }
      } else if (status === 'failed') {
        await tx.run(
          'UPDATE transactions SET status = ? WHERE tx_ref = ?',
          ['failed', tx_ref],
        )
      }
    })

    return res.status(200).send('Webhook Received')
  } catch (error) {
    console.error('[Payment Error]:', error)
    return res.status(500).json({ message: 'An internal server error occurred.' })
  }
}
