import { useTranslation } from 'react-i18next'
import { Card, CardHeader } from '../../../components/ui/Card'
import { SCHOOL, schoolName } from '../../../data/school'

/** Read-only summary of the school's details. */
export function SchoolInfoCard({ classCount, studentCount }: { classCount: number; studentCount: number }) {
  const { t } = useTranslation('admin')
  const rows: [string, string][] = [
    [t('schoolInfo.schoolName'), schoolName()],
    [t('common:words.type'), SCHOOL.type],
    [t('schoolInfo.location'), SCHOOL.location],
    [t('schoolInfo.academicYear'), SCHOOL.academicYear],
    [t('schoolInfo.classesStudents'), `${classCount} / ${studentCount}`],
  ]
  return (
    <Card>
      <CardHeader title={t('schoolInfo.title')} description={t('schoolInfo.description')} />
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-3">{label}</dt>
            <dd className="mt-1 truncate text-sm text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
