import TransactionCard from '../components/TransactionCard.jsx'

function Dashboard({ balance = 0, onNavigate, transactions = [], currentUser }) {
	const currency = currentUser?.currency || 'TZS'
	const sentTransactions = transactions.filter((transaction) => transaction.type !== 'refund')
	const receivedTransactions = transactions.filter((transaction) => transaction.type === 'refund')

	return (
		<div className="space-y-4">

			<section className="grid gap-4 md:grid-cols-3">
				<div className="app-card rounded-4xl p-5 shell-blur">
					<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Balance</p>
					<p className="mt-2 text-3xl font-black text-[#071d2b]">{currency} {(balance / 100).toLocaleString()}</p>
					<p className="mt-2 text-sm text-[#66817e]">Available in {currentUser?.fullName ?? 'your'} main wallet.</p>
				</div>

				<div className="app-card rounded-4xl p-5 shell-blur">
					<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Money sent</p>
					<p className="mt-2 text-3xl font-black text-[#071d2b]">{currency} {(sentTransactions.reduce((t, tx) => t + (tx.amount || 0), 0) / 100).toLocaleString()}</p>
					<p className="mt-2 text-sm text-[#66817e]">{sentTransactions.length} outgoing payments.</p>
				</div>

				<div className="app-card rounded-4xl p-5 shell-blur">
					<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Money received</p>
					<p className="mt-2 text-3xl font-black text-[#071d2b]">{currency} {(receivedTransactions.reduce((t, tx) => t + (tx.amount || 0), 0) / 100).toLocaleString()}</p>
					<p className="mt-2 text-sm text-[#66817e]">{receivedTransactions.length} incoming payments.</p>
				</div>
			</section>

			<section className="app-card rounded-4xl p-5 shell-blur">
				<div className="flex items-center justify-between gap-3">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Recent transactions</p>
						<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Latest wallet activity</h2>
					</div>
					<button
						type="button"
						onClick={() => onNavigate('transactions')}
						className="text-sm font-semibold text-[#0b8d7f]"
					>
						View all
					</button>
				</div>

				<div className="mt-5 grid gap-3">
					{transactions.slice(0, 4).map((transaction) => (
						<TransactionCard key={transaction.id} transaction={transaction} />
					))}
				</div>
			</section>
		</div>
	)
}

export default Dashboard
