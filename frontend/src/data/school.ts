import i18n from '../i18n'
import type { CurriculumFramework } from '../types'

const SCHOOL_TYPES = ['primary', 'secondary', 'university', 'mixed']

/** The signed-in person's school, loaded from the backend after sign-in (lib/liveData.ts fills it in place). */
export const SCHOOL = {
  name: '',
  /** The kind of school in words ("Primary school"), from its level, in the language of the screens. */
  get type(): string {
    return SCHOOL_TYPES.includes(SCHOOL.level) ? i18n.t(`ui:schoolType.${SCHOOL.level}`) : SCHOOL.level
  },
  /** primary, secondary, university or mixed: with primaryFramework, decides the class names offered (lib/classLevels.ts). */
  level: '',
  location: '',
  primaryFramework: 'uganda' as CurriculumFramework,
  academicYear: String(new Date().getFullYear()),
  currentTerm: '',
  termOptions: [] as string[],
  contactEmail: '',
}

/** The school's name, or a neutral label before it has loaded. */
export function schoolName(): string {
  return SCHOOL.name || i18n.t('domain:school.yourSchool')
}
