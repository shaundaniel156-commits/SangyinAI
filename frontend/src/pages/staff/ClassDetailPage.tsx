import { ClipboardList, GraduationCap, LifeBuoy, Mail, TrendingUp, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { BarList } from '../../components/charts/BarList'
import { ChartContainer } from '../../components/charts/ChartContainer'
import { LineChart, chartRange } from '../../components/charts/LineChart'
import { AssessmentCard } from '../../components/domain/AssessmentCard'
import { FrameworkBadge } from '../../components/domain/FrameworkBadge'
import { Avatar } from '../../components/ui/Avatar'
import { ButtonLink } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { ProgressBar, toneForScore } from '../../components/ui/ProgressBar'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { getAssessmentsByClass } from '../../data/assessments'
import { classAverageLabel, getClass, getClassCompetencyAverages } from '../../data/classes'
import { getClassTrend } from '../../data/performance'
import { getStudentsByClass } from '../../data/students'
import { getTeacher } from '../../data/teachers'
import { NO_RESULTS, hasResults } from '../../lib/competency'
import { formatSignedPoints } from '../../lib/format'

export function ClassDetailPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation('staff')
  const navigate = useNavigate()
  const cls = getClass(id)

  if (!cls) {
    return (
      <Card>
        <EmptyState icon={Users} title={t('classDetail.notFound')} action={<ButtonLink to="/classes">{t('classDetail.backToClasses')}</ButtonLink>} />
      </Card>
    )
  }

  const students = getStudentsByClass(cls.id)
  const needing = students.filter((s) => s.needsSupport)
  const teacher = getTeacher(cls.teacherId)
  const assessments = [...getAssessmentsByClass(cls.id)].sort((a, b) => b.date.localeCompare(a.date))
  const trend = getClassTrend(cls.id)
  const competencyAverages = getClassCompetencyAverages(cls.id).filter((c) => c.subject === 'Mathematics')

  return (
    <>
      <PageHeader
        back={{ to: '/classes', label: t('common:words.classes') }}
        title={cls.name}
        description={`${cls.level} · ${cls.subjects.join(', ')}`}
        meta={<FrameworkBadge framework={cls.framework} />}
        actions={
          <>
            <ButtonLink to="/reports" variant="secondary">
              {t('classDetail.classReport')}
            </ButtonLink>
            <ButtonLink to="/assessments/new" icon={<ClipboardList className="size-4" aria-hidden />}>
              {t('shared.newAssessment')}
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:gap-6 xl:grid-cols-4">
        <StatCard label={t('common:words.students')} value={students.length} icon={GraduationCap} />
        <StatCard label={t('shared.classAverage')} value={classAverageLabel(cls)} icon={TrendingUp} hint={t('shared.recentAssessments')} />
        <StatCard
          label={t('shared.changeSinceLastTerm')}
          value={formatSignedPoints(cls.trend)}
          icon={TrendingUp}
          tone={cls.trend >= 0 ? 'accent' : 'bad'}
        />
        <StatCard label={t('shared.needingSupport')} value={needing.length} icon={LifeBuoy} tone="bad" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartContainer
          className="xl:col-span-2"
          title={t('shared.classPerformanceOverview')}
          description={t('classDetail.performanceDescription')}
          table={{ headers: [t('shared.month'), t('common:words.average')], rows: trend.map((p) => [p.label, `${p.value}%`]) }}
        >
          <LineChart ariaLabel={t('shared.averageTrendOf', { name: cls.name })} series={[{ name: t('shared.classAverage'), points: trend, color: 'var(--color-series-1)' }]} {...chartRange([{ points: trend }])} />
        </ChartContainer>

        <Card>
          <CardHeader title={t('classDetail.teacherInformation')} />
          <CardBody>
            <div className="flex items-center gap-3">
              <Avatar initials={teacher?.initials ?? '?'} />
              <div className="min-w-0">
                <p className="font-medium text-ink">{teacher?.name}</p>
                <p className="text-sm text-ink-3">{t('shared.classTeacher')} · {teacher?.subjects.join(', ')}</p>
              </div>
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-2">
              <Mail className="size-4 text-ink-3" aria-hidden />
              {teacher?.email}
            </p>
            <div className="mt-6">
              <h3 className="text-sm font-medium text-ink">{t('shared.commonCompetencyGaps')}</h3>
              <p className="text-xs text-ink-3">{t('shared.areaRequiringSupport')}</p>
              <ul className="mt-3 space-y-2">
                {cls.commonGaps.map((g) => (
                  <li key={g.competency} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                    <span className="text-ink">
                      {g.competency} <span className="text-ink-3">· {g.subject}</span>
                    </span>
                    <StatusBadge tone="bad" className="tabular">
                      {t('shared.studentCount', { count: g.studentsAffected })}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartContainer
          title={t('shared.competencyPerformance')}
          description={t('classDetail.masteryInSubject', { subject: 'Mathematics' })}
          table={{ headers: [t('common:words.competency'), t('common:words.average')], rows: competencyAverages.map((c) => [c.name, `${c.average}%`]) }}
        >
          {competencyAverages.length ? <BarList items={competencyAverages.map((c) => ({ id: c.id, label: c.name, value: c.average, tone: toneForScore(c.average) }))} /> : <p className="text-sm text-ink-3">{t('shared.noResultsInSubject', { subject: 'Mathematics' })}</p>}
        </ChartContainer>

        <Card className="xl:col-span-2">
          <CardHeader title={t('common:words.students')} description={t('classDetail.studentsInClass', { count: students.length })} />
          <DataTable
            caption={t('classDetail.studentsCaption', { name: cls.name })}
            rows={[...students].sort((a, b) => Number(hasResults(b)) - Number(hasResults(a)) || a.average - b.average)}
            rowKey={(s) => s.id}
            onRowClick={(s) => navigate(`/students/${s.id}`)}
            pageSize={8}
            columns={[
              {
                id: 'name',
                header: t('common:words.student'),
                cell: (s) => (
                  <div className="flex items-center gap-3">
                    <Avatar initials={s.initials} size="sm" />
                    <span className="font-medium">{s.name}</span>
                  </div>
                ),
              },
              {
                id: 'avg',
                header: t('common:words.average'),
                cell: (s) => (
                  <div className="flex min-w-24 items-center gap-2.5">
                    {hasResults(s) ? (
                      <>
                        <ProgressBar value={s.average} tone={toneForScore(s.average)} size="sm" className="hidden flex-1 sm:block" srLabel={t('shared.averageOf', { name: s.name })} />
                        <span className="tabular w-9 text-right">{s.average}%</span>
                      </>
                    ) : (
                      <span className="text-ink-3">{NO_RESULTS}</span>
                    )}
                  </div>
                ),
              },
              { id: 'focus', header: t('shared.currentFocus'), hideBelow: 'md', className: 'text-ink-2', cell: (s) => s.currentFocus },
              {
                id: 'status',
                header: t('common:words.status'),
                hideBelow: 'sm',
                cell: (s) => (s.needsSupport ? <StatusBadge tone="bad">{t('shared.needsSupport')}</StatusBadge> : hasResults(s) ? <StatusBadge tone="good">{t('shared.onTrack')}</StatusBadge> : <StatusBadge tone="neutral">{NO_RESULTS}</StatusBadge>),
              },
            ]}
          />
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title={t('shared.recentAssessments')} />
        {assessments.length ? (
          <div className="grid grid-cols-1 gap-x-4 px-2 py-1 lg:grid-cols-2">
            {assessments.map((a) => (
              <AssessmentCard key={a.id} assessment={a} />
            ))}
          </div>
        ) : (
          <EmptyState icon={ClipboardList} title={t('classDetail.noAssessments')} />
        )}
      </Card>
    </>
  )
}
