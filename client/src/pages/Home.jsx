function Home({ balance, onNavigate }) {
	return (
		<div className="space-y-4">
			<section className="teal-panel overflow-hidden rounded-4xl p-6 text-white shadow-[0_24px_70px_rgba(7,63,61,0.22)]">
				<div className="flex items-start justify-between gap-4">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/78">
							Main wallet
						</p>
						<p className="mt-5 text-sm text-white/78">Total Balance</p>
						<h2 className="mt-1 text-4xl font-black leading-none sm:text-5xl">
							{(balance / 100).toLocaleString()}<span className="text-2xl font-bold">/=</span>
						</h2>
					</div>
					<span className="rounded-full bg-white/18 px-4 py-1.5 text-sm font-bold text-white">
						RWF
					</span>
				</div>

				<div className="mt-7 border-t border-white/18 pt-5">
					<div className="grid gap-4 sm:grid-cols-3">
						<div>
							<p className="text-sm text-white/78">KES Balance</p>
							<p className="mt-1 text-lg font-black">42,300</p>
						</div>
						<div className="sm:border-l sm:border-white/18 sm:pl-6">
							<p className="text-sm text-white/78">UGX Balance</p>
							<p className="mt-1 text-lg font-black">1.2M</p>
						</div>
						<div className="sm:border-l sm:border-white/18 sm:pl-6">
							<p className="text-sm text-white/78">Rate Today</p>
							<p className="mt-1 text-lg font-black">+0.4%</p>
						</div>
					</div>
				</div>
			</section>

			<section className="app-card shell-blur rounded-4xl p-5">
				<div className="flex items-center justify-between gap-3">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
							Dashboard
						</p>
						<h3 className="mt-2 text-xl font-semibold text-[#071d2b]">Wallet overview</h3>
					</div>
					<button
						type="button"
						onClick={() => onNavigate('dashboard')}
						className="orange-control rounded-full px-4 py-2 text-sm font-semibold text-white"
					>
						Open dashboard
					</button>
				</div>

				<div className="mt-5 grid gap-3 sm:grid-cols-3">
					<div className="rounded-3xl bg-[#f3faf9] p-4">
						<p className="text-sm font-medium text-[#66817e]">Available</p>
						<p className="mt-2 text-xl font-black text-[#071d2b]">TZS {(balance / 100).toLocaleString()}</p>
					</div>
					<div className="rounded-3xl bg-[#f3faf9] p-4">
						<p className="text-sm font-medium text-[#66817e]">Status</p>
						<p className="mt-2 text-xl font-black text-[#0b8d7f]">Active</p>
					</div>
					<div className="rounded-3xl bg-[#f3faf9] p-4">
						<p className="text-sm font-medium text-[#66817e]">Rate today</p>
						<p className="mt-2 text-xl font-black text-[#071d2b]">+0.4%</p>
					</div>
				</div>
			</section>
		</div>
	)
}

export default Home
