import { AlertTriangle, BookOpenCheck, ClipboardList, Eye, GraduationCap, PencilRuler, School, Sparkles, UserCheck, UserPlus, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { BarList } from '../../components/charts/BarList'
import { ChartContainer } from '../../components/charts/ChartContainer'
import { ColumnChart } from '../../components/charts/ColumnChart'
import { LineChart } from '../../components/charts/LineChart'
import { ActivityFeed } from '../../components/domain/ActivityFeed'
import { AiReviewCard } from '../../components/domain/AiReviewCard'
import { AssessmentCard } from '../../components/domain/AssessmentCard'
import { ClassOverviewTable } from '../../components/domain/ClassOverviewTable'
import { StudentProgressRow } from '../../components/domain/StudentProgressRow'
import { ButtonLink } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { SectionHeading } from '../../components/ui/SectionHeading'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useGuidanceReview } from '../../context/GuidanceReviewContext'
import { useSession } from '../../context/SessionContext'
import { ADMIN_ACTIVITY } from '../../data/activity'
import { ASSESSMENTS } from '../../data/assessments'
import { CLASSES } from '../../data/classes'
import { FRAMEWORK_LABEL } from '../../data/curriculum'
import { GUIDANCE_PLANS } from '../../data/guidance'
import { SCHOOL_TREND, SUBJECT_AVERAGES, USAGE_INDICATORS } from '../../data/performance'
import { SCHOOL, schoolName } from '../../data/school'
import { STUDENTS } from '../../data/students'
import { TEACHERS } from '../../data/teachers'
import { DataQualityCard } from './components/DataQualityCard'
import { FrameworkSummaryCard } from './components/FrameworkSummaryCard'
import { PilotCriteriaCard } from './components/PilotCriteriaCard'

