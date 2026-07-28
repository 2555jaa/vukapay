const viewTitles = {
	home: 'Home overview',
	dashboard: 'Dashboard',
	send: 'Send money',
	transactions: 'Transactions',
	profile: 'Profile',
	settings: 'Settings',
	login: 'Login',
	register: 'Create account',
	deposit: 'Deposit funds',
	withdraw: 'Withdraw funds',
}


function Navbar({
	activeView,
	balance,
	isSidebarOpen,
	theme,
	onNavigate,
	onToggleSidebar,
	onToggleTheme,
	currentUser,
}) {
	const firstName = currentUser?.fullName ? currentUser.fullName.split(' ')[0] : 'Musa'
	return (
		<header className="app-card shell-blur rounded-4xl px-5 py-4">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex items-center gap-3">
					<button
						type="button"
						aria-label={isSidebarOpen ? 'Close menu' : 'Open menu'}
						aria-expanded={isSidebarOpen}
						onClick={onToggleSidebar}
						className="soft-control flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white text-[#0b6f65] transition hover:-translate-y-0.5 lg:hidden"
					>
						<span className="grid gap-1">
							<span className="block h-0.5 w-5 rounded-full bg-current" />
							<span className="block h-0.5 w-5 rounded-full bg-current" />
							<span className="block h-0.5 w-5 rounded-full bg-current" />
						</span>
					</button>

					<div>
						<p className="text-sm font-medium text-[#66817e]">
							Good morning
						</p>
						<h1 className="mt-1 text-2xl font-bold text-[#071d2b]">
							{activeView === 'home' ? `Habari, ${firstName}!` : viewTitles[activeView] ?? 'Mobile money transfer'}
						</h1>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-3">
					<button
						type="button"
						onClick={onToggleTheme}
						className="soft-control rounded-full border border-white px-4 py-2 text-sm font-semibold text-[#0b6f65] transition hover:-translate-y-0.5"
					>
						{theme === 'dark' ? 'Light mode' : 'Dark mode'}
					</button>

					<button
						type="button"
						onClick={() => onNavigate('send')}
						className="orange-control rounded-full px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
					>
						New transfer
					</button>

					<div className="rounded-full border border-[#d7e8e5] bg-white px-4 py-2 text-sm font-semibold text-[#0b6f65]">
						TZS {(balance / 100).toLocaleString()}
					</div>
				</div>

				<div className="flex flex-wrap gap-2">
					<button
						type="button"
						onClick={() => onNavigate('deposit')}
						className="soft-control rounded-full border border-white px-3 py-1 text-xs font-semibold text-[#0b6f65] transition hover:-translate-y-0.5"
					>
						+ Deposit
					</button>
					<button
						type="button"
						onClick={() => onNavigate('withdraw')}
						className="soft-control rounded-full border border-white px-3 py-1 text-xs font-semibold text-[#0b6f65] transition hover:-translate-y-0.5"
					>
						- Withdraw
					</button>
				</div>
			</div>
		</header>
	)
}

export default Navbar
