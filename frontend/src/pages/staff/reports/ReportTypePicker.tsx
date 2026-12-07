import { BookOpenCheck, GraduationCap, Target, Users, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../../lib/cn'
import type { ReportType } from './types'

// Each option's name and hint are the texts reports.typeNames.<id> and reports.typeHints.<id>.
const OPTIONS: { id: ReportType; icon: LucideIcon }[] = [
  { id: 'student', icon: GraduationCap },
  { id: 'class', icon: Users },
  { id: 'subject', icon: BookOpenCheck },
  { id: 'competency', icon: Target },
]

export function ReportTypePicker({ value, onChange }: { value: ReportType; onChange: (t: ReportType) => void }) {
  const { t } = useTranslation('staff')
  return (
    <div role="radiogroup" aria-label={t('reports.reportType')} className="grid grid-cols-2 gap-2">
      {OPTIONS.map(({ id, icon: Icon }) => {
        const active = id === value
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(id)}
            className={cn(
              'flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors',
              active ? 'border-brand-500 bg-brand-soft' : 'border-line bg-surface hover:border-line-strong',
            )}
          >
            <Icon className={cn('size-4', active ? 'text-brand-ink' : 'text-ink-3')} aria-hidden />
            <span className={cn('text-sm font-medium', active ? 'text-brand-ink' : 'text-ink')}>{t(`reports.typeNames.${id}`)}</span>
            <span className="text-xs text-ink-3">{t(`reports.typeHints.${id}`)}</span>
          </button>
        )
      })}
    </div>
  )
}
