/**
 * AI assessment drafting — SIMULATED in this prototype.
 *
 * `generateAssessmentDraft` is the single seam to replace when a model is
 * connected: send the same input (report data + teacher notes + settings) to a
 * backend endpoint that calls the model, and return the same draft shape.
 * Never call a model API with a secret key directly from the browser.
 */
import { AI_QUESTION_BANK, type QuestionBank } from '../data/aiQuestionBank'
import { getClass } from '../data/classes'
import { CURRICULUM_FRAMEWORKS, getFramework } from '../data/curriculum'
import { DIAGNOSTIC_REPORTS } from '../data/diagnostics'
import { getStudentsByClass } from '../data/students'
import i18n, { contentLanguage } from '../i18n'
import type { AiAssessment, AiDifficulty, AiQuestion, AiQuestionType, CompetencyLevel, Student, Subject, TeachingPlan } from '../types'
import { API_URL, apiHeaders } from './api'

// Each label is read in the language of the screens at the moment it is shown.
export const DIFFICULTY_LABEL: Record<AiDifficulty | 'mixed', string> = {
  get foundation() { return i18n.t('ui:difficulty.foundation') },
  get core() { return i18n.t('ui:difficulty.core') },
  get stretch() { return i18n.t('ui:difficulty.stretch') },
  get mixed() { return i18n.t('ui:difficulty.mixed') },
}

export const QUESTION_TYPE_LABEL: Record<AiQuestionType, string> = {
  get multiple_choice() { return i18n.t('ui:questionType.multiple_choice') },
  get short_answer() { return i18n.t('ui:questionType.short_answer') },
  get written_work() { return i18n.t('ui:questionType.written_work') },
}

// What a draft written without the AI says is learning content, so it is written in the learning-content language
// (in English when that language's texts have not been fetched on this device).
const draftLanguage = () => (i18n.hasResourceBundle(contentLanguage(), 'ui') ? contentLanguage() : 'en')
const draftText = (key: string, values: Record<string, unknown> = {}) => i18n.t(`ui:draft.${key}`, { ...values, lng: draftLanguage() })
const andList = (items: string[]) => items.join(` ${i18n.t('common:words.and', { lng: draftLanguage() })} `)

export interface CompetencyGap {
  competency: string
  subject: Subject
  needsSupport: number
  developing: number
  /** Class average mastery for this competency, 0–100. */
  average: number
}

/** Competency gaps for one class and subject, read from recorded results (worst first). */
/**
 * Each student's results per topic in a subject: their competency scores, overridden by their latest exam analysis
 * (Analyse exam results) for that subject. Topic name → student id → result.
 */
function resultsByTopic(classId: string, subject: Subject): Map<string, Map<string, { score: number; level: CompetencyLevel }>> {
  const byTopic = new Map<string, Map<string, { score: number; level: CompetencyLevel }>>()
  const add = (topic: string, studentId: string, score: number, level: CompetencyLevel) => {
    if (!byTopic.has(topic)) byTopic.set(topic, new Map())
    byTopic.get(topic)!.set(studentId, { score, level })
  }
  for (const s of getStudentsByClass(classId)) {
    for (const c of s.competencies) if (c.subject === subject) add(c.name, s.id, c.score, c.level)
    const latest = DIAGNOSTIC_REPORTS.filter((r) => r.studentId === s.id && r.subject.toLowerCase() === subject.toLowerCase()).sort((a, b) => b.generatedOn.localeCompare(a.generatedOn))[0]
    for (const c of latest?.competencies ?? []) add(c.name, s.id, c.score, c.level)
  }
  return byTopic
}

/** The topics found in the class's results for a subject, the weakest first. Topics nobody has results for are left out. */
export function detectGaps(classId: string, subject: Subject): CompetencyGap[] {
  return [...resultsByTopic(classId, subject)]
    .map(([competency, results]) => {
      const scores = [...results.values()]
      return {
        competency,
        subject,
        needsSupport: scores.filter((s) => s.level === 'needs_support').length,
        developing: scores.filter((s) => s.level === 'developing').length,
        average: Math.round(scores.reduce((t, s) => t + s.score, 0) / scores.length),
      }
    })
    .sort((a, b) => b.needsSupport - a.needsSupport || a.average - b.average)
}

