import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { classHasResults } from '../../data/classes'
import { getTeacher } from '../../data/teachers'
import { getStudentsByClass } from '../../data/students'
import { NO_RESULTS } from '../../lib/competency'
import { formatSignedPoints } from '../../lib/format'
import { cn } from '../../lib/cn'
import type { SchoolClass } from '../../types'
import { DataTable } from '../ui/DataTable'
import { ProgressBar, toneForScore } from '../ui/ProgressBar'

/** Table summarising class performance; rows open the class details. */
export function ClassOverviewTable({ classes, showTeacher = false }: { classes: SchoolClass[]; showTeacher?: boolean }) {
  const { t } = useTranslation('domain')
  const navigate = useNavigate()
  return (
    <DataTable
      caption={t('classTable.caption')}
      rows={classes}
      rowKey={(c) => c.id}
      onRowClick={(c) => navigate(`/classes/${c.id}`)}
      columns={[
        {
          id: 'name',
          header: t('common:words.class'),
          cell: (c) => (
            <div>
              <p className="whitespace-nowrap font-medium text-ink">{c.name}</p>
              <p className="text-xs text-ink-3">{c.level}</p>
            </div>
          ),
        },
        ...(showTeacher ? [{ id: 'teacher', header: t('classTable.classTeacher'), hideBelow: 'md' as const, cell: (c: SchoolClass) => getTeacher(c.teacherId)?.name }] : []),
        { id: 'framework', header: t('classTable.framework'), hideBelow: 'lg', className: 'whitespace-nowrap', cell: (c) => <span className="text-ink-2">{c.framework === 'uganda' ? t('classTable.frameworkShort.uganda') : c.framework === 'cambridge' ? t('classTable.frameworkShort.cambridge') : t('classTable.frameworkShort.institution')}</span> },
        { id: 'students', header: t('common:words.students'), align: 'right', hideBelow: 'sm', cell: (c) => <span className="tabular">{c.studentCount}</span> },
        {
          id: 'average',
          header: t('common:words.average'),
          cell: (c) => (
            <div className="flex min-w-28 items-center gap-3">
              {classHasResults(c.id) ? (
                <>
                  <ProgressBar value={c.average} tone={toneForScore(c.average)} size="sm" className="flex-1" srLabel={t('classTable.averageOf', { name: c.name })} />
                  <span className="tabular w-9 text-right font-medium">{c.average}%</span>
                </>
              ) : (
                <span className="text-ink-3">{NO_RESULTS}</span>
              )}
            </div>
          ),
        },
        {
          id: 'trend',
          header: t('classTable.change'),
          align: 'right',
          hideBelow: 'sm',
          cell: (c) => (
            <span className={cn('tabular font-medium', c.trend >= 0 ? 'text-good-ink' : 'text-bad-ink')}>{formatSignedPoints(c.trend)}</span>
          ),
        },
        {
          id: 'support',
          header: t('classTable.needSupport'),
          align: 'right',
          hideBelow: 'md',
          cell: (c) => <span className="tabular">{getStudentsByClass(c.id).filter((s) => s.needsSupport).length}</span>,
        },
      ]}
    />
  )
}
