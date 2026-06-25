import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'

import RouteGuard from './RouteGuard.jsx'


const adminApi = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

adminApi.interceptors.request.use((config) => {
  const token = window.localStorage.getItem('vuka-pay.admin.token')
  const csrf = window.localStorage.getItem('vuka-pay.admin.csrf')
  if (token) config.headers.Authorization = `Bearer ${token}`
  if (csrf) config.headers['x-admin-csrf-token'] = csrf
  return config
})

const navItems = [
  { path: '/admin/dashboard', label: 'Dashboard' },
  { path: '/admin/users', label: 'Users' },
  { path: '/admin/wallets', label: 'Wallets' },
  { path: '/admin/transactions', label: 'Transactions' },
  { path: '/admin/audit-logs', label: 'Audit Logs', superOnly: true },
  { path: '/admin/settings', label: 'Settings', superOnly: true },
]

const money = (value) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(Number(value || 0))

const routeFromPath = () => {
  const path = window.location.pathname
  if (path === '/admin' || path === '/admin/') return '/admin/dashboard'
  return path
}

function AdminLogin({ onLogin }) {
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data } = await adminApi.post('/admin/login', form)
      window.localStorage.setItem('vuka-pay.admin.token', data.token)
      window.localStorage.setItem('vuka-pay.admin.csrf', data.csrfToken)
      onLogin(data.admin)
    } catch (err) {
      setError(err?.response?.data?.message || 'Admin login failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8fb] px-4 py-6 text-[#101828]">
      <section className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-md flex-col justify-center">
        <div className="rounded-lg border border-[#d7dde8] bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1570ef]">Vuka Pay Admin</p>
          <h1 className="mt-2 text-2xl font-bold">Secure admin login</h1>
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <label className="block text-sm font-semibold">
              Email
              <input
                className="mt-1 w-full rounded-md border border-[#c7cfdd] px-3 py-2 outline-none focus:border-[#1570ef]"
                value={form.email}
                onChange={(e) => setForm((current) => ({ ...current, email: e.target.value }))}
                type="email"
                autoComplete="email"
              />
            </label>
            <label className="block text-sm font-semibold">
              Password
              <input
                className="mt-1 w-full rounded-md border border-[#c7cfdd] px-3 py-2 outline-none focus:border-[#1570ef]"
                value={form.password}
                onChange={(e) => setForm((current) => ({ ...current, password: e.target.value }))}
                type="password"
                autoComplete="current-password"
              />
            </label>
            {error ? <p className="rounded-md bg-[#fef3f2] px-3 py-2 text-sm text-[#b42318]">{error}</p> : null}
            <button className="w-full rounded-md bg-[#175cd3] px-4 py-2 font-semibold text-white hover:bg-[#1849a9]" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}

function AdminShell({ admin, route, onNavigate, onLogout, children }) {
  const visibleNav = navItems.filter((item) => admin.role === 'super_admin' || !item.superOnly)
  return (
    <div className="min-h-screen bg-[#f6f8fb] text-[#101828]">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-[#d7dde8] bg-white p-4 lg:block">
        <div className="border-b border-[#eaecf0] pb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1570ef]">Vuka Pay</p>
          <h1 className="mt-1 text-xl font-bold">Admin Panel</h1>
        </div>
        <nav className="mt-5 space-y-1">
          {visibleNav.map((item) => (
            <button
              key={item.path}
              className={`w-full rounded-md px-3 py-2 text-left text-sm font-semibold ${route === item.path ? 'bg-[#eaf1ff] text-[#175cd3]' : 'text-[#344054] hover:bg-[#f2f4f7]'}`}
              onClick={() => onNavigate(item.path)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-[#d7dde8] bg-white/95 px-4 py-3 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#667085]">{admin.name}</p>
              <p className="text-xs uppercase tracking-[0.16em] text-[#1570ef]">{admin.role.replace('_', ' ')}</p>
            </div>
            <div className="flex flex-wrap gap-2 lg:hidden">
              {visibleNav.map((item) => (
                <button key={item.path} className="rounded-md border border-[#d7dde8] px-3 py-2 text-xs font-semibold" onClick={() => onNavigate(item.path)}>
                  {item.label}
                </button>
              ))}
            </div>
            <button className="rounded-md border border-[#d0d5dd] px-3 py-2 text-sm font-semibold hover:bg-[#f2f4f7]" onClick={onLogout}>
              Logout
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-5">{children}</main>
      </div>
    </div>
  )
}

function StatGrid({ stats }) {
  const items = [
    ['Total users', stats.totalUsers],
    ['Active users', stats.activeUsers],
    ['Transactions', stats.totalTransactions],
    ['Transfers today', money(stats.totalTransfersToday)],
    ['Wallet balance', money(stats.totalWalletBalance)],
    ['Revenue', money(stats.revenue)],
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-[#d7dde8] bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold text-[#667085]">{label}</p>
          <p className="mt-2 text-2xl font-bold">{value ?? 0}</p>
        </div>
      ))}
    </div>
  )
}

function DashboardPage() {
  const [data, setData] = useState({ stats: {}, charts: { dailyVolume: [] }, recentActivities: [] })
  useEffect(() => {
    adminApi.get('/admin/dashboard').then(({ data }) => setData(data))
    adminApi.get('/admin/notifications').then(() => {})
  }, [])
  const max = Math.max(...(data.charts.dailyVolume || []).map((row) => Number(row.amount)), 1)
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">Dashboard</h2>
      <StatGrid stats={data.stats} />
      <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-lg border border-[#d7dde8] bg-white p-4 shadow-sm">
          <h3 className="font-bold">Transfer volume</h3>
          <div className="mt-4 flex h-52 items-end gap-3">
            {(data.charts.dailyVolume || []).map((row) => (
              <div key={row.day} className="flex flex-1 flex-col items-center gap-2">
                <div className="w-full rounded-t-md bg-[#1570ef]" style={{ height: `${Math.max(8, (Number(row.amount) / max) * 180)}px` }} />
                <span className="text-xs text-[#667085]">{row.day?.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-[#d7dde8] bg-white p-4 shadow-sm">
          <h3 className="font-bold">Recent activities</h3>
          <div className="mt-3 space-y-3">
            {data.recentActivities.map((item, index) => (
              <div key={`${item.created_at}-${index}`} className="border-b border-[#eaecf0] pb-2 text-sm last:border-0">
                <p className="font-semibold">{item.action}</p>
                <p className="text-[#667085]">{item.admin_email || 'System'} · {item.created_at}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function DataTable({ columns, rows, empty = 'No records found.' }) {
  return (
    <div className="overflow-auto rounded-lg border border-[#d7dde8] bg-white shadow-sm">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-[#f8fafc] text-xs uppercase text-[#667085]">
          <tr>{columns.map((column) => <th key={column.key} className="px-3 py-3">{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((row, index) => (
            <tr key={row.id || index} className="border-t border-[#eaecf0]">
              {columns.map((column) => <td key={column.key} className="px-3 py-3 align-top">{column.render ? column.render(row) : row[column.key]}</td>)}
            </tr>
          )) : (
            <tr><td className="px-3 py-8 text-center text-[#667085]" colSpan={columns.length}>{empty}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function UsersPage() {
  const [users, setUsers] = useState([])
  const [query, setQuery] = useState({ search: '', status: '', wallet: '' })
  const load = useCallback(() => {
    adminApi.get('/admin/users', { params: query }).then(({ data }) => setUsers(data.users))
  }, [query])
  useEffect(() => { load() }, [load])

  const setStatus = async (id, status) => {
    await adminApi.patch(`/admin/users/${id}/status`, { status })
    load()
  }

  const deleteUser = async (id) => {
    const confirmed = window.confirm('Delete this user and all associated transactions?')
    if (!confirmed) return

    await adminApi.delete(`/admin/users/${id}`)
    load()
  }

  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">User Management</h2>
      <Filters query={query} setQuery={setQuery} onApply={load} />
      <DataTable
        rows={users}
        columns={[
          { key: 'full_name', label: 'User' },
          { key: 'email', label: 'Email' },
          { key: 'phone', label: 'Phone' },
          { key: 'balance', label: 'Balance', render: (row) => money(row.balance) },
          { key: 'account_status', label: 'Account' },
          { key: 'wallet_status', label: 'Wallet' },
          { key: 'actions', label: 'Actions', render: (row) => <ActionButtons row={row} setStatus={setStatus} onDelete={deleteUser} /> },
        ]}
      />
    </section>
  )
}


function Filters({ query, setQuery, onApply }) {
  return (
    <div className="flex flex-wrap gap-2 rounded-lg border border-[#d7dde8] bg-white p-3 shadow-sm">
      <input className="min-w-56 rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" placeholder="Search" value={query.search} onChange={(e) => setQuery((current) => ({ ...current, search: e.target.value }))} />
      <select className="rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" value={query.status} onChange={(e) => setQuery((current) => ({ ...current, status: e.target.value }))}>
        <option value="">All accounts</option>
        <option value="active">Active</option>
        <option value="frozen">Frozen</option>
        <option value="disabled">Disabled</option>
      </select>
      <select className="rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" value={query.wallet} onChange={(e) => setQuery((current) => ({ ...current, wallet: e.target.value }))}>
        <option value="">All wallets</option>
        <option value="active">Wallet active</option>
        <option value="frozen">Wallet frozen</option>
      </select>
      <button className="rounded-md bg-[#175cd3] px-4 py-2 text-sm font-semibold text-white" onClick={onApply}>Apply</button>
    </div>
  )
}

function ActionButtons({ row, setStatus, onDelete }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button className="rounded-md border border-[#d0d5dd] px-2 py-1 text-xs font-semibold" onClick={() => setStatus(row.id, 'frozen')}>Freeze</button>
      <button className="rounded-md border border-[#d0d5dd] px-2 py-1 text-xs font-semibold" onClick={() => setStatus(row.id, 'active')}>Enable</button>
      <button className="rounded-md border border-[#fecdca] px-2 py-1 text-xs font-semibold text-[#b42318]" onClick={() => setStatus(row.id, 'disabled')}>Disable</button>
      <button className="rounded-md border border-[#b42318] px-2 py-1 text-xs font-semibold text-[#b42318]" onClick={() => onDelete(row.id)}>Delete</button>
    </div>
  )
}


function WalletsPage() {
  const [wallets, setWallets] = useState([])
  const load = useCallback(() => {
    adminApi.get('/admin/wallets').then(({ data }) => setWallets(data.wallets))
  }, [])
  useEffect(() => { load() }, [load])
  const setWallet = async (id, status) => {
    await adminApi.patch(`/admin/wallets/${id}/status`, { status })
    load()
  }
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">Wallet Management</h2>
      <DataTable
        rows={wallets}
        columns={[
          { key: 'full_name', label: 'Owner' },
          { key: 'email', label: 'Email' },
          { key: 'balance', label: 'Balance', render: (row) => `${money(row.balance)} ${row.currency || ''}` },
          { key: 'wallet_status', label: 'Wallet status' },
          { key: 'actions', label: 'Actions', render: (row) => (
            <div className="flex gap-2">
              <button className="rounded-md border border-[#d0d5dd] px-2 py-1 text-xs font-semibold" onClick={() => setWallet(row.id, 'frozen')}>Freeze</button>
              <button className="rounded-md border border-[#d0d5dd] px-2 py-1 text-xs font-semibold" onClick={() => setWallet(row.id, 'active')}>Unfreeze</button>
            </div>
          ) },
        ]}
      />
    </section>
  )
}

function TransactionsPage() {
  const [rows, setRows] = useState([])
  const [query, setQuery] = useState({ search: '', status: '', minAmount: '' })
  const load = useCallback(() => {
    adminApi.get('/admin/transactions', { params: query }).then(({ data }) => setRows(data.transactions))
  }, [query])
  useEffect(() => { load() }, [load])
  const download = (kind) => {
    const token = window.localStorage.getItem('vuka-pay.admin.token')
    const url = `/api/admin/transactions/export.${kind}?search=${encodeURIComponent(query.search)}&status=${encodeURIComponent(query.status)}&minAmount=${encodeURIComponent(query.minAmount)}`
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.blob())
      .then((blob) => {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = `vuka-pay-transactions.${kind}`
        link.click()
        URL.revokeObjectURL(link.href)
      })
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Transaction Management</h2>
        <div className="flex gap-2">
          <button className="rounded-md border border-[#d0d5dd] px-3 py-2 text-sm font-semibold" onClick={() => download('csv')}>Export CSV</button>
          <button className="rounded-md border border-[#d0d5dd] px-3 py-2 text-sm font-semibold" onClick={() => download('xls')}>Export Excel</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 rounded-lg border border-[#d7dde8] bg-white p-3 shadow-sm">
        <input className="min-w-56 rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" placeholder="Search reference, sender, receiver" value={query.search} onChange={(e) => setQuery((current) => ({ ...current, search: e.target.value }))} />
        <select className="rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" value={query.status} onChange={(e) => setQuery((current) => ({ ...current, status: e.target.value }))}>
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
        <input className="w-36 rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" placeholder="Min amount" value={query.minAmount} onChange={(e) => setQuery((current) => ({ ...current, minAmount: e.target.value }))} />
        <button className="rounded-md bg-[#175cd3] px-4 py-2 text-sm font-semibold text-white" onClick={load}>Apply</button>
      </div>
      <DataTable
        rows={rows}
        columns={[
          { key: 'tx_ref', label: 'Reference' },
          { key: 'sender_name', label: 'Sender' },
          { key: 'receiver_name', label: 'Receiver' },
          { key: 'amount', label: 'Amount', render: (row) => money(row.amount) },
          { key: 'status', label: 'Status' },
          { key: 'created_at', label: 'Created' },
        ]}
      />
    </section>
  )
}

function AuditLogsPage() {
  const [logs, setLogs] = useState([])
  useEffect(() => { adminApi.get('/admin/audit-logs').then(({ data }) => setLogs(data.logs)) }, [])
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">Audit Logs</h2>
      <DataTable rows={logs} columns={[
        { key: 'action', label: 'Action' },
        { key: 'admin_email', label: 'Admin' },
        { key: 'target_type', label: 'Target' },
        { key: 'target_id', label: 'Target ID' },
        { key: 'ip_address', label: 'IP address' },
        { key: 'created_at', label: 'Timestamp' },
      ]} />
    </section>
  )
}

function SettingsPage() {
  const [settings, setSettings] = useState({})
  const [admins, setAdmins] = useState([])
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '', role: 'admin' })
  const load = () => {
    adminApi.get('/admin/settings').then(({ data }) => setSettings(data.settings))
    adminApi.get('/admin/admins').then(({ data }) => setAdmins(data.admins))
  }
  useEffect(() => { load() }, [])
  const save = async () => {
    await adminApi.patch('/admin/settings', settings)
    load()
  }
  const create = async (event) => {
    event.preventDefault()
    await adminApi.post('/admin/admins', newAdmin)
    setNewAdmin({ name: '', email: '', password: '', role: 'admin' })
    load()
  }
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">System Settings</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-lg border border-[#d7dde8] bg-white p-4 shadow-sm">
          <h3 className="font-bold">Platform settings</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Object.keys(settings).map((key) => (
              <label key={key} className="text-sm font-semibold">
                {key.replaceAll('_', ' ')}
                <input className="mt-1 w-full rounded-md border border-[#c7cfdd] px-3 py-2" value={settings[key]} onChange={(e) => setSettings((current) => ({ ...current, [key]: e.target.value }))} />
              </label>
            ))}
          </div>
          <button className="mt-4 rounded-md bg-[#175cd3] px-4 py-2 text-sm font-semibold text-white" onClick={save}>Save settings</button>
        </div>
        <div className="rounded-lg border border-[#d7dde8] bg-white p-4 shadow-sm">
          <h3 className="font-bold">Manage admins</h3>
          <form className="mt-4 grid gap-2 sm:grid-cols-2" onSubmit={create}>
            <input className="rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" placeholder="Name" value={newAdmin.name} onChange={(e) => setNewAdmin((current) => ({ ...current, name: e.target.value }))} />
            <input className="rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" placeholder="Email" value={newAdmin.email} onChange={(e) => setNewAdmin((current) => ({ ...current, email: e.target.value }))} />
            <input className="rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" placeholder="Password" type="password" value={newAdmin.password} onChange={(e) => setNewAdmin((current) => ({ ...current, password: e.target.value }))} />
            <select className="rounded-md border border-[#c7cfdd] px-3 py-2 text-sm" value={newAdmin.role} onChange={(e) => setNewAdmin((current) => ({ ...current, role: e.target.value }))}>
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <button className="rounded-md bg-[#175cd3] px-4 py-2 text-sm font-semibold text-white sm:col-span-2">Create admin</button>
          </form>
          <div className="mt-4 space-y-2">
            {admins.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-md border border-[#eaecf0] px-3 py-2 text-sm">
                <span>{item.name} · {item.role}</span>
                <span className="font-semibold text-[#667085]">{item.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function AdminApp() {
  const [route, setRoute] = useState(routeFromPath())
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(
    Boolean(window.localStorage.getItem('vuka-pay.admin.token')) && routeFromPath() !== '/admin/login',
  )

  useEffect(() => {
    if (route === '/admin/login') return undefined
    adminApi.get('/admin/me')
      .then(({ data }) => setAdmin(data.admin))
      .catch(() => {
        window.localStorage.removeItem('vuka-pay.admin.token')
        window.localStorage.removeItem('vuka-pay.admin.csrf')
        setRoute('/admin/login')
        window.history.replaceState({}, '', '/admin/login')
      })
      .finally(() => setLoading(false))
  }, [route])

  const navigate = (path) => {
    setRoute(path)
    window.history.pushState({}, '', path)
  }

  const logout = async () => {
    try {
      await adminApi.post('/admin/logout')
    } catch {
      // A failed logout request still clears the local admin session.
    }
    window.localStorage.removeItem('vuka-pay.admin.token')
    window.localStorage.removeItem('vuka-pay.admin.csrf')
    setAdmin(null)
    navigate('/admin/login')
  }

  const page = useMemo(() => {
    if (route === '/admin/users') return <UsersPage />
    if (route === '/admin/wallets') return <WalletsPage />
    if (route === '/admin/transactions') return <TransactionsPage />
    if (route === '/admin/audit-logs') return <RouteGuard admin={admin} minRole="SUPER_ADMIN"><AuditLogsPage /></RouteGuard>
    if (route === '/admin/settings') return <RouteGuard admin={admin} minRole="SUPER_ADMIN"><SettingsPage /></RouteGuard>
    return <DashboardPage />
  }, [route, admin])


  if (loading) return <main className="grid min-h-screen place-items-center bg-[#f6f8fb] font-semibold">Loading admin session...</main>

  if (!admin || route === '/admin/login') {
    return <AdminLogin onLogin={(nextAdmin) => { setAdmin(nextAdmin); navigate('/admin/dashboard') }} />
  }

  return (
    <AdminShell admin={admin} route={route} onNavigate={navigate} onLogout={logout}>
      {page}
    </AdminShell>
  )
}

export default AdminApp
