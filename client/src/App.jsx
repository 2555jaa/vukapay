import { useEffect, useState } from 'react'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import Navbar from './components/Navbar.jsx'
import Sidebar from './components/Sidebar.jsx'
import AppRoutes from './routes/AppRoutes.jsx'
import AdminApp from './admin/AdminApp.jsx'

import AuthProvider from './context/AuthContext.jsx'
import { useAuth } from './hooks/useAuth.js'
import authService from './services/authService.js'
import transactionService from './services/transactionService.js'
import userService from './services/userService.js'

import './App.css'

const menuItems = [
  { label: 'Home', view: 'home' },
  { label: 'Dashboard', view: 'dashboard' },
  { label: 'Send Money', view: 'send' },
  { label: 'Transactions', view: 'transactions' },
  { label: 'Profile', view: 'profile' },
  { label: 'Settings', view: 'settings' },
]

function UserAppInner() {
  const { currentUser, walletBalance, transactions, setTransactions, setWalletBalance, authState, loading: authLoadingGlobal, login, register, logout, refresh } = useAuth()

  const [activeView, setActiveView] = useState('login')

  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [theme, setTheme] = useState('light')
  const [statusMessage, setStatusMessage] = useState('Ready to send funds securely.')
  const [latestTransaction, setLatestTransaction] = useState(null)
  const [formData, setFormData] = useState({
    recipient: '',
    phone: '',
    amount: '',
    network: '',
    note: '',
  })
  const [userSettings, setUserSettings] = useState({
    biometricApproval: true,
    transferAlert: true,
    deviceVerification: false,
    autoReceipt: true,
  })

  const isAuthenticated = authState === 'authenticated'
  const isSyncingSession = authLoadingGlobal

  useEffect(() => {
    if (authState === 'authenticated' && ['login', 'register', 'reset-password'].includes(activeView)) {
      setActiveView('home')
    } else if (authState === 'anonymous' && !['login', 'register', 'reset-password'].includes(activeView)) {
      setActiveView('login')
    }
  }, [authState, activeView])


  const handleBalanceUpdate = (nextBalance) => {
    if (Number.isFinite(Number(nextBalance))) {
      setWalletBalance(Number(nextBalance))
    }
  }

  const handleTransactionCreated = (transaction) => {
    setTransactions((current) => [transaction, ...current])
    setLatestTransaction(transaction)
  }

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
    transactionService
      .sendMoney({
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

        await refresh()
        setLatestTransaction(receipt)
        setStatusMessage(data?.message || `Sent TZS ${amountNumber.toLocaleString()} to ${formData.recipient}.`)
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
    setUserSettings((current) => {
      const updated = { ...current, [setting]: value }
      userService.updateSettings(updated).catch((err) => {
        console.error('Failed to persist settings:', err)
      })
      return updated
    })
  }

  const normalizeContact = (value) => value.replace(/\s/g, '').trim().toLowerCase()

  const handleLogin = ({ contact, pin }) => {
    const payload = { emailOrPhone: contact, password: pin }
    setAuthLoading(true)
    setAuthError('')

    login(payload)
      .then(() => {
        setActiveView('home')
      })
      .catch((error) => {
        setAuthError(error || 'Login failed. Could not reach server.')
      })
      .finally(() => {
        setAuthLoading(false)
      })
  }

  const handleRegister = ({ firstName, lastName, email, phone, pin, currency }) => {
    const normalizedEmail = email ? email.trim().toLowerCase() : ''
    const normalizedPhone = phone ? normalizeContact(phone) : ''
 
    if (!firstName.trim() || !lastName.trim() || (!normalizedEmail && !normalizedPhone) || pin.length < 4) {
      setAuthError('Fill in your name, email or phone, and a PIN with at least 4 digits.')
      return
    }

    const payload = {
      full_name: `${firstName.trim()} ${lastName.trim()}`,
      password: pin,
      currency: currency,
    }

    if (normalizedEmail) payload.email = normalizedEmail;
    if (normalizedPhone) payload.phone = normalizedPhone;

    setAuthLoading(true)
    setAuthError('')

    register(payload)
      .then(({ message }) => {
        setAuthError('')
        setStatusMessage(message || 'Account created successfully! Please log in.')
        setActiveView('login')
      })
      .catch((error) => {
        setAuthError(error || 'Registration failed. Could not reach server.')
      })
      .finally(() => {
        setAuthLoading(false)
      })
  }

  // Step 1: request a reset token — returns the raw token in dev mode
  const handleForgot = async (contact) => {
    setAuthLoading(true)
    setAuthError('')
    try {
      const { data } = await authService.forgotPassword({ emailOrPhone: contact })
      setStatusMessage(data?.message || 'Token generated. Check your contact.')
      return data // may include { resetToken } in development
    } catch (error) {
      setAuthError(error?.response?.data?.message || 'Could not send token. Please try again.')
      return null
    } finally {
      setAuthLoading(false)
    }
  }

  // Step 2: submit token + new password
  const handleResetPassword = ({ contact, token, newPin }) => {
    if (!contact.trim() || !token.trim() || !newPin.trim()) {
      setAuthError('Please fill in all fields.')
      return
    }

    const payload = { emailOrPhone: contact, token, newPassword: newPin }
    setAuthLoading(true)
    setAuthError('')

    authService
      .resetPassword(payload)
      .then(({ data }) => {
        setAuthError('')
        setStatusMessage(data?.message || 'PIN reset successful. Please log in.')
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
    logout().finally(() => {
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
      <div className={`min-h-screen w-full overflow-x-hidden flex flex-col items-center justify-center bg-[radial-gradient(circle_at_82%_0%,rgba(18,156,143,0.16),transparent_30%),linear-gradient(180deg,#f3faf9_0%,#edf5f4_52%,#f8fbfb_100%)] px-4 py-8 text-[#071d2b] transition-colors sm:px-6 lg:px-8 ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
        <main className="w-full max-w-md mx-auto flex flex-col justify-center space-y-6">
          <section className="app-card shell-blur rounded-4xl p-5 text-center min-h-[480px] flex flex-col items-center justify-center">
            <div className="relative h-12 w-12">
              <div className="absolute inset-0 rounded-full border-4 border-[#0b8d7f]/20"></div>
              <div className="absolute inset-0 rounded-full border-4 border-t-[#0b8d7f] animate-spin"></div>
            </div>
            <p className="mt-4 text-sm font-semibold text-[#0b8d7f] animate-pulse">Restoring your session...</p>
          </section>
        </main>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className={`min-h-screen w-full overflow-x-hidden flex flex-col items-center justify-center bg-[radial-gradient(circle_at_82%_0%,rgba(18,156,143,0.16),transparent_30%),linear-gradient(180deg,#f3faf9_0%,#edf5f4_52%,#f8fbfb_100%)] px-4 py-8 text-[#071d2b] transition-colors sm:px-6 lg:px-8 ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
        <main className="w-full max-w-md mx-auto flex flex-col justify-center space-y-6">
          <header className="app-card shell-blur flex items-center justify-between rounded-4xl px-5 py-4 w-full">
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
            onForgot={handleForgot}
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

function UserApp() {
  return (
    <AuthProvider>
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} newestOnTop closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover theme="colored" />
      <UserAppInner />
    </AuthProvider>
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
