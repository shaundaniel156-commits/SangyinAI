/** AI guidance plans, loaded from the backend after sign-in (lib/liveData.ts fills the list in place). */
import i18n from '../i18n'
import type { GuidancePlan, GuidanceStatus } from '../types'

export const GUIDANCE_PLANS: GuidancePlan[] = []

export function getGuidance(id: string): GuidancePlan | undefined {
  return GUIDANCE_PLANS.find((g) => g.id === id)
}

export function getGuidanceForStudent(studentId: string): GuidancePlan | undefined {
  return GUIDANCE_PLANS.find((g) => g.studentId === studentId)
}

// Each label is read in the language of the screens at the moment it is shown.
export const GUIDANCE_STATUS_LABEL: Record<GuidanceStatus, string> = {
  get pending_review() { return i18n.t('domain:guidanceStatus.pending_review') },
  get approved() { return i18n.t('domain:guidanceStatus.approved') },
  get revision_requested() { return i18n.t('domain:guidanceStatus.revision_requested') },
  get overridden() { return i18n.t('domain:guidanceStatus.overridden') },
}
