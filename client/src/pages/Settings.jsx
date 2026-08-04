import { toast } from 'react-toastify'

function Settings({ currentUser, theme, onLogout, onToggleTheme, userSettings = {}, onSettingChange }) {
  const currency = currentUser?.currency || 'TZS'
  const fullName =
    currentUser?.fullName ||
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    'Valued User'

  const settingsList = [
    { key: 'biometricApproval', label: 'Biometric approval' },
    { key: 'transferAlert', label: 'Transfer alerts' },
    { key: 'deviceVerification', label: 'Device verification' },
    { key: 'autoReceipt', label: 'Auto receipts' },
  ]

  const handleToggleSetting = (key, newValue) => {
    if (key === 'biometricApproval' && newValue) {
      if (typeof window !== 'undefined' && window.PublicKeyCredential) {
        console.log('[Biometrics Prep]: WebAuthn / Device biometric prompt available.')
        toast.info('Biometric approval enabled for your device.')
      } else {
        toast.info('Biometric approval enabled (device authentication fallback active).')
      }
    } else {
      const settingLabel = settingsList.find((s) => s.key === key)?.label || key
      toast.info(`${settingLabel} set to ${newValue ? 'On' : 'Off'}.`)
    }

    if (onSettingChange) {
      onSettingChange(key, newValue)
    }
  }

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
            {settingsList.map(({ key, label }) => {
              const isON = Boolean(userSettings[key])
              return (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-3xl bg-[#f3faf9] px-4 py-4"
                >
                  <span className="text-sm font-semibold text-[#526c69]">{label}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting(key, !isON)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-200 cursor-pointer ${
                      isON
                        ? 'bg-[#0b8d7f] text-white shadow-sm hover:bg-[#09756a]'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    {isON ? 'On' : 'Off'}
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        <div className="app-card shell-blur rounded-4xl p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">
            Account
          </p>

          <div className="mt-5 grid gap-3">
            <div className="rounded-3xl bg-[#f3faf9] p-4">
              <p className="text-sm font-medium text-[#66817e]">Signed in as</p>
              <p className="mt-2 text-xl font-black text-[#071d2b]">{fullName}</p>
            </div>

            <div className="rounded-3xl bg-[#f3faf9] p-4">
              <p className="text-sm font-medium text-[#66817e]">Contact</p>
              <p className="mt-2 text-sm font-bold text-[#071d2b]">
                {currentUser?.email || currentUser?.phone ? (
                  <>
                    {currentUser?.email && <div>📧 {currentUser.email}</div>}
                    {currentUser?.phone && <div>📱 {currentUser.phone}</div>}
                  </>
                ) : (
                  'Not set'
                )}
              </p>
            </div>

            <div className="rounded-3xl bg-[#f3faf9] p-4">
              <p className="text-sm font-medium text-[#66817e]">Default currency</p>
              <p className="mt-2 text-xl font-black text-[#071d2b]">{currency}</p>
            </div>

            <div className="rounded-3xl bg-[#f3faf9] p-4">
              <p className="text-sm font-medium text-[#66817e]">Daily transfer limit</p>
              <p className="mt-2 text-xl font-black text-[#071d2b]">{currency} 1,250,000</p>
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
              className="rounded-3xl bg-[#fff0f0] px-4 py-4 text-left text-sm font-bold text-[#c24141] transition hover:-translate-y-0.5 cursor-pointer"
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
