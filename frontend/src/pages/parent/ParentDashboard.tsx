import { AlertTriangle, Bell, Brain, CheckCircle2, ChevronRight, Clock, Flame, HeartHandshake, MessageSquare, Sparkles, Target, TrendingUp, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AchievementList } from '../../components/domain/AchievementList'
import { ButtonLink } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { ProgressBar, toneForScore } from '../../components/ui/ProgressBar'
import { StatCard } from '../../components/ui/StatCard'
import { useAiAssessments } from '../../context/AiAssessmentsContext'
import { useSession } from '../../context/SessionContext'
import { childPractice, practiceStreakDays, recentAchievements } from '../../data/practice'
import { NO_RESULTS, averageLabel, hasResults } from '../../lib/competency'
import { formatDate, formatDue } from '../../lib/format'
import { timeOfDayGreeting } from '../../lib/greeting'
import { cn } from '../../lib/cn'
import { ChildPicker } from './components/ChildPicker'
import { getChildSummary } from './components/childSummary'
import { useSelectedChild } from './components/useSelectedChild'

/** Parent home: understand your child's progress at a glance, then how to help. */
export function ParentDashboard() {
  const { t } = useTranslation('parent')
  const { user } = useSession()
  const { children, child, setChildId } = useSelectedChild()
  const summary = getChildSummary(child)
  // The chosen child's practice: everything their teacher has sent them, with what they have finished.
  const practice = childPractice(child.id)
  const streak = practiceStreakDays(practice)
  const achievements = recentAchievements(practice)
  const firstTip = summary.tips[0]
  const { items } = useAiAssessments()
  const fromTeacher = items.filter((a) => a.status === 'sent' && a.shareWithParents && a.parentNote && a.studentIds.includes(child.id))
  const focusScore = child.competencies.find((c) => c.name === child.currentFocus)
  const needsAttention = child.competencies.filter((c) => c.level === 'needs_support').length
  const firstName = child.name

  return (
    <>
      <PageHeader hero title={t('dashboard.greeting', { greeting: timeOfDayGreeting(), name: user.name })} description={t('dashboard.description')}>
        <div className="space-y-4">
          {children.length > 1 && <ChildPicker childList={children} value={child.id} onChange={setChildId} />}
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard size="sm" label={t('dashboard.statChildren')} value={children.length} icon={Users} hint={t('dashboard.statChildrenHint')} to="/parent/children" />
            <StatCard
              size="sm"
              label={t('dashboard.overallProgress')}
              value={averageLabel(child)}
              icon={TrendingUp}
              tone="good"
              // No results yet: no change to show either, however the record's trend was set.
              delta={hasResults(child) && child.trend !== 0 ? { value: t('dashboard.points', { value: Math.abs(child.trend) }), direction: child.trend > 0 ? 'up' : 'down', good: child.trend > 0 } : undefined}
              hint={hasResults(child) ? t('dashboard.vsLastTerm') : t('dashboard.nothingRecorded')}
              to="/parent/progress"
            />
            <StatCard size="sm" label={t('dashboard.statNeedsAttention')} value={needsAttention} icon={AlertTriangle} tone={needsAttention ? 'bad' : 'good'} hint={t('dashboard.areasFor', { name: firstName })} />
            <StatCard size="sm" label={t('dashboard.streak')} value={t('dashboard.days', { count: streak })} icon={Flame} tone="warn" hint={t('dashboard.streakHint')} />
          </div>
        </div>
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
        <Card tier="primary" className="md:col-span-2 xl:col-span-8">
          <CardBody className="sm:p-7">
            <div className="flex items-center gap-2 text-sm font-medium text-brand-ink">
              <Brain className="size-4" aria-hidden />
              {t('shared.currentLearningFocus')}
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{summary.focus || NO_RESULTS}</h2>
            <p className="mt-1.5 text-[15px] text-ink-2">
              {summary.focus
                ? focusScore
                  ? t('dashboard.workingOnIn', { name: firstName, topic: summary.focus.toLowerCase(), subject: focusScore.subject })
                  : t('dashboard.workingOn', { name: firstName, topic: summary.focus.toLowerCase() })
                : t('dashboard.noResults', { name: firstName })}
            </p>

            {focusScore && (
              <div className="mt-5 max-w-lg">
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-ink-3">{t('dashboard.progressInTopic')}</span>
                  <span className="tabular font-semibold text-ink">{focusScore.score}%</span>
                </div>
                <ProgressBar value={focusScore.score} tone={toneForScore(focusScore.score)} srLabel={t('shared.topicProgress', { topic: summary.focus })} />
              </div>
            )}

            {firstTip && (
              <div className="mt-6 flex gap-3 rounded-xl border border-line bg-surface-2/60 p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-good-soft text-good-ink">
                  <HeartHandshake className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{t('dashboard.suggested', { title: firstTip.title })}</p>
                  <p className="mt-0.5 text-sm text-ink-2">{firstTip.tip}</p>
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-ink-3">
                    <Clock className="size-3.5" aria-hidden />
                    {t('shared.aboutMinutes', { minutes: firstTip.minutes })}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink to="/parent/focus" icon={<Target className="size-4" aria-hidden />}>
                {t('dashboard.viewFocus')}
              </ButtonLink>
              <ButtonLink to="/parent/home-support" variant="secondary" icon={<Sparkles className="size-4" aria-hidden />}>
                {t('dashboard.getActivity')}
              </ButtonLink>
            </div>
          </CardBody>
        </Card>

        <Card className="md:col-span-2 xl:col-span-4">
          <CardHeader title={t('dashboard.achievements')} description={t('dashboard.achievementsDescription')} icon={<Sparkles aria-hidden />} />
          {achievements.length ? (
            <AchievementList items={achievements} formatDate={formatDate} />
          ) : (
            <p className="p-5 text-sm text-ink-3 sm:p-6">{t('dashboard.achievementsEmpty', { name: firstName })}</p>
          )}
        </Card>

        {fromTeacher.length > 0 && (
          <Card className="md:col-span-2 xl:col-span-12">
            <CardHeader
              title={t('dashboard.fromTeacherTitle')}
              description={t('dashboard.fromTeacherDescription')}
              icon={<HeartHandshake aria-hidden />}
            />
            <ul className="divide-y divide-line">
              {fromTeacher.map((a) => {
                const questions = a.questionCount ?? a.questions.length
                const done = a.attempts?.[child.id]
                return (
                  <li key={a.id} className="px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{a.title}</p>
                      <span className="text-xs text-ink-3">
                        {a.subject} · {t('shared.questions', { count: questions })} · {formatDue(a.dueDate)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-ink-2">{a.parentNote}</p>
                    <p className={cn('mt-1.5 text-xs font-medium', done ? 'text-good-ink' : 'text-ink-3')}>
                      {done
                        ? t('dashboard.doneIt', { name: firstName, score: done.score, total: done.total, date: formatDate(done.completedOn) })
                        : t('dashboard.notDoneYet', { name: firstName })}
                    </p>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}

        <Card className="xl:col-span-4">
          <CardHeader title={t('shared.doingWell')} description={t('dashboard.doingWellDescription')} icon={<CheckCircle2 aria-hidden />} />
          <ul className="space-y-2 p-5 sm:p-6">
            {summary.strengths.length ? (
              summary.strengths.map((topic) => (
                <li key={topic.competencyId} className="flex items-center gap-3 rounded-xl bg-good-soft/60 px-3 py-2.5">
                  <CheckCircle2 className="size-5 shrink-0 text-good" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{topic.name}</span>
                    <span className="block text-xs text-ink-3">{topic.subject}</span>
                  </span>
                  <span className="text-xs font-medium text-good-ink">{t('shared.doingWell')}</span>
                </li>
              ))
            ) : (
              <li className="text-sm text-ink-3">{t('shared.strengthsEmpty')}</li>
            )}
          </ul>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title={t('dashboard.improveTitle')} description={t('dashboard.improveDescription')} icon={<Target aria-hidden />} />
          <ul className="space-y-2 p-5 sm:p-6">
            {summary.needsPractice.length ? (
              summary.needsPractice.map((topic) => {
                const attention = topic.level === 'needs_support'
                return (
                  <li key={topic.competencyId} className="flex items-center gap-3 rounded-xl bg-surface-2/60 px-3 py-2.5">
                    <span className={cn('size-2.5 shrink-0 rounded-full', attention ? 'bg-bad shadow-[0_0_10px_var(--color-bad)]' : 'bg-warn')} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{topic.name}</span>
                      <span className={cn('block text-xs', attention ? 'text-bad-ink' : 'text-warn-ink')}>{attention ? t('dashboard.needsAttention') : t('dashboard.developing')}</span>
                    </span>
                    {attention && (
                      <Link to="/parent/home-support" className="shrink-0 rounded-lg border border-line-strong px-2.5 py-1 text-xs font-semibold text-brand-ink hover:border-brand-400/50">
                        {t('dashboard.practiceNow')}
                      </Link>
                    )}
                  </li>
                )
              })
            ) : (
              <li className="text-sm text-ink-3">{t('shared.noExtraPractice')}</li>
            )}
          </ul>
        </Card>

        <Card tier="tertiary" className="md:col-span-2 xl:col-span-4">
          <CardHeader title={t('dashboard.keepUpToDate')} icon={<Bell aria-hidden />} />
          <nav aria-label={t('dashboard.quickLinksLabel')} className="grid gap-2 p-5 sm:p-6">
            <QuickLink to="/parent/progress" icon={TrendingUp} title={t('dashboard.schoolUpdates')} text={t('dashboard.schoolUpdatesText')} />
            <QuickLink to="/notifications" icon={MessageSquare} title={t('dashboard.messages')} text={t('dashboard.messagesText')} />
            <QuickLink to="/parent/children" icon={Users} title={t('dashboard.myChildren')} text={t('dashboard.myChildrenText')} />
          </nav>
        </Card>
      </div>
    </>
  )
}

function QuickLink({ to, icon: Icon, title, text }: { to: string; icon: typeof Users; title: string; text: string }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl border border-line bg-surface/60 px-3 py-3 transition-all hover:-translate-y-0.5 hover:border-brand-400/40 hover:bg-surface-3/70"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block truncate text-xs text-ink-3">{text}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
    </Link>
  )
}
