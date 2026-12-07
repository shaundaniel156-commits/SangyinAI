import { CloudOff, RefreshCw, Wifi } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useConnectivity } from '../../context/ConnectivityContext'
import { cn } from '../../lib/cn'
import type { ConnectivityStatus } from '../../types'
import { usePopover } from './usePopover'

// The label and the explanation of each state are texts: nav:connectivity.<status> and nav:connectivity.<status>Text.
const STATES: Record<ConnectivityStatus, { icon: typeof Wifi; dot: string; pill: string }> = {
  online: { icon: Wifi, dot: 'bg-good', pill: 'text-good-ink' },
  offline: { icon: CloudOff, dot: 'bg-ink-3', pill: 'text-ink-2' },
  syncing: { icon: RefreshCw, dot: 'bg-brand-500', pill: 'text-brand-ink' },
}

/** Connection status: online/offline from the browser, and when the data was last loaded from the server. Sits in the top bar. */
export function ConnectivityIndicator({ compact = false }: { compact?: boolean }) {
  const { status, lastSynced } = useConnectivity()
  const { open, setOpen, ref } = usePopover()
  const { t } = useTranslation('nav')
  const state = STATES[status]
  const label = t(`connectivity.${status}`)
  const Icon = state.icon

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={compact ? label : undefined}
        className={cn(
          compact
            ? 'grid size-9 shrink-0 place-items-center rounded-lg hover:bg-surface-3'
            : 'inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 text-sm font-medium hover:bg-surface-2',
          state.pill,
        )}
      >
        {compact ? (
          // Status dot: green (online, soft glow), grey (offline), blue pulsing (syncing)
          <span
            className={cn(
              'size-2.5 rounded-full',
              state.dot,
              status === 'online' && 'shadow-[0_0_0_3px_rgba(52,168,83,0.25)]',
              status === 'syncing' && 'animate-pulse',
            )}
            aria-hidden
          />
        ) : (
          <Icon className={cn('size-4', status === 'syncing' && 'animate-spin [animation-duration:2s]')} aria-hidden />
        )}
        <span className={cn(compact && 'sr-only')}>{label}</span>
        {!compact && status !== 'syncing' && <span className="hidden whitespace-nowrap font-normal text-ink-3 min-[1500px]:inline">{t('connectivity.lastSynced', { when: lastSynced() })}</span>}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t('connectivity.dialogLabel')}
          // On a phone the panel spans the screen under the bar (like the notifications menu); otherwise it hangs from the dot.
          className="fixed inset-x-3 top-16 z-40 rounded-xl border border-line bg-surface p-4 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80"
        >
          <div className="flex items-center gap-2">
            <span className={cn('size-2.5 rounded-full', state.dot)} aria-hidden />
            <p className="text-sm font-semibold text-ink">{label}</p>
          </div>
          <p className="mt-1 text-sm text-ink-2">{t(`connectivity.${status}Text`)}</p>
          <dl className="mt-3 space-y-1.5 rounded-lg bg-surface-2 p-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-3">{t('connectivity.lastLoaded')}</dt>
              <dd className="text-ink">{lastSynced()}</dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  )
}
