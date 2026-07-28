function Profile({ currentUser }) {
	const firstName = currentUser?.firstName || 'Valued'
	const lastName = currentUser?.lastName || 'User'
	const fullName = `${firstName} ${lastName}`.trim()
	const contact = currentUser?.contact || currentUser?.phone || currentUser?.email || '+250 788 000 111'
	const location = currentUser?.location || 'Kigali, Rwanda'

	return (
		<div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
			<section className="app-card rounded-4xl p-5 shell-blur">
				<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Profile</p>
				<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Account holder</h2>

				<div className="teal-panel mt-5 rounded-[1.75rem] p-5 text-white">
					<p className="text-sm text-white/70">Verified wallet</p>
					<p className="mt-2 text-3xl font-semibold">{fullName}</p>
					<p className="mt-2 text-sm leading-6 text-white/72">{location}</p>
				</div>

				<div className="mt-4 grid gap-3 sm:grid-cols-2">
					<div className="rounded-3xl bg-[#f3faf9] p-4">
						<p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#66817e]">Contact</p>
						<p className="mt-2 font-semibold text-[#071d2b]">{contact}</p>
					</div>
					<div className="rounded-3xl bg-[#f3faf9] p-4">
						<p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#66817e]">Security</p>
						<p className="mt-2 font-semibold text-[#071d2b]">PIN + device lock</p>
					</div>
				</div>
			</section>

			<section className="app-card rounded-4xl p-5 shell-blur">
				<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Settings</p>
				<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Controls for a safe wallet</h2>

				<div className="mt-5 grid gap-3">
					{['Biometric approval', 'Transfer alerts', 'Device verification', 'Auto receipts'].map(
						(setting) => (
							<div key={setting} className="flex items-center justify-between rounded-3xl bg-[#f3faf9] px-4 py-4">
								<span className="text-sm font-semibold text-[#526c69]">{setting}</span>
								<span className="rounded-full bg-[#e6faf4] px-3 py-1 text-xs font-semibold text-[#0b8d7f]">
									On
								</span>
							</div>
						),
					)}
				</div>
			</section>
		</div>
	)
}

export default Profile
