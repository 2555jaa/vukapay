function Sidebar({ activeView, isOpen, items, onClose, onNavigate }) {
	return (
		<>
			<button
				type="button"
				aria-label="Close menu"
				onClick={onClose}
				className={`fixed inset-0 z-30 bg-[#041414]/45 transition-opacity lg:hidden ${
					isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
				}`}
			/>

			<aside
				className={`app-card shell-blur fixed left-4 right-4 top-4 z-40 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-4xl px-4 py-4 transition-transform duration-300 lg:sticky lg:left-auto lg:right-auto lg:z-20 lg:w-72 lg:shrink-0 lg:translate-x-0 ${
					isOpen ? 'translate-x-0' : '-translate-x-[calc(100%+2rem)]'
				}`}
			>
			<div className="flex items-center justify-between lg:block">
				<div>
					<div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#129c8f] text-sm font-black text-white shadow-[0_12px_28px_rgba(18,156,143,0.28)]">
						VP
					</div>
					<p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
						Menu
					</p>
					<h2 className="mt-1 text-xl font-semibold text-[#071d2b]">Vuka Pay</h2>
				</div>

				<span className="rounded-full bg-[#e6faf4] px-3 py-1 text-xs font-semibold text-[#0b8d7f] lg:mt-4 lg:inline-flex">
					Mobile ready
				</span>

				<button
					type="button"
					onClick={onClose}
					className="soft-control flex h-10 w-10 items-center justify-center rounded-2xl border border-white text-lg font-black text-[#0b6f65] lg:hidden"
				>
					X
				</button>
			</div>

			<nav className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
				{items.map((item) => {
					const isActive = activeView === item.view

					return (
						<button
							key={item.view}
							type="button"
							onClick={() => onNavigate(item.view)}
							className={`flex items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
								isActive
									? 'bg-[#0b6f65] text-white shadow-lg shadow-[#0b6f65]/20'
									: 'bg-white/70 text-[#526c69] hover:bg-[#eef8f6] hover:text-[#0b6f65]'
							}`}
						>
							<span>{item.label}</span>
							<span className={`h-2 w-2 rounded-full ${isActive ? 'bg-[#f29227]' : 'bg-[#cde2df]'}`} />
						</button>
					)
				})}
			</nav>
            
			</aside>
		</>
	)
}

export default Sidebar
