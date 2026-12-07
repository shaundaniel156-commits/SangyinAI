import type { Language } from '../../i18n'
import { cn } from '../../lib/cn'

/** A small flag for each language: United Kingdom (English), Tanzania (Kiswahili), Uganda (Luganda). Decorative: the language's name is always shown beside it. */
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
          <path d="M0 0h30L0 20z" fill="#1EB53A" />
          <path d="M30 0v20H0z" fill="#00A3DD" />
          <path d="M0 20 30 0" stroke="#FCD116" strokeWidth="8.5" />
          <path d="M0 20 30 0" stroke="#000" strokeWidth="5.5" />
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
