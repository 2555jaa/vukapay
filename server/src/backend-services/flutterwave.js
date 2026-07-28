import axios from 'axios'

const FLW_SECRET_KEY = process.env.FLW_SECRET_KEY

export const initiateMomoTanzaniaCharge = async ({
  phoneNumber,
  amount,
  currency = 'TZS',
  email,
  fullName,
  txRef,
  network,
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
        network: network,
      },
      {
        headers: {
          Authorization: `Bearer ${FLW_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
      },
    )

    return response.data
  } catch (error) {
    console.error('Flutterwave Charge Error:', error.response?.data || error.message)
    throw new Error(error.response?.data?.message || 'Failed to initiate payment')
  }
}

export const verifyTransaction = async (id) => {
  const response = await axios.get(
    `https://api.flutterwave.com/v3/transactions/${id}/verify`,
    {
      headers: { Authorization: `Bearer ${FLW_SECRET_KEY}` },
    },
  )

  return response.data
}

export const initiateTransfer = async ({ account_bank, account_number, amount, currency = 'TZS', narration, reference }) => {
  try {
    const response = await axios.post(
      'https://api.flutterwave.com/v3/transfers',
      {
        account_bank,
        account_number,
        amount,
        currency,
        narration,
        reference,
      },
      {
        headers: { Authorization: `Bearer ${FLW_SECRET_KEY}`, 'Content-Type': 'application/json' },
      }
    )
    return response.data
  } catch (error) {
    console.error('Flutterwave Transfer Error:', error.response?.data || error.message)
    throw new Error(error.response?.data?.message || 'Transfer failed')
  }
}
