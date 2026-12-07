/**
 * Curriculum frameworks. The levels, subjects, topics and competencies are loaded from the backend after sign-in
 * (lib/liveData.ts replaces this list): Sangezi Academia's own-words outline and whatever the school adds in the Manual feed.
 */
import i18n from '../i18n'
import { onLanguage } from '../lib/onLanguage'
import type { CurriculumFramework, CurriculumFrameworkData } from '../types'

// A plain text that pages read as they draw: it is rewritten here whenever the language of the screens changes.
export let CURRICULUM_DISCLAIMER: string =
  'Curriculum entries are Sangezi Academia’s own-words outline plus what your school has added — check them against the official NCDC or Cambridge documents.'
onLanguage(() => {
  CURRICULUM_DISCLAIMER = i18n.t('domain:framework.disclaimer')
})

export const CURRICULUM_FRAMEWORKS: CurriculumFrameworkData[] = [
  {
    id: 'uganda',
    name: 'Uganda National Curriculum',
    shortName: 'NCDC',
    get description() { return i18n.t('domain:framework.ugandaDescription') },
    levels: [],
  },
  {
    id: 'cambridge',
    name: 'Cambridge International Curriculum',
    shortName: 'Cambridge',
    get description() { return i18n.t('domain:framework.cambridgeDescription') },
    levels: [],
  },
]

export function getFramework(id: CurriculumFramework): CurriculumFrameworkData {
  // The institution's own curriculum only exists once it has been added (Manual feed); offline it is empty.
  return CURRICULUM_FRAMEWORKS.find((f) => f.id === id) ?? { id, name: FRAMEWORK_LABEL[id], shortName: i18n.t('domain:framework.ownShort'), description: i18n.t('domain:framework.ownDescription'), levels: [] }
}

// Each label is read in the language of the screens at the moment it is shown.
export const FRAMEWORK_LABEL: Record<CurriculumFramework, string> = {
  get uganda() { return i18n.t('domain:framework.uganda') },
  get cambridge() { return i18n.t('domain:framework.cambridge') },
  get institution() { return i18n.t('domain:framework.institution') },
}
