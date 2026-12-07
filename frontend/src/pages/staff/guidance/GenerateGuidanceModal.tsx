import { Wand2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { SelectField } from '../../../components/ui/Field'
import { Modal } from '../../../components/ui/Modal'
import { useLiveData } from '../../../context/LiveDataContext'
import { useSession } from '../../../context/SessionContext'
import { useToast } from '../../../context/ToastContext'
import { DIAGNOSTIC_REPORTS } from '../../../data/diagnostics'
import { GUIDANCE_PLANS } from '../../../data/guidance'
import { classesInScope } from '../../../data/selectors'
import { getStudentsByClass } from '../../../data/students'
import { LANGUAGES, contentLanguage, type Language } from '../../../i18n'
import { api } from '../../../lib/api'
import type { GuidancePlan, Student } from '../../../types'

// Each student is one or two requests to the AI, so a whole class is done this many students at a time.
const MAX_STUDENTS = 12

/** A gap is on record for the student: in their mastery scores, or in a diagnostic report (Analyse exam results). */
function hasGap(s: Student): boolean {
  return s.needsSupport || s.competencies.some((c) => c.level !== 'strength') || DIAGNOSTIC_REPORTS.some((r) => r.studentId === s.id && r.needsSupport.length + r.developing.length > 0)
}

/** The student already has a plan in use: one waiting for review, or one approved. */
function hasPlan(s: Student): boolean {
  return GUIDANCE_PLANS.some((p) => p.studentId === s.id && (p.status === 'pending_review' || p.status === 'approved'))
}

/** What the server returns for one student: the plans it drafted, or the drafts already waiting and why nothing new was made. */
interface Generated {
  plans: GuidancePlan[]
  waiting?: GuidancePlan[]
  reason?: string
}

/**
 * "Generate guidance": the AI drafts a guidance plan for each chosen student's weakest competency gaps, and the
 * teacher lands on the draft to edit it. Students who already have an approved plan get a new version (the old one
 * stays until the new one is approved). Nothing reaches a student or parent until the teacher approves it.
 */
export function GenerateGuidanceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('staffAi')
  const { role } = useSession()
  const { refresh } = useLiveData()
  const { notify } = useToast()
  const navigate = useNavigate()
  const classes = classesInScope(role)
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [studentId, setStudentId] = useState('all')
  // null: decided by the class (on when every student with gaps already has a plan, so a press still makes a draft).
  const [againChoice, setAgainChoice] = useState<boolean | null>(null)
  // The language the AI writes these plans in: starts at the teacher's learning-content language.
  const [language, setLanguage] = useState<Language>(contentLanguage)
  const [progress, setProgress] = useState<{ done: number; total: number; name: string } | null>(null)

  const students = getStudentsByClass(classId)
  const withGaps = students.filter(hasGap)
  const covered = withGaps.filter(hasPlan)
  const one = studentId !== 'all'
  // Choosing one student always means "draft for them now".
  const again = one || (againChoice ?? (withGaps.length > 0 && covered.length === withGaps.length))
  const targets = one ? students.filter((s) => s.id === studentId) : withGaps.slice(0, MAX_STUDENTS)

  const run = async () => {
    const made: GuidancePlan[] = []
    const waiting: GuidancePlan[] = []
    let note = ''
    for (const [i, s] of targets.entries()) {
      setProgress({ done: i, total: targets.length, name: s.name })
      try {
        const result = await api<Generated>('/guidance/generate', { body: { studentId: s.id, again, language } })
        made.push(...result.plans)
        waiting.push(...(result.waiting ?? []))
        if (!result.plans.length && result.reason && targets.length === 1) note = result.reason
      } catch (error) {
        // Most likely the hourly limit or the server: stop here and say why.
        note = t('generate.stopped', { name: s.name, message: (error as Error).message })
        break
      }
    }
    await refresh()
    setProgress(null)
    onClose()

    // One draft: open it, ready to edit. Nothing new but a draft is already waiting: open that one.
    const landOn = made.length === 1 ? made[0] : made.length === 0 ? waiting[0] : undefined
    if (made.length) {
      notify(made.length === 1 ? t('generate.oneReady') : t('generate.manyReady', { count: made.length }), {
        description: made.length === 1 ? t('generate.oneReadyDescription') : t('generate.manyReadyDescription'),
      })
    } else {
      notify(landOn ? t('generate.waiting') : t('generate.none'), {
        tone: 'info',
        description: note || (landOn ? t('generate.waitingDescription') : t('generate.noneDescription')),
      })
    }
    if (landOn) navigate(`/guidance/${landOn.id}`)
  }

  return (
    <Modal
      open={open}
      onClose={progress ? () => {} : onClose}
      title={t('guidance.generate')}
      description={t('generate.description')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={progress !== null}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={() => void run()} disabled={progress !== null || targets.length === 0} icon={<Wand2 className="size-4" aria-hidden />}>
            {progress ? t('generate.drafting', { current: progress.done + 1, total: progress.total }) : t('generate.submit', { count: targets.length })}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SelectField
          label={t('common:words.class')}
          value={classId}
          disabled={progress !== null}
          onChange={(e) => {
            setClassId(e.target.value)
            setStudentId('all')
            setAgainChoice(null)
          }}
          options={classes.map((c) => ({ value: c.id, label: c.name }))}
        />
        <SelectField
          label={t('common:words.student')}
          value={studentId}
          disabled={progress !== null}
          onChange={(e) => setStudentId(e.target.value)}
          options={[{ value: 'all', label: t('generate.allWithGaps', { count: withGaps.length }) }, ...students.map((s) => ({ value: s.id, label: s.name }))]}
        />
        <SelectField
          label={t('shared.contentLanguage')}
          value={language}
          disabled={progress !== null}
          onChange={(e) => setLanguage(e.target.value as Language)}
          options={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))}
        />
        {!one && covered.length > 0 && (
          <label className="flex items-start gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={again} disabled={progress !== null} onChange={(e) => setAgainChoice(e.target.checked)} className="mt-0.5 size-4 rounded border-line-strong accent-brand-600" />
            <span>
              {t('generate.again', { count: covered.length })}
              <span className="block text-xs text-ink-3">{t('generate.againHint')}</span>
            </span>
          </label>
        )}
        {progress ? (
          <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-ink" role="status" aria-live="polite">
            {t('generate.progress', { name: progress.name })}
          </p>
        ) : targets.length === 0 ? (
          <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn-ink">{t('generate.noGaps')}</p>
        ) : (
          !one && withGaps.length > MAX_STUDENTS && <p className="text-xs text-ink-3">{t('generate.firstBatch', { count: MAX_STUDENTS })}</p>
        )}
      </div>
    </Modal>
  )
}
