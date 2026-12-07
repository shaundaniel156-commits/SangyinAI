import i18n from '../i18n'
import type { Role, UserProfile } from '../types'

/**
 * The signed-in account, per role (SessionContext and lib/liveData.ts fill in the name, email and id after sign-in).
 * For a student, `id` becomes their student record's id.
 */
export const ROLE_USERS: Record<Role, UserProfile> = {
  teacher: { id: '', name: '', email: '', role: 'teacher', get title() { return i18n.t('common:roles.teacher') }, initials: '' },
  admin: { id: '', name: '', email: '', role: 'admin', get title() { return i18n.t('common:roles.admin') }, initials: '' },
  parent: { id: '', name: '', email: '', role: 'parent', get title() { return i18n.t('domain:roleTitle.parent') }, initials: '' },
  student: { id: '', name: '', email: '', role: 'student', get title() { return i18n.t('domain:roleTitle.student') }, initials: '' },
}

// Each label is read in the language of the screens at the moment it is shown.
export const ROLE_LABEL: Record<Role, string> = {
  get teacher() { return i18n.t('common:roles.teacher') },
  get admin() { return i18n.t('common:roles.admin') },
  get parent() { return i18n.t('common:roles.parent') },
  get student() { return i18n.t('common:roles.student') },
}

/** Landing route after sign-in for each role. */
export const ROLE_HOME: Record<Role, string> = {
  teacher: '/dashboard',
  admin: '/dashboard',
  parent: '/parent/dashboard',
  student: '/student/dashboard',
}
