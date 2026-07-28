import React, { useState } from 'react';
import api from '../services/api';

const DepositForm = () => {
    const [phoneNumber, setPhoneNumber] = useState('');
    const [amount, setAmount] = useState('');
    const [network, setNetwork] = useState('Mpesa');
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState({ type: '', message: '' });

    const handleDeposit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setStatus({ type: '', message: '' });

        try {
            // The backend paymentController.js expects: phoneNumber, amount, and network.
            // It fetches the email and fullName from the database automatically via req.userId.
            const response = await api.post('/payments/charge', {
                phoneNumber: phoneNumber.trim(),
                amount: parseFloat(amount),
                network: network // Expected values for Flutterwave: 'Mpesa', 'Tigo', or 'Airtel'
            });

            setStatus({ 
                type: 'success', 
                message: response.data.message || 'Payment initiated! Please check your phone for the PIN prompt.' 
            });
        } catch (error) {
            setStatus({ 
                type: 'error', 
                message: error.response?.data?.message || 'Failed to initiate deposit. Please try again.' 
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-md mx-auto p-6 bg-white rounded-xl shadow-lg border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">Deposit via Mobile Money</h2>
            
            <form onSubmit={handleDeposit} className="space-y-5">
                <div>
                    <label className="block text-sm font-semibold text-gray-600 mb-1">Select Network</label>
                    <select 
                        value={network} 
                        onChange={(e) => setNetwork(e.target.value)}
                        className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    >
                        <option value="Mpesa">Vodacom M-Pesa</option>
                        <option value="Tigo">Tigo Pesa</option>
                        <option value="Airtel">Airtel Money</option>
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-semibold text-gray-600 mb-1">Phone Number (Tanzania)</label>
                    <input 
                        type="tel" 
                        placeholder="e.g., 07XXXXXXXX"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        required
                    />
                </div>

                <div>
                    <label className="block text-sm font-semibold text-gray-600 mb-1">Amount (TZS)</label>
                    <input 
                        type="number" 
                        placeholder="Minimum 100 TZS"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        required
                        min="100"
                    />
                </div>

                <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg shadow-md transition-colors disabled:bg-blue-300 disabled:cursor-not-allowed"
                >
                    {loading ? 'Requesting Prompt...' : 'Initiate Deposit'}
                </button>

                {status.message && (
                    <div className={`p-4 rounded-lg text-sm font-medium ${status.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                        {status.message}
                    </div>
                )}
            </form>
        </div>
    );
};

export default DepositForm;