import i18n from '../i18n'

/** "Good morning / afternoon / evening" from the viewer's local time. */
export function timeOfDayGreeting(date = new Date()): string {
  const h = date.getHours()
  if (h < 12) return i18n.t('ui:greeting.morning')
  if (h < 17) return i18n.t('ui:greeting.afternoon')
  return i18n.t('ui:greeting.evening')
}
