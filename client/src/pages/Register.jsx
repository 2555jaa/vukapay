import { useState } from 'react'
import CurrencySelector from '../components/CurrencySelector.jsx'

function Register({ authError, authLoading, onNavigate, onRegister }) {
	const [formData, setFormData] = useState({
		firstName: '',
		lastName: '',
		email: '',
		phone: '',
		pin: '',
		currency: 'TZS',
	})

	const handleChange = (event) => {
		const { name, value } = event.target
		setFormData((current) => ({
			...current,
			[name]: value,
		}))
	}

	const handleSubmit = (event) => {
		event.preventDefault()
		onRegister(formData)
	}

	return (
		<section className="app-card shell-blur rounded-4xl p-5 w-full">
			<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Create account</p>
			<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Open a new wallet</h2>

			<form onSubmit={handleSubmit} className="mt-5 grid gap-4">
				<div className="grid gap-4 sm:grid-cols-2">
					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						First name
						<input
							name="firstName"
							value={formData.firstName}
							onChange={handleChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
						/>
					</label>

					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Last name
						<input
							name="lastName"
							value={formData.lastName}
							onChange={handleChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
						/>
					</label>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Email
						<input
							name="email"
							type="email"
							value={formData.email}
							onChange={handleChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
						/>
					</label>

					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Phone
						<input
							name="phone"
							type="tel"
							value={formData.phone}
							onChange={handleChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
							placeholder="+250..."
						/>
					</label>
				</div>

				<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
					PIN
					<input
						name="pin"
						type="password"
						inputMode="numeric"
						value={formData.pin}
						onChange={handleChange}
						className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
						placeholder="At least 4 digits"
					/>
				</label>

				<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
					Default Currency
					<CurrencySelector
						name="currency"
						value={formData.currency}
						onChange={handleChange}
					/>
				</label>

				{authError ? (
					<p className="rounded-2xl bg-[#fff0f0] px-4 py-3 text-sm font-semibold text-[#c24141]">
						{authError}
					</p>
				) : null}

				<button
					type="submit"
					disabled={authLoading}
					className="orange-control rounded-full px-5 py-3 text-sm font-semibold text-white"
				>
					{authLoading ? 'Creating...' : 'Create wallet'}
				</button>
			</form>

			<p className="mt-5 text-center text-sm font-medium text-[#66817e]">
				Already have an account?{' '}
				<button
					type="button"
					onClick={() => onNavigate('login')}
					className="font-bold text-[#0b8d7f]"
				>
					Log in
				</button>
			</p>
		</section>
	)
}

export default Register
