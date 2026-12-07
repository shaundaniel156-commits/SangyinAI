import { CalendarDays, CheckCircle2, FileQuestion, HeartHandshake, Lightbulb, Plus, SendHorizontal, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TextArea, TextField } from '../../../components/ui/Field'
import { Modal } from '../../../components/ui/Modal'
import { PageHeader } from '../../../components/ui/PageHeader'
import { StatusBadge } from '../../../components/ui/StatusBadge'
import { useAiAssessments } from '../../../context/AiAssessmentsContext'
import { useToast } from '../../../context/ToastContext'
import { getClass } from '../../../data/classes'
import { DIFFICULTY_OPTIONS } from '../../../data/practice'
import { getStudent, getStudentsByClass } from '../../../data/students'
import { ROLE_USERS } from '../../../data/users'
import { FrameworkBadge } from '../../../components/domain/FrameworkBadge'
import { CURRICULUM_DISCLAIMER } from '../../../data/curriculum'
import { DIFFICULTY_LABEL, curriculumRefsFor, extraQuestion, replacementQuestion, studentsWithGaps } from '../../../lib/aiAssessment'
import { averageLabel } from '../../../lib/competency'
import { formatDate, formatDue } from '../../../lib/format'
import type { AiAssessment, Student } from '../../../types'
import { QuestionItem } from './QuestionItem'
import { StudentWorkModal } from './StudentWorkModal'
import { TeachingPlanCard } from './TeachingPlanCard'
import { WorkflowSteps } from './WorkflowSteps'

// How a student's confidence choice (their Feedback page) reads beside their result: translation keys (staffAi).
const CONFIDENCE_WORDS = { confident: 'aiReview.confidence.confident', unsure: 'aiReview.confidence.unsure', need_help: 'aiReview.confidence.need_help' } as const

export function AiAssessmentReviewPage() {
  const { t } = useTranslation('staffAi')
  const { id } = useParams()
  const { items } = useAiAssessments()
  const assessment = items.find((a) => a.id === id)

  if (!assessment) {
    return (
      <Card>
        <EmptyState
          icon={FileQuestion}
          title={t('aiReview.notFoundTitle')}
          description={t('aiReview.notFoundDescription')}
          action={<ButtonLink to="/ai-assessments">{t('aiReview.backToBuilder')}</ButtonLink>}
        />
      </Card>
    )
  }
  return <Review assessment={assessment} />
}