/** Students in the class who need help with at least one of the chosen competencies. */
export function studentsWithGaps(classId: string, subject: Subject, competencies: string[], includeDeveloping: boolean): Student[] {
  const needing = new Set<string>()
  for (const [topic, results] of resultsByTopic(classId, subject)) {
    if (!competencies.includes(topic)) continue
    for (const [id, r] of results) if (r.level === 'needs_support' || (includeDeveloping && r.level === 'developing')) needing.add(id)
  }
  return getStudentsByClass(classId).filter((s) => needing.has(s.id))
}

export interface GenerateInput {
  classId: string
  subject: Subject
  competencies: string[]
  studentIds: string[]
  questionCount: number
  difficulty: AiDifficulty | 'mixed'
  types: AiQuestionType[]
  dueDate: string
  reportNotes: string
  /** The language the AI writes this assessment in, when the teacher chose one on the form ('en' | 'sw' | 'lg'). */
  language?: string
}

export type AiDraft = Omit<AiAssessment, 'id' | 'createdOn' | 'status' | 'sentOn'>

// "ratio and proportions", "RATIO & PROPORTION" and "Ratio and Proportion" are the same topic: compare names without case, punctuation, "and" or a final s.
const topicKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !['and', 'the', 'of'].includes(w))
    .map((w) => w.replace(/s$/, ''))
    .join(' ')

/** The local bank's questions for a topic, matched loosely by name. */
function bankFor(competency: string): QuestionBank[] {
  const key = topicKey(competency)
  return Object.entries(AI_QUESTION_BANK).find(([name]) => topicKey(name) === key)?.[1] ?? []
}

let questionSeq = 0
const toQuestion = (competency: string, q: QuestionBank): AiQuestion => ({ ...q, id: `q-${Date.now().toString(36)}-${questionSeq++}`, competency })

const matches = (q: QuestionBank, difficulty: GenerateInput['difficulty'], types: AiQuestionType[]) =>
  (difficulty === 'mixed' || q.difficulty === difficulty) && types.includes(q.type)

/** Picks questions round-robin across competencies, easiest first; relaxes difficulty if the bank runs short. */
function pickQuestions(input: GenerateInput): AiQuestion[] {
  const order: AiDifficulty[] = ['foundation', 'core', 'stretch']
  const pools = input.competencies.map((c) => {
    const bank = bankFor(c)
    const preferred = bank.filter((q) => matches(q, input.difficulty, input.types))
    const fallback = bank.filter((q) => !preferred.includes(q) && input.types.includes(q.type))
    const sorted = [...preferred, ...fallback].sort((a, b) => order.indexOf(a.difficulty) - order.indexOf(b.difficulty))
    return { competency: c, queue: sorted }
  })
  const picked: AiQuestion[] = []
  while (picked.length < input.questionCount && pools.some((p) => p.queue.length)) {
    for (const p of pools) {
      const next = p.queue.shift()
      if (next && picked.length < input.questionCount) picked.push(toQuestion(p.competency, next))
    }
  }
  return picked
}

/**
 * Curriculum references for a gap in this class's framework and level — objective codes when the
 * demo curriculum has the topic, otherwise a framework/level/topic reference.
 */
/**
 * The curriculum level a class follows: the one it is linked to (Manual feed), otherwise the level of its
 * curriculum with the same name (class levels can be longer, e.g. "Lower Secondary · Stage 7" → "Stage 7").
 */
export function levelForClass(classId: string) {
  const cls = getClass(classId)
  if (!cls) return undefined
  if (cls.curriculumLevelId) {
    for (const f of CURRICULUM_FRAMEWORKS) {
      const linked = f.levels.find((l) => l.id === cls.curriculumLevelId)
      if (linked) return { framework: f, level: linked }
    }
  }
  const framework = getFramework(cls.framework)
  const level = framework.levels.find((l) => l.name === cls.level) ?? framework.levels.find((l) => cls.level.split(/\s*·\s*/).includes(l.name))
  return level ? { framework, level } : undefined
}

/** A subject or course unit at the class's curriculum level, matched by name or code. */
function curriculumSubjectFor(classId: string, subject: Subject) {
  const found = levelForClass(classId)
  return found?.level.subjects.find((s) => s.name === subject || (s.code && s.code === subject))
}

/** Topic names from the class's curriculum for a subject (used when no scores exist yet, e.g. a university cohort). */
export function curriculumTopicsFor(classId: string, subject: Subject): string[] {
  return curriculumSubjectFor(classId, subject)?.topics.map((t) => t.name) ?? []
}

