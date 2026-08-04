import React, { Suspense } from 'react'

const Dashboard = React.lazy(() => import('../pages/Dashboard.jsx'))
const Home = React.lazy(() => import('../pages/Home.jsx'))
const Login = React.lazy(() => import('../pages/Login.jsx'))
const Profile = React.lazy(() => import('../pages/Profile.jsx'))
const Register = React.lazy(() => import('../pages/Register.jsx'))
const SendMoney = React.lazy(() => import('../pages/SendMoney.jsx'))
const Settings = React.lazy(() => import('../pages/Settings.jsx'))
const ResetPassword = React.lazy(() => import('../pages/ResetPassword.jsx'))
const Transaction = React.lazy(() => import('../pages/Transaction.jsx'))
const Deposit = React.lazy(() => import('../pages/Deposit.jsx'))
const Withdraw = React.lazy(() => import('../pages/Withdraw.jsx'))

function LoadingFallback() {
  return (
    <div className="app-card shell-blur rounded-4xl p-5 text-center min-h-[480px] flex flex-col items-center justify-center">
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 rounded-full border-4 border-[#0b8d7f]/20"></div>
        <div className="absolute inset-0 rounded-full border-4 border-t-[#0b8d7f] animate-spin"></div>
      </div>
      <p className="mt-4 text-sm font-semibold text-[#0b8d7f] animate-pulse">Loading...</p>
    </div>
  )
}

function AppRoutes(props) {
	const { activeView } = props

	const renderView = () => {
		switch (activeView) {
		case 'dashboard':
			return <Dashboard {...props} />
		case 'send':
			return <SendMoney {...props} />
		case 'deposit':
			return <Deposit {...props} />
		case 'withdraw':
			return <Withdraw {...props} />
		case 'transactions':
			return <Transaction {...props} />
		case 'profile':
			return <Profile {...props} />
		case 'settings':
			return <Settings {...props} />
		case 'login':
			return <Login {...props} />
		case 'register':
			return <Register {...props} />
		case 'reset-password':
			return <ResetPassword {...props} />
		case 'home':
		default:
			return <Home {...props} />
	}
	}

	return (
		<Suspense fallback={<LoadingFallback />}>
			{renderView()}
		</Suspense>
	)
}

export default AppRoutes