function Review({ assessment: a }: { assessment: AiAssessment }) {
  const { t } = useTranslation('staffAi')
  const { update, remove, send, attempts } = useAiAssessments()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [confirmSend, setConfirmSend] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  // The student whose uploaded written work is open.
  const [workFor, setWorkFor] = useState<Student | null>(null)
  const hasWrittenWork = a.questions.some((q) => q.type === 'written_work')

  const draft = a.status === 'draft'
  const cls = getClass(a.classId)
  const used = new Set(a.questions.map((q) => q.sourceId))
  // Who can receive it: for a class assessment (made from Create assessment) the whole class, otherwise the
  // students with these gaps.
  const candidates = a.oneAttempt ? getStudentsByClass(a.classId) : studentsWithGaps(a.classId, a.subject, a.competencies, true)
  const chosen = new Set(a.studentIds)
  const canAdd = extraQuestion(a.competencies, used) !== null
  // Students and parents are shown when it is due, so it can't be sent without a date.
  const hasDueDate = formatDate(a.dueDate) !== ''
  const ready = a.questions.length > 0 && a.studentIds.length > 0 && a.title.trim().length > 0 && hasDueDate

  const setQuestions = (questions: AiAssessment['questions']) => update(a.id, { questions })

  return (
    <>
      <PageHeader
        back={{ to: '/ai-assessments', label: t('aiAssessments.title') }}
        title={a.title}
        description={t('aiReview.headerDescription', { className: cls?.name ?? t('common:words.class'), subject: a.subject, count: a.questions.length, difficulty: DIFFICULTY_LABEL[a.difficulty] })}
        meta={
          draft ? (
            <StatusBadge tone="warn">{t('aiReview.draftBadge')}</StatusBadge>
          ) : (
            <StatusBadge tone="good" icon={CheckCircle2}>
              {a.sentOn ? t('aiReview.sentBadgeOn', { date: formatDate(a.sentOn) }) : t('aiReview.sentBadge')}
            </StatusBadge>
          )
        }
      />
      <WorkflowSteps current={draft ? 2 : 4} className="mb-8" />

      {!draft && (
        <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-good/40 bg-good-soft px-5 py-4 text-sm text-good-ink">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            <Trans
              t={t}
              i18nKey={a.shareWithParents ? 'aiReview.sentBannerParents' : 'aiReview.sentBanner'}
              values={{ count: a.studentIds.length, due: formatDue(a.dueDate) }}
              components={[<span key="0" className="font-semibold" />]}
            />
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title={t('aiReview.questionsTitle', { count: a.questions.length })}
              description={draft ? t('aiReview.questionsDraftHint') : t('aiReview.questionsSentHint')}
              action={
                draft && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!canAdd}
                    icon={<Plus className="size-4" aria-hidden />}
                    onClick={() => {
                      const q = extraQuestion(a.competencies, used)
                      if (q) setQuestions([...a.questions, q])
                    }}
                  >
                    {t('aiReview.addQuestion')}
                  </Button>
                )
              }
            />
            {a.questions.length === 0 ? (
              <EmptyState icon={FileQuestion} title={t('aiReview.noQuestionsTitle')} description={t('aiReview.noQuestionsDescription')} />
            ) : (
              <ol className="divide-y divide-line">
                {a.questions.map((q, i) => (
                  <QuestionItem
                    key={q.id}
                    index={i}
                    question={q}
                    editable={draft}
                    canRegenerate={replacementQuestion(q, used) !== null}
                    onChange={(next) => setQuestions(a.questions.map((x) => (x.id === q.id ? next : x)))}
                    onRegenerate={() => {
                      const next = replacementQuestion(q, used)
                      if (next) setQuestions(a.questions.map((x) => (x.id === q.id ? next : x)))
                    }}
                    onRemove={() => setQuestions(a.questions.filter((x) => x.id !== q.id))}
                  />
                ))}
              </ol>
            )}
          </Card>

          {a.teachingPlan && <TeachingPlanCard plan={a.teachingPlan} />}

          {draft && (
            <div className="flex flex-col-reverse gap-3 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="danger" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => setConfirmDiscard(true)}>
                {t('aiReview.discard')}
              </Button>
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                {hasDueDate ? (
                  <span className="text-xs text-ink-3 sm:mr-2">{t('aiReview.autosave')}</span>
                ) : (
                  <span role="status" className="text-xs font-medium text-bad-ink sm:mr-2">{t('aiReview.needDue')}</span>
                )}
                <Button size="lg" disabled={!ready} icon={<SendHorizontal className="size-4" aria-hidden />} onClick={() => setConfirmSend(true)}>
                  {t('aiReview.approveSend', { count: a.studentIds.length })}
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('aiReview.whyTitle')} icon={<Lightbulb className="size-5" aria-hidden />} />
            <CardBody className="space-y-4">
              <ul className="space-y-3 text-sm text-ink-2">
                {a.rationale.map((line) => (
                  <li key={line} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden />
                    {line}
                  </li>
                ))}
              </ul>
              {a.reportNotes && (
                <blockquote className="border-l-2 border-brand-500 pl-3 text-sm italic text-ink-3">{a.reportNotes.length > 280 ? `${a.reportNotes.slice(0, 280)}…` : a.reportNotes}</blockquote>
              )}
              {cls && (
                <div className="border-t border-line pt-4">
                  <p className="mb-2 flex items-center gap-2 text-sm font-medium text-ink">
                    {t('aiReview.curriculumAlignment')} <FrameworkBadge framework={cls.framework} />
                  </p>
                  <ul className="space-y-1.5 text-sm text-ink-2">
                    {(a.curriculumRefs ?? a.competencies.flatMap((c) => curriculumRefsFor(a.classId, a.subject, c))).map((ref) => (
                      <li key={ref} className="rounded-lg bg-surface-2 px-3 py-2">
                        {ref}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-ink-3">{CURRICULUM_DISCLAIMER}</p>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('shared.noteForParents')} description={t('aiReview.parentNoteDescription')} icon={<HeartHandshake className="size-5" aria-hidden />} />
            <CardBody className="space-y-3">
              {draft ? (
                <>
                  <label className="flex items-center gap-2 text-sm text-ink-2">
                    <input
                      type="checkbox"
                      checked={a.shareWithParents ?? false}
                      onChange={(e) => update(a.id, { shareWithParents: e.target.checked })}
                      className="size-4 rounded border-line-strong accent-brand-600"
                    />
                    {t('aiReview.shareWithParents')}
                  </label>
                  {a.shareWithParents && (
                    <TextArea label={t('shared.noteForParents')} rows={4} value={a.parentNote ?? ''} onChange={(e) => update(a.id, { parentNote: e.target.value })} />
                  )}
                </>
              ) : a.shareWithParents && a.parentNote ? (
                <p className="text-sm text-ink-2">{a.parentNote}</p>
              ) : (
                <p className="text-sm text-ink-3">{t('aiReview.noParentNote')}</p>
              )}
              <p className="text-xs text-ink-3">{t('aiReview.parentChannel')}</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('aiReview.detailsTitle')} icon={<CalendarDays className="size-5" aria-hidden />} />
            <CardBody className="space-y-4">
              {draft ? (
                <>
                  <TextField label={t('aiReview.titleField')} value={a.title} onChange={(e) => update(a.id, { title: e.target.value })} />
                  <TextField
                    label={t('shared.dueDate')}
                    type="date"
                    required
                    value={a.dueDate}
                    onChange={(e) => update(a.id, { dueDate: e.target.value })}
                    hint={hasDueDate ? undefined : <span className="text-bad-ink">{t('aiReview.dueNeeded')}</span>}
                  />
                  <TextArea label={t('aiReview.messageToStudents')} rows={4} value={a.messageToStudents} onChange={(e) => update(a.id, { messageToStudents: e.target.value })} />
                </>
              ) : (
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-ink-3">{t('aiReview.due')}</dt>
                    <dd className="text-ink">{formatDate(a.dueDate) || t('aiReview.noDueDate')}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-3">{t('aiReview.message')}</dt>
                    <dd className="text-ink">{a.messageToStudents}</dd>
                  </div>
                </dl>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={t('aiReview.recipientsTitle')}
              description={
                draft
                  ? t(a.oneAttempt ? 'aiReview.recipientsWholeClass' : 'aiReview.recipientsDeveloping', { count: a.studentIds.length })
                  : `${t('shared.students', { count: a.studentIds.length })} · ${a.competencies.join(', ')}`
              }
              icon={<Users className="size-5" aria-hidden />}
            />
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {(draft ? candidates : a.studentIds.map((sid) => getStudent(sid)).filter((s) => s !== undefined)).map((s) => {
                const attempt = draft ? undefined : (a.attempts?.[s.id] ?? (s.id === ROLE_USERS.student.id ? attempts[a.id] : undefined))
                return (
                  <li key={s.id}>
                    <label className="flex items-center gap-3 px-6 py-2.5 hover:bg-surface-2">
                      {draft && (
                        <input
                          type="checkbox"
                          checked={chosen.has(s.id)}
                          onChange={() =>
                            update(a.id, { studentIds: chosen.has(s.id) ? a.studentIds.filter((x) => x !== s.id) : [...a.studentIds, s.id] })
                          }
                          className="size-4 rounded border-line-strong accent-brand-600"
                        />
                      )}
                      <span className="flex-1 truncate text-sm text-ink">{s.name}</span>
                      {attempt ? (
                        <span className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                          {(attempt.feedback || attempt.confidence) && (
                            <span className="text-right text-xs text-ink-3" title={t('aiReview.feedbackTitle')}>
                              {[attempt.feedback && t('aiReview.foundIt', { difficulty: DIFFICULTY_OPTIONS.find((o) => o.id === attempt.feedback)?.label.toLowerCase() }), attempt.confidence && t(CONFIDENCE_WORDS[attempt.confidence])].filter(Boolean).join(' · ')}
                            </span>
                          )}
                          {hasWrittenWork && (
                            <button type="button" onClick={() => setWorkFor(s)} className="text-xs font-medium text-brand-ink hover:underline">
                              {t('aiReview.viewWork')}
                            </button>
                          )}
                          <StatusBadge tone="good">
                            {attempt.score}/{attempt.total}
                          </StatusBadge>
                        </span>
                      ) : (
                        <span className="tabular text-xs text-ink-3">{draft ? averageLabel(s) : t('aiReview.notStarted')}</span>
                      )}
                    </label>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>
      </div>

      <StudentWorkModal assessment={a} student={workFor} onClose={() => setWorkFor(null)} />

      <Modal
        open={confirmSend}
        onClose={() => setConfirmSend(false)}
        title={t('aiReview.sendTitle')}
        description={t('aiReview.sendDescription', { questions: a.questions.length, students: a.studentIds.length, className: cls?.name ?? t('shared.theClass') })}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmSend(false)}>
              {t('aiReview.keepReviewing')}
            </Button>
            <Button
              icon={<SendHorizontal className="size-4" aria-hidden />}
              onClick={() => {
                setConfirmSend(false)
                send(a.id)
                  .then(() => notify(t('aiReview.sentToast'), { description: t('aiReview.sentToastDescription', { count: a.studentIds.length, title: a.title }) }))
                  .catch(() => { /* the store has already shown why */ })
              }}
            >
              {t('aiReview.approveAndSend')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          <Trans t={t} i18nKey={a.shareWithParents ? 'aiReview.sendBodyParents' : 'aiReview.sendBody'} components={[<span key="0" className="font-medium text-ink" />]} />
        </p>
      </Modal>

      <Modal
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title={t('aiReview.discardTitle')}
        description={t('aiReview.discardDescription')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>
              {t('common:actions.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                remove(a.id)
                notify(t('aiReview.discardedToast'), { tone: 'info' })
                navigate('/ai-assessments')
              }}
            >
              {t('aiReview.discard')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">{t('aiReview.discardBody')}</p>
      </Modal>
    </>
  )
}
