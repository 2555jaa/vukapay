import express from 'express';
import axios from 'axios';
import crypto from 'crypto';

const router = express.Router();

/**
 * Helper to generate Selcom Authentication Headers
 * @param {string} timestamp - ISO 8601 Timestamp
 * @returns {Object} Headers object for Axios
 */
const getSelcomAuthHeaders = (timestamp) => {
    const apiKey = process.env.SELCOM_API_KEY;
    const apiSecret = process.env.SELCOM_API_SECRET;
    
    // Generate Auth-Signature using HMAC-SHA256
    // Formula: Base64(HMAC-SHA256(Secret, "timestamp=" + Timestamp))
    const signature = crypto
        .createHmac('sha256', apiSecret)
        .update(`timestamp=${timestamp}`)
        .digest('base64');

    return {
        'Content-Type': 'application/json',
        'Api-Key': apiKey,
        'Timestamp': timestamp,
        'Auth-Signature': signature,
        // Authorization header typically uses Base64 encoded ApiKey
        'Authorization': `Digest ${Buffer.from(apiKey).toString('base64')}`
    };
};

/**
 * @route POST /api/payments/charge
 * @desc Process mobile money payment via Selcom Utility API
 */
router.post('/charge', async (req, res) => {
    const { phoneNumber, amount, network } = req.body;

    if (!phoneNumber || !amount || !network) {
        return res.status(400).json({ message: 'Missing required parameters: phoneNumber, amount, or network' });
    }

    // 1. Dynamic Network to Selcom Utility Code Mapping
    const networkMap = {
        'MPESA': 'VODCOM',
        'TIGOPESA': 'TIGOPESA',
        'AIRTEL': 'AIRTEL',
        'HALOPESA': 'HALOTEL'
    };

    const utilityCode = networkMap[network.toUpperCase()];
    if (!utilityCode) {
        return res.status(400).json({ message: `Unsupported or invalid network provider: ${network}` });
    }

    // 2. Prepare Selcom Payload
    // We generate a unique transaction ID for reference
    const transId = `VUKA-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    
    const selcomPayload = {
        vendor_id: process.env.SELCOM_VENDOR_ID,
        msisdn: phoneNumber,
        amount: amount,
        utility_code: utilityCode,
        trans_id: transId,
        reference: transId
    };

    try {
        const timestamp = new Date().toISOString();
        const headers = getSelcomAuthHeaders(timestamp);
        const selcomUrl = `${process.env.SELCOM_BASE_URL || 'https://api.selcom.net'}/v1/utility/payment-request`;

        // 3. Call Selcom Utility Payment Request API
        const response = await axios.post(selcomUrl, selcomPayload, { headers });

        // 4. Handle Selcom Response
        if (response.data && response.data.result === 'SUCCESS') {
            return res.json({
                success: true,
                message: 'Payment initiation successful. Please check your phone for the USSD prompt.',
                transactionId: transId,
                data: response.data
            });
        }

        return res.status(400).json({
            success: false,
            message: response.data?.message || 'Selcom initiation failed',
            error: response.data
        });

    } catch (error) {
        console.error('Selcom API Error:', error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: 'Internal server error during Selcom payment processing',
            error: error.message
        });
    }
});

export default router;