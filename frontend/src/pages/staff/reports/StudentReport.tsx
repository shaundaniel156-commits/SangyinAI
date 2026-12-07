import { useTranslation } from 'react-i18next'
import { LevelBadge, StatusBadge } from '../../../components/ui/StatusBadge'
import { FRAMEWORK_LABEL } from '../../../data/curriculum'
import { getStudentAssessmentHistory } from '../../../data/assessments'
import { averageLabel } from '../../../lib/competency'
import { formatDate, formatSignedPoints } from '../../../lib/format'
import type { SchoolClass, Student } from '../../../types'
import { assessmentTypeKey } from '../assessmentTypes'
import { DocSection, DocStats, DocTable } from './ReportDocument'
import { inDateRange, type ReportFilters } from './types'

export function StudentReport({ student, cls, filters }: { student: Student; cls: SchoolClass; filters: ReportFilters }) {
  const { t } = useTranslation('staff')
  const bySubject = <T extends { subject: string }>(x: T) => filters.subject === 'all' || x.subject === filters.subject
  const competencies = student.competencies.filter(bySubject)
  const history = getStudentAssessmentHistory(student.id, cls.id).filter(
    (h) => bySubject(h.assessment) && inDateRange(h.assessment.date, filters.from, filters.to),
  )

  return (
    <>
      <p className="text-sm text-ink-2">
        <span className="font-medium text-ink">{student.name}</span> · {cls.name} · {FRAMEWORK_LABEL[student.framework]}
      </p>
      <DocStats
        items={[
          { label: t('shared.overallAverage'), value: averageLabel(student), hint: t('shared.recentAssessments') },
          { label: t('shared.changeVsLastTerm'), value: formatSignedPoints(student.trend) },
          { label: t('common:words.status'), value: student.needsSupport ? t('shared.needsSupport') : t('shared.onTrack') },
          { label: t('reports.student.resultsInPeriod'), value: history.filter((h) => h.percent !== null).length },
        ]}
      />
      <DocSection title={t('shared.currentLearningFocus')}>
        <p className="text-sm text-ink">{student.currentFocus}</p>
      </DocSection>
      <DocSection title={t('reports.competency.competencies')} description={t('reports.student.competenciesDescription')}>
        <DocTable
          caption={t('reports.student.competenciesCaption')}
          rows={competencies}
          rowKey={(c) => c.competencyId}
          columns={[
            { header: t('common:words.competency'), cell: (c) => <span className="font-medium">{c.name}</span> },
            { header: t('common:words.topic'), cell: (c) => <span className="text-ink-2">{c.topic}</span> },
            { header: t('common:words.subject'), cell: (c) => <span className="text-ink-2">{c.subject}</span> },
            { header: t('reports.student.mastery'), align: 'right', cell: (c) => `${c.score}%` },
            { header: t('shared.level'), cell: (c) => <LevelBadge level={c.level} /> },
          ]}
        />
      </DocSection>
      <DocSection title={t('shared.recentAssessments')}>
        <DocTable
          caption={t('shared.recentAssessments')}
          rows={history.slice(0, 8)}
          rowKey={(h) => h.assessment.id}
          columns={[
            { header: t('common:words.date'), cell: (h) => <span className="whitespace-nowrap">{formatDate(h.assessment.date)}</span> },
            { header: t('common:words.assessment'), cell: (h) => h.assessment.title },
            { header: t('common:words.type'), cell: (h) => <span className="text-ink-2">{t(assessmentTypeKey(h.assessment.type), { defaultValue: h.assessment.type })}</span> },
            {
              header: t('shared.result'),
              align: 'right',
              cell: (h) => (h.percent === null ? <StatusBadge>{t('reports.student.notRecorded')}</StatusBadge> : `${h.percent}%`),
            },
          ]}
        />
      </DocSection>
    </>
  )
}
