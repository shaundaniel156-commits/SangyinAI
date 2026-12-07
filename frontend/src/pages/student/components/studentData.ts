import { getClass } from '../../../data/classes'
import { getFramework } from '../../../data/curriculum'
import { getGuidanceForStudent } from '../../../data/guidance'
import { PRACTICE_ACTIVITIES } from '../../../data/practice'
import { getStudent } from '../../../data/students'
import { ROLE_USERS } from '../../../data/users'
import type { PracticeActivity, PracticeStatus, Student } from '../../../types'

/**
 * The signed-in student's record. If their account isn't linked to a student record yet (or there is no data),
 * an empty record is used so the pages show empty states instead of failing.
 */
export function getCurrentStudent(): Student {
  return (
    getStudent(ROLE_USERS.student.id) ?? {
      id: ROLE_USERS.student.id,
      name: ROLE_USERS.student.name,
      initials: ROLE_USERS.student.initials,
      classId: '',
      framework: 'uganda',
      subjects: [],
      average: 0,
      trend: 0,
      needsSupport: false,
      currentFocus: '',
      competencies: [],
      guardianName: '',
    }
  )
}

export type StepState = 'completed' | 'current' | 'upcoming'

export interface LearningStep {
  title: string
  state: StepState
  activity?: PracticeActivity
}

/**
 * Guided steps for the student's current focus. Uses the teacher-approved plan
 * when there is one; otherwise the practice activities set for that focus.
 */
export function getLearningSequence(student: Student): LearningStep[] {
  const guidance = getGuidanceForStudent(student.id)
  const titles =
    guidance?.status === 'approved' && guidance.competencyGap === student.currentFocus
      ? guidance.outputs.studentSequence
      : PRACTICE_ACTIVITIES.filter((a) => a.focus === student.currentFocus).map((a) => a.title)

  let currentFound = false
  return titles.map((title) => {
    const activity = PRACTICE_ACTIVITIES.find((a) => a.title === title)
    const status: PracticeStatus = activity?.status ?? 'not_started'
    let state: StepState = 'upcoming'
    if (status === 'completed') state = 'completed'
    else if (!currentFound) {
      state = 'current'
      currentFound = true
    }
    return { title, state, activity }
  })
}

export type MilestoneState = 'reached' | 'working_on' | 'coming_up'

export interface Milestone {
  code: string
  text: string
  topic: string
  state: MilestoneState
}

/**
 * Curriculum milestones for the student's level: the learning objectives under each topic they
 * are assessed on, marked reached / working on / coming up from their mastery level.
 */
export function getCurriculumMilestones(student: Student): Milestone[] {
  const cls = getClass(student.classId)
  const level = cls && getFramework(cls.framework).levels.find((l) => l.name === cls.level)
  if (!level) return []
  return level.subjects.flatMap((subject) =>
    subject.topics.flatMap((topic) => {
      const score = student.competencies.find((c) => c.name === topic.name)
      if (!score) return []
      const objectives = topic.competencies.flatMap((c) => c.objectives)
      return objectives.map((o, i) => {
        const state: MilestoneState =
          score.level === 'strength' ? 'reached' : score.level === 'developing' ? (i === 0 ? 'reached' : 'working_on') : i === 0 ? 'working_on' : 'coming_up'
        return { code: o.code, text: o.text, topic: topic.name, state }
      })
    }),
  )
}

/** Translation keys (student namespace) for the practice states; translated where they are shown. */
export const PRACTICE_STATUS_LABEL: Record<PracticeStatus, string> = {
  in_progress: 'status.in_progress',
  not_started: 'status.not_started',
  completed: 'status.completed',
}
