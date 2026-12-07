import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { getClass } from '../../data/classes'
import { NO_RESULTS, hasResults } from '../../lib/competency'
import type { Student } from '../../types'
import { Avatar } from '../ui/Avatar'
import { StatusBadge } from '../ui/StatusBadge'

/** Compact student row with current focus, used in lists and dashboards. */
export function StudentCard({ student, showClass = true }: { student: Student; showClass?: boolean }) {
  const { t } = useTranslation('domain')
  const cls = getClass(student.classId)
  return (
    <Link to={`/students/${student.id}`} className="group flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-surface-2">
      <Avatar initials={student.initials} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{student.name}</p>
        <p className="truncate text-sm text-ink-3">
          {showClass && `${cls?.name} · `}{t('student.focus', { focus: student.currentFocus || t('student.focusNotSet') })}
        </p>
      </div>
      {hasResults(student) ? (
        <StatusBadge tone={student.average >= 70 ? 'good' : student.average >= 50 ? 'warn' : 'bad'} className="tabular">
          {t('student.averageBadge', { value: student.average })}
        </StatusBadge>
      ) : (
        <StatusBadge tone="neutral">{NO_RESULTS}</StatusBadge>
      )}
      <ChevronRight className="size-4 shrink-0 text-ink-3 group-hover:text-ink" aria-hidden />
    </Link>
  )
}
