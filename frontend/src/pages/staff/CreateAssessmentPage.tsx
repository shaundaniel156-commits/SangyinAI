import { Check, Info, Plus, Sparkles } from 'lucide-react'
import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { DemoNotice } from '../../components/ui/DemoNotice'
import { SelectField, TextArea, TextField } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { useAiAssessments } from '../../context/AiAssessmentsContext'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { useToast } from '../../context/ToastContext'
import { getClass } from '../../data/classes'
import { FRAMEWORK_LABEL } from '../../data/curriculum'
import { classesInScope } from '../../data/selectors'
import { COMPETENCIES, getStudentsByClass } from '../../data/students'
import { QUESTION_TYPE_LABEL, generateAssessmentDraft, subjectsForClass } from '../../lib/aiAssessment'
import { api } from '../../lib/api'
import { cn } from '../../lib/cn'
import { subjectChoices } from '../../lib/subjects'
import type { AiQuestionType, Assessment, AssessmentType, Subject } from '../../types'
import { assessmentTypeKey } from './assessmentTypes'

const TYPES: AssessmentType[] = ['Test', 'Quiz', 'Assignment', 'Teacher Observation']
// How the class does it: on paper (the teacher enters the marks) or online (students answer in Sangezi Academia).
type Mode = 'paper' | 'online'
const COUNTS = ['5', '8', '10', '15'] as const
const QUESTION_TYPES: AiQuestionType[] = ['multiple_choice', 'short_answer', 'written_work']
// What the server accepts (backend routes/assessments.ts and routes/aiAssessments.ts). Checked here before anything
// is saved, so a refused request never leaves a half-made assessment behind.
const MAX_AREAS = { paper: 20, online: 10 }
const MAX_STUDENTS_ONLINE = 200
const MAX_INSTRUCTIONS = 2000
const MAX_CURRICULUM_REFS = 20