/** School-wide analytics and management for administrators. */
export function AdminDashboard() {
  const { t } = useTranslation('admin')
  const { user } = useSession()
  const { resolve } = useGuidanceReview()
  const activeTeachers = TEACHERS.filter((t) => t.status === 'active').length
  const invitedTeachers = TEACHERS.filter((t) => t.status === 'invited').length
  const cambridgeClasses = CLASSES.filter((c) => c.framework === 'cambridge').length
  const needingSupport = STUDENTS.filter((s) => s.needsSupport)
  const usage = USAGE_INDICATORS
  const last = SCHOOL_TREND.at(-1)?.value
  const prev = SCHOOL_TREND.at(-2)?.value
  const pendingPlans = GUIDANCE_PLANS.map(resolve).filter((p) => p.status === 'pending_review')
  const watchList = [...needingSupport].sort((a, b) => a.average - b.average).slice(0, 6)
  const recentAssessments = [...ASSESSMENTS].filter((a) => a.status !== 'draft').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)

  return (
    <>
      <PageHeader
        hero
        title={t('dashboard.welcome', { name: user.name })}
        description={
          SCHOOL.currentTerm
            ? t('dashboard.descriptionWithTerm', { school: schoolName(), term: SCHOOL.currentTerm, year: SCHOOL.academicYear })
            : t('dashboard.description', { school: schoolName(), year: SCHOOL.academicYear })
        }
        meta={<StatusBadge tone="info">{t('dashboard.primaryFramework', { framework: FRAMEWORK_LABEL[SCHOOL.primaryFramework] })}</StatusBadge>}
        actions={
          <>
            <ButtonLink to="/admin/structure" variant="secondary" icon={<BookOpenCheck className="size-4" aria-hidden />}>
              {t('dashboard.actions.structure')}
            </ButtonLink>
            <ButtonLink to="/data?tab=students" variant="secondary" icon={<UserPlus className="size-4" aria-hidden />}>
              {t('dashboard.actions.addStudents')}
            </ButtonLink>
            <ButtonLink to="/admin/users" icon={<UserPlus className="size-4" aria-hidden />}>
              {t('dashboard.actions.manageUsers')}
            </ButtonLink>
          </>
        }
      >
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            label={t('common:words.students')}
            value={STUDENTS.length}
            icon={GraduationCap}
            hint={t('dashboard.stats.acrossClasses', { count: CLASSES.length })}
            {...(last !== undefined && prev !== undefined ? { delta: { value: t('dashboard.stats.avgDelta', { points: Math.abs(last - prev) }), direction: last >= prev ? ('up' as const) : ('down' as const), good: last >= prev } } : {})}
            to="/students"
          />
          <StatCard label={t('common:words.teachers')} value={TEACHERS.length} icon={School} tone="accent" hint={t('dashboard.stats.teachersHint', { active: activeTeachers, invited: invitedTeachers })} to="/admin/teachers" />
          <StatCard label={t('common:words.classes')} value={CLASSES.length} icon={Users} hint={t('dashboard.stats.classesHint', { national: CLASSES.length - cambridgeClasses, cambridge: cambridgeClasses })} to="/classes" />
          <StatCard label={t('dashboard.stats.needsAttention')} value={needingSupport.length} icon={AlertTriangle} tone="bad" hint={t('dashboard.stats.needsAttentionHint')} to="/students?support=1" />
        </div>
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
        <ChartContainer
          className="md:col-span-2 xl:col-span-8"
          title={t('dashboard.performance.title')}
          description={t('dashboard.performance.description')}
          table={{ headers: [t('dashboard.performance.month'), t('common:words.average')], rows: SCHOOL_TREND.map((p) => [p.label, `${p.value}%`]) }}
        >
          <LineChart ariaLabel={t('dashboard.performance.chartLabel')} min={0} max={100} series={[{ name: t('dashboard.performance.series'), points: SCHOOL_TREND, color: 'var(--color-series-1)' }]} />
        </ChartContainer>
        <ChartContainer
          className="md:col-span-2 xl:col-span-4"
          title={t('dashboard.subjects.title')}
          description={t('dashboard.subjects.description')}
          table={{ headers: [t('common:words.subject'), t('common:words.average')], rows: SUBJECT_AVERAGES.map((s) => [s.subject, `${s.value}%`]) }}
        >
          <BarList items={SUBJECT_AVERAGES.map((s) => ({ id: s.subject, label: s.subject, value: s.value }))} />
        </ChartContainer>

        <Card className="md:col-span-2 xl:col-span-8">
          <CardHeader
            title={t('dashboard.students.title')}
            description={t('dashboard.students.description')}
            icon={<GraduationCap aria-hidden />}
            action={
              <Link to="/students?support=1" className="text-sm font-medium text-brand-ink hover:underline">
                {t('common:actions.viewAll')}
              </Link>
            }
          />
          <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] gap-x-3 border-b border-line px-6 py-2 text-xs font-medium uppercase tracking-wide text-ink-3 md:grid">
            <span>{t('common:words.student')}</span>
            <span>{t('dashboard.students.focus')}</span>
            <span>{t('common:words.average')}</span>
            <span>{t('common:words.status')}</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {watchList.map((s) => (
              <StudentProgressRow key={s.id} student={s} />
            ))}
          </ul>
        </Card>

        <AiReviewCard className="md:col-span-2 xl:col-span-4" plans={pendingPlans} description={t('dashboard.review.description', { count: pendingPlans.length })} />

        <Card className="md:col-span-2 xl:col-span-7">
          <CardHeader
            title={t('dashboard.assessments.title')}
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

        <Card className="md:col-span-2 xl:col-span-5">
          <CardHeader title={t('dashboard.activity.title')} icon={<Sparkles aria-hidden />} />
          <ActivityFeed items={ADMIN_ACTIVITY} />
        </Card>
      </div>

      <section aria-labelledby="usage-heading" className="mt-10">
        <SectionHeading id="usage-heading" title={t('dashboard.usage.title')} description={t('dashboard.usage.description')} />
        <div className="stagger grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="grid grid-cols-2 gap-4 xl:col-span-5">
            <StatCard size="sm" label={t('dashboard.usage.activeTeachers')} value={`${usage.activeTeachers.value}/${usage.activeTeachers.total}`} icon={UserCheck} hint={t('dashboard.usage.signedInThisWeek')} />
            <StatCard size="sm" label={t('dashboard.usage.activeParents')} value={`${usage.activeParents.value}/${usage.activeParents.total}`} icon={Eye} tone="accent" hint={t('dashboard.usage.signedInThisWeek')} />
            <StatCard size="sm" label={t('dashboard.usage.guidanceReviewed')} value={usage.guidanceReviewed} icon={Sparkles} tone="good" hint={t('dashboard.usage.byTeachers')} />
            <StatCard size="sm" label={t('dashboard.usage.assessmentsRecorded')} value={usage.assessmentsRecorded} icon={PencilRuler} tone="warn" hint={t('dashboard.usage.withScores')} />
          </div>
          <ChartContainer
            className="xl:col-span-7"
            title={t('dashboard.usage.signIns.title')}
            description={t('dashboard.usage.signIns.description')}
            table={{ headers: [t('dashboard.usage.signIns.day'), t('dashboard.usage.signIns.accounts')], rows: usage.signInsByDay.map((d) => [d.label, d.value]) }}
          >
            <ColumnChart data={usage.signInsByDay} ariaLabel={t('dashboard.usage.signIns.chartLabel')} height={180} />
          </ChartContainer>
        </div>
      </section>

      <section aria-labelledby="governance-heading" className="mt-10">
        <SectionHeading id="governance-heading" title={t('dashboard.governance.title')} description={t('dashboard.governance.description')} />
        <PilotCriteriaCard />
        <div className="stagger mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <FrameworkSummaryCard classes={CLASSES} />
          <DataQualityCard />
        </div>
      </section>

      <Card className="mt-10">
        <CardHeader title={t('dashboard.classOverview.title')} description={t('dashboard.classOverview.description')} />
        <ClassOverviewTable classes={CLASSES} showTeacher />
      </Card>
    </>
  )
}
