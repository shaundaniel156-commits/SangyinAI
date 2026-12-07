import { KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../components/ui/Button'
import { PasswordField } from '../../../components/ui/Field'
import { Modal } from '../../../components/ui/Modal'
import type { UserAccount } from '../../../data/adminUsers'
import { useToast } from '../../../context/ToastContext'
import { api, ApiError } from '../../../lib/api'

/** Lets the administrator give an account a new password. Open it by passing the account; null keeps it closed. */
export function SetPasswordModal({ user, onClose }: { user: UserAccount | null; onClose: () => void }) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const close = () => {
    setPassword('')
    setError('')
    onClose()
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    setError('')
    try {
      await api(`/feed/users/${encodeURIComponent(user.id)}/password`, { method: 'PATCH', body: { password } })
      notify(t('setPassword.success', { name: user.name }), { description: t('setPassword.successDescription') })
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
      title={t('setPassword.title')}
      description={user ? t('setPassword.description', { name: user.name, email: user.email }) : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" form="set-password-form" disabled={busy} icon={<KeyRound className="size-4" aria-hidden />}>
            {busy ? t('common:state.saving') : t('setPassword.title')}
          </Button>
        </>
      }
    >
      <form id="set-password-form" onSubmit={save} className="space-y-3">
        <PasswordField
          label={t('setPassword.newPassword')}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
          hint={t('setPassword.hint')}
        />
        {error && <p className="text-sm text-bad-ink" role="alert">{error}</p>}
      </form>
    </Modal>
  )
}
