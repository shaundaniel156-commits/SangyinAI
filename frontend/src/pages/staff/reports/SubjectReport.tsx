import { useTranslation } from 'react-i18next'
import { BarList } from '../../../components/charts/BarList'
import { toneForScore } from '../../../components/ui/ProgressBar'
import { classAverageLabel, classHasResults } from '../../../data/classes'
import { FRAMEWORK_LABEL } from '../../../data/curriculum'
import { SUBJECT_AVERAGES } from '../../../data/performance'
import { NO_RESULTS } from '../../../lib/competency'
import { formatSignedPoints } from '../../../lib/format'
import type { Assessment, SchoolClass } from '../../../types'
import { DocSection, DocStats, DocTable } from './ReportDocument'
import { inDateRange, type ReportFilters } from './types'

interface SubjectReportProps {
  classes: SchoolClass[]
  assessments: Assessment[]
  filters: ReportFilters
}

export function SubjectPerformanceReport({ classes, assessments, filters }: SubjectReportProps) {
  const { t } = useTranslation('staff')
  const recorded = assessments.filter((a) => a.average !== undefined && inDateRange(a.date, filters.from, filters.to))
  const bySubject = SUBJECT_AVERAGES.map(({ subject, value }) => {
    const items = recorded.filter((a) => a.subject === subject)
    const mean = items.length ? Math.round(items.reduce((s, a) => s + (a.average ?? 0), 0) / items.length) : null
    return { subject, schoolAverage: value, count: items.length, mean }
  })
  const best = [...SUBJECT_AVERAGES].sort((a, b) => b.value - a.value)[0]
  const lowest = [...SUBJECT_AVERAGES].sort((a, b) => a.value - b.value)[0]
  // Classes with no results yet have no average, so they are left out.
  const assessed = classes.filter((c) => classHasResults(c.id))
  const pupils = assessed.reduce((n, c) => n + c.studentCount, 0)
  const meanClass = Math.round(assessed.reduce((s, c) => s + c.average * c.studentCount, 0) / Math.max(pupils, 1))

  return (
    <>
      <DocStats
        items={[
          { label: t('reports.subject.classesInReport'), value: classes.length },
          { label: t('reports.subject.averageAcrossClasses'), value: assessed.length ? `${meanClass}%` : NO_RESULTS, hint: t('reports.subject.weighted') },
          { label: t('reports.subject.highestSubject'), value: best ? `${best.value}%` : '—', hint: best?.subject },
          { label: t('reports.subject.lowestSubject'), value: lowest ? `${lowest.value}%` : '—', hint: lowest?.subject },
        ]}
      />
      <DocSection title={t('reports.subject.subjectAverages')} description={t('reports.subject.subjectAveragesDescription')}>
        <BarList items={SUBJECT_AVERAGES.map((s) => ({ id: s.subject, label: s.subject, value: s.value, tone: toneForScore(s.value) }))} />
      </DocSection>
      <DocSection title={t('reports.subject.recordedBySubject')} description={t('reports.subject.recordedBySubjectDescription')}>
        <DocTable
          caption={t('reports.subject.recordedBySubject')}
          rows={bySubject}
          rowKey={(r) => r.subject}
          columns={[
            { header: t('common:words.subject'), cell: (r) => <span className="font-medium">{r.subject}</span> },
            { header: t('reports.subject.schoolAverage'), align: 'right', cell: (r) => `${r.schoolAverage}%` },
            { header: t('reports.subject.assessmentsRecorded'), align: 'right', cell: (r) => r.count },
            { header: t('reports.subject.meanAssessmentAverage'), align: 'right', cell: (r) => (r.mean === null ? '—' : `${r.mean}%`) },
          ]}
        />
      </DocSection>
      <DocSection title={t('reports.subject.classAverages')}>
        <DocTable
          caption={t('reports.subject.classAverages')}
          rows={[...classes].sort((a, b) => b.average - a.average)}
          rowKey={(c) => c.id}
          columns={[
            { header: t('common:words.class'), cell: (c) => <span className="font-medium">{c.name}</span> },
            { header: t('reports.subject.framework'), cell: (c) => <span className="text-ink-2">{FRAMEWORK_LABEL[c.framework]}</span> },
            { header: t('common:words.students'), align: 'right', cell: (c) => c.studentCount },
            { header: t('common:words.average'), align: 'right', cell: (c) => classAverageLabel(c) },
            { header: t('shared.change'), align: 'right', cell: (c) => formatSignedPoints(c.trend) },
          ]}
        />
      </DocSection>
    </>
  )
}
