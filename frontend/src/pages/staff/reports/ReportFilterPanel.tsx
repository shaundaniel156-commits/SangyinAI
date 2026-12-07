import { useTranslation } from 'react-i18next'
import { SelectField, TextField } from '../../../components/ui/Field'
import { subjectChoices } from '../../../lib/subjects'
import type { SchoolClass, Student } from '../../../types'
import type { ReportFilters, ReportType } from './types'

interface ReportFilterPanelProps {
  type: ReportType
  filters: ReportFilters
  onChange: (patch: Partial<ReportFilters>) => void
  classes: SchoolClass[]
  /** Students in the selected class. */
  students: Student[]
}

/** Period, class, student and subject filters; only fields relevant to the report type are shown. */
export function ReportFilterPanel({ type, filters, onChange, classes, students }: ReportFilterPanelProps) {
  const { t } = useTranslation('staff')
  const needsClass = type === 'student' || type === 'class'
  const subjects = subjectChoices(students.flatMap((s) => s.subjects))
  const classOptions = needsClass
    ? classes.map((c) => ({ value: c.id, label: c.name }))
    : [{ value: 'all', label: t('reports.filters.allClassesInScope') }, ...classes.map((c) => ({ value: c.id, label: c.name }))]

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-ink">{t('reports.filters.dateRange')}</legend>
        <div className="grid grid-cols-2 gap-2">
          <TextField label={t('reports.filters.from')} hideLabel type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => onChange({ from: e.target.value })} />
          <TextField label={t('reports.filters.to')} hideLabel type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => onChange({ to: e.target.value })} />
        </div>
        <p className="mt-1.5 text-xs text-ink-3">{t('reports.filters.dateRangeHint')}</p>
      </fieldset>
      {type !== 'subject' && (
        <SelectField
          label={t('common:words.class')}
          value={filters.classId}
          onChange={(e) => onChange({ classId: e.target.value })}
          options={classOptions}
        />
      )}
      {type === 'student' && (
        <SelectField
          label={t('common:words.student')}
          value={filters.studentId}
          onChange={(e) => onChange({ studentId: e.target.value })}
          options={students.map((s) => ({ value: s.id, label: s.name }))}
        />
      )}
      {(type === 'class' || type === 'competency' || type === 'student') && (
        <SelectField
          label={t('common:words.subject')}
          value={filters.subject}
          onChange={(e) => onChange({ subject: e.target.value as ReportFilters['subject'] })}
          options={[{ value: 'all', label: t('shared.allSubjects') }, ...subjects.map((s) => ({ value: s, label: s }))]}
        />
      )}
    </div>
  )
}
