function TransactionCard({ transaction }) {
	const statusStyles =
		transaction.status === 'Completed'
			? 'bg-emerald-500/10 text-emerald-700'
			: 'bg-amber-500/10 text-amber-700'

	return (
		<article className="flex items-center justify-between gap-3 rounded-3xl border border-[#dcecea] bg-white px-4 py-3 shadow-sm">
			<div className="min-w-0">
				<p className="truncate text-sm font-semibold text-[#071d2b]">{transaction.name}</p>
				<p className="truncate text-xs text-[#66817e]">{transaction.phone}</p>
			</div>

			<div className="text-right">
				<p className="text-sm font-semibold text-[#071d2b]">- TZS {(transaction.amount / 100).toLocaleString()}</p>
				<div className="mt-1 flex items-center gap-2 justify-end">
					<span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles}`}>
						{transaction.status}
					</span>
					<span className="text-xs text-[#66817e]">{transaction.time}</span>
				</div>
			</div>
		</article>
	)
}

export default TransactionCard
