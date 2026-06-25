import { useState } from 'react'

function ResetPassword({ authError, onNavigate, onResetPassword }) {
	const [formData, setFormData] = useState({
		contact: '',
		newPin: '',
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
		onResetPassword(formData)
	}

	return (
		<section className="app-card shell-blur rounded-4xl p-5">
			<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Security</p>
			<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Reset your PIN</h2>

			<form onSubmit={handleSubmit} className="mt-5 grid gap-4">
				<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
					Email or phone
					<input
						name="contact"
						value={formData.contact}
						onChange={handleChange}
						className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
						placeholder="Enter registered contact"
					/>
				</label>

				<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
					New PIN
					<input
						name="newPin"
						type="password"
						inputMode="numeric"
						value={formData.newPin}
						onChange={handleChange}
						className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
						placeholder="At least 4 digits"
					/>
				</label>

				{authError ? (
					<p className="rounded-2xl bg-[#fff0f0] px-4 py-3 text-sm font-semibold text-[#c24141]">
						{authError}
					</p>
				) : null}

				<button
					type="submit"
					className="orange-control rounded-full px-5 py-3 text-sm font-semibold text-white"
				>
					Update PIN
				</button>
			</form>

			<p className="mt-5 text-center text-sm font-medium text-[#66817e]">
				Remembered your PIN?{' '}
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

export default ResetPassword