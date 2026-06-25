function Settings({ currentUser, theme, onLogout, onToggleTheme }) {
	const settings = [
		{ label: 'Biometric approval', value: 'On' },
		{ label: 'Transfer alerts', value: 'On' },
		{ label: 'Device verification', value: 'On' },
		{ label: 'Auto receipts', value: 'On' },
	]

	return (
		<div className="space-y-4">
			<section className="app-card shell-blur rounded-4xl p-5">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
							Settings
						</p>
						<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">
							Wallet preferences
						</h2>
					</div>

					<button
						type="button"
						onClick={onToggleTheme}
						className="soft-control rounded-full border border-white px-4 py-2 text-sm font-semibold text-[#0b6f65] transition hover:-translate-y-0.5"
					>
						{theme === 'dark' ? 'Use light mode' : 'Use dark mode'}
					</button>
				</div>
			</section>

			<section className="grid gap-4 lg:grid-cols-2">
				<div className="app-card shell-blur rounded-4xl p-5">
					<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
						Security
					</p>

					<div className="mt-5 grid gap-3">
						{settings.map((setting) => (
							<div
								key={setting.label}
								className="flex items-center justify-between rounded-3xl bg-[#f3faf9] px-4 py-4"
							>
								<span className="text-sm font-semibold text-[#526c69]">{setting.label}</span>
								<span className="rounded-full bg-[#e6faf4] px-3 py-1 text-xs font-semibold text-[#0b8d7f]">
									{setting.value}
								</span>
							</div>
						))}
					</div>
				</div>

				<div className="app-card shell-blur rounded-4xl p-5">
					<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
						Account
					</p>

					<div className="mt-5 grid gap-3">
						<div className="rounded-3xl bg-[#f3faf9] p-4">
							<p className="text-sm font-medium text-[#66817e]">Signed in as</p>
							<p className="mt-2 text-xl font-black text-[#071d2b]">
								{`${currentUser?.firstName || 'Valued'} ${currentUser?.lastName || 'User'}`.trim()}
							</p>
						</div>

						<div className="rounded-3xl bg-[#f3faf9] p-4">
							<p className="text-sm font-medium text-[#66817e]">Contact</p>
							<p className="mt-2 text-xl font-black text-[#071d2b]">
								{currentUser?.contact || currentUser?.phone || currentUser?.email || 'Not set'}
							</p>
						</div>

						<div className="rounded-3xl bg-[#f3faf9] p-4">
							<p className="text-sm font-medium text-[#66817e]">Default currency</p>
							<p className="mt-2 text-xl font-black text-[#071d2b]">RWF</p>
						</div>

						<div className="rounded-3xl bg-[#f3faf9] p-4">
							<p className="text-sm font-medium text-[#66817e]">Daily transfer limit</p>
							<p className="mt-2 text-xl font-black text-[#071d2b]">RWF 1,250,000</p>
						</div>

						<div className="rounded-3xl bg-[#f3faf9] p-4">
							<p className="text-sm font-medium text-[#66817e]">Theme</p>
							<p className="mt-2 text-xl font-black text-[#071d2b]">
								{theme === 'dark' ? 'Dark' : 'Light'}
							</p>
						</div>

						<button
							type="button"
							onClick={onLogout}
							className="rounded-3xl bg-[#fff0f0] px-4 py-4 text-left text-sm font-bold text-[#c24141] transition hover:-translate-y-0.5"
						>
							Log out
						</button>
					</div>
				</div>
			</section>
		</div>
	)
}

export default Settings
