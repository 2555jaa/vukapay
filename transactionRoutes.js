import express from 'express';
import authMiddleware from './authMiddleware.js';
import { sendMoney } from './transactionController.js';
import { dbAll } from './database.js';

const router = express.Router();

// Route to send money (protected)
router.post('/send', authMiddleware, sendMoney);

router.get('/', authMiddleware, async (req, res) => {
	try {
		const rows = await dbAll(
			`SELECT t.id, t.sender_id, t.receiver_id, t.amount, t.note, t.status, t.created_at,
					s.full_name AS sender_name,
					r.full_name AS receiver_name
			 FROM transactions t
			 LEFT JOIN users s ON s.id = t.sender_id
			 LEFT JOIN users r ON r.id = t.receiver_id
			 WHERE t.sender_id = ? OR t.receiver_id = ?
			 ORDER BY t.created_at DESC`,
			[req.userId, req.userId],
		);

		res.json({ transactions: rows });
	} catch (error) {
		res.status(500).json({ message: 'Failed to fetch transactions', error: error.message });
	}
});

export default router;