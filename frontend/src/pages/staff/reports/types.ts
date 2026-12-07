import type { Subject } from '../../../types'

export type ReportType = 'student' | 'class' | 'subject' | 'competency'

export interface ReportFilters {
  /** Optional ISO dates (yyyy-mm-dd) limiting which assessments are listed. */
  from: string
  to: string
  classId: string
  studentId: string
  subject: Subject | 'all'
}

/** The translation key (in the `staff` texts) of each report's title. */
export const REPORT_TITLE_KEYS: Record<ReportType, string> = {
  student: 'reports.titles.student',
  class: 'reports.titles.class',
  subject: 'reports.titles.subject',
  competency: 'reports.titles.competency',
}

/** True when an ISO date falls within the optional from/to range (inclusive). */
export function inDateRange(date: string, from: string, to: string): boolean {
  return (!from || date >= from) && (!to || date <= to)
}
