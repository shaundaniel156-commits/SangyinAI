import type { TFunction } from 'i18next'
import { ArrowRight, Check, FileSearch, FileText, FileUp, Plus, RefreshCw, Sparkles, Users, X } from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { AssistantCard, useAiChat } from '../../../components/domain/AiChat'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../../components/ui/Card'
import { SelectField, TextArea, TextField } from '../../../components/ui/Field'
import { PageHeader } from '../../../components/ui/PageHeader'
import { StatusBadge } from '../../../components/ui/StatusBadge'
import { SegmentedControl } from '../../../components/ui/Tabs'
import { useAiAssessments } from '../../../context/AiAssessmentsContext'
import { useLiveData } from '../../../context/LiveDataContext'
import { useSession } from '../../../context/SessionContext'
import { useToast } from '../../../context/ToastContext'
import { getStudentsByClass } from '../../../data/students'
import { LANGUAGES, contentLanguage, type Language } from '../../../i18n'
import { classesInScope } from '../../../data/selectors'
import {
  DIFFICULTY_LABEL,
  QUESTION_TYPE_LABEL,
  availableQuestionCount,
  detectGaps,
  generateAssessmentDraft,
  studentsWithGaps,
  subjectsForClass,
  type AiDraft,
} from '../../../lib/aiAssessment'
import { cn } from '../../../lib/cn'
import { averageLabel } from '../../../lib/competency'
import { formatDate } from '../../../lib/format'
import { subjectChoices } from '../../../lib/subjects'
import type { AiDifficulty, AiQuestionType, Subject } from '../../../types'
import { WorkflowSteps } from './WorkflowSteps'

const SUBJECTS: Subject[] = ['Mathematics', 'English']
const COUNTS = ['5', '8', '10'] as const
const DIFFICULTIES: (AiDifficulty | 'mixed')[] = ['foundation', 'mixed', 'core', 'stretch']
const TYPES: AiQuestionType[] = ['multiple_choice', 'short_answer', 'written_work']
// What the AI says it is doing while it drafts: translation keys (staffAi), translated where they are shown.
const GENERATION_STEPS = ['aiNew.steps.reading', 'aiNew.steps.mapping', 'aiNew.steps.writing', 'aiNew.steps.plan']

/** The teacher's request, in words, from the form. */
function describeRequest(t: TFunction<'staffAi'>, r: { className: string; subject: string; topics: string[]; students: number; count: number; difficulty: AiDifficulty | 'mixed'; types: AiQuestionType[]; dueDate: string; notes: string }): string {
  const settings = {
    questions: t('shared.questions', { count: r.count }),
    difficulty: DIFFICULTY_LABEL[r.difficulty].toLowerCase(),
    types: r.types.map((type) => QUESTION_TYPE_LABEL[type].toLowerCase()).join(` ${t('common:words.and')} `),
    students: t('shared.students', { count: r.students }),
  }
  const lines = [
    t('aiNew.request.line1', { subject: r.subject, className: r.className, topics: r.topics.join(', ') }),
    r.dueDate ? t('aiNew.request.line2Due', { ...settings, date: formatDate(r.dueDate) }) : t('aiNew.request.line2', settings),
  ]
  if (r.notes) lines.push(t('aiNew.request.notes', { notes: r.notes }))
  return lines.join('\n')
}

/** The AI's reply: what it drafted and why (its rationale), the plan in brief, and what to do next. */
function describeDraft(t: TFunction<'staffAi'>, draft: AiDraft, className: string): string {
  const n = draft.questions.length
  const s = draft.studentIds.length
  const topics = draft.competencies.join(', ')
  if (n === 0) return t('aiNew.reply.none', { count: draft.competencies.length, topics })
  const parts = [t('aiNew.reply.here', { title: draft.title, questions: t('shared.questions', { count: n }), students: t('shared.students', { count: s }), className, topics })]
  if (draft.source === 'offline') parts.push(t('aiNew.reply.offline'))
  parts.push(...draft.rationale.filter((line) => !line.startsWith('Prepared offline')))
  if (draft.teachingPlan) parts.push(t('aiNew.reply.plan', { overview: draft.teachingPlan.overview }))
  parts.push(t('aiNew.reply.next'))
  return parts.join('\n\n')
}

