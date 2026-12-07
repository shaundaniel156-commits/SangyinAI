import { Laptop } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveData } from '../../../../context/LiveDataContext'
import { useToast } from '../../../../context/ToastContext'
import { api } from '../../../../lib/api'
import { DemoNotice } from '../../../../components/ui/DemoNotice'
import { PasswordField } from '../../../../components/ui/Field'
import { Card, CardHeader } from '../../../../components/ui/Card'
import { StatusBadge } from '../../../../components/ui/StatusBadge'
import { SettingsSection } from './SettingsSection'


export function SecuritySection() {
  const { t } = useTranslation('settings')
  const { live } = useLiveData()
  const { notify } = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')

  // Signed in through the backend: changes the password for real (e.g. replacing a one-time password).
  const changePassword = async () => {
    if (!live) return notify(t('offline'), { tone: 'info', description: t('security.offlineDescription') })
    if (next.length < 8) return notify(t('security.tooShort'), { tone: 'info', description: t('security.minLength') })
    if (next !== confirm) return notify(t('security.mismatch'), { tone: 'info', description: t('security.mismatchDescription') })
    try {
      await api('/auth/change-password', { body: { currentPassword: current, newPassword: next } })
      setCurrent('')
      setNext('')
      setConfirm('')
      notify(t('security.updated'), { description: t('security.updatedDescription') })
    } catch (error) {
      notify(t('security.notChanged'), { tone: 'info', description: (error as Error).message })
    }
  }

  return (
    <div className="space-y-6">
      <SettingsSection title={t('security.title')} description={t('security.minLength')} saveLabel={t('security.update')} onSave={changePassword}>
        <div className="grid max-w-md grid-cols-1 gap-4">
          <PasswordField label={t('security.current')} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          <PasswordField label={t('security.new')} autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required />
          <PasswordField label={t('security.confirm')} autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </div>
        {!live && <DemoNotice className="mt-4">{t('security.offlineNotice')}</DemoNotice>}
      </SettingsSection>

      <Card>
        <CardHeader title={t('security.devicesTitle')} description={t('security.devicesDescription')} />
        <ul className="divide-y divide-line">
          <li className="flex items-center gap-3 px-5 py-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-3 text-ink-2">
              <Laptop className="size-[18px]" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">{t('security.thisBrowser')}</p>
              <p className="text-sm text-ink-3">{t('security.activeNow')}</p>
            </div>
            <StatusBadge tone="good">{t('security.currentDevice')}</StatusBadge>
          </li>
        </ul>
      </Card>
    </div>
  )
}
