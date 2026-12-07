import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import type { UserAccount } from '../../../data/adminUsers'
import { ROLE_LABEL } from '../../../data/users'
import { useLiveData } from '../../../context/LiveDataContext'
import { useToast } from '../../../context/ToastContext'
import { api, ApiError } from '../../../lib/api'

/** What deleting each kind of account keeps, so the administrator knows before confirming (translation keys). */
const KEPT: Record<UserAccount['role'], string> = {
  teacher: 'deleteUser.kept.teacher',
  admin: 'deleteUser.kept.admin',
  parent: 'deleteUser.kept.parent',
  student: 'deleteUser.kept.student',
}

/** Confirms and deletes one account. Open it by passing the account; null keeps it closed. */
export function DeleteUserModal({ user, onClose }: { user: UserAccount | null; onClose: () => void }) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const { refresh } = useLiveData()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const close = () => {
    setError('')
    onClose()
  }

  const remove = async () => {
    if (!user) return
    setBusy(true)
    setError('')
    try {
      await api(`/feed/users/${encodeURIComponent(user.id)}`, { method: 'DELETE' })
      await refresh()
      notify(t('deleteUser.deleted', { name: user.name }))
      close()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common:errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={user !== null}
      onClose={close}
      title={t('deleteUser.title')}
      description={t('deleteUser.description')}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="danger" onClick={remove} disabled={busy} icon={<Trash2 className="size-4" aria-hidden />}>
            {busy ? t('deleteUser.deleting') : t('deleteUser.confirm')}
          </Button>
        </>
      }
    >
      {user && (
        <div className="space-y-3 text-sm text-ink-2">
          <p>
            <Trans
              t={t}
              i18nKey="deleteUser.body"
              values={{ name: user.name, role: ROLE_LABEL[user.role], email: user.email }}
              components={[<strong key="0" className="text-ink" />]}
            />
          </p>
          <p>{t(KEPT[user.role])}</p>
          {error && <p className="text-bad-ink" role="alert">{error}</p>}
        </div>
      )}
    </Modal>
  )
}
