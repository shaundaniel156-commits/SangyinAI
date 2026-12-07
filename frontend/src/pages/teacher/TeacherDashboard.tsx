import { AlertTriangle, BookOpen, Bot, ClipboardList, GraduationCap, Plus, Sparkles, UserPlus, Users, Wand2 } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { BarList } from '../../components/charts/BarList'
import { ChartContainer } from '../../components/charts/ChartContainer'
import { LineChart } from '../../components/charts/LineChart'
import { ActivityFeed } from '../../components/domain/ActivityFeed'
import { AiReviewCard } from '../../components/domain/AiReviewCard'
import { AssessmentCard } from '../../components/domain/AssessmentCard'
import { ClassOverviewTable } from '../../components/domain/ClassOverviewTable'
import { StudentProgressRow } from '../../components/domain/StudentProgressRow'
import { ButtonLink } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatCard } from '../../components/ui/StatCard'
import { useGuidanceReview } from '../../context/GuidanceReviewContext'
import { useSession } from '../../context/SessionContext'
import { TEACHER_ACTIVITY } from '../../data/activity'
import { getGuidanceForStudent } from '../../data/guidance'
import { getClassTrend } from '../../data/performance'
import { SCHOOL } from '../../data/school'
import { assessmentsInScope, classesInScope, commonGapsInScope, guidanceInScope, studentsInScope } from '../../data/selectors'

const SERIES_COLORS = ['var(--color-series-1)', 'var(--color-series-2)', 'var(--color-series-3)']

