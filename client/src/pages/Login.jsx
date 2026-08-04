import { useState } from 'react';

function Login({ authError, authLoading, onLogin, onNavigate, statusMessage }) {
	const [credentials, setCredentials] = useState({
		contact: '',
		pin: '',
	})
	const [useBiometric, setUseBiometric] = useState(false)

	const handleChange = (event) => {
		const { name, value } = event.target
		setCredentials((current) => ({
			...current,
			[name]: value,
		}))
	}

	const handleSubmit = (event) => {
		event.preventDefault()
		onLogin(credentials)
	}

	return (
		<section className="app-card shell-blur rounded-4xl p-5 w-full min-h-[480px] flex flex-col justify-between">
			<div>
				<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Login</p>
				<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Access your wallet</h2>

				<form onSubmit={handleSubmit} className="mt-5 grid gap-4">
					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Phone or email
						<input
							name="contact"
							value={credentials.contact}
							onChange={handleChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
							placeholder="+250788000111"
						/>
					</label>

					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						PIN
						<input
							name="pin"
							type="password"
							value={credentials.pin}
							onChange={handleChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
							placeholder="1234"
						/>
					</label>

					<div className="flex items-center gap-3">
						<input
							type="checkbox"
							id="biometric"
							checked={useBiometric}
							onChange={(e) => setUseBiometric(e.target.checked)}
							className="h-4 w-4 rounded border-[#dcecea] text-[#0b8d7f]"
						/>
						<label htmlFor="biometric" className="text-sm font-semibold text-[#526c69]">
							Use fingerprint/face recognition
						</label>
					</div>

					<div className="flex justify-end -mt-2">
						<button
							type="button"
							onClick={() => onNavigate('reset-password')}
							className="text-xs font-semibold text-[#0b8d7f]"
						>
							Forgot PIN?
						</button>
					</div>

					{statusMessage && !authError ? (
						<p className="rounded-2xl bg-[#e6faf4] px-4 py-3 text-sm font-semibold text-[#0b8d7f]">
							{statusMessage}
						</p>
					) : null}

					{authError ? (
						<p className="rounded-2xl bg-[#fff0f0] px-4 py-3 text-sm font-semibold text-[#c24141]">
							{authError}
						</p>
					) : null}

					<button
						type="submit"
						disabled={authLoading}
						className="orange-control rounded-full px-5 py-3 text-sm font-semibold text-white cursor-pointer"
					>
						{authLoading ? 'Logging in...' : 'Log in'}
					</button>
				</form>
			</div>

			<p className="mt-5 text-center text-sm font-medium text-[#66817e]">
				Need a wallet?{' '}
				<button
					type="button"
					onClick={() => onNavigate('register')}
					className="font-bold text-[#0b8d7f] cursor-pointer"
				>
					Create account
				</button>
			</p>
		</section>
	)
}

export default Login
