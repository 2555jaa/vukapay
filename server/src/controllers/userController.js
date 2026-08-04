import { get } from '../../config/db.js'

export const getBalance = async (req, res) => {
  try {
    const user = await get('SELECT id, full_name, balance, currency FROM users WHERE id = ?', [req.user.id])
    if (!user) return res.status(404).json({ message: 'User not found.' })

    return res.json({
      userId: user.id,
      fullName: user.full_name,
      balance: user.balance,
      currency: user.currency,
    })
  } catch (error) {
    console.error('[User Error]:', error)
    return res.status(500).json({ message: 'An internal server error occurred.' })
  }
}

const LOCATION_MAP = {
  TZS: 'Dar es Salaam, Tanzania',
  KES: 'Nairobi, Kenya',
  UGX: 'Kampala, Uganda',
  RWF: 'Kigali, Rwanda',
  USD: 'United States',
}

export const getProfile = async (req, res) => {
  try {
    const user = await get('SELECT id, full_name, email, phone, balance, currency FROM users WHERE id = ?', [req.user.id])
    if (!user) return res.status(404).json({ message: 'User not found.' })

    const [firstName = '', lastName = ''] = (user.full_name || '').split(' ')
    const location = LOCATION_MAP[user.currency] || 'Tanzania'

    return res.json({
      user: {
        id: user.id,
        fullName: user.full_name,
        firstName,
        lastName,
        email: user.email,
        phone: user.phone,
        contact: user.phone || user.email,
        location,
        balance: user.balance,
        currency: user.currency,
      },
    })
  } catch (error) {
    console.error('[User Error]:', error)
    return res.status(500).json({ message: 'An internal server error occurred.' })
  }
}

export const updateSettings = async (req, res) => {
  try {
    const { settings } = req.body
    return res.json({
      message: 'Settings updated successfully.',
      settings,
    })
  } catch (error) {
    console.error('[User Error]:', error)
    return res.status(500).json({ message: 'Failed to update settings.' })
  }
}
