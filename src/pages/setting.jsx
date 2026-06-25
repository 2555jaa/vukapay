import { useState } from 'react'

function Setting() {
	const [darkMode, setDarkMode] = useState(false)

	return (
		<div className="space-y-4">
			<h1 className="text-2xl font-bold text-[#071d2b]">Settings</h1>
			<div className="app-card rounded-4xl p-5 shell-blur">
				<div className="flex items-center justify-between">
					<p className="text-lg font-semibold text-[#071d2b]">Dark Mode</p>
					<button
						type="button"
						onClick={() => setDarkMode(!darkMode)}
						className={`relative inline-flex h-6 w-11 items-center rounded-full ${darkMode ? 'bg-[#0b8d7f]' : 'bg-gray-300'}`}
					>
						<span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${darkMode ? 'translate-x-6' : 'translate-x-1'}`} />
					</button>
				</div>
			</div>
		</div>
	)
}

export default Setting