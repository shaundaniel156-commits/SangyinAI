import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { BarList } from '../../components/charts/BarList'
import { ChartContainer } from '../../components/charts/ChartContainer'
import { LineChart, chartRange } from '../../components/charts/LineChart'
import { AssessmentStatusBadge } from '../../components/domain/AssessmentCard'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { FilterBar } from '../../components/ui/FilterBar'
import { PageHeader } from '../../components/ui/PageHeader'
import { toneForScore } from '../../components/ui/ProgressBar'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { classAverageLabel, classHasResults, getClass, getClassCompetencyAverages } from '../../data/classes'
import { getClassTrend } from '../../data/performance'
import { assessmentsInScope, classesInScope } from '../../data/selectors'
import { getStudentsByClass } from '../../data/students'
import { NO_RESULTS, levelFromScore } from '../../lib/competency'
import { formatDate, formatSignedPoints } from '../../lib/format'
import { subjectChoices } from '../../lib/subjects'
import type { Subject } from '../../types'
import { assessmentTypeKey } from './assessmentTypes'

const SERIES_COLORS = ['var(--color-series-1)', 'var(--color-series-2)', 'var(--color-series-3)']

export function PerformancePage() {
  const { role } = useSession()
  const { t } = useTranslation('staff')
  const navigate = useNavigate()
  // In the history below: it is worked out again each time the data is reloaded.
  const { version } = useLiveData()
  const classes = classesInScope(role)
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [subject, setSubject] = useState<Subject>('Mathematics')

  const cls = getClass(classId)
  const students = getStudentsByClass(classId)
  const competencies = getClassCompetencyAverages(classId)
  const subjectComps = competencies.filter((c) => c.subject === subject)
  // The subjects this class has results in (its competency areas), with the school's standard ones for the filter.
  const classSubjects = [...new Set(competencies.map((c) => c.subject))]
  const subjectAverages = classSubjects.map((s) => {
    const list = competencies.filter((c) => c.subject === s)
    return { subject: s, value: Math.round(list.reduce((a, c) => a + c.average, 0) / Math.max(list.length, 1)) }
  })
  const history = useMemo(
    () => assessmentsInScope(role).filter((a) => a.classId === classId).sort((a, b) => b.date.localeCompare(a.date)),
    // `version` is here on purpose: the data lists are refilled in place on a reload, so nothing else changes.
    [role, classId, version],
  )
  const distribution = subjectComps.map((c) => {
    // Only learners with a result in this competency: no result is not "needs support".
    const levels = students.flatMap((s) => {
      const score = s.competencies.find((x) => x.competencyId === c.id)?.score
      return score === undefined ? [] : [levelFromScore(score)]
    })
    return {
      ...c,
      strength: levels.filter((l) => l === 'strength').length,
      developing: levels.filter((l) => l === 'developing').length,
      support: levels.filter((l) => l === 'needs_support').length,
    }
  })
  const trendSeries = classes.slice(0, 3).map((c, i) => ({ name: c.name, points: getClassTrend(c.id), color: SERIES_COLORS[i]! }))
  // The table view of the trend: one row per assessment, in order; a class with fewer results shows "No results yet"
  // where it has none. The classes' assessments fall on their own dates, so the date shown is the first class's.
  const trendRows = Array.from({ length: Math.max(0, ...trendSeries.map((s) => s.points.length)) }, (_, i) => [
    trendSeries.find((s) => s.points[i])?.points[i]?.label ?? '',
    ...trendSeries.map((s) => (s.points[i] ? `${s.points[i]!.value}%` : NO_RESULTS)),
  ])

  return (
    <>
      <PageHeader title={t('performance.title')} description={t('performance.description')} />
      <FilterBar
        className="mb-6"
        filters={[
          { id: 'class', label: t('common:words.class'), value: classId, onChange: setClassId, options: classes.map((c) => ({ value: c.id, label: c.name })) },
          {
            id: 'subject',
            label: t('common:words.subject'),
            value: subject,
            onChange: (v) => setSubject(v as Subject),
            options: subjectChoices(classSubjects, [subject]).map((s) => ({ value: s, label: s })),
          },
        ]}
      />

      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        <Indicator label={t('shared.classAverage')} value={cls ? classAverageLabel(cls) : NO_RESULTS} small={!cls || !classHasResults(cls.id)} />
        <Indicator label={t('shared.changeSinceLastTerm')} value={formatSignedPoints(cls?.trend ?? 0)} tone={(cls?.trend ?? 0) >= 0 ? 'good' : 'bad'} />
        <Indicator label={t('performance.strongestArea', { subject })} value={[...subjectComps].sort((a, b) => b.average - a.average)[0]?.name ?? '—'} small />
        <Indicator label={t('performance.weakestArea', { subject })} value={[...subjectComps].sort((a, b) => a.average - b.average)[0]?.name ?? '—'} small />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartContainer
          className="xl:col-span-2"
          title={t('performance.trendsTitle')}
          description={t('performance.trendsDescription')}
          table={{ headers: [t('common:words.date'), ...trendSeries.map((s) => s.name)], rows: trendRows }}
        >
          <LineChart ariaLabel={t('performance.trendsLabel')} series={trendSeries} {...chartRange(trendSeries)} />
        </ChartContainer>
        <ChartContainer
          title={t('performance.subjectTitle')}
          description={cls ? t('performance.subjectDescriptionClass', { name: cls.name }) : t('performance.subjectDescription')}
          table={{ headers: [t('common:words.subject'), t('common:words.average')], rows: subjectAverages.map((s) => [s.subject, `${s.value}%`]) }}
        >
          <BarList items={subjectAverages.map((s) => ({ id: s.subject, label: s.subject, value: s.value }))} />
            </ChartContainer>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartContainer
          title={t('shared.competencyPerformance')}
          description={t('performance.competencyDescription', { subject })}
          table={{ headers: [t('common:words.competency'), t('common:words.average')], rows: subjectComps.map((c) => [c.name, `${c.average}%`]) }}
        >
          {subjectComps.length ? <BarList items={subjectComps.map((c) => ({ id: c.id, label: c.name, value: c.average, tone: toneForScore(c.average) }))} /> : <p className="text-sm text-ink-3">{t('shared.noResultsInSubject', { subject })}</p>}
        </ChartContainer>

        <ChartContainer
          title={t('performance.progressTitle')}
          description={t('performance.progressDescription')}
          table={{
            headers: [t('common:words.competency'), t('shared.strength'), t('shared.developing'), t('shared.needsSupport')],
            rows: distribution.map((d) => [d.name, d.strength, d.developing, d.support]),
          }}
        >
          <ul className="mb-4 flex flex-wrap gap-4 text-xs text-ink-2">
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-good" aria-hidden />{t('shared.strength')}</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-warn" aria-hidden />{t('shared.developing')}</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-bad" aria-hidden />{t('shared.needsSupport')}</li>
          </ul>
          <ul className="space-y-3.5">
            {distribution.map((d) => {
              const total = Math.max(students.length, 1)
              return (
                <li key={d.id} title={t('performance.levelSummary', { name: d.name, strength: d.strength, developing: d.developing, support: d.support })}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="text-ink">{d.name}</span>
                    <span className="tabular text-ink-3">{t('performance.needSupportCount', { n: d.support })}</span>
                  </div>
                  <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={t('performance.levelSummary', { name: d.name, strength: d.strength, developing: d.developing, support: d.support })}>
                    {d.strength > 0 && <span className="bg-good" style={{ width: `${(d.strength / total) * 100}%` }} />}
                    {d.developing > 0 && <span className="bg-warn" style={{ width: `${(d.developing / total) * 100}%` }} />}
                    {d.support > 0 && <span className="bg-bad" style={{ width: `${(d.support / total) * 100}%` }} />}
                  </div>
                </li>
              )
            })}
          </ul>
        </ChartContainer>
      </div>

      <Card className="mt-6">
        <CardHeader title={t('performance.historyTitle')} description={cls?.name} />
        <DataTable
          caption={t('performance.historyTitle')}
          rows={history}
          rowKey={(a) => a.id}
          onRowClick={(a) => navigate(`/assessments/${a.id}`)}
          columns={[
            { id: 'title', header: t('common:words.assessment'), cell: (a) => <span className="font-medium">{a.title}</span> },
            { id: 'type', header: t('common:words.type'), hideBelow: 'md', className: 'text-ink-2', cell: (a) => t(assessmentTypeKey(a.type), { defaultValue: a.type }) },
            { id: 'date', header: t('common:words.date'), hideBelow: 'sm', className: 'whitespace-nowrap text-ink-2', cell: (a) => formatDate(a.date) },
            { id: 'avg', header: t('common:words.average'), align: 'right', cell: (a) => <span className="tabular font-medium">{a.average !== undefined ? `${a.average}%` : '—'}</span> },
            { id: 'status', header: t('common:words.status'), hideBelow: 'sm', cell: (a) => <AssessmentStatusBadge status={a.status} /> },
          ]}
        />
      </Card>
    </>
  )
}

function Indicator({ label, value, tone, small }: { label: string; value: string; tone?: 'good' | 'bad'; small?: boolean }) {
  return (
    <div className="card-glow rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-ink-3">{label}</p>
      <p className={`tabular mt-1 font-semibold ${small ? 'text-lg' : 'text-2xl'} ${tone === 'good' ? 'text-good-ink' : tone === 'bad' ? 'text-bad-ink' : 'text-ink'}`}>{value}</p>
    </div>
  )
}
