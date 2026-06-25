import { dbRun, dbGet } from './database.js';
import { initiateMomoTanzaniaCharge, verifyTransaction } from './paymentService.js';

export const chargePayment = async (req, res) => {
    const { phoneNumber, phone, amount, network, provider, currency } = req.body;
    const targetPhone = phoneNumber || phone;
    const targetNetwork = network || provider;
    const userId = req.userId;

    if (!targetPhone || !amount || !targetNetwork) {
        return res.status(400).json({ message: 'Phone/Network, amount, and network are required.' });
    }

    try {
        // 1. Get user details for the receipt
        const user = await dbGet('SELECT email, full_name FROM users WHERE id = ?', [userId]);
        
        // 2. Create a unique reference
        const txRef = `VUKA-${Date.now()}-${userId}`;

        // 3. Record pending transaction in DB
        // sender_id is 0 or -1 to indicate an external deposit
        await dbRun(
            'INSERT INTO transactions (sender_id, receiver_id, amount, note, tx_ref, status) VALUES (?, ?, ?, ?, ?, ?)',
            [0, userId, amount, `Deposit via ${targetNetwork}`, txRef, 'pending']
        );

        // 4. Call Flutterwave
        const flwResponse = await initiateMomoTanzaniaCharge({
            phoneNumber: targetPhone,
            amount,
            currency: currency || 'TZS',
            email: user.email,
            fullName: user.full_name,
            txRef,
            network: targetNetwork
        });

        res.status(200).json({
            message: 'Payment initiated. Please check your phone for the PIN prompt.',
            data: flwResponse
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const handleWebhook = async (req, res) => {
    // 1. Verify the signature (Secret Hash)
    const secretHash = process.env.FLW_WEBHOOK_HASH;
    const signature = req.headers['verif-hash'];

    if (!signature || signature !== secretHash) {
        return res.status(401).end();
    }

    const payload = req.body;
    const { tx_ref, status, id, amount } = payload.data || payload;

    try {
        // 2. Fetch the transaction from our DB
        const transaction = await dbGet('SELECT * FROM transactions WHERE tx_ref = ?', [tx_ref]);
        if (!transaction) return res.status(404).json({ message: 'Transaction not found' });
        
        if (transaction.status !== 'pending') {
            return res.status(200).json({ message: 'Already processed' });
        }

        if (status === 'successful') {
            // 3. Double check with Flutterwave API (Sanity check)
            const verification = await verifyTransaction(id);
            
            if (verification.status === 'success' && verification.data.amount >= transaction.amount) {
                await dbRun('BEGIN TRANSACTION');
                try {
                    // 4. Update transaction status
                    await dbRun('UPDATE transactions SET status = ? WHERE tx_ref = ?', ['completed', tx_ref]);

                    // 5. Credit user balance
                    await dbRun('UPDATE users SET balance = balance + ? WHERE id = ?', [amount, transaction.receiver_id]);

                    await dbRun('COMMIT');
                    console.log(`Success: Credited ${amount} to user ${transaction.receiver_id}`);
                } catch (dbErr) {
                    await dbRun('ROLLBACK');
                    throw dbErr;
                }
            }
        } else if (status === 'failed') {
            await dbRun('UPDATE transactions SET status = ? WHERE tx_ref = ?', ['failed', tx_ref]);
        }

        res.status(200).send('Webhook Received');
    } catch (error) {
        console.error('Webhook processing error:', error.message);
        res.status(500).send('Internal Server Error');
    }
};