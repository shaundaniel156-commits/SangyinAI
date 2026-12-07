/** Practice activities for the signed-in student (or a parent's child), loaded from the backend (lib/liveData.ts). */
import i18n from '../i18n'
import type { AiAssessment, PracticeActivity, PracticeConfidence, PracticeFeedback } from '../types'
import { getClass } from './classes'

export const PRACTICE_ACTIVITIES: PracticeActivity[] = []

/** A parent's children's practice, keyed by child id: everything their teacher has sent them (lib/liveData.ts). */
export const PRACTICE_BY_CHILD = new Map<string, PracticeActivity[]>()
export const childPractice = (studentId: string): PracticeActivity[] => PRACTICE_BY_CHILD.get(studentId) ?? []

/**
 * The teacher's assessments (AI Assessment Builder) a student has answered, as practice records. They are listed
 * apart from PRACTICE_ACTIVITIES ("From your teacher"), so the record views add them with this.
 */
export function teacherPracticeDone(items: AiAssessment[], attempts: Record<string, { score: number; total: number; completedOn: string; feedback?: PracticeFeedback; confidence?: PracticeConfidence } | undefined>, studentId: string): PracticeActivity[] {
  return items.flatMap((a) => {
    const attempt = attempts[a.id]
    if (a.status !== 'sent' || !a.studentIds.includes(studentId) || !attempt) return []
    // The id is the student's own copy on the server (practiceId), so the Feedback page can save how they found it.
    return [{ id: a.practiceId ?? `ai-${a.id}`, aiAssessmentId: a.id, title: a.title, focus: a.competencies.join(', '), subject: a.subject, status: 'completed' as const, questions: attempt.total, estimatedMinutes: Math.max(5, Math.round(attempt.total * 1.5)), completedOn: attempt.completedOn, score: attempt.score, ...(attempt.feedback ? { feedback: attempt.feedback } : {}), ...(attempt.confidence ? { confidence: attempt.confidence } : {}) }]
  })
}

/** Days in a row, ending today (or yesterday), with at least one practice activity completed. */
export function practiceStreakDays(activities: PracticeActivity[] = PRACTICE_ACTIVITIES): number {
  const days = new Set(activities.filter((a) => a.completedOn).map((a) => new Date(a.completedOn!).toDateString()))
  const day = new Date()
  if (!days.has(day.toDateString())) day.setDate(day.getDate() - 1)
  let streak = 0
  while (days.has(day.toDateString())) {
    streak++
    day.setDate(day.getDate() - 1)
  }
  return streak
}

/** Recently completed practice, newest first. */
export function recentAchievements(activities: PracticeActivity[] = PRACTICE_ACTIVITIES, limit = 3): { id: string; title: string; date: string }[] {
  return activities
    .filter((a) => a.status === 'completed' && a.completedOn)
    .sort((a, b) => b.completedOn!.localeCompare(a.completedOn!))
    .slice(0, limit)
    .map((a) => ({ id: a.id, title: i18n.t('domain:practice.completed', { title: a.title }), date: a.completedOn! }))
}

/** Messages from teachers: the note on each assessment sent to this student, newest first. */
export function teacherMessages(items: AiAssessment[], studentId: string): { id: string; from: string; title: string; message: string; date: string }[] {
  return items
    .filter((a) => a.status === 'sent' && a.studentIds.includes(studentId) && a.messageToStudents.trim())
    .map((a) => ({ id: a.id, from: getClass(a.classId)?.teacherName || i18n.t('domain:practice.yourTeacher'), title: a.title, message: a.messageToStudents, date: a.sentOn ?? a.createdOn }))
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** Student self-report options (difficulty and confidence). Each label is read in the language of the screens at the moment it is shown. */
export const DIFFICULTY_OPTIONS = [
  { id: 'easy', get label(): string { return i18n.t('domain:practice.difficulty.easy') } },
  { id: 'okay', get label(): string { return i18n.t('domain:practice.difficulty.okay') } },
  { id: 'difficult', get label(): string { return i18n.t('domain:practice.difficulty.difficult') } },
] as const

export const CONFIDENCE_OPTIONS = [
  { id: 'confident', get label(): string { return i18n.t('domain:practice.confidence.confident') } },
  { id: 'unsure', get label(): string { return i18n.t('domain:practice.confidence.unsure') } },
  { id: 'need_help', get label(): string { return i18n.t('domain:practice.confidence.need_help') } },
] as const

export type DifficultyChoice = (typeof DIFFICULTY_OPTIONS)[number]['id']
export type ConfidenceChoice = (typeof CONFIDENCE_OPTIONS)[number]['id']
