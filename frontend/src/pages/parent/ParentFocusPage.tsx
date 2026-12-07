import { CheckCircle2, Circle, CircleDot, HeartHandshake, ListChecks, Target } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ButtonLink } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBadge, type Tone } from '../../components/ui/StatusBadge'
import { NO_RESULTS } from '../../lib/competency'
import { childPractice } from '../../data/practice'
import type { PracticeStatus } from '../../types'
import { ChildSwitcher } from './components/ChildSwitcher'
import { getChildSummary } from './components/childSummary'
import { TopicList } from './components/TopicList'
import { useSelectedChild } from './components/useSelectedChild'

// The labels are translation keys (parent namespace), translated where they are shown.
const STATUS_WORDS: Record<PracticeStatus, { label: string; tone: Tone; icon: typeof Circle }> = {
  completed: { label: 'focus.status.completed', tone: 'good', icon: CheckCircle2 },
  in_progress: { label: 'focus.status.in_progress', tone: 'info', icon: CircleDot },
  not_started: { label: 'focus.status.not_started', tone: 'neutral', icon: Circle },
}

export function ParentFocusPage() {
  const { t } = useTranslation('parent')
  const { children, child, setChildId } = useSelectedChild()
  const summary = getChildSummary(child)
  // Everything the teacher has sent this child, practice for the current focus first.
  const activities = [...childPractice(child.id)].sort((a, b) => Number(b.focus === summary.focus) - Number(a.focus === summary.focus))
  const otherAreas = summary.needsPractice.filter((c) => c.name !== summary.focus)

  return (
    <>
      <PageHeader
        title={t('shared.currentLearningFocus')}
        description={t('focus.description', { name: child.name })}
        actions={<ChildSwitcher childList={children} value={child.id} onChange={setChildId} />}
      />

      <Card>
        <CardBody>
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
              <Target className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm text-ink-3">{t('shared.currentLearningFocus')}</p>
              <p className="text-xl font-semibold text-ink">{summary.focus || NO_RESULTS}</p>
              <p className="mt-2 text-sm text-ink-2">
                {summary.focus ? t('focus.explanation', { topic: summary.focus.toLowerCase() }) : t('focus.noResults')}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-8 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('focus.practising')} icon={<ListChecks className="size-5" aria-hidden />} />
          {activities.length === 0 ? (
            <EmptyState icon={ListChecks} title={t('focus.emptyTitle')} description={t('focus.emptyDescription')} />
          ) : (
            <ul className="divide-y divide-line">
              {activities.map((a) => {
                const s = STATUS_WORDS[a.status]
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{a.title}</span>
                      <span className="block text-xs text-ink-3">
                        {a.subject} · {t('shared.questions', { count: a.questions })} · {a.dueLabel ?? t('shared.aboutMinutes', { minutes: a.estimatedMinutes })}
                        {a.status === 'completed' && a.score !== undefined ? ` · ${t('focus.scoreRight', { score: a.score, total: a.questions })}` : ''}
                      </span>
                    </span>
                    <StatusBadge tone={s.tone} icon={s.icon}>
                      {t(s.label)}
                    </StatusBadge>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title={t('shared.howYouCanHelp')} icon={<HeartHandshake className="size-5" aria-hidden />} />
          <CardBody>
            <ul className="space-y-3">
              {summary.tips.slice(0, 2).map((tip) => (
                <li key={tip.id} className="rounded-lg bg-surface-2 p-3.5">
                  <p className="text-sm font-medium text-ink">{tip.title}</p>
                  <p className="mt-1 text-sm text-ink-2">{tip.tip}</p>
                </li>
              ))}
            </ul>
            <ButtonLink to="/parent/home-support" variant="secondary" size="sm" className="mt-4">
              {t('focus.seeAll')}
            </ButtonLink>
          </CardBody>
        </Card>
      </div>

      {otherAreas.length > 0 && (
        <Card className="mt-4 sm:mt-8">
          <CardHeader title={t('focus.otherAreas')} />
          <CardBody>
            <TopicList topics={otherAreas} empty="" />
          </CardBody>
        </Card>
      )}
    </>
  )
}
