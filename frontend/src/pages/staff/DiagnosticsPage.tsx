import { ChevronRight, FileSearch, Stethoscope } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { DiagnosticCard, LevelSplit } from '../../components/domain/DiagnosticCard'
import { Avatar } from '../../components/ui/Avatar'
import { ButtonLink } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { FilterBar } from '../../components/ui/FilterBar'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchBar } from '../../components/ui/SearchBar'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { getClass } from '../../data/classes'
import { classesInScope, diagnosticsInScope } from '../../data/selectors'
import { COMPETENCIES, getStudent } from '../../data/students'
import { formatShortDate } from '../../lib/format'

export function DiagnosticsPage() {
  const { t } = useTranslation('staffAi')
  const { role } = useSession()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [classId, setClassId] = useState('all')
  const [level, setLevel] = useState('support')
  const [area, setArea] = useState('all')
  // In the list below: it is worked out again each time the data is reloaded.
  const { version } = useLiveData()

  const reports = diagnosticsInScope(role)
  const priority = [...reports].filter((r) => r.needsSupport.length >= 2).slice(0, 3)
  const rows = useMemo(
    () =>
      reports.filter((r) => {
        const s = getStudent(r.studentId)
        return (
          (classId === 'all' || s?.classId === classId) &&
          (level === 'all' || (level === 'support' ? r.needsSupport.length > 0 : r.needsSupport.length === 0)) &&
          (area === 'all' || r.identifiedAreas.includes(area)) &&
          (s?.name.toLowerCase().includes(query.trim().toLowerCase()) ?? false)
        )
      }),
    // `version` is here on purpose: the data lists are refilled in place on a reload, so nothing else changes.
    [reports, classId, level, area, query, version],
  )

  return (
    <>
      <PageHeader
        title={t('diagnostics.title')}
        description={t('diagnostics.description')}
        actions={
          <ButtonLink to="/diagnostics/new" icon={<FileSearch className="size-4" aria-hidden />}>
            {t('shared.analyseExam')}
          </ButtonLink>
        }
        meta={
          <>
            <StatusBadge icon={Stethoscope}>{t('diagnostics.reportsMeta', { count: reports.length, subject: 'Mathematics' })}</StatusBadge>
            <StatusBadge tone="bad">{t('diagnostics.withSupport', { count: reports.filter((r) => r.needsSupport.length > 0).length })}</StatusBadge>
          </>
        }
      />

      {priority.length > 0 && (
        <section aria-labelledby="priority-heading" className="mb-6">
          <h2 id="priority-heading" className="mb-3 text-sm font-semibold text-ink">
            {t('diagnostics.priority')}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {priority.map((r) => (
              <DiagnosticCard key={r.id} report={r} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="class-diagnosis-heading" className="mb-6">
        <h2 id="class-diagnosis-heading" className="mb-3 text-sm font-semibold text-ink">
          {t('diagnostics.byClass')}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {classesInScope(role).map((c) => {
            const classReports = reports.filter((r) => getStudent(r.studentId)?.classId === c.id)
            const needing = classReports.filter((r) => r.needsSupport.length > 0).length
            return (
              <Link key={c.id} to={`/classes/${c.id}`} className="card-glow group flex flex-col rounded-xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate font-medium text-ink">{c.name}</p>
                  <ChevronRight className="size-4 shrink-0 text-ink-3 group-hover:text-ink" aria-hidden />
                </div>
                <p className="mt-0.5 text-sm text-ink-3">
                  {t('diagnostics.classNeeding', { needing, total: classReports.length })}
                </p>
                <ul className="mt-4 space-y-1.5">
                  {c.commonGaps.slice(0, 3).map((g) => (
                    <li key={g.competency} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-ink-2">{g.competency}</span>
                      <StatusBadge tone="bad" className="tabular">
                        {t('shared.students', { count: g.studentsAffected })}
                      </StatusBadge>
                    </li>
                  ))}
                </ul>
              </Link>
            )
          })}
        </div>
      </section>

      <Card>
        <CardHeader title={t('diagnostics.allReports')} />
        <div className="border-b border-line p-4">
          <FilterBar
            search={<SearchBar value={query} onChange={setQuery} placeholder={t('diagnostics.searchPlaceholder')} label={t('diagnostics.searchLabel')} />}
            filters={[
              {
                id: 'class',
                label: t('common:words.class'),
                value: classId,
                onChange: setClassId,
                options: [{ value: 'all', label: t('shared.allClasses') }, ...classesInScope(role).map((c) => ({ value: c.id, label: c.name }))],
              },
              {
                id: 'level',
                label: t('diagnostics.supportLevel'),
                value: level,
                onChange: setLevel,
                options: [
                  { value: 'support', label: t('diagnostics.requiring') },
                  { value: 'none', label: t('diagnostics.noneRequiring') },
                  { value: 'all', label: t('diagnostics.allReportsFilter') },
                ],
              },
              {
                id: 'area',
                label: t('diagnostics.identifiedArea'),
                value: area,
                onChange: setArea,
                options: [
                  { value: 'all', label: t('diagnostics.anyArea') },
                  ...COMPETENCIES.filter((c) => c.subject === 'Mathematics').map((c) => ({ value: c.name, label: c.name })),
                ],
              },
            ]}
          />
        </div>
        <DataTable
          key={`${classId}-${level}-${area}-${query}`}
          caption={t('diagnostics.caption')}
          rows={rows}
          rowKey={(r) => r.id}
          onRowClick={(r) => navigate(`/diagnostics/${r.id}`)}
          empty={<EmptyState icon={Stethoscope} title={t('diagnostics.noMatch')} />}
          columns={[
            {
              id: 'student',
              header: t('common:words.student'),
              cell: (r) => {
                const s = getStudent(r.studentId)
                return (
                  <div className="flex items-center gap-3">
                    <Avatar initials={s?.initials ?? ''} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{s?.name}</p>
                      <p className="truncate text-xs text-ink-3">{getClass(s?.classId ?? '')?.name}</p>
                    </div>
                  </div>
                )
              },
            },
            {
              id: 'areas',
              header: t('diagnostics.identifiedAreas'),
              hideBelow: 'sm',
              cell: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  {r.identifiedAreas.length ? (
                    r.identifiedAreas.map((a) => (
                      <StatusBadge key={a} tone={r.needsSupport.includes(a) ? 'bad' : 'warn'}>
                        {a}
                      </StatusBadge>
                    ))
                  ) : (
                    <span className="text-ink-3">{t('diagnostics.none')}</span>
                  )}
                </div>
              ),
            },
            {
              id: 'split',
              header: t('diagnostics.competencyLevels'),
              hideBelow: 'lg',
              cell: (r) => (
                <div className="w-40">
                  <LevelSplit report={r} />
                  <p className="tabular mt-1 text-xs text-ink-3">
                    {r.strengths.length} · {r.developing.length} · {r.needsSupport.length}
                  </p>
                </div>
              ),
            },
            { id: 'date', header: t('diagnostics.updated'), hideBelow: 'md', className: 'whitespace-nowrap text-ink-2', cell: (r) => formatShortDate(r.generatedOn) },
          ]}
        />
      </Card>
    </>
  )
}
