import { useState, useEffect } from 'react'
import withdrawService from '../services/withdrawService.js'
import { useAuth } from '../hooks/useAuth.js'
import CurrencySelector from '../components/CurrencySelector.jsx'

const EXCHANGE_RATES = {
  TZS: 1,
  KES: 0.086,
  UGX: 0.00027,
  RWF: 0.00084,
}

function Withdraw({ currentUser, balance, onBalanceUpdate, onNavigate, onTransactionCreated }) {
  const { refresh } = useAuth()
  const [formData, setFormData] = useState({
    amount: '',
    provider: 'mpesa',
    phone: '',
    currency: currentUser?.currency || 'TZS',
  })
  const [withdrawStatus, setWithdrawStatus] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (currentUser?.currency) {
      setFormData((current) => ({ ...current, currency: currentUser.currency }))
    }
  }, [currentUser?.currency])

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsLoading(true)
    setWithdrawStatus('')

    if (!formData.amount || !formData.phone) {
      setWithdrawStatus('Please fill in all fields.')
      setIsLoading(false)
      return
    }

    const amountNumber = Number(String(formData.amount).replace(/,/g, ''))
    if (isNaN(amountNumber) || amountNumber <= 0) {
      setWithdrawStatus('Amount must be greater than 0.')
      setIsLoading(false)
      return
    }

    // balance is passed in cents, amountNumber is in base currency units
    if (balance !== null && balance !== undefined && amountNumber > balance / 100) {
      setWithdrawStatus('Insufficient funds.')
      setIsLoading(false)
      return
    }

    try {
      const response = await withdrawService.withdraw({
        amount: Math.round(amountNumber),
        provider: formData.provider,
        phone: formData.phone,
        currency: formData.currency,
      })

      const data = response?.data

      if (typeof refresh === 'function') {
        await refresh()
      }

      if (typeof onBalanceUpdate === 'function' && data?.newBalance !== undefined) {
        onBalanceUpdate(data.newBalance)
      }

      if (typeof onTransactionCreated === 'function') {
        onTransactionCreated({
          id: data?.transactionId || Date.now(),
          name: `${formData.provider.toUpperCase()} withdrawal`,
          phone: formData.phone,
          amount: amountNumber,
          type: 'withdrawal',
          status: 'Completed',
          time: 'Just now',
        })
      }

      setWithdrawStatus(`✓ Withdrawal of ${formData.currency} ${amountNumber.toLocaleString()} initiated!`)
      setFormData({ amount: '', provider: 'mpesa', phone: '', currency: currentUser?.currency || 'TZS' })

      setTimeout(() => {
        if (typeof onNavigate === 'function') {
          onNavigate('dashboard')
        }
      }, 2000)
    } catch (error) {
      const errorMsg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'Could not complete withdrawal. Please try again.'
      setWithdrawStatus(errorMsg)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="app-card rounded-4xl p-5 shell-blur">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
            Cash out
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Withdraw from wallet</h2>
        </div>
        <span className="rounded-full bg-[#e6faf4] px-3 py-1 text-xs font-semibold text-[#0b8d7f]">
          Quick
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-semibold text-[#526c69]">
            Currency
            <CurrencySelector
              name="currency"
              value={formData.currency}
              onChange={handleChange}
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-[#526c69]">
            Amount
            <input
              name="amount"
              inputMode="numeric"
              value={formData.amount}
              onChange={handleChange}
              className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
              placeholder="Enter amount"
            />
          </label>
        </div>

        <label className="grid gap-2 text-sm font-semibold text-[#526c69]">
          Payment Provider
          <select
            name="provider"
            value={formData.provider}
            onChange={handleChange}
            className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
          >
            <option value="mpesa">M-Pesa</option>
            <option value="halopesa">HaloPesa</option>
            <option value="mixx">Mixx by Yas</option>
            <option value="airtel">Airtel Money</option>
            <option value="bank">Bank wallet</option>
          </select>
        </label>

        <label className="grid gap-2 text-sm font-semibold text-[#526c69]">
          Phone number
          <input
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
            placeholder="+255 7XX XXX XXX"
          />
        </label>

        <div className="rounded-3xl bg-[#f3faf9] p-4">
          <p className="text-sm font-semibold text-[#526c69]">Available balance</p>
          <p className="mt-2 text-2xl font-black text-[#071d2b]">{(balance / 100).toLocaleString()}</p>
        </div>

        {withdrawStatus && (
          <div
            className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
              withdrawStatus.startsWith('✓')
                ? 'bg-[#e6faf4] text-[#0b8d7f]'
                : 'bg-[#fff0f0] text-[#c24141]'
            }`}
          >
            {withdrawStatus}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="orange-control rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-50"
        >
          {isLoading ? 'Processing...' : 'Withdraw funds'}
        </button>
      </form>

      <div className="mt-5 rounded-3xl bg-[#f3faf9] p-4 text-sm text-[#526c69]">
        <p className="font-semibold">Exchange Rates (to TZS):</p>
        <div className="mt-2 grid gap-2">
          <p>• 1 KES = {(1 / EXCHANGE_RATES.KES).toFixed(2)} TZS</p>
          <p>• 1 UGX = {(1 / EXCHANGE_RATES.UGX).toFixed(2)} TZS</p>
          <p>• 1 RWF = {(1 / EXCHANGE_RATES.RWF).toFixed(2)} TZS</p>
        </div>
      </div>
    </section>
  )
}

export default Withdraw
