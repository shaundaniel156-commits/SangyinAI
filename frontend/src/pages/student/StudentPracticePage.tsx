import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '../../components/ui/PageHeader'
import { PRACTICE_ACTIVITIES } from '../../data/practice'
import type { PracticeActivity, PracticeStatus } from '../../types'
import { FromTeacherSection } from './components/FromTeacherSection'
import { PracticeActivityCard } from './components/PracticeActivityCard'
import { PracticeModal } from './components/PracticeModal'

// The titles are translation keys (student namespace), translated where they are shown.
const GROUPS: { status: PracticeStatus; title: string }[] = [
  { status: 'in_progress', title: 'practice.groups.in_progress' },
  { status: 'not_started', title: 'practice.groups.not_started' },
  { status: 'completed', title: 'practice.groups.completed' },
]

export function StudentPracticePage() {
  const { t } = useTranslation('student')
  const [open, setOpen] = useState<PracticeActivity | null>(null)

  return (
    <>
      <PageHeader title={t('practice.title')} description={t('practice.description')} />
      <div className="space-y-8">
        <FromTeacherSection />
        {GROUPS.map((g) => {
          const items = PRACTICE_ACTIVITIES.filter((a) => a.status === g.status)
          if (items.length === 0) return null
          return (
            <section key={g.status} aria-labelledby={`practice-${g.status}`}>
              <h2 id={`practice-${g.status}`} className="mb-3 flex items-center gap-2 text-base font-semibold text-ink">
                {t(g.title)}
                <span className="tabular rounded-full bg-surface-3 px-2 text-xs font-medium text-ink-3">{items.length}</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((a) => (
                  <PracticeActivityCard key={a.id} activity={a} onOpen={setOpen} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
      <PracticeModal activity={open} onClose={() => setOpen(null)} />
    </>
  )
}
