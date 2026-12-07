import { GraduationCap, UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Avatar } from '../../components/ui/Avatar'
import { ButtonLink } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { FilterBar } from '../../components/ui/FilterBar'
import { PageHeader } from '../../components/ui/PageHeader'
import { ProgressBar, toneForScore } from '../../components/ui/ProgressBar'
import { SearchBar } from '../../components/ui/SearchBar'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { getClass } from '../../data/classes'
import { classesInScope, studentsInScope } from '../../data/selectors'
import { COMPETENCIES } from '../../data/students'
import { NO_RESULTS, hasResults } from '../../lib/competency'
import { formatSignedPoints } from '../../lib/format'
import { cn } from '../../lib/cn'

export function StudentsPage() {
  const { role } = useSession()
  const { t } = useTranslation('staff')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [classId, setClassId] = useState('all')
  const [focus, setFocus] = useState('all')
  const query = params.get('q') ?? ''
  const status = params.get('support') === '1' ? 'support' : (params.get('status') ?? 'all')

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key === 'status') next.delete('support')
    setParams(next, { replace: true })
  }

  const all = studentsInScope(role)
  const classes = classesInScope(role)
  // In the list below: it is worked out again each time the data is reloaded.
  const { version } = useLiveData()
  const rows = useMemo(
    () =>
      all.filter(
        (s) =>
          (classId === 'all' || s.classId === classId) &&
          (focus === 'all' || s.currentFocus === focus) &&
          (status === 'all' || (status === 'support' ? s.needsSupport : !s.needsSupport)) &&
          s.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    // `version` is here on purpose: the data lists are refilled in place on a reload, so nothing else changes.
    [all, classId, focus, status, query, version],
  )

  return (
    <>
      <PageHeader
        title={t('common:words.students')}
        description={role === 'admin' ? t('students.descriptionAdmin') : t('students.descriptionTeacher')}
        actions={
          role === 'admin' && (
            <ButtonLink to="/data?tab=students" icon={<UserPlus className="size-4" aria-hidden />}>
              {t('shared.addStudents')}
            </ButtonLink>
          )
        }
        meta={
          <>
            <StatusBadge icon={Users}>{t('shared.studentCount', { count: all.length })}</StatusBadge>
            <StatusBadge tone="bad">{t('students.needingSupportCount', { n: all.filter((s) => s.needsSupport).length })}</StatusBadge>
          </>
        }
      />
      <Card>
        <div className="border-b border-line p-4">
          <FilterBar
            search={<SearchBar value={query} onChange={(v) => setParam('q', v)} placeholder={t('students.searchPlaceholder')} label={t('students.searchLabel')} />}
            filters={[
              {
                id: 'class',
                label: t('common:words.class'),
                value: classId,
                onChange: setClassId,
                options: [{ value: 'all', label: t('shared.allClasses') }, ...classes.map((c) => ({ value: c.id, label: c.name }))],
              },
              {
                id: 'status',
                label: t('students.supportStatus'),
                value: status,
                onChange: (v) => setParam('status', v === 'all' ? '' : v),
                options: [
                  { value: 'all', label: t('students.allStudents') },
                  { value: 'support', label: t('shared.needsSupport') },
                  { value: 'ontrack', label: t('shared.onTrack') },
                ],
              },
              {
                id: 'focus',
                label: t('shared.currentFocus'),
                value: focus,
                onChange: setFocus,
                options: [
                  { value: 'all', label: t('students.anyFocus') },
                  ...COMPETENCIES.filter((c) => c.subject === 'Mathematics').map((c) => ({ value: c.name, label: c.name })),
                ],
              },
            ]}
          />
        </div>
        <DataTable
          key={`${classId}-${focus}-${status}-${query}`}
          caption={t('common:words.students')}
          rows={rows}
          rowKey={(s) => s.id}
          onRowClick={(s) => navigate(`/students/${s.id}`)}
          pageSize={12}
          empty={<EmptyState icon={GraduationCap} title={t('students.emptyTitle')} description={t('students.emptyDescription')} />}
          columns={[
            {
              id: 'name',
              header: t('common:words.student'),
              cell: (s) => (
                <div className="flex items-center gap-3">
                  <Avatar initials={s.initials} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{s.name}</p>
                    <p className="truncate text-xs text-ink-3 md:hidden">{getClass(s.classId)?.name}</p>
                  </div>
                </div>
              ),
            },
            { id: 'class', header: t('common:words.class'), hideBelow: 'md', className: 'whitespace-nowrap text-ink-2', cell: (s) => getClass(s.classId)?.name },
            {
              id: 'average',
              header: t('common:words.average'),
              cell: (s) => (
                <div className="flex min-w-24 items-center gap-2.5">
                  {hasResults(s) ? (
                    <>
                      <ProgressBar value={s.average} tone={toneForScore(s.average)} size="sm" className="hidden flex-1 sm:block" srLabel={t('shared.averageOf', { name: s.name })} />
                      <span className="tabular w-9 text-right font-medium">{s.average}%</span>
                    </>
                  ) : (
                    <span className="text-ink-3">{NO_RESULTS}</span>
                  )}
                </div>
              ),
            },
            {
              id: 'trend',
              header: t('shared.change'),
              hideBelow: 'lg',
              align: 'right',
              cell: (s) => <span className={cn('tabular', s.trend >= 0 ? 'text-good-ink' : 'text-bad-ink')}>{formatSignedPoints(s.trend)}</span>,
            },
            { id: 'focus', header: t('shared.currentFocus'), hideBelow: 'sm', className: 'whitespace-nowrap text-ink-2', cell: (s) => s.currentFocus },
            {
              id: 'status',
              header: t('common:words.status'),
              hideBelow: 'sm',
              cell: (s) => (s.needsSupport ? <StatusBadge tone="bad">{t('shared.needsSupport')}</StatusBadge> : <StatusBadge tone="good">{t('shared.onTrack')}</StatusBadge>),
            },
          ]}
        />
      </Card>
    </>
  )
}
