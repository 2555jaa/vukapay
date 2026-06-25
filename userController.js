import { dbAll, dbGet } from './database.js';

// @route   GET /api/user/balance
// @desc    Get logged-in user's balance
// @access  Private (requires JWT)
export const getUserBalance = async (req, res) => {
    try {
        // req.userId is set by the authMiddleware
        const user = await dbGet('SELECT balance FROM users WHERE id = ?', [req.userId]);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({ balance: user.balance });
    } catch (err) {
        console.error('Error fetching user balance:', err.message);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getUserProfile = async (req, res) => {
    try {
        const user = await dbGet(
            'SELECT id, full_name, email, phone, balance FROM users WHERE id = ?',
            [req.userId],
        );

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const recentTransactions = await dbAll(
            `SELECT id, sender_id, receiver_id, amount, note, status, created_at
             FROM transactions
             WHERE sender_id = ? OR receiver_id = ?
             ORDER BY created_at DESC
             LIMIT 10`,
            [req.userId, req.userId],
        );

        res.json({
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email,
                phone: user.phone,
                balance: user.balance,
            },
            recentTransactions,
        });
    } catch (err) {
        console.error('Error fetching user profile:', err.message);
        res.status(500).json({ message: 'Server error' });
    }
};