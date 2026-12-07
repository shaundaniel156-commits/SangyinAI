import {
  BookOpenCheck,
  CalendarClock,
  Check,
  ClipboardPen,
  GraduationCap,
  HeartHandshake,
  ListOrdered,
  PencilLine,
  PencilRuler,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { AssistantCard, useAiChat } from '../../components/domain/AiChat'
import { GuidanceStatusBadge } from '../../components/domain/GuidanceStatusBadge'
import { Avatar } from '../../components/ui/Avatar'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { Tabs } from '../../components/ui/Tabs'
import { useGuidanceReview } from '../../context/GuidanceReviewContext'
import { useToast } from '../../context/ToastContext'
import { printSection } from '../../lib/print'
import { getClass } from '../../data/classes'
import { getDiagnosticForStudent } from '../../data/diagnostics'
import { GUIDANCE_STATUS_LABEL, getGuidance } from '../../data/guidance'
import { getStudent } from '../../data/students'
import { cn } from '../../lib/cn'
import { formatDate } from '../../lib/format'
import type { GuidanceStep } from '../../types'
import { EditPlanModal, OverrideModal, RevisionModal } from './guidance/DecisionModals'

type ModalId = 'edit' | 'revision' | 'override' | null

export function GuidanceDetailPage() {
  const { t } = useTranslation('staffAi')
  const { id = '' } = useParams()
  const base = getGuidance(id)
  const { resolve, decide, reset, decisions } = useGuidanceReview()
  const { notify } = useToast()
  const [modal, setModal] = useState<ModalId>(null)
  const [output, setOutput] = useState<'teacher' | 'parent' | 'student'>('teacher')
  // What the AI should know when the teacher asks it something beside this plan (filled in below, once the plan is read).
  let planContext = ''
  const chat = useAiChat({ context: () => planContext })

  if (!base) {
    return (
      <Card>
        <EmptyState icon={Sparkles} title={t('guidanceDetail.notFound')} action={<ButtonLink to="/guidance">{t('guidanceDetail.back')}</ButtonLink>} />
      </Card>
    )
  }

  const plan = resolve(base)
  const student = getStudent(plan.studentId)
  const cls = student && getClass(student.classId)
  const diagnostic = student && getDiagnosticForStudent(student.id)
  const gapScore = student?.competencies.find((c) => c.name === plan.competencyGap)?.score
  const decided = Boolean(decisions[plan.id])
  // The learner's guide: newer plans carry every step in full, older ones only the titles.
  const guide: GuidanceStep[] = plan.outputs.studentGuide ?? plan.outputs.studentSequence.map((title) => ({ title, detail: '' }))
  planContext = [
    `On a guidance plan in AI Guidance, for one learner in ${cls?.name ?? 'the class'} (${plan.subject}).`,
    `Competency gap: ${plan.competencyGap}${gapScore !== undefined ? ` (mastery ${gapScore}%)` : ''}. Plan status: ${GUIDANCE_STATUS_LABEL[plan.status]}.`,
    `Approach: ${plan.teachingApproach.method} — ${plan.teachingApproach.rationale}`,
    `Teaching steps: ${plan.sequence.map((s, i) => `${i + 1}. ${s.title}: ${s.detail}`).join(' ')}`,
    `Pacing: ${plan.pacing}.`,
    'You cannot change the plan from this chat: the teacher edits it with Edit, has it rewritten with Request revision, and Approve shares it with the student and their parents.',
  ]
    .join(' ')
    .slice(0, 2900)

  const approve = () => {
    decide(plan.id, 'approved')
    notify(t('guidanceDetail.approvedToast'), { description: t('guidanceDetail.approvedToastDescription') })
  }

  return (
    <>
      <PageHeader
        back={{ to: '/guidance', label: t('guidance.title') }}
        title={t('guidanceDetail.title', { gap: plan.competencyGap })}
        description={`${student?.name} · ${cls?.name} · ${plan.subject} · ${t('guidanceDetail.suggested', { date: formatDate(plan.createdOn) })}`}
        meta={
          <>
            <GuidanceStatusBadge status={plan.status} />
            <StatusBadge tone="accent" icon={Sparkles}>
              {t('guidanceDetail.aiSuggested')}
            </StatusBadge>
            {plan.edited && <StatusBadge icon={PencilLine}>{t('guidanceDetail.edited')}</StatusBadge>}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ol className="xl:col-span-2" aria-label={t('guidanceDetail.workflowLabel')}>
          <Step icon={UserRound} title={t('common:words.student')}>
            <div className="flex flex-wrap items-center gap-3">
              <Avatar initials={student?.initials ?? ''} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{student?.name}</p>
                <p className="text-sm text-ink-3">
                  {t('guidanceDetail.overallAverage', { className: cls?.name, average: student?.average })}
                </p>
              </div>
              <ButtonLink to={`/students/${student?.id}`} variant="ghost" size="sm">
                {t('guidanceDetail.viewProfile')}
              </ButtonLink>
            </div>
          </Step>

          <Step icon={Target} title={t('guidanceDetail.stepGap')} tone="bad">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-lg font-semibold text-ink">{plan.competencyGap}</p>
              <StatusBadge tone="bad">{gapScore !== undefined ? t('guidanceDetail.needsSupportScore', { score: gapScore }) : t('guidanceDetail.needsSupport')}</StatusBadge>
            </div>
            <p className="mt-1 text-sm text-ink-3">{plan.curriculumReference}</p>
            {diagnostic && (
              <Link to={`/diagnostics/${diagnostic.id}`} className="mt-2 inline-block text-sm font-medium text-brand-ink hover:underline">
                {t('guidanceDetail.evidenceLink')}
              </Link>
            )}
          </Step>

          <Step icon={BookOpenCheck} title={t('guidanceDetail.stepApproach')}>
            <p className="font-medium text-ink">{plan.teachingApproach.method}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">{plan.teachingApproach.rationale}</p>
          </Step>

          <Step icon={ListOrdered} title={t('guidanceDetail.stepSequence')}>
            <ol className="space-y-3">
              {plan.sequence.map((s, i) => (
                <li key={`${i}-${s.title}`} className="flex gap-3">
                  <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                      {s.title}
                      {s.minutes ? <span className="tabular rounded-full bg-surface-3 px-2 py-0.5 text-xs font-normal text-ink-3">{t('shared.minutes', { count: s.minutes })}</span> : null}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{s.detail}</p>
                    {s.example && (
                      <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink-2">
                        <span className="font-medium text-ink">{t('shared.example')} </span>
                        {s.example}
                      </p>
                    )}
                    {s.check && (
                      <p className="mt-1.5 text-sm text-ink-2">
                        <span className="font-medium text-ink">{t('shared.checkBeforeMovingOn')} </span>
                        {s.check}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </Step>

          <Step icon={CalendarClock} title={t('guidanceDetail.stepPacing')}>
            <p className="text-sm text-ink-2">{plan.pacing}</p>
          </Step>

          <Step icon={PencilRuler} title={t('guidanceDetail.stepPractice')}>
            <ul className="space-y-2">
              {plan.practice.map((p) => (
                <li key={p} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink">
                  <PencilRuler className="size-4 shrink-0 text-ink-3" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
          </Step>

          {plan.materials && plan.materials.length > 0 && (
            <Step icon={ClipboardPen} title={t('guidanceDetail.stepMaterials')}>
              <ul className="flex flex-wrap gap-2">
                {plan.materials.map((m) => (
                  <li key={m} className="rounded-full border border-line bg-surface-2 px-3 py-1 text-sm text-ink-2">
                    {m}
                  </li>
                ))}
              </ul>
            </Step>
          )}

          {plan.commonMistakes && plan.commonMistakes.length > 0 && (
            <Step icon={ShieldAlert} title={t('guidanceDetail.stepMistakes')}>
              <ul className="space-y-3">
                {plan.commonMistakes.map((m) => (
                  <li key={m.mistake} className="text-sm">
                    <p className="font-medium text-ink">{m.mistake}</p>
                    <p className="mt-0.5 text-ink-2">
                      <span className="font-medium text-ink">{t('guidanceDetail.fix')} </span>
                      {m.fix}
                    </p>
                  </li>
                ))}
              </ul>
            </Step>
          )}

          {plan.successCheck && (
            <Step icon={Check} title={t('guidanceDetail.stepSuccess')}>
              <p className="rounded-lg bg-good-soft px-3 py-2 text-sm text-good-ink">{plan.successCheck}</p>
            </Step>
          )}

          <Step icon={ClipboardPen} title={t('guidanceDetail.stepDecision')} last tone="brand">
            <DecisionPanel
              status={plan.status}
              note={plan.teacherNote}
              decidedAt={plan.decidedAt}
              decided={decided}
              onApprove={approve}
              onEdit={() => setModal('edit')}
              onRevision={() => setModal('revision')}
              onOverride={() => setModal('override')}
              onReset={() => {
                reset(plan.id)
                notify(t('guidanceDetail.decisionCleared'), { tone: 'info' })
              }}
            />
          </Step>
        </ol>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('guidanceDetail.outputsTitle')} description={t('guidanceDetail.outputsDescription')} />
            <div className="px-4 pt-1">
              <Tabs
                label={t('guidanceDetail.outputsLabel')}
                value={output}
                onChange={setOutput}
                tabs={[
                  { id: 'teacher', label: t('common:words.teacher') },
                  { id: 'parent', label: t('common:words.parent') },
                  { id: 'student', label: t('common:words.student') },
                ]}
              />
            </div>
            <CardBody>
              <div className="print-target">
              <p className="mb-3 text-xs text-ink-3">
                {student?.name} · {plan.competencyGap} · {plan.curriculumReference}
              </p>
              {output === 'teacher' && (
                <OutputBlock icon={ClipboardPen} title={t('guidanceDetail.sheet')}>
                  <p className="text-sm font-medium text-ink">{plan.teachingApproach.method}</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-2">
                    {plan.sequence.map((s) => (
                      <li key={s.title}>{s.title}</li>
                    ))}
                  </ol>
                  <p className="mt-2 text-sm text-ink-3">{plan.pacing}</p>
                  <p className="mt-3 text-sm text-ink-3">{t('guidanceDetail.practiceMaterials')}</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-2">
                    {plan.practice.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </OutputBlock>
              )}
              {output === 'parent' && (
                <OutputBlock icon={HeartHandshake} title={t('guidanceDetail.homeNote')}>
                  <p className="text-sm text-ink-3">{t('guidanceDetail.focus')}</p>
                  <p className="font-medium text-ink">{plan.competencyGap}</p>
                  <p className="mt-3 text-sm text-ink-3">{t('guidanceDetail.howHelp')}</p>
                  <p className="text-sm text-ink-2">{plan.outputs.parentNote}</p>
                </OutputBlock>
              )}
              {output === 'student' && (
                <OutputBlock icon={GraduationCap} title={t('guidanceDetail.guide')}>
                  <ol className="space-y-3">
                    {guide.map((s, i) => (
                      <li key={`${i}-${s.title}`} className="flex gap-2 text-sm text-ink">
                        <span className="tabular mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-3 text-[11px] font-semibold text-ink-2">{i + 1}</span>
                        <div className="min-w-0">
                          <p className="font-medium">{s.title}</p>
                          {s.detail && <p className="mt-0.5 text-ink-2">{s.detail}</p>}
                          {s.example && (
                            <p className="mt-1 text-ink-2">
                              <span className="font-medium text-ink">{t('shared.example')} </span>
                              {s.example}
                            </p>
                          )}
                          {s.check && (
                            <p className="mt-1 text-ink-2">
                              <span className="font-medium text-ink">{t('shared.checkYourself')} </span>
                              {s.check}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </OutputBlock>
              )}
              </div>
              <Button variant="secondary" size="sm" className="mt-4 w-full" icon={<Printer className="size-4" aria-hidden />} onClick={printSection}>
                {output === 'teacher' ? t('guidanceDetail.printTeacher') : output === 'parent' ? t('guidanceDetail.printParent') : t('guidanceDetail.printStudent')}
              </Button>
              <p className={cn('mt-4 rounded-lg px-3 py-2 text-xs', plan.status === 'approved' ? 'bg-good-soft text-good-ink' : 'bg-surface-2 text-ink-3')}>
                {plan.status === 'approved'
                  ? t('guidanceDetail.shared')
                  : t('guidanceDetail.notShared')}
              </p>
            </CardBody>
          </Card>

          <AssistantCard
            chat={chat}
            className="xl:sticky xl:top-24"
            description={t('guidanceDetail.assistantDescription')}
            emptyHint={t('guidanceDetail.assistantHint')}
          />
        </div>
      </div>

      {modal === 'edit' && <EditPlanModal open onClose={() => setModal(null)} plan={plan} />}
      {modal === 'revision' && <RevisionModal open onClose={() => setModal(null)} planId={plan.id} />}
      {modal === 'override' && <OverrideModal open onClose={() => setModal(null)} planId={plan.id} />}
    </>
  )
}

function Step({ icon: Icon, title, children, last, tone }: { icon: LucideIcon; title: string; children: ReactNode; last?: boolean; tone?: 'bad' | 'brand' }) {
  return (
    <li className="relative flex gap-4 pb-4 last:pb-0">
      {!last && <span className="absolute bottom-0 left-[19px] top-11 w-px bg-line-strong" aria-hidden />}
      <span
        className={cn(
          'relative z-[1] grid size-10 shrink-0 place-items-center rounded-full border',
          tone === 'bad' ? 'border-bad/30 bg-bad-soft text-bad-ink' : tone === 'brand' ? 'border-brand-300 bg-brand-soft text-brand-ink' : 'border-line bg-surface text-ink-2',
        )}
      >
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <Card className="min-w-0 flex-1">
        <div className="px-5 pb-5 pt-4">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-3">{title}</h2>
          {children}
        </div>
      </Card>
    </li>
  )
}

function OutputBlock({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-line p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon className="size-4 text-ink-3" aria-hidden />
        {title}
      </p>
      {children}
    </div>
  )
}

interface DecisionPanelProps {
  status: string
  note?: string
  decidedAt?: string
  decided: boolean
  onApprove: () => void
  onEdit: () => void
  onRevision: () => void
  onOverride: () => void
  onReset: () => void
}

function DecisionPanel({ status, note, decidedAt, decided, onApprove, onEdit, onRevision, onOverride, onReset }: DecisionPanelProps) {
  const { t } = useTranslation('staffAi')
  return (
    <div>
      {status !== 'pending_review' && (
        <div
          className={cn(
            'mb-4 rounded-lg px-4 py-3 text-sm',
            status === 'approved' ? 'bg-good-soft text-good-ink' : status === 'revision_requested' ? 'bg-warn-soft text-warn-ink' : 'bg-surface-3 text-ink-2',
          )}
        >
          <p className="font-medium">
            {status === 'approved' && t('guidanceDetail.youApproved')}
            {status === 'revision_requested' && t('guidanceDetail.youRequested')}
            {status === 'overridden' && t('guidanceDetail.youOverrode')}
            {decidedAt && <span className="font-normal"> · {decidedAt}</span>}
          </p>
          {note && <p className="mt-1">“{note}”</p>}
        </div>
      )}
      <p className="mb-3 text-sm text-ink-2">{t('guidanceDetail.decisionIntro')}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="success" icon={<Check className="size-4" aria-hidden />} onClick={onApprove} disabled={status === 'approved'}>
          {t('common:actions.approve')}
        </Button>
        <Button variant="secondary" icon={<PencilLine className="size-4" aria-hidden />} onClick={onEdit}>
          {t('common:actions.edit')}
        </Button>
        <Button variant="secondary" icon={<RotateCcw className="size-4" aria-hidden />} onClick={onRevision}>
          {t('guidanceDetail.requestRevision')}
        </Button>
        <Button variant="danger" icon={<ShieldAlert className="size-4" aria-hidden />} onClick={onOverride}>
          {t('guidanceDetail.override')}
        </Button>
        {decided && (
          <Button variant="ghost" onClick={onReset}>
            {t('guidanceDetail.clearDecision')}
          </Button>
        )}
      </div>
    </div>
  )
}
