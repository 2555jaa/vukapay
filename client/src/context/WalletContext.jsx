import { createContext, useContext } from 'react'

export const WalletContext = createContext(null)

export function useWallet() {
  const context = useContext(WalletContext)
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider')
  }
  return context
}

// Alias to avoid case-sensitivity issues mentioned in logs
export const Walletcontext = WalletContext
