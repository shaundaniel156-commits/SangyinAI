import { ClipboardList, FileUp, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { AssessmentStatusBadge } from '../../components/domain/AssessmentCard'
import { ButtonLink } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { FilterBar } from '../../components/ui/FilterBar'
import { PageHeader } from '../../components/ui/PageHeader'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { SearchBar } from '../../components/ui/SearchBar'
import { Tabs } from '../../components/ui/Tabs'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { getClass } from '../../data/classes'
import { assessmentsInScope, classesInScope } from '../../data/selectors'
import { formatDate } from '../../lib/format'
import type { AssessmentStatus, AssessmentType } from '../../types'
import { assessmentTypeKey } from './assessmentTypes'

type TabId = 'all' | AssessmentStatus
const TYPES: AssessmentType[] = ['Test', 'Quiz', 'Assignment', 'Teacher Observation']

export function AssessmentsPage() {
  const { role } = useSession()
  const { t } = useTranslation('staff')
  const navigate = useNavigate()
  const [tab, setTab] = useState<TabId>('all')
  const [query, setQuery] = useState('')
  const [classId, setClassId] = useState('all')
  const [type, setType] = useState('all')
  // In the list below: it is worked out again each time the data is reloaded.
  const { version } = useLiveData()

  const all = assessmentsInScope(role)
  const count = (s: AssessmentStatus) => all.filter((a) => a.status === s).length
  const rows = useMemo(
    () =>
      [...all]
        .filter(
          (a) =>
            (tab === 'all' || a.status === tab) &&
            (classId === 'all' || a.classId === classId) &&
            (type === 'all' || a.type === type) &&
            a.title.toLowerCase().includes(query.trim().toLowerCase()),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    // `version` is here on purpose: the data lists are refilled in place on a reload, so nothing else changes.
    [all, tab, classId, type, query, version],
  )

  return (
    <>
      <PageHeader
        title={t('common:words.assessments')}
        description={t('assessments.description')}
        actions={
          <>
            <ButtonLink to="/assessments/import" variant="secondary" icon={<FileUp className="size-4" aria-hidden />}>
              {t('shared.importResults')}
            </ButtonLink>
            <ButtonLink to="/assessments/new" icon={<Plus className="size-4" aria-hidden />}>
              {t('assessments.create')}
            </ButtonLink>
          </>
        }
      />
      <Card>
        <div className="px-4 pt-2">
          <Tabs
            label={t('assessments.statusLabel')}
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'all', label: t('common:words.all'), count: all.length },
              { id: 'completed', label: t('assessments.tabs.completed'), count: count('completed') },
              { id: 'awaiting_scores', label: t('assessments.tabs.awaitingScores'), count: count('awaiting_scores') },
              { id: 'scheduled', label: t('assessments.tabs.scheduled'), count: count('scheduled') },
              { id: 'draft', label: t('assessments.tabs.drafts'), count: count('draft') },
            ]}
          />
        </div>
        <div className="border-b border-line p-4">
          <FilterBar
            search={<SearchBar value={query} onChange={setQuery} placeholder={t('assessments.searchPlaceholder')} label={t('assessments.searchLabel')} />}
            filters={[
              {
                id: 'class',
                label: t('common:words.class'),
                value: classId,
                onChange: setClassId,
                options: [{ value: 'all', label: t('shared.allClasses') }, ...classesInScope(role).map((c) => ({ value: c.id, label: c.name }))],
              },
              {
                id: 'type',
                label: t('common:words.type'),
                value: type,
                onChange: setType,
                options: [{ value: 'all', label: t('assessments.allTypes') }, ...TYPES.map((x) => ({ value: x, label: t(assessmentTypeKey(x)) }))],
              },
            ]}
          />
        </div>
        <DataTable
          key={`${tab}-${classId}-${type}-${query}`}
          caption={t('common:words.assessments')}
          rows={rows}
          rowKey={(a) => a.id}
          onRowClick={(a) => navigate(`/assessments/${a.id}`)}
          empty={<EmptyState icon={ClipboardList} title={t('assessments.emptyTitle')} description={t('assessments.emptyDescription')} />}
          columns={[
            {
              id: 'title',
              header: t('common:words.assessment'),
              cell: (a) => (
                <div className="min-w-0">
                  <p className="font-medium text-ink">{a.title}</p>
                  <p className="text-xs text-ink-3">{a.topics.join(', ')}</p>
                </div>
              ),
            },
            { id: 'type', header: t('common:words.type'), hideBelow: 'md', className: 'whitespace-nowrap text-ink-2', cell: (a) => t(assessmentTypeKey(a.type), { defaultValue: a.type }) },
            { id: 'class', header: t('common:words.class'), hideBelow: 'lg', className: 'whitespace-nowrap text-ink-2', cell: (a) => getClass(a.classId)?.name },
            { id: 'date', header: t('common:words.date'), hideBelow: 'sm', className: 'whitespace-nowrap text-ink-2', cell: (a) => formatDate(a.date) },
            {
              id: 'scores',
              header: t('shared.scoresEntered'),
              hideBelow: 'lg',
              cell: (a) => {
                const total = getClass(a.classId)?.studentCount ?? 0
                return (
                  <div className="flex min-w-32 items-center gap-2.5">
                    <ProgressBar value={a.scoresEntered} max={Math.max(total, 1)} size="sm" className="flex-1" srLabel={t('shared.scoresEntered')} />
                    <span className="tabular text-xs text-ink-3">
                      {a.scoresEntered}/{total}
                    </span>
                  </div>
                )
              },
            },
            {
              id: 'avg',
              header: t('common:words.average'),
              align: 'right',
              cell: (a) => <span className="tabular font-medium">{a.average !== undefined ? `${a.average}%` : '—'}</span>,
            },
            { id: 'status', header: t('common:words.status'), hideBelow: 'sm', cell: (a) => <AssessmentStatusBadge status={a.status} /> },
          ]}
        />
      </Card>
    </>
  )
}
