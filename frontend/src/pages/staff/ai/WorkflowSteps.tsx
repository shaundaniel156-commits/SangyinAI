import { Check, ClipboardList, SendHorizontal, Sparkles, UserCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../../lib/cn'

// Labels and hints are translation keys (staffAi), translated where they are drawn.
const STEPS = [
  { label: 'workflow.reportLabel', hint: 'workflow.reportHint', icon: ClipboardList },
  { label: 'workflow.draftLabel', hint: 'workflow.draftHint', icon: Sparkles },
  { label: 'workflow.reviewLabel', hint: 'workflow.reviewHint', icon: UserCheck },
  { label: 'workflow.sentLabel', hint: 'workflow.sentHint', icon: SendHorizontal },
]

/** The teacher-in-the-loop flow; `current` is the 0-based active step (steps before it show as done). */
export function WorkflowSteps({ current, className }: { current: number; className?: string }) {
  const { t } = useTranslation('staffAi')
  return (
    <ol className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)} aria-label={t('workflow.label')}>
      {STEPS.map((s, i) => {
        const done = i < current
        const active = i === current
        const Icon = done ? Check : s.icon
        return (
          <li
            key={s.label}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors',
              active ? 'border-brand-500 bg-brand-soft' : 'border-line bg-surface',
            )}
          >
            <span
              className={cn(
                'grid size-9 shrink-0 place-items-center rounded-full',
                done ? 'bg-good text-white' : active ? 'bg-brand-600 text-white' : 'bg-surface-3 text-ink-3',
              )}
            >
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className={cn('block text-sm font-semibold', active ? 'text-brand-ink' : 'text-ink')}>
                <span className="sr-only">{t('workflow.stepNumber', { number: i + 1 })} </span>
                {t(s.label)}
              </span>
              <span className="block truncate text-xs text-ink-3">{t(s.hint)}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
