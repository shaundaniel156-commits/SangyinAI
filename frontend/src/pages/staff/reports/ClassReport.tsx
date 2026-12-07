import { useTranslation } from 'react-i18next'
import { BarList } from '../../../components/charts/BarList'
import { LineChart, chartRange } from '../../../components/charts/LineChart'
import { toneForScore } from '../../../components/ui/ProgressBar'
import { getAssessmentsByClass } from '../../../data/assessments'
import { classAverageLabel, getClassCompetencyAverages } from '../../../data/classes'
import { FRAMEWORK_LABEL } from '../../../data/curriculum'
import { getClassTrend } from '../../../data/performance'
import { getStudentsByClass } from '../../../data/students'
import { LEVEL_LABEL, averageLabel, levelFromScore } from '../../../lib/competency'
import { formatDate, formatSignedPoints } from '../../../lib/format'
import type { SchoolClass } from '../../../types'
import { assessmentTypeKey } from '../assessmentTypes'
import { DocSection, DocStats, DocTable } from './ReportDocument'
import { inDateRange, type ReportFilters } from './types'

export function ClassReport({ cls, filters }: { cls: SchoolClass; filters: ReportFilters }) {
  const { t } = useTranslation('staff')
  const bySubject = (subject: string) => filters.subject === 'all' || subject === filters.subject
  const students = getStudentsByClass(cls.id)
  const needing = students.filter((s) => s.needsSupport).sort((a, b) => a.average - b.average)
  const trend = getClassTrend(cls.id)
  const competencies = getClassCompetencyAverages(cls.id).filter((c) => bySubject(c.subject))
  const gaps = cls.commonGaps.filter((g) => bySubject(g.subject))
  const assessments = getAssessmentsByClass(cls.id)
    .filter((a) => bySubject(a.subject) && inDateRange(a.date, filters.from, filters.to))
    .sort((a, b) => b.date.localeCompare(a.date))

  return (
    <>
      <p className="text-sm text-ink-2">
        <span className="font-medium text-ink">{cls.name}</span> · {cls.level} · {FRAMEWORK_LABEL[cls.framework]}
      </p>
      <DocStats
        items={[
          { label: t('common:words.students'), value: students.length },
          { label: t('shared.classAverage'), value: classAverageLabel(cls) },
          { label: t('shared.changeVsLastTerm'), value: formatSignedPoints(cls.trend) },
          { label: t('shared.needingSupport'), value: needing.length },
        ]}
      />
      <DocSection title={t('reports.class.trendTitle')} description={t('reports.class.trendDescription')}>
        <LineChart ariaLabel={t('shared.averageTrendOf', { name: cls.name })} series={[{ name: t('shared.classAverage'), points: trend, color: 'var(--color-series-1)' }]} {...chartRange([{ points: trend }])} height={200} />
      </DocSection>
      <DocSection title={t('reports.class.competencyAverages')} description={t('reports.class.competencyAveragesDescription')}>
        {competencies.length ? (
          <BarList
            items={competencies.map((c) => ({
              id: c.id,
              label: c.name,
              meta: `${c.subject} · ${LEVEL_LABEL[levelFromScore(c.average)]}`,
              value: c.average,
              tone: toneForScore(c.average),
            }))}
          />
        ) : (
          <p className="text-sm text-ink-3">{t('reports.class.noCompetencies')}</p>
        )}
      </DocSection>
      <DocSection title={t('shared.commonCompetencyGaps')}>
        <DocTable
          caption={t('shared.commonCompetencyGaps')}
          rows={gaps}
          rowKey={(g) => g.competency}
          columns={[
            { header: t('common:words.competency'), cell: (g) => <span className="font-medium">{g.competency}</span> },
            { header: t('common:words.subject'), cell: (g) => <span className="text-ink-2">{g.subject}</span> },
            { header: t('shared.studentsNeedingSupport'), align: 'right', cell: (g) => g.studentsAffected },
          ]}
        />
      </DocSection>
      <DocSection title={t('shared.studentsNeedingSupport')} description={t('reports.class.needingOfTotal', { needing: needing.length, total: students.length })}>
        <DocTable
          caption={t('shared.studentsNeedingSupport')}
          rows={needing}
          rowKey={(s) => s.id}
          columns={[
            { header: t('common:words.student'), cell: (s) => <span className="font-medium">{s.name}</span> },
            { header: t('shared.currentFocus'), cell: (s) => <span className="text-ink-2">{s.currentFocus}</span> },
            { header: t('common:words.average'), align: 'right', cell: (s) => averageLabel(s) },
          ]}
        />
      </DocSection>
      <DocSection title={t('reports.class.assessmentsInPeriod')}>
        <DocTable
          caption={t('reports.class.assessmentsInPeriod')}
          rows={assessments}
          rowKey={(a) => a.id}
          columns={[
            { header: t('common:words.date'), cell: (a) => <span className="whitespace-nowrap">{formatDate(a.date)}</span> },
            { header: t('common:words.assessment'), cell: (a) => a.title },
            { header: t('common:words.type'), cell: (a) => <span className="text-ink-2">{t(assessmentTypeKey(a.type), { defaultValue: a.type })}</span> },
            { header: t('shared.classAverage'), align: 'right', cell: (a) => (a.average !== undefined ? `${a.average}%` : '—') },
          ]}
        />
      </DocSection>
    </>
  )
}
