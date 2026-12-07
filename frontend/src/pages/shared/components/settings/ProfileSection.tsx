import { useTranslation } from 'react-i18next'
import { Avatar } from '../../../../components/ui/Avatar'
import { TextField } from '../../../../components/ui/Field'
import { useSession } from '../../../../context/SessionContext'
import { SettingsSection } from './SettingsSection'

/** Your name and email as the school recorded them. Nobody can change their own yet, so there is nothing to save here. */
export function ProfileSection() {
  const { t } = useTranslation('settings')
  const { user, role } = useSession()
  const student = role === 'student'
  return (
    <SettingsSection title={t('profile.title')} description={student ? t('profile.descriptionStudent') : t('profile.description')} saveLabel={false}>
      <div className="mb-5 flex items-center gap-4">
        <Avatar initials={user.initials} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{user.name}</p>
          <p className="text-sm text-ink-3">
            {t(`roles.${role}`, { ns: 'common' })} · {user.title}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label={t('profile.fullName')} value={user.name} disabled />
        <TextField label={t('profile.emailAddress')} type="email" value={user.email} disabled />
      </div>
      <p className="mt-3 text-sm text-ink-3">{t(role === 'student' || role === 'parent' ? `profile.cannotChange.${role}` : 'profile.cannotChange.staff')}</p>
    </SettingsSection>
  )
}