/** Subjects or course units the class can be assessed in: its own list, plus those in its curriculum level. */
export function subjectsForClass(classId: string): Subject[] {
  const cls = getClass(classId)
  const fromLevel = levelForClass(classId)?.level.subjects.map((s) => s.name) ?? []
  return [...new Set([...(cls?.subjects ?? []), ...fromLevel])]
}

export function curriculumRefsFor(classId: string, subject: Subject, competency: string): string[] {
  const cls = getClass(classId)
  if (!cls) return []
  const found = levelForClass(classId)
  const framework = found?.framework ?? getFramework(cls.framework)
  const level = found?.level
  const topic = curriculumSubjectFor(classId, subject)?.topics.find((t) => t.name === competency)
  // Official objectives the school added come first; otherwise Sangezi Academia's own outline statements for the topic.
  const objectives = topic?.competencies.flatMap((c) => c.objectives) ?? []
  if (objectives.length) return objectives.map((o) => `${o.code} — ${o.text}`)
  const where = `${framework.shortName} · ${level?.name ?? cls.level} ${subject} · ${competency}`
  if (topic?.competencies.length) return topic.competencies.map((c) => `${where} — ${c.name}`)
  return [where]
}

function buildRationale(input: GenerateInput, questions: AiQuestion[]): string[] {
  const cls = getClass(input.classId)
  const gaps = detectGaps(input.classId, input.subject).filter((g) => input.competencies.includes(g.competency))
  const lines = gaps.map((g) =>
    draftText('rationaleGap', { competency: g.competency, needsSupport: g.needsSupport, total: cls?.studentCount ?? '—', developing: g.developing, average: g.average }),
  )
  const foundation = questions.filter((q) => q.difficulty === 'foundation').length
  lines.push(draftText('rationaleFoundation', { count: foundation }))
  if (questions.length === 0) {
    lines.push(draftText('rationaleNone', { topics: input.competencies.join(', ') }))
  } else if (questions.length < input.questionCount) {
    lines.push(draftText('rationaleShort', { found: questions.length }))
  }
  if (input.reportNotes.trim()) lines.push(draftText('rationaleNotes'))
  if (cls) lines.push(draftText('rationaleAligned', { framework: getFramework(cls.framework).name, level: cls.level }))
  return lines
}

/** How many bank questions exist for these gaps and types — the most a draft can hold. */
export function availableQuestionCount(competencies: string[], types: AiQuestionType[]): number {
  return competencies.reduce((n, c) => n + bankFor(c).filter((q) => types.includes(q.type)).length, 0)
}

// A sound general plan for when the AI can't be reached (the backend's ai/offline.ts has the same one).
function templatePlan(competencies: string[]): TeachingPlan {
  return {
    overview: draftText('planOverview', { topics: competencies.join(', ') }),
    topics: competencies.map((competency) => ({
      competency,
      approach: draftText('planApproach'),
      steps: [
        { title: draftText('step1Title'), detail: draftText('step1Detail', { topic: competency }), minutes: 5 },
        { title: draftText('step2Title', { topic: competency }), detail: draftText('step2Detail'), minutes: 10 },
        { title: draftText('step3Title'), detail: draftText('step3Detail'), minutes: 15 },
        { title: draftText('step4Title'), detail: draftText('step4Detail'), minutes: 10 },
      ],
      recommendedTime: draftText('planTime'),
      stopWhen: draftText('planStopWhen'),
      commonMistakes: [],
    })),
  }
}

/** Offline fallback: builds a draft from the local question bank. */
export async function generateLocalDraft(input: GenerateInput): Promise<AiDraft> {
  const questions = pickQuestions(input)
  const focus = input.competencies.length === 1 ? input.competencies[0]! : draftText('focusAreas', { n: input.competencies.length })
  return {
    title: draftText('title', { focus }),
    classId: input.classId,
    subject: input.subject,
    competencies: input.competencies,
    studentIds: input.studentIds,
    questions,
    difficulty: input.difficulty,
    dueDate: input.dueDate,
    messageToStudents: draftText('messageToStudents', { topics: andList(input.competencies) }),
    reportNotes: input.reportNotes,
    rationale: buildRationale(input, questions),
    curriculumRefs: input.competencies.flatMap((c) => curriculumRefsFor(input.classId, input.subject, c)),
    parentNote: draftText('parentNote', { topics: andList(input.competencies) }),
    shareWithParents: true,
    teachingPlan: templatePlan(input.competencies),
    source: 'offline',
  }
}
 
