import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import authService from '../services/authService.js'
import userService from '../services/userService.js'
import transactionService from '../services/transactionService.js'

export const AuthContext = createContext(null)

function normalizeBackendError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.response?.data?.errors?.[0]?.message ||
    error?.message ||
    'Request failed.'
  )
}

export default function AuthProvider({ children }) {
  const [currentUser,          setCurrentUser]          = useState(null)
  const [loading,              setLoading]              = useState(true)
  const [authState,            setAuthState]            = useState('anonymous')
  const [walletBalance,        setWalletBalance]        = useState(null)
  const [transactions,         setTransactions]         = useState([])
  const [transactionsLoading,  setTransactionsLoading]  = useState(false)

  // ---------------------------------------------------------------------------
  // Sync profile, balance, and transaction list from the backend
  // ---------------------------------------------------------------------------
  const syncUserAndData = useCallback(async () => {
    const { data } = await userService.getProfile()
    setCurrentUser(data?.user ?? data?.profile ?? data?.data?.user ?? data?.data)

    const balanceResp = await userService.getBalance()
    const balanceData = balanceResp?.data
    const balanceVal  = balanceData?.balance ?? balanceData?.user?.balance ?? null
    if (typeof balanceVal !== 'undefined' && balanceVal !== null) setWalletBalance(balanceVal)

    setTransactionsLoading(true)
    try {
      const txResp = await transactionService.getTransactions()
      const txData = txResp?.data
      const txList = txData?.data ?? txData?.transactions ?? txData ?? []
      if (Array.isArray(txList)) setTransactions(txList)
    } finally {
      setTransactionsLoading(false)
    }
  }, [])

  // ---------------------------------------------------------------------------
  // Boot: call GET /api/auth/me to check whether a valid HttpOnly cookie exists.
  //
  // Previously we read a token from localStorage to decide auth state.
  // Now the browser holds the token in an HttpOnly cookie that JavaScript
  // cannot read, so we probe the server instead.
  //
  //   ✅ 200 → cookie is valid; restore authenticated state.
  //   ❌ 401 → no cookie or cookie expired; stay anonymous.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false
    const init = async () => {
      setLoading(true)
      try {
        const { data } = await authService.getMe()
        if (cancelled) return
        // Server confirmed the cookie is valid — hydrate user data
        setCurrentUser(data?.user ?? null)
        setAuthState('authenticated')
        await syncUserAndData()
      } catch (error) {
        if (cancelled) return
        if (error?.response?.status === 401) {
          // Expected: no active session
          setAuthState('anonymous')
        } else {
          // Unexpected network error; stay anonymous but don't crash
          console.warn('Session check failed:', error?.message)
          setAuthState('anonymous')
        }
        setCurrentUser(null)
        setWalletBalance(null)
        setTransactions([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => { cancelled = true }
  }, [syncUserAndData])

  // ---------------------------------------------------------------------------
  // Login: backend sets HttpOnly cookies on success.
  // We don't touch localStorage — just update React state.
  // ---------------------------------------------------------------------------
  const login = useCallback(
    async (payload) => {
      setLoading(true)
      try {
        const { data } = await authService.login(payload)
        // Cookies are set by the server via Set-Cookie headers.
        // We just reflect the returned user object into React state.
        setAuthState('authenticated')
        setCurrentUser(data?.user ?? null)
        await syncUserAndData()
        return { ok: true, user: data?.user }
      } catch (error) {
        setAuthState('anonymous')
        setCurrentUser(null)
        setWalletBalance(null)
        setTransactions([])
        throw normalizeBackendError(error)
      } finally {
        setLoading(false)
      }
    },
    [syncUserAndData],
  )

  // ---------------------------------------------------------------------------
  // Register: backend sets cookies on success so user is auto-logged-in.
  // ---------------------------------------------------------------------------
  const register = useCallback(async (payload) => {
    setLoading(true)
    try {
      const { data } = await authService.register(payload)
      // On registration, cookies are set server-side.  If we want auto-login,
      // update auth state here; otherwise leave at 'anonymous' and let the
      // user log in manually.
      if (data?.user) {
        setCurrentUser(data.user)
        setAuthState('authenticated')
      }
      return { ok: true, user: data?.user, message: data?.message }
    } catch (error) {
      throw normalizeBackendError(error)
    } finally {
      setLoading(false)
    }
  }, [])

  // ---------------------------------------------------------------------------
  // Logout: ask the server to clear the HttpOnly cookies, then wipe React state.
  // ---------------------------------------------------------------------------
  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // Even if the server call fails (e.g. already expired), clear client state
    } finally {
      setAuthState('anonymous')
      setCurrentUser(null)
      setWalletBalance(null)
      setTransactions([])
    }
  }, [])

  const value = useMemo(
    () => ({
      currentUser,
      walletBalance,
      transactions,
      transactionsLoading,
      loading,
      authState,
      login,
      register,
      logout,
      refresh: syncUserAndData,
      setTransactions,
      setWalletBalance,
    }),
    [
      currentUser,
      walletBalance,
      transactions,
      transactionsLoading,
      loading,
      authState,
      login,
      register,
      logout,
      syncUserAndData,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
