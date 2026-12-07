import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { TextArea, TextField } from '../../../components/ui/Field'
import { Modal } from '../../../components/ui/Modal'
import { useSession } from '../../../context/SessionContext'
import { useToast } from '../../../context/ToastContext'
import { api, ApiError } from '../../../lib/api'
import type { Teacher } from '../../../types'

/**
 * Writes an email to a teacher and sends it through the server, so it works on a computer with no mail app.
 * The server looks the address up itself; a reply goes to the administrator's own email. Null keeps it closed.
 */
export function EmailTeacherModal({ teacher, onClose }: { teacher: Teacher | null; onClose: () => void }) {
  const { notify } = useToast()
  const { user } = useSession()
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const close = () => {
    setSubject('')
    setMessage('')
    setError('')
    onClose()
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!teacher) return
    setBusy(true)
    setError('')
    try {
      await api(`/feed/staff/${encodeURIComponent(teacher.id)}/email`, { body: { subject: subject.trim(), message: message.trim() } })
      notify(`Email sent to ${teacher.name}`)
      close()
    } catch (err) {
      // What was written stays, so it can be sent again.
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={teacher !== null}
      onClose={close}
      title="Email teacher"
      description="Write your message here. It is sent from Sangezi Academia in your name."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="email-teacher-form" disabled={busy} icon={<Send className="size-4" aria-hidden />}>
            {busy ? 'Sending…' : 'Send'}
          </Button>
        </>
      }
    >
      <form id="email-teacher-form" onSubmit={send} className="space-y-4">
        <TextField label="To" name="to" value={teacher ? `${teacher.name} (${teacher.email})` : ''} readOnly />
        <TextField label="Subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} required />
        <TextArea label="Message" name="message" value={message} onChange={(e) => setMessage(e.target.value)} rows={8} maxLength={5000} required />
        {error && <p className="text-sm text-bad-ink" role="alert">{error}</p>}
        <p className="text-xs text-ink-3">Replies go to your own email address ({user.email}).</p>
      </form>
    </Modal>
  )
}
