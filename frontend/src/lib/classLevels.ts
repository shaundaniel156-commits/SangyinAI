import { CLASSES } from '../data/classes'
import { SCHOOL } from '../data/school'
import i18n from '../i18n'

// The standard class names for a school's level and curriculum, offered when assigning a teacher to a class.
// Keep in step with backend/src/feed/classLevels.ts.

const range = (prefix: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${prefix} ${from + i}`)

const LEVELS = {
  uganda: { primary: range('Primary', 1, 7), secondary: range('Senior', 1, 6) },
  cambridge: { primary: range('Grade', 1, 6), secondary: range('Grade', 7, 12) },
}

export function classLevels(type: string, framework: string): string[] {
  const set = framework === 'cambridge' ? LEVELS.cambridge : LEVELS.uganda
  if (type === 'primary') return set.primary
  if (type === 'secondary') return set.secondary
  if (type === 'mixed') return [...set.primary, ...set.secondary]
  return []
}

/** Class names to choose from: the school's standard classes (made on first use), then any other classes it has. */
export function classChoices(): string[] {
  const levels = classLevels(SCHOOL.level, SCHOOL.primaryFramework)
  return [...levels, ...CLASSES.map((c) => c.name).filter((n) => !levels.some((l) => l.toLowerCase() === n.toLowerCase()))]
}

/** The school level and curriculum chosen on the "Your school" step before signing in. */
export interface SchoolSetup {
  type: 'primary' | 'secondary'
  framework: 'uganda' | 'cambridge'
}

// Each label is read in the language of the screens at the moment it is shown.
export const SCHOOL_TYPE_LABEL: Record<SchoolSetup['type'], string> = {
  get primary() { return i18n.t('ui:schoolType.primary') },
  get secondary() { return i18n.t('ui:schoolType.secondary') },
}
export const CURRICULUM_LABEL: Record<SchoolSetup['framework'], string> = {
  get uganda() { return i18n.t('ui:curriculumChoice.uganda') },
  get cambridge() { return i18n.t('ui:curriculumChoice.cambridge') },
}
