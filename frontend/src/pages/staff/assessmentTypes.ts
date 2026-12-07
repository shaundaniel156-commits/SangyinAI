/**
 * The translation key (in the `staff` texts) for an assessment type as the server stores it, e.g. 'Teacher Observation'.
 * Use it with the stored value as the fallback: t(assessmentTypeKey(a.type), { defaultValue: a.type }).
 */
export function assessmentTypeKey(type: string): string {
  return `assessmentType.${type.replace(/\s+/g, '')}`
}
