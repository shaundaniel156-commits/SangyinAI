import { getClass } from '../../../data/classes'
import { getGuidanceForStudent } from '../../../data/guidance'
import i18n from '../../../i18n'
import { hasResults, levelFromScore } from '../../../lib/competency'
import type { CompetencyScore, Student } from '../../../types'

export interface HomeTip {
  id: string
  title: string
  tip: string
  minutes: number
}

/**
 * Plain-language summary of a child for the parent portal. Home-support tips come only from
 * guidance plans a teacher has approved.
 */
export function getChildSummary(child: Student) {
  const sorted = [...child.competencies].sort((a, b) => b.score - a.score)
  const strengths = sorted.filter((c) => c.level === 'strength').slice(0, 3)
  const needsPractice: CompetencyScore[] = [...sorted].reverse().filter((c) => c.level !== 'strength').slice(0, 3)
  const guidance = getGuidanceForStudent(child.id)
  const approvedNote = guidance?.status === 'approved' ? guidance.outputs.parentNote : null

  const tips: HomeTip[] = []
  if (approvedNote) tips.push({ id: `gd-${child.id}`, title: i18n.t('parent:summary.practiseTogether', { topic: child.currentFocus.toLowerCase() }), tip: approvedNote, minutes: 10 })

  return {
    className: getClass(child.classId)?.name ?? i18n.t('parent:summary.classNotSet'),
    // null: nothing has been assessed yet, so there is no level to show (not "needs more practice").
    overallLevel: hasResults(child) ? levelFromScore(child.average) : null,
    // '' when there are no results: there is no term to compare with.
    progressWords: hasResults(child) ? trendWords(child.trend) : '',
    focus: child.currentFocus,
    strengths,
    needsPractice,
    tips,
  }
}

function trendWords(trend: number): string {
  if (trend > 0) return i18n.t('parent:summary.improving')
  if (trend < 0) return i18n.t('parent:summary.lower')
  return i18n.t('parent:summary.steady')
}
