import { useEffect, useState } from 'react'
import Navbar from './components/Navbar.jsx'
import Sidebar from './components/Sidebar.jsx'
import AppRoutes from './routes/AppRoutes.jsx'
import AdminApp from './admin/AdminApp.jsx'

import api from './services/api.js'
import './App.css'

const STORAGE_KEYS = {
  balance: 'vuka-pay.walletBalance',
  transactions: 'vuka-pay.transactions',
}

const readStoredValue = (key, fallback) => {
  if (typeof window === 'undefined') {
    return fallback
  }

  const storedValue = window.localStorage.getItem(key)

  if (!storedValue) {
    return fallback
  }

  try {
    return JSON.parse(storedValue)
  } catch {
    return fallback
  }
}

const menuItems = [
  { label: 'Home', view: 'home' },
  { label: 'Dashboard', view: 'dashboard' },
  { label: 'Send Money', view: 'send' },
  { label: 'Transactions', view: 'transactions' },
  { label: 'Profile', view: 'profile' },
  { label: 'Settings', view: 'settings' },
]

function UserApp() {
  const [activeView, setActiveView] = useState('login')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [theme, setTheme] = useState('light')
  const [isSyncingSession, setIsSyncingSession] = useState(() =>
    Boolean(typeof window !== 'undefined' && window.localStorage.getItem('vuka-pay.token')),
  )
  const [walletBalance, setWalletBalance] = useState(() => readStoredValue(STORAGE_KEYS.balance, 0))
  const [statusMessage, setStatusMessage] = useState('Ready to send funds securely.')
  const [latestTransaction, setLatestTransaction] = useState(null)
  const [formData, setFormData] = useState({
    recipient: '',
    phone: '',
    amount: '',
    network: '',
    note: '',
  })
  const [transactions, setTransactions] = useState(() => readStoredValue(STORAGE_KEYS.transactions, []))
  const [userSettings, setUserSettings] = useState({
    biometricApproval: true,
    transferAlert: true,
    deviceVerification: false,
    autoReceipt: true,
  })

  const handleBalanceUpdate = (nextBalance) => {
    if (Number.isFinite(Number(nextBalance))) {
      setWalletBalance(Number(nextBalance))
    }
  }

  const handleTransactionCreated = (transaction) => {
    setTransactions((current) => [transaction, ...current])
    setLatestTransaction(transaction)
  }

  useEffect(() => {
    let isMounted = true

    const syncSession = async () => {
      const token = localStorage.getItem('vuka-pay.token')


      if (!token) {
        if (isMounted) {
          setIsSyncingSession(false)
        }
        return
      }

      try {
        const { data } = await api.get('/user/profile')

        if (!isMounted) return

        setCurrentUser(data.user)
        setWalletBalance((current) => data.user.balance ?? current)

        const [txResp] = await Promise.all([
          api.get('/transactions'),
        ])
        setTransactions(txResp?.data?.data ?? txResp?.data?.transactions ?? txResp?.data ?? [])

        setIsAuthenticated(true)
        setActiveView('home')
      } catch {
        localStorage.removeItem('vuka-pay.token')

        if (isMounted) {
          setIsAuthenticated(false)
        }
      } finally {
        if (isMounted) {
          setIsSyncingSession(false)
        }
      }
    }

    syncSession()

    return () => {
      isMounted = false
    }
  }, [])

  const handleFieldChange = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const handleTransferSubmit = (event) => {
    event.preventDefault()
    setAuthError('')

    const amountNumber = Number(formData.amount.replace(/,/g, ''))

    if (!formData.recipient.trim() || !formData.phone.trim() || !amountNumber) {
      setStatusMessage('Enter a recipient, phone number, and amount.')
      return
    }



    setAuthLoading(true)
    api
      .post('/transactions/send', {
        receiver_email: formData.phone,
        amount: amountNumber,
        note: formData.note,
      })
      .then(async ({ data }) => {
        const receipt = {
          id: data?.transaction?.id || Date.now(),
          name: formData.recipient,
          phone: formData.phone,
          amount: amountNumber,
          type: 'transfer',
          status: 'Completed',
          time: 'Just now',
        }

        // Wallet balance and transaction history must be authoritative from the backend.
        const [balanceResp, txResp] = await Promise.all([
          api.get('/user/balance'),
          api.get('/transactions'),
        ])
        const balancePayload = balanceResp?.data
        const txPayload = txResp?.data
        setWalletBalance(balancePayload?.balance ?? balancePayload?.user?.balance ?? walletBalance)
        setTransactions(txPayload?.data ?? txPayload?.transactions ?? txPayload ?? [])
        setLatestTransaction(receipt)
        setStatusMessage(data?.message || `Sent RWF ${amountNumber.toLocaleString()} to ${formData.recipient}.`)
        setActiveView('send')
        setFormData((current) => ({
          ...current,
          amount: '',
          note: '',
        }))
      })
      .catch((error) => {
        const message = error?.response?.data?.message || 'Transfer failed. Please try again.'
        setStatusMessage(message)
      })
      .finally(() => {
        setAuthLoading(false)
      })
  }

  const handleThemeToggle = () => {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'))
  }

  const handleSettingChange = (setting, value) => {
    setUserSettings((current) => ({
      ...current,
      [setting]: value,
    }))
    // Here you could also add an API call to persist the setting on the backend
  }

  const normalizeContact = (value) => value.replace(/\s/g, '').trim().toLowerCase()

  const handleLogin = ({ contact, pin }) => {
    const payload = { emailOrPhone: contact, password: pin }
    setAuthLoading(true)

    api
      .post('/auth/login', payload)
      .then(({ data }) => {
        if (!data || (data.message && !data.token)) {
          setAuthError(data?.message || 'Login failed.')
          return
        }

        localStorage.setItem('vuka-pay.token', data.token)
        setAuthError('')
        setCurrentUser(data.user)
        setWalletBalance(data.user.balance ?? walletBalance)
        setIsAuthenticated(true)
        setActiveView('home')
      })
      .catch((error) => {
        setAuthError(error?.response?.data?.message || 'Login failed. Could not reach server.')
      })
      .finally(() => {
        setAuthLoading(false)
      })
  }

  const handleRegister = ({ firstName, lastName, contact, pin, currency }) => {
    const normalizedContact = normalizeContact(contact)
 
    if (!firstName.trim() || !lastName.trim() || !normalizedContact || pin.length < 4) {
      setAuthError('Fill in your name, contact, and a PIN with at least 4 digits.')
      return
    }

    const isEmail = normalizedContact.includes('@')
    const payload = {
      full_name: `${firstName.trim()} ${lastName.trim()}`,
      password: pin,
      currency: currency,
    }

    if (isEmail) payload.email = normalizedContact;
    else payload.phone = normalizedContact;

    setAuthLoading(true)

    api
      .post('/auth/register', payload)
      .then(({ data }) => {
        if (!data || (data.message && !data.token)) {
          setAuthError(data?.message || 'Registration failed.')
          return
        }

        setAuthError('')
        setStatusMessage('Account created successfully! Please log in.')
        setActiveView('login')
      })
      .catch((error) => {
        setAuthError(error?.response?.data?.message || 'Registration failed. Could not reach server.')
      })
      .finally(() => {
        setAuthLoading(false)
      })
  }

  const handleResetPassword = ({ contact, newPin }) => {
    if (!contact.trim() || !newPin.trim()) {
      setAuthError('Please enter both your contact and a new PIN.')
      return
    }

    const payload = { emailOrPhone: contact, newPassword: newPin }
    setAuthLoading(true)

    api
      .post('/auth/reset', payload)
      .then(({ data }) => {
        if (!data || (data.message && data.message.toLowerCase().includes('failed'))) {
          setAuthError(data?.message || 'Reset failed.')
          return
        }

        setAuthError('')
        setStatusMessage('PIN reset successful. Please log in.')
        setActiveView('login')
      })
      .catch((error) => {
        setAuthError(error?.response?.data?.message || 'Reset failed. Could not reach server.')
      })
      .finally(() => {
        setAuthLoading(false)
      })
  }

  const handleLogout = () => {
    api.post('/auth/logout').finally(() => {
      localStorage.removeItem('vuka-pay.token')
      setIsAuthenticated(false)
      setCurrentUser(null)
      setIsSidebarOpen(false)
      setAuthError('')
      setActiveView('login')
    })
  }

  const handleNavigate = (view) => {
    if (!isAuthenticated && !['login', 'register', 'reset-password'].includes(view)) {
      setActiveView('login')
      return
    }

    if (view === 'login' || view === 'register') {
      setAuthError('')
    }

    setActiveView(view)
    setIsSidebarOpen(false)
  }

  if (isSyncingSession) {
    return (
      <div className={`min-h-screen bg-[radial-gradient(circle_at_82%_0%,rgba(18,156,143,0.16),transparent_30%),linear-gradient(180deg,#f3faf9_0%,#edf5f4_52%,#f8fbfb_100%)] px-4 py-4 text-[#071d2b] transition-colors sm:px-6 lg:px-8 ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
        <main className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-xl flex-col justify-center gap-4">
          <section className="app-card shell-blur rounded-4xl p-5 text-center">
            <p className="text-sm font-semibold text-[#0b8d7f]">Restoring your session...</p>
          </section>
        </main>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className={`min-h-screen bg-[radial-gradient(circle_at_82%_0%,rgba(18,156,143,0.16),transparent_30%),linear-gradient(180deg,#f3faf9_0%,#edf5f4_52%,#f8fbfb_100%)] px-4 py-4 text-[#071d2b] transition-colors sm:px-6 lg:px-8 ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
        <main className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-xl flex-col justify-center gap-4">
          <header className="app-card shell-blur flex items-center justify-between rounded-4xl px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Vuka Pay</p>
              <h1 className="mt-1 text-2xl font-bold text-[#071d2b]">
                {activeView === 'register' ? 'Create your wallet' : activeView === 'reset-password' ? 'Reset your PIN' : 'Welcome back'}
              </h1>
            </div>

            <button
              type="button"
              onClick={handleThemeToggle}
              className="soft-control rounded-full border border-white px-4 py-2 text-sm font-semibold text-[#0b6f65] transition hover:-translate-y-0.5"
            >
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
          </header>

          <AppRoutes
            activeView={['register', 'reset-password'].includes(activeView) ? activeView : 'login'}
            authError={authError}
            authLoading={authLoading}
            onLogin={handleLogin}
            onNavigate={handleNavigate}
            onRegister={handleRegister}
            onResetPassword={handleResetPassword}
            statusMessage={statusMessage}
              userSettings={userSettings}
              onSettingChange={handleSettingChange}
          />
        </main>
      </div>
    )
  }

  return (
    <div className={`min-h-screen bg-[radial-gradient(circle_at_82%_0%,rgba(18,156,143,0.16),transparent_30%),linear-gradient(180deg,#f3faf9_0%,#edf5f4_52%,#f8fbfb_100%)] px-4 py-4 text-[#071d2b] transition-colors sm:px-6 lg:px-8 ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-7xl flex-col gap-4 lg:flex-row">
        <Sidebar
          activeView={activeView}
          isOpen={isSidebarOpen}
          items={menuItems}
          onNavigate={handleNavigate}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="flex-1 space-y-4">
          <Navbar
            activeView={activeView}
            balance={walletBalance}
            isSidebarOpen={isSidebarOpen}
            theme={theme}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onToggleSidebar={() => setIsSidebarOpen((current) => !current)}
            onToggleTheme={handleThemeToggle}
          />

          <section className="space-y-4">
            <AppRoutes
              activeView={activeView}
              balance={walletBalance}
              currentUser={currentUser}
              onBalanceUpdate={handleBalanceUpdate}
              formData={formData}
              latestTransaction={latestTransaction}
              authLoading={authLoading}
              onFieldChange={handleFieldChange}
              onLogout={handleLogout}
              onNavigate={handleNavigate}
              onSubmitTransfer={handleTransferSubmit}
              onToggleTheme={handleThemeToggle}
              onTransactionCreated={handleTransactionCreated}
              statusMessage={statusMessage}
              theme={theme}
              userSettings={userSettings}
              onSettingChange={handleSettingChange}
              transactions={transactions}
              onResetPassword={handleResetPassword}
            />
          </section>
        </main>
      </div>
    </div>
  )
}

function App() {
  // Prefer React Router-style routing for SPA: delegate /admin paths to AdminApp
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return <AdminApp />
  }

  return <UserApp />
}

export default App
