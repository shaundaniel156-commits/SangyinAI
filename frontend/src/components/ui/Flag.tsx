import type { Language } from '../../i18n'
import { cn } from '../../lib/cn'

/** A small flag for each language: United Kingdom (English), the East African Community (Kiswahili), Uganda (Luganda). Decorative: the language's name is always shown beside it. */
export function Flag({ language, className }: { language: Language; className?: string }) {
  return (
    <svg viewBox="0 0 30 20" className={cn('h-3.5 w-5 shrink-0 rounded-[3px] ring-1 ring-black/15', className)} aria-hidden>
      {language === 'en' && (
        <>
          <rect width="30" height="20" fill="#012169" />
          <path d="M0 0 30 20M30 0 0 20" stroke="#fff" strokeWidth="4" />
          <path d="M0 0 30 20M30 0 0 20" stroke="#C8102E" strokeWidth="1.6" />
          <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6.5" />
          <path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3.8" />
        </>
      )}
      {language === 'sw' && (
        <>
          <rect width="30" height="20" fill="#0090D4" />
          <rect y="3.5" width="30" height="13" fill="#fff" />
          <rect y="4.5" width="30" height="2.2" fill="#000" />
          <rect y="6.7" width="30" height="2.2" fill="#1EB53A" />
          <rect y="8.9" width="30" height="2.2" fill="#FCD116" />
          <rect y="11.1" width="30" height="2.2" fill="#1EB53A" />
          <rect y="13.3" width="30" height="2.2" fill="#D21034" />
          {/* The community's emblem, reduced to what can be seen at this size */}
          <circle cx="15" cy="10" r="3.7" fill="#fff" stroke="#1EB53A" strokeWidth="0.8" />
          <circle cx="15" cy="10" r="1.5" fill="#0090D4" />
        </>
      )}
      {language === 'lg' && (
        <>
          <rect width="30" height="20" fill="#000" />
          <rect y="3.33" width="30" height="3.34" fill="#FCDC04" />
          <rect y="6.67" width="30" height="3.33" fill="#D90000" />
          <rect y="13.33" width="30" height="3.34" fill="#FCDC04" />
          <rect y="16.67" width="30" height="3.33" fill="#D90000" />
          <circle cx="15" cy="10" r="3.6" fill="#fff" />
          <circle cx="15" cy="10" r="1.6" fill="#9CA69C" />
        </>
      )}
    </svg>
  )
}
