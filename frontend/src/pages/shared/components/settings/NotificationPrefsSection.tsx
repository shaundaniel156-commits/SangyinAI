import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DemoNotice } from '../../../../components/ui/DemoNotice'
import { Toggle } from '../../../../components/ui/Field'
import { StatusBadge } from '../../../../components/ui/StatusBadge'
import { useLiveData } from '../../../../context/LiveDataContext'
import { useSession } from '../../../../context/SessionContext'
import { useToast } from '../../../../context/ToastContext'
import { api } from '../../../../lib/api'
import type { Role } from '../../../../types'
import { SettingsSection } from './SettingsSection'

interface Delivery {
  emailNotifications: boolean
  smsNotifications: boolean
  phone: string | null
}

/** In-app notification types per role (kinds from the product spec). Their texts are settings:notifications.inApp.<role>.<id>. */
const IN_APP: Record<Role, string[]> = {
  teacher: ['results', 'guidance', 'attention', 'parents', 'practice'],
  admin: ['results', 'system'],
  parent: ['results', 'focus', 'practice'],
  student: ['practice', 'feedback'],
}

/** The ways a parent can be reached. Their texts are settings:notifications.channels.<id>. */
const CHANNELS: { id: string; note?: boolean }[] = [{ id: 'app' }, { id: 'ussd', note: true }, { id: 'print' }]

export function NotificationPrefsSection() {
  const { t } = useTranslation('settings')
  const { role } = useSession()
  const prefs = IN_APP[role]
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => Object.fromEntries(prefs.map((id) => [id, true])))
  const [channels, setChannels] = useState<Record<string, boolean>>({ app: true, ussd: false, print: true })
  const simple = role === 'parent' || role === 'student'
  const { live } = useLiveData()
  const { notify } = useToast()
  // Email and SMS copies are real when signed in through the server (stored on your account).
  const [delivery, setDelivery] = useState<Delivery | null>(null)
  useEffect(() => {
    if (!live) return
    api<Delivery>('/auth/preferences').then(setDelivery).catch(() => setDelivery(null))
  }, [live])

  const save = async () => {
    if (!delivery) return notify(t('notifications.saved'), { description: t('notifications.savedPreview') })
    try {
      setDelivery(await api<Delivery>('/auth/preferences', { method: 'PATCH', body: { emailNotifications: delivery.emailNotifications, smsNotifications: delivery.smsNotifications } }))
      notify(t('notifications.saved'), { description: t('notifications.savedDescription') })
    } catch (error) {
      notify(t('notifications.notSaved'), { tone: 'info', description: (error as Error).message })
    }
  }

  return (
    <SettingsSection
      title={t('notifications.title')}
      description={simple ? t('notifications.descriptionSimple') : t('notifications.description')}
      saveLabel={t('notifications.save')}
      onSave={save}
    >
      <fieldset>
        <legend className="text-sm font-semibold text-ink">{t('notifications.inAppLegend')}</legend>
        <div className="divide-y divide-line">
          {prefs.map((id) => (
            <Toggle
              key={id}
              label={t(`notifications.inApp.${role}.${id}.label`)}
              description={t(`notifications.inApp.${role}.${id}.description`)}
              checked={enabled[id] ?? false}
              onChange={(v) => setEnabled((s) => ({ ...s, [id]: v }))}
            />
          ))}
        </div>
      </fieldset>

      {delivery && (
        <fieldset className="mt-6 border-t border-line pt-5">
          <legend className="text-sm font-semibold text-ink">{t('notifications.deliveryLegend')}</legend>
          <p className="mt-0.5 text-sm text-ink-3">{t('notifications.deliveryDescription')}</p>
          <div className="divide-y divide-line">
            <Toggle
              label={t('notifications.email')}
              description={t('notifications.emailDescription')}
              checked={delivery.emailNotifications}
              onChange={(v) => setDelivery((d) => d && { ...d, emailNotifications: v })}
            />
            <Toggle
              label={t('notifications.sms')}
              description={delivery.phone ? t('notifications.smsTo', { phone: delivery.phone }) : t('notifications.smsNoPhone')}
              checked={delivery.smsNotifications}
              onChange={(v) => setDelivery((d) => d && { ...d, smsNotifications: v })}
            />
          </div>
        </fieldset>
      )}

      {role === 'parent' && (
        <fieldset className="mt-6 border-t border-line pt-5">
          <legend className="text-sm font-semibold text-ink">{t('notifications.channelsLegend')}</legend>
          <p className="mt-0.5 text-sm text-ink-3">{t('notifications.channelsDescription')}</p>
          <div className="divide-y divide-line">
            {CHANNELS.map((c) => (
              <div key={c.id}>
                <Toggle
                  label={t(`notifications.channels.${c.id}.label`)}
                  description={t(`notifications.channels.${c.id}.description`)}
                  checked={channels[c.id] ?? false}
                  onChange={(v) => setChannels((s) => ({ ...s, [c.id]: v }))}
                />
                {c.note && (
                  <div className="-mt-1 pb-3">
                    <StatusBadge tone="warn">{t('notifications.notConnected')}</StatusBadge>
                  </div>
                )}
              </div>
            ))}
          </div>
          <DemoNotice className="mt-3">{t('notifications.channelsNotice')}</DemoNotice>
        </fieldset>
      )}
    </SettingsSection>
  )
}
