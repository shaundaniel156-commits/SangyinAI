import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../../../../components/ui/StatusBadge'
import { useLiveData } from '../../../../context/LiveDataContext'
import { useSession } from '../../../../context/SessionContext'
import { useToast } from '../../../../context/ToastContext'
import { CURRICULUM_FRAMEWORKS, FRAMEWORK_LABEL } from '../../../../data/curriculum'
import { SCHOOL } from '../../../../data/school'
import { classesInScope } from '../../../../data/selectors'
import { api } from '../../../../lib/api'
import { cn } from '../../../../lib/cn'
import type { CurriculumFramework } from '../../../../types'
import { SettingsSection } from './SettingsSection'

/** The school's curriculum: administrators change it (saved with the school's details); teachers see it. */
export function CurriculumSection() {
  const { t } = useTranslation('settings')
  const { role } = useSession()
  const { live, refresh } = useLiveData()
  const { notify } = useToast()
  const admin = role === 'admin'
  const classes = classesInScope(role)
  const [framework, setFramework] = useState<CurriculumFramework>(SCHOOL.primaryFramework)
  // National or Cambridge for the school; a school's own curriculum is given to classes in the Manual feed.
  const options = CURRICULUM_FRAMEWORKS.filter((f) => f.id === 'uganda' || f.id === 'cambridge')

  const save = async () => {
    if (!live) return notify(t('offline'), { tone: 'info', description: t('curriculum.offlineDescription') })
    try {
      await api('/feed/institution', { method: 'PATCH', body: { framework } })
      await refresh()
      notify(t('curriculum.saved'), { description: t('curriculum.savedDescription') })
    } catch (error) {
      notify(t('notSaved'), { tone: 'info', description: (error as Error).message })
    }
  }

  return (
    <SettingsSection
      title={t('curriculum.title')}
      description={admin ? t('curriculum.descriptionAdmin') : t('curriculum.descriptionTeacher')}
      saveLabel={admin ? t('curriculum.save') : false}
      onSave={save}
    >
      <fieldset>
        <legend className="mb-3 text-sm font-medium text-ink">{t('curriculum.legend')}</legend>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {options.map((f) => (
            <label
              key={f.id}
              className={cn(
                'flex gap-3 rounded-lg border p-4 transition-colors',
                framework === f.id ? 'border-brand-500 bg-brand-soft' : 'border-line',
                admin ? 'cursor-pointer hover:bg-surface-2' : 'cursor-default',
              )}
            >
              <input
                type="radio"
                name="framework"
                value={f.id}
                checked={framework === f.id}
                disabled={!admin}
                onChange={() => setFramework(f.id)}
                className="mt-0.5 size-4 accent-brand-600"
              />
              <span>
                <span className="block text-sm font-medium text-ink">{f.name}</span>
                <span className="mt-0.5 block text-sm text-ink-3">{t(`curriculum.frameworks.${f.id}`, { defaultValue: f.description })}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6">
        <h3 className="text-sm font-medium text-ink">{admin ? t('curriculum.classes') : t('curriculum.yourClasses')}</h3>
        <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
          {classes.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-ink">{c.name}</span>
              <StatusBadge tone={c.framework === 'cambridge' ? 'accent' : 'neutral'}>{c.framework === 'institution' ? t('curriculum.ownCurriculum') : FRAMEWORK_LABEL[c.framework]}</StatusBadge>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink-3">
          {admin ? (
            <Trans t={t} i18nKey="curriculum.classNoteAdmin" components={[<Link to="/data?tab=people" className="font-medium text-brand-ink hover:underline" />]} />
          ) : (
            t('curriculum.classNoteTeacher')
          )}
        </p>
      </div>
    </SettingsSection>
  )
}