const inAWeek = () => new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)

/** The class's subjects or course units, then the school's standard subjects; Mathematics and English when there are none. */
function subjectsFor(classId: string): Subject[] {
  const own = subjectChoices(subjectsForClass(classId))
  return own.length ? own : SUBJECTS
}

/** Automatic: pre-select every topic in the results where a student needs support. */
function defaultSelection(classId: string, subject: Subject): string[] {
  return detectGaps(classId, subject).filter((g) => g.needsSupport > 0).map((g) => g.competency)
}

type TopicMode = 'auto' | 'manual'

export function AiAssessmentNewPage() {
  const { t } = useTranslation('staffAi')
  const { role } = useSession()
  const { create } = useAiAssessments()
  const { notify } = useToast()
  const navigate = useNavigate()
  const classes = classesInScope(role)

  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [subject, setSubject] = useState<Subject>(() => (subjectsFor(classes[0]?.id ?? '').includes('Mathematics') ? 'Mathematics' : subjectsFor(classes[0]?.id ?? '')[0] ?? 'Mathematics'))
  // Automatic: topics detected from the class's exam results; manual: topics the teacher types.
  const [mode, setMode] = useState<TopicMode>('auto')
  const [autoSelected, setAutoSelected] = useState<string[]>(() => defaultSelection(classes[0]?.id ?? '', subject))
  const [manualTopics, setManualTopics] = useState<string[]>([])
  const [topicInput, setTopicInput] = useState('')
  const selected = mode === 'auto' ? autoSelected : manualTopics
  // `version`: the lists below are worked out again each time the data is reloaded.
  const { live, version } = useLiveData()
  const [includeDeveloping, setIncludeDeveloping] = useState(false)
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [count, setCount] = useState<(typeof COUNTS)[number]>('8')
  const [difficulty, setDifficulty] = useState<AiDifficulty | 'mixed'>('mixed')
  const [types, setTypes] = useState<AiQuestionType[]>(TYPES)
  const [dueDate, setDueDate] = useState(inAWeek)
  // The language the AI writes this assessment in: starts at the teacher's learning-content language.
  const [language, setLanguage] = useState<Language>(contentLanguage)
  const [notes, setNotes] = useState('')
  const [fileName, setFileName] = useState('')
  const [generating, setGenerating] = useState(false)
  // The newest assessment drafted here, so the AI can talk about it.
  const [lastDraft, setLastDraft] = useState<AiDraft | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // `version` in these two lists is there on purpose: the data lists are refilled in place on a reload, so nothing else changes.
  const gaps = useMemo(() => detectGaps(classId, subject), [classId, subject, version])
  // Typed topics have no results to pick out the students who need them, so the whole class is offered.
  const candidates = useMemo(
    () => (mode === 'manual' ? getStudentsByClass(classId) : studentsWithGaps(classId, subject, selected, includeDeveloping)),
    // (`version`: see above.)
    [mode, classId, subject, selected, includeDeveloping, version],
  )
  const recipients = candidates.filter((s) => !excluded.has(s.id))
  const available = availableQuestionCount(selected, types)
  // Online, the AI writes the questions; the local bank only matters offline.
  const canGenerate = selected.length > 0 && recipients.length > 0 && types.length > 0 && (live || available > 0)

  const changeScope = (nextClass: string, nextSubject: Subject) => {
    // A class may not have the current subject (e.g. moving from P6 to a university cohort).
    const options = subjectsFor(nextClass)
    const subjectToUse = options.includes(nextSubject) ? nextSubject : (options[0] ?? nextSubject)
    setClassId(nextClass)
    setSubject(subjectToUse)
    setAutoSelected(defaultSelection(nextClass, subjectToUse))
    setExcluded(new Set())
  }

  const addTopics = () => {
    // Several topics can be typed at once, separated by commas or semicolons.
    const typed = topicInput.split(/[,;]/).map((t) => t.trim()).filter(Boolean)
    if (!typed.length) return
    setManualTopics((ts) => [...ts, ...typed.filter((t) => !ts.some((x) => x.toLowerCase() === t.toLowerCase()))])
    setTopicInput('')
  }
  const onTopicKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addTopics()
    }
  }

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setFileName(file.name)
    setNotes((n) => (n.trim() ? `${n.trim()}\n\n` : '') + text.slice(0, 4000))
    e.target.value = ''
  }

  const className = classes.find((c) => c.id === classId)?.name ?? t('shared.theClass')

  // What the AI should know when the teacher asks it something here.
  const builderContext = () =>
    [
      `On the AI Assessment Builder page. Class: ${className}. Subject: ${subject}. Topics chosen: ${selected.join(', ') || 'none yet'}. Students selected: ${recipients.length}. Settings: ${count} questions, ${DIFFICULTY_LABEL[difficulty].toLowerCase()} difficulty, ${types.map((t) => QUESTION_TYPE_LABEL[t].toLowerCase()).join(', ')}.`,
      lastDraft
        ? `Latest assessment drafted here: “${lastDraft.title}”, ${lastDraft.questions.length} questions on ${lastDraft.competencies.join(', ')}. Teaching plan overview: ${lastDraft.teachingPlan?.overview ?? 'none'}.`
        : 'No assessment drafted yet.',
      'You cannot draft or change the assessment yourself in this chat: for a new or different one the teacher adjusts the settings and presses Generate assessment; to edit questions they press Open and review.',
    ].join(' ')
  // The conversation beside the form: the assessments drafted here, and anything the teacher asks the AI.
  const chat = useAiChat({ context: builderContext })
  const busy = generating || chat.busy

  // "Generate assessment": the brief and the AI's reply, with the assessment attached, go into the conversation.
  const generate = async () => {
    if (!canGenerate || busy) return
    chat.push({ role: 'user', text: describeRequest(t, { className, subject, topics: selected, students: recipients.length, count: Number(count), difficulty, types, dueDate, notes: notes.trim() }) })
    const aiId = chat.push({ role: 'ai', text: '', streaming: true, status: t(GENERATION_STEPS[0]!) })
    setGenerating(true)
    let step = 0
    const ticker = window.setInterval(() => {
      step = Math.min(step + 1, GENERATION_STEPS.length - 1)
      chat.update(aiId, { status: t(GENERATION_STEPS[step]!) })
    }, 2500)
    const draft = await generateAssessmentDraft({
      classId,
      subject,
      competencies: selected,
      studentIds: recipients.map((s) => s.id),
      questionCount: Number(count),
      difficulty,
      types,
      dueDate,
      reportNotes: notes.trim(),
      language,
    })
    window.clearInterval(ticker)
    if (draft.questions.length) setLastDraft(draft)
    await chat.typeOut(aiId, describeDraft(t, draft, className))
    chat.update(aiId, { streaming: false, status: undefined, ...(draft.questions.length ? { draft } : { retry: true }) })
    setGenerating(false)
  }

  // "Open and review": saves the version the teacher chose and opens it.
  const open = async (draft: AiDraft) => {
    try {
      const saved = await create(draft)
      notify(t('aiNew.toast.ready'), {
        description: t('aiNew.toast.readyDescription', { questions: t('shared.questions', { count: saved.questions.length }), students: t('shared.students', { count: saved.studentIds.length }) }),
      })
      navigate(`/ai-assessments/${saved.id}`)
    } catch (error) {
      // The server says what was wrong with the draft, in plain words.
      notify(t('aiNew.toast.notSaved'), { tone: 'info', description: (error as Error).message })
    }
  }

  return (
    <>
      <PageHeader
        back={{ to: '/ai-assessments', label: t('aiAssessments.title') }}
        title={t('aiNew.title')}
        description={t('aiNew.description')}
      />
      <WorkflowSteps current={0} className="mb-8" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title={t('aiNew.data.title')} description={t('aiNew.data.description')} />
            <CardBody className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField
                  label={t('common:words.class')}
                  value={classId}
                  onChange={(e) => changeScope(e.target.value, subject)}
                  options={classes.map((c) => ({ value: c.id, label: c.name }))}
                />
                <SelectField
                  label={t('aiNew.data.subjectOrUnit')}
                  value={subject}
                  onChange={(e) => changeScope(classId, e.target.value as Subject)}
                  options={subjectsFor(classId).map((s) => ({ value: s, label: s }))}
                />
              </div>

              <fieldset>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <legend className="text-sm font-medium text-ink">{t('aiNew.data.topicsLegend')}</legend>
                  <SegmentedControl<TopicMode>
                    label={t('aiNew.data.modeLabel')}
                    value={mode}
                    onChange={(m) => {
                      setMode(m)
                      setExcluded(new Set())
                    }}
                    options={[
                      { id: 'auto', label: t('aiNew.data.modeAuto') },
                      { id: 'manual', label: t('aiNew.data.modeManual') },
                    ]}
                  />
                </div>

                {mode === 'manual' ? (
                  <div className="space-y-3">
                    <div className="flex items-end gap-2">
                      <TextField
                        label={t('common:words.topic')}
                        hideLabel
                        value={topicInput}
                        onChange={(e) => setTopicInput(e.target.value)}
                        onKeyDown={onTopicKey}
                        placeholder={t('aiNew.data.topicPlaceholder')}
                        className="flex-1"
                      />
                      <Button variant="secondary" onClick={addTopics} disabled={!topicInput.trim()} icon={<Plus className="size-4" aria-hidden />}>
                        {t('common:actions.add')}
                      </Button>
                    </div>
                    {manualTopics.length ? (
                      <ul className="flex flex-wrap gap-2">
                        {manualTopics.map((topic) => (
                          <li key={topic} className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-soft py-1 pl-3 pr-1 text-sm font-medium text-brand-ink">
                            {topic}
                            <button type="button" onClick={() => setManualTopics((ts) => ts.filter((x) => x !== topic))} aria-label={t('aiNew.data.removeTopic', { topic })} className="rounded-full p-1 hover:bg-surface-3">
                              <X className="size-3.5" aria-hidden />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-ink-3">{t('aiNew.data.manualHint')}</p>
                    )}
                  </div>
                ) : gaps.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line px-4 py-4 text-sm text-ink-3">
                    <p>{t('aiNew.data.noResults', { subject })}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <ButtonLink to="/diagnostics/new" size="sm" variant="secondary" icon={<FileSearch className="size-4" aria-hidden />}>
                        {t('shared.analyseExam')}
                      </ButtonLink>
                      <Button size="sm" variant="secondary" onClick={() => setMode('manual')}>
                        {t('aiNew.data.typeOwnTopics')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mb-2 text-xs text-ink-3">
                      {t('aiNew.data.autoHint')}
                    </p>
                    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                      {gaps.map((g) => {
                        const on = autoSelected.includes(g.competency)
                        return (
                          <li key={g.competency}>
                            <label className={cn('flex cursor-pointer items-center gap-4 px-4 py-3 transition-colors', on ? 'bg-brand-soft' : 'hover:bg-surface-2')}>
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() => {
                                  setAutoSelected((s) => toggle(s, g.competency))
                                  setExcluded(new Set())
                                }}
                                className="size-4 rounded border-line-strong accent-brand-600"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium text-ink">{g.competency}</span>
                                <span className="mt-1.5 flex items-center gap-2">
                                  <span className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                                    <span
                                      className={cn('block h-full rounded-full', g.average < 60 ? 'bg-bad' : g.average < 70 ? 'bg-warn' : 'bg-good')}
                                      style={{ width: `${g.average}%` }}
                                    />
                                  </span>
                                  <span className="tabular text-xs text-ink-3">{t('aiNew.data.classMastery', { percent: g.average })}</span>
                                </span>
                              </span>
                              <span className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                                {g.needsSupport > 0 && <StatusBadge tone="bad">{t('aiNew.data.needSupport', { count: g.needsSupport })}</StatusBadge>}
                                <StatusBadge tone="warn">{t('aiNew.data.developing', { count: g.developing })}</StatusBadge>
                              </span>
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
              </fieldset>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('aiNew.notes.title')} description={t('aiNew.notes.description')} />
            <CardBody className="space-y-3">
              <TextArea
                label={t('aiNew.notes.label')}
                rows={5}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('aiNew.notes.placeholder')}
                hint={t('aiNew.notes.hint')}
              />
              <div className="flex flex-wrap items-center gap-3">
                <input ref={fileRef} type="file" accept=".txt,.csv,text/plain,text/csv" className="sr-only" onChange={onFile} tabIndex={-1} />
                <Button variant="secondary" size="sm" icon={<FileUp className="size-4" aria-hidden />} onClick={() => fileRef.current?.click()}>
                  {t('aiNew.notes.upload')}
                </Button>
                <span className="text-xs text-ink-3">{fileName ? t('aiNew.notes.added', { name: fileName }) : t('aiNew.notes.fileHint')}</span>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('aiNew.settings.title')} />
            <CardBody className="space-y-5">
              <div className="flex flex-wrap gap-x-8 gap-y-5">
                <div>
                  <p className="mb-2 text-sm font-medium text-ink">{t('aiNew.settings.questionCount')}</p>
                  <SegmentedControl label={t('aiNew.settings.questionCount')} value={count} onChange={setCount} options={COUNTS.map((c) => ({ id: c, label: c }))} />
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium text-ink">{t('aiNew.settings.difficulty')}</p>
                  <SegmentedControl label={t('aiNew.settings.difficulty')} value={difficulty} onChange={setDifficulty} options={DIFFICULTIES.map((d) => ({ id: d, label: DIFFICULTY_LABEL[d] }))} />
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
                <fieldset>
                  <legend className="mb-2 text-sm font-medium text-ink">{t('aiNew.settings.questionTypes')}</legend>
                  <div className="flex flex-wrap gap-4">
                    {TYPES.map((type) => (
                      <label key={type} className="flex items-center gap-2 text-sm text-ink-2">
                        <input type="checkbox" checked={types.includes(type)} onChange={() => setTypes((x) => toggle(x, type))} className="size-4 rounded border-line-strong accent-brand-600" />
                        {QUESTION_TYPE_LABEL[type]}
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-ink-3">{t('aiNew.settings.writtenHint')}</p>
                </fieldset>
                <TextField label={t('shared.dueDate')} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-48" hint={dueDate ? undefined : t('aiNew.settings.dueHint')} />
                <SelectField
                  label={t('shared.contentLanguage')}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  options={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))}
                  className="w-48"
                />
                <Button size="lg" disabled={!canGenerate || busy} onClick={() => void generate()} icon={<Sparkles className="size-4" aria-hidden />}>
                  {t('aiNew.settings.generate')}
                </Button>
              </div>
              <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-2">
                <SummaryLine ok={selected.length > 0}>{selected.length ? t('aiNew.summary.gaps', { count: selected.length, topics: selected.join(', ') }) : t('aiNew.summary.noGap')}</SummaryLine>
                <SummaryLine ok={recipients.length > 0}>{t('aiNew.summary.studentsSelected', { count: recipients.length })}</SummaryLine>
                <SummaryLine ok={types.length > 0 && (live || available > 0)}>
                  {t('aiNew.summary.questionsLine', { count: live ? Number(count) : Math.min(Number(count), available), difficulty: DIFFICULTY_LABEL[difficulty] })}
                </SummaryLine>
              </ul>
              {!live && selected.length > 0 && available < Number(count) && (
                <p className="rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn-ink">
                  {t('aiNew.summary.onlyAvailable', { count: selected.length, available })}
                </p>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader
              title={t('aiNew.recipients.title')}
              description={t(mode === 'manual' ? 'aiNew.recipients.manual' : 'aiNew.recipients.auto', { chosen: recipients.length, total: candidates.length })}
              icon={<Users className="size-5" aria-hidden />}
            />
            {mode === 'auto' && (
            <div className="border-b border-line px-6 py-3">
              <label className="flex items-center gap-2 text-sm text-ink-2">
                <input
                  type="checkbox"
                  checked={includeDeveloping}
                  onChange={(e) => {
                    setIncludeDeveloping(e.target.checked)
                    setExcluded(new Set())
                  }}
                  className="size-4 rounded border-line-strong accent-brand-600"
                />
                {t('aiNew.recipients.includeDeveloping')}
              </label>
            </div>
            )}
            {candidates.length === 0 ? (
              <p className="px-6 py-5 text-sm text-ink-3">
                {mode === 'manual' ? t('aiNew.recipients.noStudents') : t('aiNew.recipients.chooseTopic')}
              </p>
            ) : (
              <ul className="max-h-72 divide-y divide-line overflow-y-auto">
                {candidates.map((s) => (
                  <li key={s.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-6 py-2.5 hover:bg-surface-2">
                      <input
                        type="checkbox"
                        checked={!excluded.has(s.id)}
                        onChange={() =>
                          setExcluded((ex) => {
                            const next = new Set(ex)
                            if (next.has(s.id)) next.delete(s.id)
                            else next.add(s.id)
                            return next
                          })
                        }
                        className="size-4 rounded border-line-strong accent-brand-600"
                      />
                      <span className="flex-1 truncate text-sm text-ink">{s.name}</span>
                      <span className="tabular text-xs text-ink-3">{averageLabel(s)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <AssistantCard
            chat={chat}
            busy={busy}
            description={t('aiNew.assistant.description')}
            emptyHint={t('aiNew.assistant.emptyHint')}
            attachment={(turn) =>
              turn.draft ? (
                <DraftCard draft={turn.draft} onOpen={() => void open(turn.draft!)} />
              ) : turn.retry ? (
                <Button size="sm" variant="secondary" className="mt-3" disabled={busy} onClick={() => void generate()} icon={<RefreshCw className="size-4" aria-hidden />}>
                  {t('common:actions.tryAgain')}
                </Button>
              ) : null
            }
          />
        </div>
      </div>
    </>
  )
}

function SummaryLine({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Check className={cn('mt-0.5 size-4 shrink-0', ok ? 'text-good' : 'text-ink-3 opacity-40')} aria-hidden />
      <span className={cn(!ok && 'text-ink-3')}>{children}</span>
    </li>
  )
}

/** The drafted assessment, attached to the AI's reply. */
function DraftCard({ draft, onOpen }: { draft: AiDraft; onOpen: () => void }) {
  const { t } = useTranslation('staffAi')
  const n = draft.questions.length
  const s = draft.studentIds.length
  return (
    <div className="mt-3 flex max-w-full flex-col gap-3 rounded-xl border border-line bg-surface-2 p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
          <FileText className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{draft.title}</p>
          <p className="text-xs text-ink-3">
            {t('shared.questions', { count: n })} · {t('shared.students', { count: s })} · {draft.subject} · {DIFFICULTY_LABEL[draft.difficulty]}
          </p>
        </div>
      </div>
      <Button size="sm" onClick={onOpen} icon={<ArrowRight className="size-4" aria-hidden />}>
        {t('aiNew.openReview')}
      </Button>
    </div>
  )
}
