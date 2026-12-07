import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { liveState } from '../data/liveState'
import i18n from '../i18n'
import type { ConnectivityStatus } from '../types'

/**
 * Connection state for the status indicator: the browser's online/offline signal, and when the data was last
 * loaded from the server. Data already loaded stays usable offline; changes need a connection to save.
 */
interface ConnectivityValue {
  status: ConnectivityStatus
  /** When the data was last loaded, as "Today, 9:05 AM" or "Not yet": read at the moment it is shown, so it is always current. */
  lastSynced: () => string
  pendingItems: number
}

const ConnectivityContext = createContext<ConnectivityValue | null>(null)

const browserOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine)

function syncedLabel(): string {
  const at = liveState.loadedAt
  if (!at) return i18n.t('ui:date.notYet')
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return at.toDateString() === new Date().toDateString() ? i18n.t('ui:date.todayAt', { time }) : `${at.toLocaleDateString()}, ${time}`
}

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(browserOnline)
  useEffect(() => {
    const update = () => setOnline(browserOnline())
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  const value = useMemo<ConnectivityValue>(() => ({ status: online ? 'online' : 'offline', lastSynced: syncedLabel, pendingItems: 0 }), [online])
  return <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>
}

export function useConnectivity(): ConnectivityValue {
  const ctx = useContext(ConnectivityContext)
  if (!ctx) throw new Error('useConnectivity must be used within ConnectivityProvider')
  return ctx
}
