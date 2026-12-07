import { useTranslation } from 'react-i18next'
import { LevelBadge } from '../../../components/ui/StatusBadge'
import { getClassCompetencyAverages } from '../../../data/classes'
import { COMPETENCIES, getStudentsByClass } from '../../../data/students'
import { levelFromScore } from '../../../lib/competency'
import type { SchoolClass } from '../../../types'
import { DocSection, DocStats, DocTable, type DocColumn } from './ReportDocument'
import type { ReportFilters } from './types'

interface Row {
  id: string
  name: string
  subject: string
  // A class with no results in the competency has no entry.
  perClass: Record<string, number>
  overall: number
  needing: number
}

export function CompetencyReport({ classes, filters }: { classes: SchoolClass[]; filters: ReportFilters }) {
  const { t } = useTranslation('staff')
  const averages = new Map(classes.map((c) => [c.id, getClassCompetencyAverages(c.id)]))
  const students = classes.flatMap((c) => getStudentsByClass(c.id))
  const pupils = classes.reduce((n, c) => n + c.studentCount, 0)

  const rows: Row[] = COMPETENCIES.filter((c) => filters.subject === 'all' || c.subject === filters.subject).flatMap((comp) => {
    const perClass: Record<string, number> = {}
    for (const c of classes) {
      const avg = averages.get(c.id)?.find((a) => a.id === comp.id)?.average
      if (avg !== undefined) perClass[c.id] = avg
    }
    // Over the learners who have a result in it; a competency with none in these classes is left out.
    const scores = students.flatMap((s) => s.competencies.find((sc) => sc.competencyId === comp.id)?.score ?? [])
    if (!scores.length) return []
    return {
      id: comp.id,
      name: comp.name,
      subject: comp.subject,
      perClass,
      overall: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      needing: students.filter((s) => s.competencies.some((sc) => sc.competencyId === comp.id && sc.level === 'needs_support')).length,
    }
  })

  const count = (level: ReturnType<typeof levelFromScore>) => rows.filter((r) => levelFromScore(r.overall) === level).length

  const columns: DocColumn<Row>[] = [
    {
      header: t('common:words.competency'),
      cell: (r) => (
        <>
          <span className="font-medium">{r.name}</span>
          <span className="block text-xs text-ink-3">{r.subject}</span>
        </>
      ),
    },
    ...(classes.length > 1
      ? classes.map((c) => ({ header: c.name, align: 'right' as const, cell: (r: Row) => (r.perClass[c.id] === undefined ? '—' : `${r.perClass[c.id]}%`) }))
      : []),
    { header: classes.length > 1 ? t('reports.competency.overall') : t('common:words.average'), align: 'right', cell: (r) => <span className="font-medium">{r.overall}%</span> },
    { header: t('shared.level'), cell: (r) => <LevelBadge level={levelFromScore(r.overall)} /> },
    { header: t('shared.needingSupport'), align: 'right', cell: (r) => r.needing },
  ]

  return (
    <>
      <p className="text-sm text-ink-2">
        {classes.length === 1 ? classes[0]!.name : t('reports.competency.classCount', { count: classes.length })} · {t('shared.studentCount', { count: pupils })} ·{' '}
        {filters.subject === 'all' ? t('shared.allSubjects') : filters.subject}
      </p>
      <DocStats
        items={[
          { label: t('reports.competency.competencies'), value: rows.length },
          { label: t('shared.strength'), value: count('strength') },
          { label: t('shared.developing'), value: count('developing') },
          { label: t('shared.needsSupport'), value: count('needs_support') },
        ]}
      />
      <DocSection
        title={t('reports.competency.acrossClassesTitle')}
        description={t('reports.competency.acrossClassesDescription')}
      >
        <DocTable caption={t('reports.competency.acrossClassesTitle')} rows={rows} rowKey={(r) => r.id} columns={columns} />
      </DocSection>
    </>
  )
}
