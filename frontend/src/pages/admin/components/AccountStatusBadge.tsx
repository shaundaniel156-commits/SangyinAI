import { CheckCircle2, CircleSlash, MailQuestion } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { StatusBadge } from '../../../components/ui/StatusBadge'
import type { AccountStatus } from '../../../data/adminUsers'

// `label` holds a translation key (admin namespace); it is translated where it is drawn.
const STATUS = {
  active: { tone: 'good', icon: CheckCircle2, label: 'accountStatus.active' },
  invited: { tone: 'info', icon: MailQuestion, label: 'accountStatus.invited' },
  inactive: { tone: 'neutral', icon: CircleSlash, label: 'accountStatus.inactive' },
} as const

/** The translation key of each status's name, for filters. */
export const ACCOUNT_STATUS_KEY: Record<AccountStatus, string> = {
  active: STATUS.active.label,
  invited: STATUS.invited.label,
  inactive: STATUS.inactive.label,
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const { t } = useTranslation('admin')
  const s = STATUS[status]
  return (
    <StatusBadge tone={s.tone} icon={s.icon}>
      {t(s.label)}
    </StatusBadge>
  )
}
