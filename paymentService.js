import axios from 'axios';

const FLW_SECRET_KEY = process.env.FLW_SECRET_KEY;

/**
 * Service to initiate Mobile Money Tanzania Charge
 * Supports: M-Pesa, Airtel Money, Tigo Pesa
 */
export const initiateMomoTanzaniaCharge = async ({ 
    phoneNumber, 
    amount, 
    currency = 'TZS', 
    email, 
    fullName, 
    txRef,
    network 
}) => {
    try {
        const response = await axios.post(
            'https://api.flutterwave.com/v3/charges?type=mobile_money_tanzania',
            {
                amount,
                currency,
                email,
                tx_ref: txRef,
                phone_number: phoneNumber,
                fullname: fullName,
                network: network, // Mpesa, Tigo, Airtel
            },
            {
                headers: {
                    Authorization: `Bearer ${FLW_SECRET_KEY}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        return response.data;
    } catch (error) {
        console.error('Flutterwave Charge Error:', error.response?.data || error.message);
        throw new Error(error.response?.data?.message || 'Failed to initiate payment');
    }
};

export const verifyTransaction = async (id) => {
    const response = await axios.get(`https://api.flutterwave.com/v3/transactions/${id}/verify`, {
        headers: { Authorization: `Bearer ${FLW_SECRET_KEY}` },
    });
    return response.data;
};