import { Target, TrendingUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Card, CardBody } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { LevelBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { NO_RESULTS } from '../../lib/competency'
import { getChildSummary } from './components/childSummary'
import { useSelectedChild } from './components/useSelectedChild'

export function ParentChildrenPage() {
  const { t } = useTranslation('parent')
  const { children, setChildId } = useSelectedChild()
  const navigate = useNavigate()

  const open = (id: string, to: string) => {
    setChildId(id)
    navigate(to)
  }

  return (
    <>
      <PageHeader title={t('children.title')} description={t('children.description')} />
      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
        {children.map((child) => {
          const summary = getChildSummary(child)
          return (
            <Card key={child.id} as="article">
              <CardBody>
                <div className="flex items-center gap-4">
                  <Avatar initials={child.initials} size="lg" />
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-ink">{child.name}</h2>
                    <p className="truncate text-sm text-ink-3">{summary.className}</p>
                  </div>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-3">{t('children.overall')}</dt>
                    <dd>
                      {summary.overallLevel ? <LevelBadge level={summary.overallLevel} friendly /> : <StatusBadge tone="neutral">{NO_RESULTS}</StatusBadge>}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-3">{t('shared.currentLearningFocus')}</dt>
                    <dd className="text-right font-medium text-ink">{summary.focus || NO_RESULTS}</dd>
                  </div>
                  {summary.progressWords && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-ink-3">{t('children.sinceLastTerm')}</dt>
                      <dd className="text-right text-ink-2">{summary.progressWords}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <Button variant="secondary" size="sm" aria-label={t('children.progressFor', { name: child.name })} icon={<TrendingUp className="size-4" aria-hidden />} onClick={() => open(child.id, '/parent/progress')}>
                    {t('children.progress')}
                  </Button>
                  <Button size="sm" aria-label={t('children.learningFocusFor', { name: child.name })} icon={<Target className="size-4" aria-hidden />} onClick={() => open(child.id, '/parent/focus')}>
                    {t('children.learningFocus')}
                  </Button>
                </div>
              </CardBody>
            </Card>
          )
        })}
      </div>
    </>
  )
}
