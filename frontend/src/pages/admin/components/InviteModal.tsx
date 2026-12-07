import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PasswordField, SelectField, TextField } from '../../../components/ui/Field'
import { Modal } from '../../../components/ui/Modal'
import { useLiveData } from '../../../context/LiveDataContext'
import { useToast } from '../../../context/ToastContext'
import { ROLE_LABEL } from '../../../data/users'
import { api, ApiError } from '../../../lib/api'
import { classChoices } from '../../../lib/classLevels'
import type { Role } from '../../../types'

interface InviteModalProps {
  open: boolean
  onClose: () => void
  /** Lock the role (e.g. "Invite teacher"); otherwise a role select is shown. */
  fixedRole?: Role
}

const ROLES: Role[] = ['teacher', 'admin', 'parent', 'student']

interface CommitResult {
  created: number
  updated: number
  accounts?: { email: string; tempPassword: string; emailSent?: boolean; deliveryError?: string }[]
}

/**
 * Creates a teacher or administrator account through the staff feed; the server emails the one-time password.
 * Student and parent accounts are made on the Manual feed: by an administrator for any class, or by teachers for the classes they teach.
 */
export function InviteModal({ open, onClose, fixedRole }: InviteModalProps) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const { refresh } = useLiveData()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>(fixedRole ?? 'teacher')
  const [className, setClassName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // The new account's one-time password, shown once so the administrator can pass it on (reason: why the email failed).
  const [handover, setHandover] = useState<{ email: string; password: string; emailed: boolean; reason: string } | null>(null)
  const formId = fixedRole ? 'invite-teacher-form' : 'invite-user-form'
  const activeRole = fixedRole ?? role
  const isStaff = activeRole === 'teacher' || activeRole === 'admin'
  const classNames = classChoices()

  const close = () => {
    setName('')
    setEmail('')
    setPhone('')
    setPassword('')
    setClassName('')
    setError('')
    setHandover(null)
    onClose()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isStaff) return
    setBusy(true)
    setError('')
    try {
      const result = await api<CommitResult>('/feed/staff/commit', {
        body: { rows: [{ name: name.trim(), email: email.trim(), role: activeRole, classes: className, phone: phone.trim(), password: password.trim() }] },
      })
      await refresh()
      const account = result.accounts?.[0]
      if (!account) {
        notify(t('invite.alreadyHad', { name }), { description: t('invite.alreadyHadDescription') })
        close()
      } else {
        setHandover({ email: account.email, password: account.tempPassword, emailed: Boolean(account.emailSent), reason: account.deliveryError ?? t('invite.emailNotSent') })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common:errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={fixedRole === 'teacher' ? t('teachers.invite') : t('users.invite')}
      description={t('invite.description')}
      footer={
        handover ? (
          <Button onClick={close}>{t('common:actions.done')}</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={close}>
              {t('common:actions.cancel')}
            </Button>
            {isStaff && (
              <Button type="submit" form={formId} disabled={busy} icon={<Send className="size-4" aria-hidden />}>
                {busy ? t('invite.creating') : t('invite.send')}
              </Button>
            )}
          </>
        )
      }
    >
      {handover ? (
        <div className="space-y-3 text-sm text-ink-2">
          <p>
            <Trans
              t={t}
              i18nKey={handover.emailed ? 'invite.createdEmailed' : 'invite.createdNotEmailed'}
              values={{ email: handover.email, reason: handover.reason }}
              components={[<strong key="0" className="text-ink" />]}
            />
          </p>
          <p>{t('invite.passwordNote')}</p>
          <p className="rounded-lg border border-line bg-surface-2 px-3.5 py-2.5 font-mono text-base text-ink select-all">{handover.password}</p>
        </div>
      ) : (
        <form id={formId} onSubmit={submit} className="space-y-4">
          {!fixedRole && (
            <SelectField
              label={t('users.role')}
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
            />
          )}
          {isStaff ? (
            <>
              <TextField label={t('invite.fullName')} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('invite.namePlaceholder')} required />
              <TextField
                label={t('invite.email')}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@yourschool.ac.ug"
                required
              />
              <PasswordField
                label={t('invite.passwordOptional')}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                placeholder={t('invite.passwordPlaceholder')}
                hint={t('invite.passwordHint')}
              />
              <TextField label={t('invite.phoneOptional')} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+256700000000" />
              {activeRole === 'teacher' && (
                <SelectField
                  label={t('invite.assignOptional')}
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  options={[{ value: '', label: t('invite.selectLater') }, ...classNames.map((n) => ({ value: n, label: n }))]}
                />
              )}
              {error && <p className="text-sm text-bad-ink" role="alert">{error}</p>}
            </>
          ) : (
            <p className="text-sm text-ink-2">
              <Trans
                t={t}
                i18nKey={activeRole === 'student' ? 'invite.studentAccounts' : 'invite.parentAccounts'}
                components={[
                  <Link key="0" to="/data?tab=students" onClick={close} className="font-medium text-brand-ink underline" />,
                  <Link key="1" to="/data?tab=people" onClick={close} className="font-medium text-brand-ink underline" />,
                  <strong key="2" />,
                ]}
              />
            </p>
          )}
        </form>
      )}
    </Modal>
  )
}
