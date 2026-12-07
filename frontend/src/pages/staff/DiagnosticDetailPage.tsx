import { AlertCircle, CheckCircle2, CircleDot, CircleMinus, Sparkles, Stethoscope, UserRound, XCircle, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { ProcessingBadge } from '../../components/domain/DiagnosticCard'
import { CompetencyList } from '../../components/domain/CompetencyList'
import { FrameworkBadge } from '../../components/domain/FrameworkBadge'
import { GuidanceStatusBadge } from '../../components/domain/GuidanceStatusBadge'
import { Avatar } from '../../components/ui/Avatar'
import { ButtonLink } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { DemoNotice } from '../../components/ui/DemoNotice'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { getClass } from '../../data/classes'
import { getDiagnostic } from '../../data/diagnostics'
import { getGuidance } from '../../data/guidance'
import { getStudent } from '../../data/students'
import { cn } from '../../lib/cn'
import { formatDate } from '../../lib/format'
import type { DiagnosticEvidence } from '../../types'

// Labels, titles and empty texts below are translation keys (staffAi), translated where they are drawn.
const OUTCOME: Record<DiagnosticEvidence['outcome'], { label: string; icon: LucideIcon; tone: 'good' | 'warn' | 'bad' }> = {
  correct: { label: 'diagnosticDetail.outcome.correct', icon: CheckCircle2, tone: 'good' },
  partial: { label: 'diagnosticDetail.outcome.partial', icon: CircleMinus, tone: 'warn' },
  incorrect: { label: 'diagnosticDetail.outcome.incorrect', icon: XCircle, tone: 'bad' },
}

const COLUMNS = [
  { key: 'strengths', title: 'diagnosticDetail.columns.strengths', icon: CheckCircle2, accent: 'border-t-good', iconCls: 'text-good', empty: 'diagnosticDetail.columns.strengthsEmpty' },
  { key: 'developing', title: 'diagnosticDetail.columns.developing', icon: CircleDot, accent: 'border-t-warn', iconCls: 'text-warn', empty: 'diagnosticDetail.columns.developingEmpty' },
  { key: 'needsSupport', title: 'diagnosticDetail.columns.needsSupport', icon: AlertCircle, accent: 'border-t-bad', iconCls: 'text-bad', empty: 'diagnosticDetail.columns.needsSupportEmpty' },
] as const

export function DiagnosticDetailPage() {
  const { t } = useTranslation('staffAi')
  const { id = '' } = useParams()
  const report = getDiagnostic(id)
  const student = report && getStudent(report.studentId)

  if (!report || !student) {
    return (
      <Card>
        <EmptyState icon={Stethoscope} title={t('diagnosticDetail.notFound')} action={<ButtonLink to="/diagnostics">{t('diagnosticDetail.back')}</ButtonLink>} />
      </Card>
    )
  }

  const cls = getClass(student.classId)
  const guidance = report.guidanceId ? getGuidance(report.guidanceId) : undefined

  return (
    <>
      <PageHeader
        back={{ to: '/diagnostics', label: t('diagnostics.title') }}
        title={t('diagnosticDetail.title')}
        description={t('diagnosticDetail.updated', { subject: report.subject, date: formatDate(report.generatedOn) })}
        meta={
          <>
            <FrameworkBadge framework={student.framework} />
            <ProcessingBadge processing={report.processing} />
          </>
        }
        actions={
          <>
            <ButtonLink to={`/students/${student.id}`} variant="secondary" icon={<UserRound className="size-4" aria-hidden />}>
              {t('diagnosticDetail.profile')}
            </ButtonLink>
            {guidance && (
              <ButtonLink to={`/guidance/${guidance.id}`} icon={<Sparkles className="size-4" aria-hidden />}>
                {t('diagnosticDetail.reviewGuidance')}
              </ButtonLink>
            )}
          </>
        }
      />

      {report.basis === 'exam' && report.processing === 'local' && (
        <DemoNotice className="mb-6">{t('diagnosticDetail.localExamNotice')}</DemoNotice>
      )}
      {report.basis === 'exam' && report.overview && (
        <Card className="mb-6">
          <CardHeader title={report.processing === 'refined' ? t('diagnosticDetail.aiAssessment') : t('diagnosticDetail.summary')} icon={<Sparkles aria-hidden />} />
          <CardBody>
            <p className="text-sm text-ink">{report.overview}</p>
            {report.nextSteps && report.nextSteps.length > 0 && (
              <>
                <p className="mt-4 text-xs font-medium uppercase tracking-wide text-ink-3">{t('diagnosticDetail.nextSteps')}</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-2">
                  {report.nextSteps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </>
            )}
          </CardBody>
        </Card>
      )}
      {report.basis !== 'exam' && report.processing === 'local' && (
        <DemoNotice className="mb-6">{t('diagnosticDetail.localNotice')}</DemoNotice>
      )}

      <Card>
        <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="flex items-center gap-3 p-5">
            <Avatar initials={student.initials} />
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-3">{t('common:words.student')}</p>
              <p className="truncate font-semibold text-ink">{student.name}</p>
              <p className="truncate text-sm text-ink-3">{cls?.name}</p>
            </div>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-3">{t('common:words.subject')}</p>
            <p className="mt-1 font-semibold text-ink">{report.subject}</p>
            <p className="text-sm text-ink-3">{cls?.level}</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-3">{t('diagnostics.identifiedAreas')}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {report.identifiedAreas.length ? (
                report.identifiedAreas.map((a) => (
                  <StatusBadge key={a} tone={report.needsSupport.includes(a) ? 'bad' : 'warn'} className="text-[13px]">
                    {a}
                  </StatusBadge>
                ))
              ) : (
                <span className="text-sm text-ink-3">{t('diagnosticDetail.noneIdentified')}</span>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const items = report[col.key]
          return (
            <Card key={col.key} className={cn('border-t-4', col.accent)}>
              <div className="flex items-center gap-2 px-5 pt-4">
                <col.icon className={cn('size-5', col.iconCls)} aria-hidden />
                <h2 className="text-[15px] font-semibold text-ink">{t(col.title)}</h2>
                <span className="tabular ml-auto rounded-full bg-surface-3 px-2 text-xs font-medium text-ink-2">{items.length}</span>
              </div>
              <ul className="space-y-2 px-5 pb-5 pt-3">
                {items.length ? (
                  items.map((name) => {
                    const c = report.competencies.find((x) => x.name === name)
                    return (
                      <li key={name} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2.5 text-sm">
                        <span className="font-medium text-ink">{name}</span>
                        {c && <span className="tabular text-ink-3">{c.score}%</span>}
                      </li>
                    )
                  })
                ) : (
                  <li className="text-sm text-ink-3">{t(col.empty)}</li>
                )}
              </ul>
            </Card>
          )
        })}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title={t('diagnosticDetail.mapTitle')} description={t('diagnosticDetail.mapDescription')} />
          <CardBody>
            <CompetencyList competencies={[...report.competencies].sort((a, b) => a.score - b.score)} />
          </CardBody>
        </Card>

        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={t('diagnosticDetail.evidenceTitle')} description={t('diagnosticDetail.evidenceDescription')} />
            <ul className="divide-y divide-line">
              {report.evidence.map((e, i) => {
                const o = OUTCOME[e.outcome]
                return (
                  <li key={i} className="flex items-start gap-3 px-5 py-3">
                    <o.icon className={cn('mt-0.5 size-4 shrink-0', o.tone === 'good' ? 'text-good' : o.tone === 'warn' ? 'text-warn' : 'text-bad')} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">{e.item}</p>
                      <p className="text-xs text-ink-3">{e.assessmentTitle}</p>
                    </div>
                    <StatusBadge tone={o.tone}>{t(o.label)}</StatusBadge>
                  </li>
                )
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader title={t('diagnosticDetail.nextStep')} />
            <CardBody>
              {guidance ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{t('diagnosticDetail.guidanceFor', { gap: guidance.competencyGap })}</p>
                    <GuidanceStatusBadge status={guidance.status} />
                  </div>
                  <p className="mt-1 text-sm text-ink-2">{guidance.teachingApproach.method}</p>
                  <p className="mt-1 text-xs text-ink-3">{guidance.curriculumReference}</p>
                  <ButtonLink to={`/guidance/${guidance.id}`} className="mt-4 w-full" icon={<Sparkles className="size-4" aria-hidden />}>
                    {t('diagnosticDetail.openReview')}
                  </ButtonLink>
                </>
              ) : report.basis === 'exam' ? (
                <p className="text-sm text-ink-2">{report.needsSupport.length ? t('diagnosticDetail.followSteps') : t('diagnosticDetail.noSupportExam')}</p>
              ) : (
                <p className="text-sm text-ink-2">{t('diagnosticDetail.noSupport')}</p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

    </>
  )
}
