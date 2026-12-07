import { Check, ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES, uiLanguage } from '../../i18n'
import { chooseUiLanguage } from '../../i18n/account'
import { cn } from '../../lib/cn'
import { Flag } from '../ui/Flag'
import { usePopover } from './usePopover'

/**
 * Language picker for the top bar: the current language's flag and code, opening a list of the three languages.
 * The change shows at once, without reloading, and is remembered on this device and on the account.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { open, setOpen, ref } = usePopover()
  const current = uiLanguage()

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('language.change')}
        title={t('language.change')}
        className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink-2 hover:bg-surface-3 hover:text-ink"
      >
        <Flag language={current} />
        <span className="uppercase">{current}</span>
        <ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-48 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-2xl">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="menuitemradio"
              aria-checked={l.code === current}
              lang={l.code}
              onClick={() => {
                chooseUiLanguage(l.code)
                setOpen(false)
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium',
                l.code === current ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-surface-3 hover:text-ink',
              )}
            >
              <Flag language={l.code} />
              <span className="flex-1">{l.name}</span>
              {l.code === current && <Check className="size-4" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
