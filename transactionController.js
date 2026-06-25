import { dbGet, dbRun } from './database.js';

// @route   POST /api/transactions/send
// @desc    Handle sending money between users
// @access  Private (requires JWT)
export const sendMoney = async (req, res) => {
    const { receiver_email, amount, note } = req.body;
    const senderId = req.userId; // Sender's ID from JWT
    const numericAmount = Number(amount);
    const normalizedReceiver = String(receiver_email || '').trim().toLowerCase();
    const normalizedReceiverPhone = normalizedReceiver.replace(/[\s-]/g, '');

    // Basic validation
    if (!normalizedReceiver || !Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({ message: 'Receiver email and a positive amount are required.' });
    }

    if (!process.env.JWT_SECRET) {
        return res.status(500).json({ message: 'JWT secret is not configured.' });
    }

    try {
        // 1. Get sender's current balance
        const sender = await dbGet('SELECT id, balance FROM users WHERE id = ?', [senderId]);
        if (!sender) {
            return res.status(404).json({ message: 'Sender not found.' });
        }

        // 2. Get receiver's ID
        const receiver = await dbGet(
            'SELECT id, balance FROM users WHERE LOWER(email) = ? OR REPLACE(REPLACE(LOWER(phone), " ", ""), "-", "") = ?',
            [normalizedReceiver, normalizedReceiverPhone],
        );
        if (!receiver) {
            return res.status(404).json({ message: 'Receiver not found.' });
        }

        // Prevent sending money to self
        if (sender.id === receiver.id) {
            return res.status(400).json({ message: 'Cannot send money to yourself.' });
        }

        // 3. Check if sender has sufficient balance
        if (sender.balance < numericAmount) {
            return res.status(400).json({ message: 'Insufficient balance.' });
        }

        // --- Start Database Transaction ---
        // This ensures that all operations (deduct, add, record) either succeed or fail together.
        await dbRun('BEGIN TRANSACTION');

        try {
            // 4. Deduct amount from sender's balance
            await dbRun('UPDATE users SET balance = balance - ? WHERE id = ?', [numericAmount, senderId]);

            // 5. Add amount to receiver's balance
            await dbRun('UPDATE users SET balance = balance + ? WHERE id = ?', [numericAmount, receiver.id]);

            // 6. Record the transaction
            const result = await dbRun(
                'INSERT INTO transactions (sender_id, receiver_id, amount, note, status) VALUES (?, ?, ?, ?, ?)',
                [senderId, receiver.id, numericAmount, note || null, 'completed']
            );

            // If all operations succeed, commit the transaction
            await dbRun('COMMIT');

            res.status(200).json({
                message: 'Money sent successfully!',
                transaction: {
                    id: result.id,
                    senderId,
                    receiverId: receiver.id,
                    amount: numericAmount,
                    note: note || null,
                    status: 'completed',
                },
                senderBalance: sender.balance - numericAmount,
            });

        } catch (transactionError) {
            // If any operation fails, roll back the transaction
            await dbRun('ROLLBACK');
            console.error('Transaction failed, rolling back:', transactionError.message);
            res.status(500).json({ message: 'Transaction failed due to a server error.' });
        }

    } catch (err) {
        console.error('Error sending money:', err.message);
        res.status(500).json({ message: 'Server error' });
    }
};