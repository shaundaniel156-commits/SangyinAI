import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SelectField, TextField } from '../../../../components/ui/Field'
import { useLiveData } from '../../../../context/LiveDataContext'
import { useToast } from '../../../../context/ToastContext'
import { SCHOOL } from '../../../../data/school'
import { api } from '../../../../lib/api'
import { SettingsSection } from './SettingsSection'

// Each type's name is the text settings:school.types.<value>.
const TYPES = ['primary', 'secondary', 'mixed', 'university']

/** The school's name, type and district, saved to the server: the same details as Manual feed (Staff and classes). Administrators only. */
export function SchoolSection() {
  const { t } = useTranslation('settings')
  const { live, refresh } = useLiveData()
  const { notify } = useToast()
  const [name, setName] = useState(SCHOOL.name)
  const [type, setType] = useState(SCHOOL.level)
  const [district, setDistrict] = useState(SCHOOL.location)

  const save = async () => {
    if (!live) return notify(t('offline'), { tone: 'info', description: t('school.offlineDescription') })
    if (!name.trim()) return notify(t('school.nameMissing'), { tone: 'info' })
    try {
      await api('/feed/institution', { method: 'PATCH', body: { name: name.trim(), type, district: district.trim() } })
      await refresh()
      notify(t('school.saved'), { description: t('school.savedDescription') })
    } catch (error) {
      notify(t('notSaved'), { tone: 'info', description: (error as Error).message })
    }
  }

  return (
    <SettingsSection title={t('school.title')} description={t('school.description')} saveLabel={t('school.save')} onSave={save}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label={t('school.name')} value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
        <SelectField
          label={t('school.type')}
          value={type}
          onChange={(e) => setType(e.target.value)}
          options={TYPES.map((value) => ({ value, label: t(`school.types.${value}`) }))}
          hint={t('school.typeHint')}
        />
        <TextField label={t('school.district')} value={district} onChange={(e) => setDistrict(e.target.value)} maxLength={120} placeholder={t('school.districtPlaceholder')} />
      </div>
    </SettingsSection>
  )
}