/** Teacher home: classroom overview, who needs attention, and AI teaching insight. */
export function TeacherDashboard() {
  const { user } = useSession()
  const { t } = useTranslation('staff')
  const { resolve } = useGuidanceReview()
  const classes = classesInScope('teacher')
  const students = studentsInScope('teacher')
  const needingSupport = students.filter((s) => s.needsSupport)
  const assessments = assessmentsInScope('teacher')
  const assignments = assessments.filter((a) => a.type === 'Assignment')
  const awaitingScores = assessments.filter((a) => a.status === 'awaiting_scores').length
  const pendingGuidance = guidanceInScope('teacher').map(resolve).filter((g) => g.status === 'pending_review')
  const gaps = commonGapsInScope('teacher').slice(0, 5)
  const topGap = gaps[0]
  const recentAssessments = [...assessments].filter((a) => a.status !== 'draft').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4)
  const attention = [...needingSupport].sort((a, b) => a.average - b.average).slice(0, 5)

  return (
    <>
      <PageHeader
        hero
        title={t('dashboard.welcome', { name: user.name })}
        description={t('dashboard.overview', { term: [SCHOOL.currentTerm, SCHOOL.academicYear].filter(Boolean).join(', ') })}
        actions={
          <>
            <ButtonLink to="/data?tab=people" variant="secondary" icon={<UserPlus className="size-4" aria-hidden />}>
              {t('shared.addStudents')}
            </ButtonLink>
            <ButtonLink to="/guidance" variant="secondary" icon={<Sparkles className="size-4" aria-hidden />}>
              {t('dashboard.reviewGuidance')}
            </ButtonLink>
            <ButtonLink to="/assessments/new" variant="secondary" icon={<Plus className="size-4" aria-hidden />}>
              {t('shared.newAssessment')}
            </ButtonLink>
            <ButtonLink to="/ai-assessments/new" icon={<Wand2 className="size-4" aria-hidden />}>
              {t('dashboard.generateWithAi')}
            </ButtonLink>
          </>
        }
      >
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label={t('dashboard.stats.myStudents')} value={students.length} icon={GraduationCap} hint={t('dashboard.stats.acrossClasses', { count: classes.length })} to="/students" />
          <StatCard label={t('common:words.classes')} value={classes.length} icon={BookOpen} tone="accent" hint="Mathematics" to="/classes" />
          <StatCard label={t('dashboard.stats.assignments')} value={assignments.length} icon={ClipboardList} tone="warn" hint={t('dashboard.stats.awaitingScores', { n: awaitingScores })} to="/assessments" />
          <StatCard label={t('dashboard.stats.needsAttention')} value={needingSupport.length} icon={AlertTriangle} tone="bad" hint={t('dashboard.stats.needsAttentionHint')} to="/students?support=1" />
        </div>
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
        <ChartContainer
          className="md:col-span-2 xl:col-span-8"
          title={t('dashboard.performance.title')}
          description={t('dashboard.performance.description')}
          table={{
            headers: [t('shared.month'), ...classes.map((c) => c.name)],
            rows: (classes[0] ? getClassTrend(classes[0].id) : []).map((p, i) => [p.label, ...classes.map((c) => `${getClassTrend(c.id)[i]?.value ?? '—'}%`)]),
          }}
        >
          <LineChart
            ariaLabel={t('dashboard.performance.chartLabel')}
            min={40}
            max={80}
            series={classes.map((c, i) => ({ name: c.name, points: getClassTrend(c.id), color: SERIES_COLORS[i % SERIES_COLORS.length]! }))}
          />
        </ChartContainer>

        {topGap && (
          <section className="card-glow animate-rise relative flex flex-col overflow-hidden rounded-2xl border border-violet-400/25 bg-linear-to-br from-violet-500/16 via-surface/85 to-cyan-500/8 p-6 backdrop-blur-md md:col-span-2 xl:col-span-4">
            <div className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full bg-cyan-500/15 blur-3xl" aria-hidden />
            <div className="relative flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-linear-to-br from-violet-500 to-cyan-500 text-white shadow-[0_6px_18px_-6px_rgb(139_92_246/0.8)]">
                <Bot className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">{t('dashboard.insight.label')}</p>
                <p className="text-sm text-ink-3">{t('dashboard.insight.source')}</p>
              </div>
            </div>
            <p className="relative mt-5 text-xl font-semibold leading-snug text-ink">
              <Trans t={t} i18nKey="dashboard.insight.headline" count={topGap.studentsAffected} values={{ competency: topGap.competency }} components={[<span key="0" className="text-cyan-300" />]} />
            </p>
            <p className="relative mt-2 text-sm text-ink-2">
              {t('dashboard.insight.body')}
              {pendingGuidance.length > 0 && ` ${t('dashboard.insight.plansWaiting', { count: pendingGuidance.length })}`}
            </p>
            <div className="relative mt-auto flex flex-wrap gap-2 pt-6">
              <ButtonLink to="/students?support=1" variant="secondary" size="sm" icon={<Users className="size-4" aria-hidden />}>
                {t('dashboard.insight.viewStudents')}
              </ButtonLink>
              <ButtonLink to="/ai-assessments/new" size="sm" icon={<Wand2 className="size-4" aria-hidden />}>
                {t('dashboard.insight.planPractice')}
              </ButtonLink>
            </div>
          </section>
        )}

        <Card className="md:col-span-2 xl:col-span-8">
          <CardHeader
            title={t('dashboard.attention.title')}
            description={t('dashboard.attention.description')}
            icon={<AlertTriangle aria-hidden />}
            action={
              <Link to="/students?support=1" className="text-sm font-medium text-brand-ink hover:underline">
                {t('common:actions.viewAll')}
              </Link>
            }
          />
          <ul className="divide-y divide-line">
            {attention.map((s) => {
              const plan = getGuidanceForStudent(s.id)
              return (
                <StudentProgressRow
                  key={s.id}
                  student={s}
                  action={
                    plan ? (
                      <ButtonLink to={`/guidance/${plan.id}`} size="sm" variant="secondary">
                        {t('dashboard.attention.reviewPlan')}
                      </ButtonLink>
                    ) : (
                      <ButtonLink to={`/students/${s.id}`} size="sm" variant="secondary">
                        {t('dashboard.attention.viewProfile')}
                      </ButtonLink>
                    )
                  }
                />
              )
            })}
          </ul>
        </Card>

        <AiReviewCard
          className="md:col-span-2 xl:col-span-4"
          title={t('dashboard.aiReview.title')}
          description={t('dashboard.aiReview.description', { count: pendingGuidance.length })}
          plans={pendingGuidance}
          limit={3}
        />

        <Card className="md:col-span-2 xl:col-span-6">
          <CardHeader
            title={t('dashboard.recentWork')}
            icon={<ClipboardList aria-hidden />}
            action={
              <Link to="/assessments" className="text-sm font-medium text-brand-ink hover:underline">
                {t('common:actions.viewAll')}
              </Link>
            }
          />
          <div className="divide-y divide-line px-2 py-1">
            {recentAssessments.map((a) => (
              <AssessmentCard key={a.id} assessment={a} />
            ))}
          </div>
        </Card>

        <Card className="md:col-span-2 xl:col-span-6">
          <CardHeader
            title={t('dashboard.gaps.title')}
            description={t('dashboard.gaps.description')}
            icon={<Sparkles aria-hidden />}
            action={
              <Link to="/ai-assessments/new" className="text-sm font-medium text-brand-ink hover:underline">
                {t('dashboard.insight.planPractice')}
              </Link>
            }
          />
          <div className="p-5 sm:p-6">
            <BarList
              valueSuffix=""
              max={students.length}
              items={gaps.map((g) => ({ id: g.competency, label: g.competency, meta: g.subject, value: g.studentsAffected, tone: 'bad' }))}
            />
            <p className="mt-4 text-xs text-ink-3">{t('dashboard.gaps.unit')}</p>
          </div>
        </Card>

        <Card className="md:col-span-2 xl:col-span-8">
          <CardHeader title={t('shared.classPerformanceOverview')} description={t('dashboard.classOverviewDescription')} />
          <ClassOverviewTable classes={classes} />
        </Card>

        <Card tier="tertiary" className="md:col-span-2 xl:col-span-4">
          <CardHeader title={t('dashboard.recentActivity')} />
          <ActivityFeed items={TEACHER_ACTIVITY} />
        </Card>
      </div>
    </>
  )
}