export function CreateAssessmentPage() {
  const { role } = useSession()
  const { t } = useTranslation('staff')
  const navigate = useNavigate()
  const { notify } = useToast()
  const { create } = useAiAssessments()
  const classes = classesInScope(role)
  const [title, setTitle] = useState('')
  const [type, setType] = useState<AssessmentType>('Quiz')
  const [mode, setMode] = useState<Mode>('paper')
  const [subject, setSubject] = useState<Subject>('Mathematics')
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [topics, setTopics] = useState<string[]>([])
  const [topicInput, setTopicInput] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [maxScore, setMaxScore] = useState('')
  const [count, setCount] = useState<(typeof COUNTS)[number]>('10')
  const [questionTypes, setQuestionTypes] = useState<AiQuestionType[]>(['multiple_choice', 'short_answer'])
  const [instructions, setInstructions] = useState('')
  // What the button says while working (online: writing the questions, then saving).
  const [working, setWorking] = useState('')
  const { live, refresh } = useLiveData()
  const max = Number(maxScore || (type === 'Teacher Observation' ? 10 : 20))
  // An observation is the teacher's own rating: there is nothing for the student to answer.
  const online = mode === 'online' && type !== 'Teacher Observation'

  const cls = getClass(classId)
  const students = getStudentsByClass(classId)
  const subjects = subjectChoices(subjectsForClass(classId), [subject])
  // Areas already in the students' records for this subject, then any the teacher has added here.
  const known = COMPETENCIES.filter((c) => c.subject === subject).map((c) => c.name)
  const areas = [...known, ...topics.filter((t) => !known.includes(t))]

  const maxAreas = online ? MAX_AREAS.online : MAX_AREAS.paper
  const tooManyAreas = () => notify(t('createAssessment.toast.upToAreas', { max: maxAreas }), { tone: 'info', description: t(online ? 'createAssessment.toast.tooManyAreasOnline' : 'createAssessment.toast.tooManyAreasPaper', { max: maxAreas }) })
  const toggleTopic = (name: string) => {
    if (!topics.includes(name) && topics.length >= maxAreas) return tooManyAreas()
    setTopics((t) => (t.includes(name) ? t.filter((x) => x !== name) : [...t, name]))
  }
  const addTopics = () => {
    const typed = topicInput.split(/[,;]/).map((t) => t.trim()).filter(Boolean)
    if (!typed.length) return
    const fresh = typed.filter((t) => !topics.some((x) => x.toLowerCase() === t.toLowerCase()))
    if (topics.length + fresh.length > maxAreas) return tooManyAreas()
    setTopics((ts) => [...ts, ...fresh])
    setTopicInput('')
  }
  const onTopicKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addTopics()
    }
  }

  // Online: the AI writes the questions for the chosen areas, then the assessment and its questions are saved and
  // the teacher reviews them. Nothing reaches the class until they press Approve & send there.
  const createOnline = async () => {
    if (!topics.length) return notify(t('createAssessment.toast.chooseCovers'), { tone: 'info', description: t('createAssessment.toast.chooseCoversOnline') })
    if (topics.length > MAX_AREAS.online) return notify(t('createAssessment.toast.upToAreas', { max: MAX_AREAS.online }), { tone: 'info', description: t('createAssessment.toast.tooManyChosenOnline', { max: MAX_AREAS.online, chosen: topics.length }) })
    if (!students.length) return notify(t('createAssessment.toast.noStudents'), { tone: 'info' })
    if (students.length > MAX_STUDENTS_ONLINE) return notify(t('createAssessment.toast.upToStudents', { max: MAX_STUDENTS_ONLINE }), { tone: 'info', description: t('createAssessment.toast.tooManyStudents', { max: MAX_STUDENTS_ONLINE, n: students.length }) })
    if (!questionTypes.length) return notify(t('createAssessment.toast.chooseQuestionType'), { tone: 'info' })
    if (instructions.trim().length > MAX_INSTRUCTIONS) return notify(t('createAssessment.toast.instructionsTooLong'), { tone: 'info', description: t('createAssessment.toast.instructionsTooLongDescription', { max: MAX_INSTRUCTIONS.toLocaleString() }) })
    setWorking(t('createAssessment.working.writing'))
    try {
      const draft = await generateAssessmentDraft({
        classId,
        subject,
        competencies: topics,
        studentIds: students.map((s) => s.id),
        questionCount: Number(count),
        difficulty: 'mixed',
        types: questionTypes,
        dueDate: date,
        reportNotes: instructions.trim(),
      })
      if (!draft.questions.length) {
        return notify(t('createAssessment.toast.notWritten'), { tone: 'info', description: t('createAssessment.toast.notWrittenDescription') })
      }
      setWorking(t('common:state.saving'))
      const made = await api<Assessment>('/assessments', {
        body: { title: title.trim(), type, subject, classId, date, maxScore: draft.questions.length, topics, status: 'scheduled' },
      })
      const saved = await create({
        ...draft,
        // Found from the areas automatically; the server takes up to 20.
        curriculumRefs: (draft.curriculumRefs ?? []).slice(0, MAX_CURRICULUM_REFS),
        title: title.trim(),
        dueDate: date,
        assessmentId: made.id,
        oneAttempt: true,
        ...(instructions.trim() ? { messageToStudents: instructions.trim() } : {}),
      })
      await refresh()
      notify(t('createAssessment.toast.ready'), { description: t('createAssessment.toast.readyDescription') })
      navigate(`/ai-assessments/${saved.id}`)
    } catch (error) {
      notify(t('createAssessment.toast.notSaved'), { tone: 'info', description: (error as Error).message })
    } finally {
      setWorking('')
    }
  }

  const submit = async (e: FormEvent, draft = false) => {
    e.preventDefault()
    if (!live) {
      notify(draft ? t('createAssessment.toast.previewDraft') : t('createAssessment.toast.previewCreated'), {
        description: t('createAssessment.toast.offline'),
      })
      navigate('/assessments')
      return
    }
    if (!title.trim()) return notify(t('createAssessment.toast.addTitle'), { tone: 'info' })
    if (topics.length > MAX_AREAS.paper) return notify(t('createAssessment.toast.upToAreas', { max: MAX_AREAS.paper }), { tone: 'info', description: t('createAssessment.toast.tooManyChosenPaper', { max: MAX_AREAS.paper, chosen: topics.length }) })
    // Marks only reach a learner's progress through the areas an assessment covers: without one they would never show.
    if (!draft && !topics.length) return notify(t('createAssessment.toast.chooseCovers'), { tone: 'info', description: t('createAssessment.toast.chooseCoversPaper') })
    if (online && !draft) return createOnline()
    setWorking(t('common:state.saving'))
    try {
      await api('/assessments', { body: { title: title.trim(), type, subject, classId, date, maxScore: max, topics, status: draft ? 'draft' : 'scheduled' } })
      await refresh()
      notify(draft ? t('createAssessment.toast.draftSaved') : t('createAssessment.toast.created'), { description: `${title.trim()} · ${cls?.name ?? ''}` })
      navigate('/assessments')
    } catch (error) {
      notify(t('createAssessment.toast.notSaved'), { tone: 'info', description: (error as Error).message })
    } finally {
      setWorking('')
    }
  }

  return (
    <>
      <PageHeader back={{ to: '/assessments', label: t('common:words.assessments') }} title={t('createAssessment.title')} description={t('createAssessment.description')} />
      <form onSubmit={submit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={t('createAssessment.details')} />
            <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label={t('createAssessment.titleLabel')}
                className="sm:col-span-2"
                placeholder={t('createAssessment.titlePlaceholder')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                required
              />
              <fieldset className="sm:col-span-2">
                <legend className="mb-1.5 text-sm font-medium text-ink">{t('common:words.type')}</legend>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {TYPES.map((ty) => (
                    <button
                      key={ty}
                      type="button"
                      aria-pressed={type === ty}
                      onClick={() => setType(ty)}
                      className={cn(
                        'rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                        type === ty ? 'border-brand-500 bg-brand-soft text-brand-ink' : 'border-line text-ink-2 hover:bg-surface-2',
                      )}
                    >
                      {t(assessmentTypeKey(ty))}
                    </button>
                  ))}
                </div>
              </fieldset>
              {type !== 'Teacher Observation' && (
                <fieldset className="sm:col-span-2">
                  <legend className="mb-1.5 text-sm font-medium text-ink">{t('createAssessment.howDone')}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        { id: 'paper', label: t('createAssessment.mode.paper'), detail: t('createAssessment.mode.paperDetail') },
                        { id: 'online', label: t('createAssessment.mode.online'), detail: t('createAssessment.mode.onlineDetail') },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={mode === m.id}
                        onClick={() => setMode(m.id)}
                        className={cn('rounded-lg border px-3 py-2.5 text-left transition-colors', mode === m.id ? 'border-brand-500 bg-brand-soft' : 'border-line hover:bg-surface-2')}
                      >
                        <span className={cn('block text-sm font-medium', mode === m.id ? 'text-brand-ink' : 'text-ink')}>{m.label}</span>
                        <span className="mt-0.5 block text-xs text-ink-3">{m.detail}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <SelectField
                label={t('common:words.class')}
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                options={classes.map((c) => ({ value: c.id, label: c.name }))}
              />
              <SelectField
                label={t('common:words.subject')}
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value as Subject)
                  setTopics([])
                }}
                options={subjects.map((s) => ({ value: s, label: s }))}
              />
              <TextField label={online ? t('createAssessment.dateDue') : t('common:words.date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              {online ? (
                <SelectField
                  label={t('createAssessment.questionCount')}
                  hint={t('createAssessment.questionCountHint')}
                  value={count}
                  onChange={(e) => setCount(e.target.value as (typeof COUNTS)[number])}
                  options={COUNTS.map((c) => ({ value: c, label: c }))}
                />
              ) : (
                <TextField label={type === 'Teacher Observation' ? t('createAssessment.ratingScale') : t('createAssessment.maximumScore')} type="number" min={1} max={1000} value={maxScore || String(max)} onChange={(e) => setMaxScore(e.target.value)} />
              )}
              {online && (
                <fieldset className="sm:col-span-2">
                  <legend className="mb-1.5 text-sm font-medium text-ink">{t('createAssessment.questionTypes')}</legend>
                  <div className="flex flex-wrap gap-4">
                    {QUESTION_TYPES.map((t) => (
                      <label key={t} className="flex items-center gap-2 text-sm text-ink-2">
                        <input
                          type="checkbox"
                          checked={questionTypes.includes(t)}
                          onChange={() => setQuestionTypes((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}
                          className="size-4 rounded border-line-strong accent-brand-600"
                        />
                        {QUESTION_TYPE_LABEL[t]}
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-ink-3">{t('createAssessment.writtenWorkNote')}</p>
                </fieldset>
              )}
              <TextArea
                label={online ? t('createAssessment.instructionsOnline') : t('createAssessment.instructionsPaper')}
                className="sm:col-span-2"
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                maxLength={MAX_INSTRUCTIONS}
                hint={instructions.length > MAX_INSTRUCTIONS - 200 ? t('createAssessment.charactersHintUsed', { max: MAX_INSTRUCTIONS.toLocaleString(), used: instructions.length.toLocaleString() }) : t('createAssessment.charactersHint', { max: MAX_INSTRUCTIONS.toLocaleString() })}
                placeholder={online ? t('createAssessment.instructionsPlaceholderOnline') : t('createAssessment.instructionsPlaceholderPaper')}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={t('createAssessment.areasTitle')}
              description={cls ? t('createAssessment.framework', { framework: FRAMEWORK_LABEL[cls.framework], level: cls.level }) : undefined}
            />
            <CardBody>
              <p className="mb-3 text-sm text-ink-2">
                {t(online ? 'createAssessment.areasIntroOnline' : 'createAssessment.areasIntroPaper')}{' '}
                {t('createAssessment.areasLimit', { max: maxAreas, chosen: topics.length })}
              </p>
              <div className="flex flex-wrap gap-2">
                {areas.map((name) => {
                  const active = topics.includes(name)
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleTopic(name)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                        active ? 'border-brand-500 bg-brand-soft text-brand-ink' : 'border-line text-ink-2 hover:bg-surface-2',
                      )}
                    >
                      {active && <Check className="size-3.5" aria-hidden />}
                      {name}
                    </button>
                  )
                })}
              </div>
              <div className="mt-4 flex items-end gap-2">
                <TextField
                  label={t('createAssessment.addArea')}
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  onKeyDown={onTopicKey}
                  placeholder={t('createAssessment.addAreaPlaceholder')}
                  className="flex-1"
                />
                <Button variant="secondary" onClick={addTopics} disabled={!topicInput.trim()} icon={<Plus className="size-4" aria-hidden />}>
                  {t('common:actions.add')}
                </Button>
              </div>
              <p className="mt-3 text-xs text-ink-3">{t('createAssessment.areasNote')}</p>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="xl:sticky xl:top-24">
            <CardHeader title={t('createAssessment.summary.title')} />
            <CardBody>
              <dl className="space-y-3 text-sm">
                <SummaryRow label={t('createAssessment.titleLabel')} value={title || '—'} />
                <SummaryRow label={t('common:words.type')} value={t(assessmentTypeKey(type))} />
                <SummaryRow label={t('createAssessment.summary.done')} value={online ? t('createAssessment.mode.online') : t('createAssessment.mode.paper')} />
                <SummaryRow label={t('common:words.class')} value={cls?.name ?? '—'} />
                <SummaryRow label={t('common:words.students')} value={online && students.length > MAX_STUDENTS_ONLINE ? t('createAssessment.summary.studentsOverLimit', { n: students.length, max: MAX_STUDENTS_ONLINE }) : String(cls?.studentCount ?? 0)} />
                {online && <SummaryRow label={t('createAssessment.summary.questions')} value={count} />}
                <SummaryRow label={t('createAssessment.summary.areas')} value={topics.length ? topics.join(', ') : t('createAssessment.summary.noAreas')} />
              </dl>
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-info-soft p-3 text-sm text-brand-ink">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  {online
                    ? t('createAssessment.infoOnline')
                    : t('createAssessment.infoPaper')}
                </p>
              </div>
              <div className="mt-5 flex flex-col gap-2">
                <Button type="submit" disabled={working !== ''} icon={online ? <Sparkles className="size-4" aria-hidden /> : undefined}>
                  {working || (online ? t('createAssessment.writeQuestions') : t('createAssessment.title'))}
                </Button>
                {!online && (
                  <Button variant="secondary" disabled={working !== ''} onClick={(e) => submit(e, true)}>
                    {t('createAssessment.saveDraft')}
                  </Button>
                )}
              </div>
              {!live && <DemoNotice className="mt-4">{t('createAssessment.offlineNotice')}</DemoNotice>}
            </CardBody>
          </Card>
        </div>
      </form>
    </>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-3">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  )
}
