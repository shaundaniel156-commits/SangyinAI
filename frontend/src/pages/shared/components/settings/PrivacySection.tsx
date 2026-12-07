import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../../../context/SessionContext'
import { SettingsSection } from './SettingsSection'

// The law's official name, kept as it is in every language.
const LAW = 'Uganda Data Protection and Privacy Act, 2019'

/** How student data is handled. Consent is not recorded in Sangezi Academia yet, so there are no settings to save here. */
export function PrivacySection() {
  const { t } = useTranslation('settings')
  const { role } = useSession()
  return (
    <SettingsSection
      title={t('privacy.title')}
      description={role === 'student' ? t('privacy.descriptionStudent') : t('privacy.description', { law: LAW })}
      saveLabel={false}
    >
      <div className="flex items-start gap-3 rounded-lg bg-surface-2 p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-good" aria-hidden />
        <p className="text-sm text-ink-2">
          {role === 'student' ? t('privacy.promiseStudent') : t('privacy.promise', { law: LAW })}
        </p>
      </div>
      <p className="mt-4 text-sm text-ink-2">
        {t(role === 'student' || role === 'parent' ? `privacy.consent.${role}` : 'privacy.consent.staff')}
      </p>
    </SettingsSection>
  )
}
