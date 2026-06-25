import TransactionCard from '../components/TransactionCard.jsx'

function SendMoney({ formData, latestTransaction, onFieldChange, onSubmitTransfer, statusMessage }) {
	return (
		<section className="app-card rounded-4xl p-5 shell-blur">
			<div className="flex items-center justify-between gap-3">
				<div>
					<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
						Send money
					</p>
					<h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Transfer funds securely</h2>
				</div>
				<span className="rounded-full bg-[#e6faf4] px-3 py-1 text-xs font-semibold text-[#0b8d7f]">
					PIN protected
				</span>
			</div>

			<form onSubmit={onSubmitTransfer} className="mt-5 grid gap-4">
				<div className="grid gap-4 sm:grid-cols-2">
					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Recipient name
						<input
							name="recipient"
							value={formData.recipient}
							onChange={onFieldChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
							placeholder="Enter a recipient"
						/>
					</label>

					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Mobile number
						<input
							name="phone"
							value={formData.phone}
							onChange={onFieldChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
							placeholder="+250 7XX XXX XXX"
						/>
					</label>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Amount
						<input
							name="amount"
							inputMode="numeric"
							value={formData.amount}
							onChange={onFieldChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
							placeholder="25000"
						/>
					</label>

					<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
						Network
						<select
							name="network"
							value={formData.network}
							onChange={onFieldChange}
							className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
						>
							<option>MTN</option>
							<option>Airtel</option>
							<option>MoMo</option>
							<option>Bank wallet</option>
							<option>M-Pesa</option>
							<option>HaloPesa</option>
							<option>Mixx by Yas</option>
						</select>
					</label>
				</div>

				<label className="grid gap-2 text-sm font-semibold text-[#526c69]">
					Note
					<textarea
						name="note"
						value={formData.note}
						onChange={onFieldChange}
						rows="4"
						className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"
						placeholder="Add a short note"
					/>
				</label>

				<div className="rounded-3xl bg-[#073f3d] px-4 py-4 text-sm leading-6 text-white">
					{statusMessage}
				</div>

				{latestTransaction ? (
					<div className="space-y-3">
						<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
							Transfer receipt
						</p>
						<TransactionCard transaction={latestTransaction} />
					</div>
				) : null}

				<button
					type="submit"
					className="orange-control rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5"
				>
					Confirm transfer
				</button>
			</form>
		</section>
	)
}

export default SendMoney
