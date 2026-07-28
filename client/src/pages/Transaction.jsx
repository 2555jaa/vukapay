import TransactionCard from '../components/TransactionCard.jsx'

function Transaction({ transactions }) {
	return (
		<section className="app-card rounded-4xl p-5 shell-blur">
			<div>
				<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Transactions</p>
				<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Recent payments and transfers</h2>
			</div>

			<div className="mt-5 grid gap-3">
				{transactions.map((transaction) => (
					<TransactionCard key={transaction.id} transaction={transaction} />
				))}
			</div>
		</section>
	)
}

export default Transaction