/** The draft content the backend returns (written by Gemini, or by its offline bank). */
interface ServerDraft {
  title: string
  messageToStudents: string
  parentNote: string
  rationale: string[]
  teachingPlan?: TeachingPlan
  questions: { competency: string; type: AiQuestionType; difficulty: AiDifficulty; prompt: string; options: string[]; answer: string; explanation: string }[]
}
 
/**
 * Real AI: asks the backend (which asks Gemini). Falls back to the local bank if the server can't be reached,
 * the teacher isn't signed in (401/403), or they have reached the hourly limit (429).
 */
export async function generateAssessmentDraft(input: GenerateInput): Promise<AiDraft> {
  const cls = getClass(input.classId)
  if (!cls) return generateLocalDraft(input)
  const gaps = detectGaps(input.classId, input.subject).filter((g) => input.competencies.includes(g.competency))
  const curriculumRefs = input.competencies.flatMap((c) => curriculumRefsFor(input.classId, input.subject, c))
 
  // The anonymous request (no student names). Kept with the draft so an approved draft can become a fine-tuning example.
  const request = {
    classLevel: cls.level,
    framework: cls.framework,
    subject: input.subject,
    competencies: input.competencies,
    curriculumObjectives: curriculumRefs,
    classSummary: [
      ...gaps.map((g) => `${g.competency}: ${g.needsSupport} of ${cls.studentCount} students need support, ${g.developing} developing (class mastery ${g.average}%).`),
      ...input.competencies.filter((c) => !gaps.some((g) => g.competency === c)).map((c) => `${c}: no scores recorded yet — write practice that checks the basics and builds up.`),
    ],
    questionCount: input.questionCount,
    difficulty: input.difficulty,
    types: input.types,
    reportNotes: input.reportNotes,
  }

  try {
    const res = await fetch(`${API_URL}/ai/assessments/generate`, { method: 'POST', headers: apiHeaders(), body: JSON.stringify(input.language ? { ...request, language: input.language } : request) })
    if (!res.ok) throw new Error(`Server replied ${res.status}`)
    const { draft, source } = (await res.json()) as { draft: ServerDraft; source: 'gemini' | 'claude' | 'offline' }
    // No topics chosen: the AI picked them from the teacher's instructions, so take them from its questions.
    const competencies = input.competencies.length ? input.competencies : [...new Set(draft.questions.map((q) => q.competency))].slice(0, 10)
 
    return {
      title: draft.title,
      classId: input.classId,
      subject: input.subject,
      competencies,
      studentIds: input.studentIds,
      questions: draft.questions.map((q) => {
        const n = questionSeq++
        return { ...q, id: `q-${Date.now().toString(36)}-${n}`, sourceId: `ai-${n}`, options: q.type === 'multiple_choice' ? q.options : undefined }
      }),
      difficulty: input.difficulty,
      dueDate: input.dueDate,
      messageToStudents: draft.messageToStudents,
      reportNotes: input.reportNotes,
      rationale: draft.rationale,
      curriculumRefs,
      parentNote: draft.parentNote,
      shareWithParents: true,
      teachingPlan: draft.teachingPlan ?? templatePlan(competencies),
      source,
      requestSent: request,
    }
  } catch (error) {
    console.warn('AI server unavailable — using the local question bank instead.', error)
    return generateLocalDraft(input)
  }
}

/** A different bank question for the same competency (for "Regenerate"), or null when none is left. */
export function replacementQuestion(current: AiQuestion, usedSourceIds: Set<string>): AiQuestion | null {
  const bank = bankFor(current.competency)
  const next = bank.find((q) => !usedSourceIds.has(q.sourceId) && q.difficulty === current.difficulty) ?? bank.find((q) => !usedSourceIds.has(q.sourceId))
  return next ? toQuestion(current.competency, next) : null
}

/** One more unused question across the targeted competencies (for "Add question"). */
export function extraQuestion(competencies: string[], usedSourceIds: Set<string>): AiQuestion | null {
  for (const c of competencies) {
    const next = bankFor(c).find((q) => !usedSourceIds.has(q.sourceId))
    if (next) return toQuestion(c, next)
  }
  return null
}
