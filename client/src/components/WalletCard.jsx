function WalletCard({ label, balance, fee, tone }) {
	return (
		<article className={`rounded-4xl bg-linear-gradient-to-br ${tone} p-px shadow-[0_24px_60px_rgba(7,63,61,0.18)]`}>
			<div className="teal-panel rounded-[calc(2rem-1px)] px-5 py-5 text-white">
				<p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/70">{label}</p>
				<div className="mt-4 flex items-end justify-between gap-4">
					<div>
						<p className="text-sm text-white/70">Available balance</p>
						<p className="mt-1 text-3xl font-semibold">TZS {(balance / 100).toLocaleString()}</p>
					</div>

					<div className="rounded-2xl bg-white/15 px-3 py-2 text-right text-xs text-white/85">
						<p className="font-semibold text-white">Fast pay</p>
						<p className="mt-1 leading-5">{fee}</p>
					</div>
				</div>
			</div>
		</article>
	)
}

export default WalletCard
