import i18n, { uiLanguage } from '../i18n'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] as const
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

/** The short name of a month (0 = January) in the language of the screens: "Nov". */
export function monthName(month: number): string {
  return i18n.t(`ui:date.month.${MONTHS[month]}`)
}

/** The short name of a day of the week (0 = Sunday) in the language of the screens: "Mon". */
export function dayName(day: number): string {
  return i18n.t(`ui:date.day.${DAYS[day]}`)
}

// English and Kiswahili dates are written by the browser. Browsers rarely know Luganda's month names, so those
// come from the app's own texts.
const LOCALE = { en: 'en-GB', sw: 'sw' } as const
const formats = new Map<string, Intl.DateTimeFormat>()
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

// A missing date, or one that can't be read, gives '' instead of an error, so it never breaks a page.
function readable(iso: string | null | undefined, year: boolean): string {
  const date = new Date(iso || NaN)
  if (Number.isNaN(date.getTime())) return ''
  const language = uiLanguage()
  if (language === 'lg') return `${date.getDate()} ${monthName(date.getMonth())}${year ? ` ${date.getFullYear()}` : ''}`
  const key = `${language}-${year}`
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(LOCALE[language], { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) }))
  return formats.get(key)!.format(date)
}

export function formatDate(iso: string | null | undefined): string {
  return readable(iso, true)
}

export function formatShortDate(iso: string | null | undefined): string {
  return readable(iso, false)
}

/** A day and time, e.g. "22 Oct, 14:05". */
export function formatDateTime(iso: string | null | undefined): string {
  const date = formatShortDate(iso)
  return date ? `${date}, ${timeFmt.format(new Date(iso!))}` : ''
}

/** "Today", "Yesterday" or "3 days ago" for a day in the last week; '' for an older one. */
export function formatRecentDay(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5)
  if (days <= 0) return i18n.t('ui:date.today')
  if (days === 1) return i18n.t('ui:date.yesterday')
  return days < 7 ? i18n.t('ui:date.daysAgo', { count: days }) : ''
}

/** "Due 12 Nov 2026" ("Due 12 Nov" when short), or "No due date" when none was set. */
export function formatDue(iso: string | null | undefined, short = false): string {
  const date = short ? formatShortDate(iso) : formatDate(iso)
  return date ? i18n.t('ui:date.due', { date }) : i18n.t('ui:date.noDueDate')
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`
}

export function formatSignedPoints(value: number): string {
  if (value === 0) return i18n.t('ui:points', { value: '0' })
  return i18n.t('ui:points', { value: `${value > 0 ? '+' : '−'}${Math.abs(value)}` })
}

export function initialsFrom(name: string): string {
  return name
    .split(' ')
    .filter((part) => /[A-Za-z0-9]/.test(part[0] ?? ''))
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}
