import { toast } from 'react-toastify'

const CURRENCY_COUNTRY_MAP = {
  TZS: 'Dar es Salaam, Tanzania',
  KES: 'Nairobi, Kenya',
  UGX: 'Kampala, Uganda',
  RWF: 'Kigali, Rwanda',
  USD: 'United States',
}

function Profile({ currentUser, userSettings = {}, onSettingChange }) {
  const fullName =
    currentUser?.fullName ||
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    'Valued User'

  const location =
    currentUser?.location ||
    currentUser?.country ||
    CURRENCY_COUNTRY_MAP[currentUser?.currency || 'TZS'] ||
    'Tanzania'

  const email = currentUser?.email || 'No email registered'
  const phone = currentUser?.phone || 'No phone registered'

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
    <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
      <section className="app-card rounded-4xl p-5 shell-blur">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Profile</p>
        <h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Account holder</h2>

        <div className="teal-panel mt-5 rounded-[1.75rem] p-5 text-white">
          <p className="text-sm text-white/70">Verified wallet</p>
          <p className="mt-2 text-3xl font-semibold">{fullName}</p>
          <p className="mt-2 text-sm leading-6 text-white/72">{location}</p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-3xl bg-[#f3faf9] p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#66817e]">Contact</p>
            <p className="font-semibold text-[#071d2b] text-sm">📧 {email}</p>
            <p className="font-semibold text-[#071d2b] text-sm">📱 {phone}</p>
          </div>
          <div className="rounded-3xl bg-[#f3faf9] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#66817e]">Security</p>
            <p className="mt-2 font-semibold text-[#071d2b]">
              {userSettings?.biometricApproval ? 'PIN + Biometrics Active' : 'PIN Active'}
            </p>
          </div>
        </div>
      </section>

      <section className="app-card rounded-4xl p-5 shell-blur">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Settings</p>
        <h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Controls for a safe wallet</h2>

        <div className="mt-5 grid gap-3">
          {settingsList.map(({ key, label }) => {
            const isON = Boolean(userSettings[key])
            return (
              <div key={key} className="flex items-center justify-between rounded-3xl bg-[#f3faf9] px-4 py-4">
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
      </section>
    </div>
  )
}

export default Profile
