import { ChevronRight, Sparkles, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ButtonLink } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { PageHeader } from '../../../components/ui/PageHeader'
import { StatusBadge } from '../../../components/ui/StatusBadge'
import { Tabs } from '../../../components/ui/Tabs'
import { useAiAssessments } from '../../../context/AiAssessmentsContext'
import { getClass } from '../../../data/classes'
import { formatDate, formatDue } from '../../../lib/format'
import type { AiAssessmentStatus } from '../../../types'
import { WorkflowSteps } from './WorkflowSteps'

/** Teacher home for AI-drafted assessments: drafts awaiting review and ones already sent. */
export function AiAssessmentsPage() {
  const { t } = useTranslation('staffAi')
  const { items } = useAiAssessments()
  const [tab, setTab] = useState<AiAssessmentStatus>('draft')
  const drafts = items.filter((a) => a.status === 'draft')
  const sent = items.filter((a) => a.status === 'sent')
  const list = tab === 'draft' ? drafts : sent

  return (
    <>
      <PageHeader
        title={t('aiAssessments.title')}
        description={t('aiAssessments.description')}
        actions={
          <ButtonLink to="/ai-assessments/new" icon={<Sparkles className="size-4" aria-hidden />}>
            {t('aiAssessments.generateNew')}
          </ButtonLink>
        }
      />
      <WorkflowSteps current={-1} className="mb-8" />

      <Card>
        <div className="px-6 pt-3">
          <Tabs
            label={t('aiAssessments.statusLabel')}
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'draft', label: t('aiAssessments.tabDraft'), count: drafts.length },
              { id: 'sent', label: t('aiAssessments.tabSent'), count: sent.length },
            ]}
          />
        </div>
        {list.length === 0 ? (
          <EmptyState
            icon={Wand2}
            title={tab === 'draft' ? t('aiAssessments.emptyDraftTitle') : t('aiAssessments.emptySentTitle')}
            description={tab === 'draft' ? t('aiAssessments.emptyDraftDescription') : t('aiAssessments.emptySentDescription')}
            action={tab === 'draft' && <ButtonLink to="/ai-assessments/new">{t('aiAssessments.generateNew')}</ButtonLink>}
          />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((a) => (
              <li key={a.id}>
                <Link to={`/ai-assessments/${a.id}`} className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-surface-2">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                    <Sparkles className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
                    <span className="block truncate text-sm text-ink-3">
                      {getClass(a.classId)?.name} · {a.subject} · {t('shared.questions', { count: a.questions.length })} · {t('shared.students', { count: a.studentIds.length })}
                    </span>
                  </span>
                  <span className="hidden text-right sm:block">
                    {a.status === 'draft' ? <StatusBadge tone="warn">{t('aiAssessments.needsReview')}</StatusBadge> : <StatusBadge tone="good">{t('aiAssessments.sent')}</StatusBadge>}
                    <span className="mt-1 block text-xs text-ink-3">
                      {a.status === 'draft' ? t('aiAssessments.drafted', { date: formatDate(a.createdOn) }) : formatDue(a.dueDate)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
