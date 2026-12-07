import { Sparkles, Target } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ChartContainer } from '../../components/charts/ChartContainer'
import { LineChart } from '../../components/charts/LineChart'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { LevelBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { NO_RESULTS } from '../../lib/competency'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { getStudentTrend } from '../../data/performance'
import type { CompetencyScore, Subject } from '../../types'
import { ChildSwitcher } from './components/ChildSwitcher'
import { getChildSummary } from './components/childSummary'
import { TopicList } from './components/TopicList'
import { useSelectedChild } from './components/useSelectedChild'

const LEVEL_BAR = { strength: 'good', developing: 'warn', needs_support: 'bad' } as const

export function ParentProgressPage() {
  const { t } = useTranslation('parent')
  const { children, child, setChildId } = useSelectedChild()
  const summary = getChildSummary(child)
  const trend = getStudentTrend(child.id, child.classId)
  const values = trend.map((p) => p.value)
  const min = Math.max(0, Math.floor((Math.min(...values) - 10) / 10) * 10)
  const max = Math.min(100, Math.ceil((Math.max(...values) + 10) / 10) * 10)

  const bySubject = child.competencies.reduce<Partial<Record<Subject, CompetencyScore[]>>>((acc, c) => {
    ;(acc[c.subject] ??= []).push(c)
    return acc
  }, {})

  return (
    <>
      <PageHeader
        title={t('progress.title')}
        description={t('progress.description', { name: child.name })}
        actions={<ChildSwitcher childList={children} value={child.id} onChange={setChildId} />}
        meta={
          <>
            {summary.overallLevel ? <LevelBadge level={summary.overallLevel} friendly /> : <StatusBadge tone="neutral">{NO_RESULTS}</StatusBadge>}
            {summary.progressWords && <span className="text-sm text-ink-2">{summary.progressWords}</span>}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        <ChartContainer
          className="lg:col-span-2"
          title={t('progress.chartTitle')}
          description={t('progress.chartDescription')}
          table={{ headers: [t('common:words.date'), t('shared.tableResult')], rows: trend.map((p) => [p.label, `${p.value}%`]) }}
        >
          <LineChart
            ariaLabel={t('progress.chartLabel', { name: child.name })}
            min={min}
            max={max}
            series={[{ name: child.name, points: trend, color: 'var(--color-series-1)' }]}
          />
        </ChartContainer>

        <div className="flex flex-col gap-4 sm:gap-6">
          <Card>
            <CardHeader title={t('shared.doingWell')} icon={<Sparkles className="size-5" aria-hidden />} />
            <CardBody>
              <TopicList topics={summary.strengths} empty={t('shared.strengthsEmpty')} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={t('progress.needsMore')} icon={<Target className="size-5" aria-hidden />} />
            <CardBody>
              <TopicList topics={summary.needsPractice} empty={t('shared.noExtraPractice')} />
            </CardBody>
          </Card>
        </div>
      </div>

      <h2 className="mt-8 mb-3 text-base font-semibold text-ink">{t('progress.bySubject')}</h2>
      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
        {Object.entries(bySubject).map(([subject, topics]) => (
          <Card key={subject}>
            <CardHeader title={subject} />
            <CardBody>
              <ul className="space-y-4">
                {topics!.map((topic) => (
                  <li key={topic.competencyId}>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-ink">{topic.name}</span>
                      <LevelBadge level={topic.level} friendly />
                    </div>
                    <ProgressBar value={topic.score} tone={LEVEL_BAR[topic.level]} size="sm" srLabel={t('shared.topicProgress', { topic: topic.name })} />
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        ))}
      </div>
    </>
  )
}
