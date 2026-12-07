import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Card, CardHeader } from '../../../components/ui/Card'
import { StatusBadge } from '../../../components/ui/StatusBadge'
import { FRAMEWORK_LABEL } from '../../../data/curriculum'
import { SCHOOL } from '../../../data/school'
import type { CurriculumFramework, SchoolClass } from '../../../types'

const FRAMEWORKS: CurriculumFramework[] = ['uganda', 'cambridge', 'institution']

/** Which curriculum framework the school and each class follows. */
export function FrameworkSummaryCard({ classes }: { classes: SchoolClass[] }) {
  const { t } = useTranslation('admin')
  return (
    <Card className="flex flex-col">
      <CardHeader
        title={t('frameworks.title')}
        description={t('frameworks.description')}
        action={
          <Link to="/admin/structure" className="text-sm font-medium text-brand-ink hover:underline">
            {t('frameworks.configure')}
          </Link>
        }
      />
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3.5 py-3">
          <span className="text-sm text-ink-2">{t('frameworks.schoolPrimary')}</span>
          <StatusBadge tone="info">{FRAMEWORK_LABEL[SCHOOL.primaryFramework]}</StatusBadge>
        </div>
        {FRAMEWORKS.map((f) => {
          const list = classes.filter((c) => c.framework === f)
          return (
            <div key={f}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-medium text-ink">{FRAMEWORK_LABEL[f]}</h3>
                <span className="tabular text-sm text-ink-3">{t('frameworks.classCount', { count: list.length })}</span>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {list.length === 0 && <li className="text-sm text-ink-3">{t('frameworks.noClasses')}</li>}
                {list.map((c) => (
                  <li key={c.id}>
                    <StatusBadge tone={f === 'cambridge' ? 'accent' : 'neutral'}>{c.name}</StatusBadge>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
