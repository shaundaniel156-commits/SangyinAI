import { School } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../components/ui/Button'
import { SelectField } from '../../../components/ui/Field'
import { Modal } from '../../../components/ui/Modal'
import { useLiveData } from '../../../context/LiveDataContext'
import { useToast } from '../../../context/ToastContext'
import { getClass } from '../../../data/classes'
import { api, ApiError } from '../../../lib/api'
import { classChoices } from '../../../lib/classLevels'
import type { Teacher } from '../../../types'

/**
 * Adds a class to a teacher's classes through the staff feed, keeping the ones they have. A standard class
 * not made yet (e.g. "Primary 3") is created, with this teacher as its class teacher. Null keeps it closed.
 */
export function AssignClassModal({ teacher, onClose }: { teacher: Teacher | null; onClose: () => void }) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const { refresh } = useLiveData()
  const [className, setClassName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = teacher ? teacher.classIds.map((id) => getClass(id)?.name).filter((n): n is string => !!n) : []
  const options = classChoices().filter((n) => !current.some((c) => c.toLowerCase() === n.toLowerCase()))

  const close = () => {
    setClassName('')
    setError('')
    onClose()
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!teacher || !className) return
    setBusy(true)
    setError('')
    try {
      await api('/feed/staff/commit', { body: { rows: [{ name: teacher.name, email: teacher.email, role: 'teacher', classes: [...current, className].join('; ') }] } })
      await refresh()
      notify(t('assignClass.success', { name: teacher.name, className }), { description: t('assignClass.successDescription') })
      close()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common:errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={teacher !== null}
      onClose={close}
      title={t('teachers.assignClass')}
      description={teacher ? (current.length ? t('assignClass.descriptionWithClasses', { name: teacher.name, classes: current.join(', ') }) : t('assignClass.description', { name: teacher.name })) : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" form="assign-class-form" disabled={busy || !className} icon={<School className="size-4" aria-hidden />}>
            {busy ? t('assignClass.assigning') : t('teachers.assignClass')}
          </Button>
        </>
      }
    >
      <form id="assign-class-form" onSubmit={save} className="space-y-3">
        <SelectField
          label={t('common:words.class')}
          value={className}
          onChange={(e) => setClassName(e.target.value)}
          options={[{ value: '', label: t('assignClass.choose') }, ...options.map((n) => ({ value: n, label: n }))]}
          required
        />
        {error && <p className="text-sm text-bad-ink" role="alert">{error}</p>}
      </form>
    </Modal>
  )
}
