import { useMemo } from 'react'

const roleRank = {
  USER: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
}

export default function RouteGuard({ admin, minRole, children }) {
  const hasAccess = useMemo(() => {
    if (!admin) return false
    if (!minRole) return true
    const adminRole = String(admin.role || '').toUpperCase()
    return (roleRank[adminRole] || 0) >= (roleRank[minRole] || 0)
  }, [admin, minRole])

  if (!hasAccess) {
    return (
      <section className="rounded-lg border border-[#d7dde8] bg-white p-6">
        <h2 className="text-lg font-bold">Access denied</h2>
        <p className="mt-2 text-sm text-[#667085]">You do not have permission to view this page.</p>
      </section>
    )
  }

  return children
}

