import { ArrowRight, Award, BookOpenCheck, CheckCircle2, Clock, Flame, ListChecks, MessageSquareText, Play, Sparkles, Target, Timer, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AchievementList } from '../../components/domain/AchievementList'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { ProgressBar, toneForScore } from '../../components/ui/ProgressBar'
import { SectionHeading } from '../../components/ui/SectionHeading'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useAiAssessments } from '../../context/AiAssessmentsContext'
import { PRACTICE_ACTIVITIES, practiceStreakDays, recentAchievements, teacherMessages, teacherPracticeDone } from '../../data/practice'
import { ROLE_USERS } from '../../data/users'
import { NO_RESULTS, averageLabel, hasResults } from '../../lib/competency'
import { formatDue, formatShortDate } from '../../lib/format'
import type { PracticeActivity } from '../../types'
import { FeedbackControl } from './components/FeedbackControl'
import { PracticeActivityCard } from './components/PracticeActivityCard'
import { PracticeModal } from './components/PracticeModal'
import { getCurrentStudent, getLearningSequence } from './components/studentData'

/** Student home: the next thing to do first, then focus, progress and motivation. */
export function StudentDashboard() {
  const { t } = useTranslation('student')
  const student = getCurrentStudent()
  const [open, setOpen] = useState<PracticeActivity | null>(null)
  const { items, attempts } = useAiAssessments()
  const steps = getLearningSequence(student)
  const done = steps.filter((s) => s.state === 'completed').length
  const current = PRACTICE_ACTIVITIES.find((a) => a.status === 'in_progress')
  const upNext = PRACTICE_ACTIVITIES.filter((a) => a.status === 'not_started').slice(0, 3)
  // Everything finished: regular practice, plus the teacher's assessments this student has answered.
  const completed = [...PRACTICE_ACTIVITIES.filter((a) => a.status === 'completed'), ...teacherPracticeDone(items, attempts, ROLE_USERS.student.id)]
  const lastCompleted = [...completed].sort((a, b) => (b.completedOn ?? '').localeCompare(a.completedOn ?? ''))[0]
  const latestMessage = teacherMessages(items, ROLE_USERS.student.id)[0]
  const streak = practiceStreakDays(completed)
  const achievements = recentAchievements(completed)
  const focusScore = student.competencies.find((c) => c.name === student.currentFocus)

  // Teacher-approved assessments come first; otherwise continue or start regular practice.
  const mine = items.filter((a) => a.status === 'sent' && a.studentIds.includes(ROLE_USERS.student.id))
  const pendingFromTeacher = mine.find((a) => !attempts[a.id])
  const nextActivity = current ?? upNext[0]
  const questionsAnswered = completed.reduce((n, a) => n + a.questions, 0)
  const minutes = completed.reduce((n, a) => n + a.estimatedMinutes, 0)

  return (
    <>
      <PageHeader hero title={t('dashboard.greeting', { name: student.name })} description={t('dashboard.description')} />

      <div className="stagger grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
        <Card tier="primary" className="md:col-span-2 xl:col-span-7">
          <CardBody className="flex h-full flex-col sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm font-medium text-brand-ink">
                <Target className="size-4" aria-hidden />
                {t('dashboard.nextActivity')}
              </span>
              {pendingFromTeacher && (
                <StatusBadge tone="info" icon={Sparkles}>
                  {t('shared.newFromTeacher')}
                </StatusBadge>
              )}
            </div>
            {pendingFromTeacher ? (
              <>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{pendingFromTeacher.title}</h2>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
                  <span className="inline-flex items-center gap-1.5">
                    <ListChecks className="size-4" aria-hidden />
                    {t('shared.questions', { count: pendingFromTeacher.questions.length })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-4" aria-hidden />
                    {formatDue(pendingFromTeacher.dueDate, true)}
                  </span>
                </p>
                <div className="mt-auto pt-6">
                  <ButtonLink to="/student/practice" size="lg" icon={<Play className="size-4" aria-hidden />}>
                    {t('dashboard.startPractice')} <ArrowRight className="size-4" aria-hidden />
                  </ButtonLink>
                </div>
              </>
            ) : nextActivity ? (
              <>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{nextActivity.title}</h2>
                <p className="mt-1 text-sm text-ink-3">
                  {nextActivity.subject} · {nextActivity.focus}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
                  <span className="inline-flex items-center gap-1.5">
                    <ListChecks className="size-4" aria-hidden />
                    {t('shared.questions', { count: nextActivity.questions })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-4" aria-hidden />
                    {t('shared.minutes', { minutes: nextActivity.estimatedMinutes })}
                  </span>
                </p>
                <div className="mt-auto pt-6">
                  <Button size="lg" icon={<Play className="size-4" aria-hidden />} onClick={() => setOpen(nextActivity)}>
                    {nextActivity.status === 'in_progress' ? t('dashboard.continuePractice') : t('dashboard.startPractice')} <ArrowRight className="size-4" aria-hidden />
                  </Button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-2">{t('dashboard.caughtUp')}</p>
            )}
          </CardBody>
        </Card>

        <Card className="md:col-span-2 xl:col-span-5">
          <CardBody className="flex h-full flex-col sm:p-7">
            <span className="flex items-center gap-2 text-sm font-medium text-ink-3">
              <BookOpenCheck className="size-4" aria-hidden />
              {t('dashboard.currentFocus')}
            </span>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-ink">{student.currentFocus || NO_RESULTS}</h2>
            {focusScore && <p className="text-sm text-ink-3">{focusScore.subject}</p>}
            {focusScore && (
              <div className="mt-4">
                <ProgressBar value={focusScore.score} tone={toneForScore(focusScore.score)} srLabel={t('dashboard.masteryLabel', { topic: student.currentFocus })} />
                <p className="mt-2 text-sm text-ink-2">
                  <Trans t={t} i18nKey="dashboard.mastered" values={{ score: focusScore.score }} components={[<span key="0" className="font-semibold text-ink" />]} />
                </p>
              </div>
            )}
            {steps.length > 0 && (
              <p className="mt-1 text-xs text-ink-3">
                {t('dashboard.stepsFinished', { done, total: steps.length })}
              </p>
            )}
            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              <ButtonLink to="/student/learning" size="sm">
                {t('dashboard.continueLearning')}
              </ButtonLink>
              <ButtonLink to="/student/progress" variant="secondary" size="sm">
                {t('dashboard.seeProgress')}
              </ButtonLink>
            </div>
          </CardBody>
        </Card>

        <section aria-labelledby="snapshot-heading" className="md:col-span-2 xl:col-span-12">
          <SectionHeading id="snapshot-heading" title={t('dashboard.snapshotTitle')} description={t('dashboard.snapshotDescription')} />
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard size="sm" label={t('dashboard.statCompleted')} value={completed.length} icon={CheckCircle2} tone="good" hint={t('dashboard.statCompletedHint')} />
            <StatCard size="sm" label={t('dashboard.statQuestions')} value={questionsAnswered} icon={ListChecks} hint={t('dashboard.statQuestionsHint')} />
            <StatCard size="sm" label={t('dashboard.statAverage')} value={averageLabel(student)} icon={TrendingUp} tone="accent" hint={hasResults(student) ? t('dashboard.statAverageHint') : t('dashboard.statAverageEmpty')} />
            <StatCard size="sm" label={t('dashboard.statTime')} value={t('shared.minutes', { minutes })} icon={Timer} tone="warn" hint={t('dashboard.statTimeHint')} />
          </div>
        </section>

        <Card className="md:col-span-2 xl:col-span-8">
          <CardHeader
            title={t('dashboard.keepGoing')}
            description={t('dashboard.keepGoingDescription')}
            icon={<Play aria-hidden />}
            action={
              <Link to="/student/practice" className="text-sm font-medium text-brand-ink hover:underline">
                {t('dashboard.allPractice')}
              </Link>
            }
          />
          <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
            {[current, ...upNext, ...PRACTICE_ACTIVITIES.filter((a) => a.status === 'not_started').slice(3)]
              .filter((a): a is PracticeActivity => a !== undefined && (pendingFromTeacher !== undefined || a.id !== nextActivity?.id))
              .slice(0, 4)
              .map((a) => (
                <PracticeActivityCard key={a.id} activity={a} onOpen={setOpen} />
              ))}
          </div>
        </Card>

        <Card className="md:col-span-2 xl:col-span-4">
          <CardHeader
            title={t('dashboard.whatIDid')}
            icon={<Award aria-hidden />}
            action={
              streak > 0 ? (
                <StatusBadge tone="warn" icon={Flame}>
                  {t('dashboard.streak', { count: streak })}
                </StatusBadge>
              ) : undefined
            }
          />
          {achievements.length ? (
            <AchievementList items={achievements} formatDate={formatShortDate} />
          ) : (
            <p className="p-5 text-sm text-ink-3 sm:p-6">{t('dashboard.noAchievements')}</p>
          )}
        </Card>

        {lastCompleted && (
          <Card className="md:col-span-2 xl:col-span-7">
            <CardHeader title={t('dashboard.howDidItGo')} description={t('dashboard.tellTeacherAbout', { title: lastCompleted.title })} icon={<Sparkles aria-hidden />} />
            <CardBody>
              <FeedbackControl key={lastCompleted.id} activity={lastCompleted} />
            </CardBody>
          </Card>
        )}

        {latestMessage && (
          <Card tier="tertiary" className="md:col-span-2 xl:col-span-5">
            <CardHeader
              title={t('dashboard.latestMessage')}
              icon={<MessageSquareText aria-hidden />}
              action={
                <Link to="/student/feedback" className="text-sm font-medium text-brand-ink hover:underline">
                  {t('dashboard.allFeedback')}
                </Link>
              }
            />
            <CardBody>
              <p className="text-sm font-semibold text-ink">{latestMessage.title}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">“{latestMessage.message}”</p>
              <p className="mt-3 text-xs text-ink-3">
                {latestMessage.from} · {formatShortDate(latestMessage.date)}
              </p>
            </CardBody>
          </Card>
        )}
      </div>

      <PracticeModal activity={open} onClose={() => setOpen(null)} />
    </>
  )
}
