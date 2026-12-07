import { FileText, Plus, Sparkles, Stethoscope, Trash2, Upload, X } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { SelectField, TextArea, TextField } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { useToast } from '../../context/ToastContext'
import { getClass } from '../../data/classes'
import { studentsInScope } from '../../data/selectors'
import { LANGUAGES, contentLanguage, type Language } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { readBase64, shrinkPhoto } from '../../lib/photo'
import { subjectChoices } from '../../lib/subjects'
import type { DiagnosticReport, GuidancePlan } from '../../types'

interface Row {
  topic: string
  score: string
  outOf: string
}

const EMPTY_ROW: Row = { topic: '', score: '', outOf: '' }

// A marked exam script, mark sheet or report card: PDFs and photos (scans and handwriting too), Word or text.
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md,.csv'
// Uploads pass through the site's proxy, which takes about 4.5 MB per request; photos are shrunk first, so this is for other files.
const MAX_MB = 3

/**
 * Analyse exam results: the teacher enters one student's marks per topic or question and/or pastes the report,
 * and the AI diagnoses the competency gaps. The result opens as a diagnostic report.
 */
export function AnalyseExamPage() {
  const { t } = useTranslation('staffAi')
  const { role } = useSession()
  const { refresh } = useLiveData()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const students = studentsInScope(role)
  const [studentId, setStudentId] = useState(params.get('student') ?? '')
  const [subject, setSubject] = useState('Mathematics')
  const [examTitle, setExamTitle] = useState('')
  // The language the AI writes the diagnosis and the guidance plan in: starts at the teacher's learning-content language.
  const [language, setLanguage] = useState<Language>(contentLanguage)
  const [rows, setRows] = useState<Row[]>([{ ...EMPTY_ROW }, { ...EMPTY_ROW }, { ...EMPTY_ROW }])
  const [report, setReport] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  // What the button says while working: the diagnosis first, then the guidance plan drafted from it.
  const [stage, setStage] = useState<'diagnosis' | 'guidance'>('diagnosis')
  const [error, setError] = useState('')

  const setRow = (i: number, change: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...change } : r)))
  const filled = rows.filter((r) => r.topic.trim() || r.score || r.outOf)

  const chooseFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) return
    const chosen = picked.type.startsWith('image/') ? await shrinkPhoto(picked).catch(() => picked) : picked
    if (chosen.size > MAX_MB * 1024 * 1024) return setError(t('analyseExam.errorTooBig', { max: MAX_MB }))
    setError('')
    setFile(chosen)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const incomplete = filled.find((r) => !r.topic.trim() || r.score === '' || !Number(r.outOf))
    if (incomplete) return setError(t('analyseExam.errorIncomplete'))
    if (!filled.length && report.trim().length < 20 && !file) return setError(t('analyseExam.errorNothing'))
    setBusy(true)
    setStage('diagnosis')
    try {
      const created = await api<DiagnosticReport>('/diagnostics', {
        body: {
          studentId,
          subject: subject.trim(),
          examTitle: examTitle.trim(),
          items: filled.map((r) => ({ topic: r.topic.trim(), score: Number(r.score), outOf: Number(r.outOf) })),
          report: report.trim(),
          language,
          ...(file ? { document: { name: file.name, data: await readBase64(file) } } : {}),
        },
      })
      // Straight away, the AI drafts a guidance plan for the gaps it found, for the teacher to review. If that
      // fails the diagnosis still stands; the plan can be generated later from AI Guidance.
      setStage('guidance')
      const guidance = await api<{ plans: GuidancePlan[] }>('/guidance/generate', { body: { studentId, subject: subject.trim(), language } }).catch(() => null)
      const drafted = guidance?.plans.length ?? 0
      await refresh()
      notify(t('analyseExam.toast'), {
        description: `${created.processing === 'refined' ? t('analyseExam.toastRefined') : t('analyseExam.toastLocal')}${drafted ? ` ${t('analyseExam.toastPlans', { count: drafted })}` : ''}`,
      })
      navigate(`/diagnostics/${created.id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common:errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        back={{ to: '/diagnostics', label: t('diagnostics.title') }}
        title={t('shared.analyseExam')}
        description={t('analyseExam.description')}
      />

      {students.length === 0 ? (
        <Card>
          <EmptyState icon={Stethoscope} title={t('analyseExam.noStudentsTitle')} description={t('analyseExam.noStudentsDescription')} />
        </Card>
      ) : (
        <form onSubmit={submit} className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="space-y-6 xl:col-span-3">
            <Card>
              <CardHeader title={t('analyseExam.exam')} />
              <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SelectField
                  label={t('common:words.student')}
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                  className="sm:col-span-2"
                  options={[
                    { value: '', label: t('analyseExam.chooseStudent') },
                    ...students.map((s) => ({ value: s.id, label: `${s.name} · ${getClass(s.classId)?.name ?? ''}` })),
                  ]}
                />
                <TextField label={t('common:words.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder={t('analyseExam.subjectPlaceholder')} list="exam-subjects" />
                <datalist id="exam-subjects">
                  {subjectChoices(students.find((s) => s.id === studentId)?.subjects ?? []).map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                <TextField label={t('analyseExam.examLabel')} value={examTitle} onChange={(e) => setExamTitle(e.target.value)} required placeholder={t('analyseExam.examPlaceholder')} />
                <SelectField
                  label={t('shared.contentLanguage')}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  options={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title={t('analyseExam.marksTitle')} description={t('analyseExam.marksDescription')} />
              <CardBody className="space-y-3">
                <div className="hidden grid-cols-[1fr_6rem_6rem_2.5rem] gap-2 text-xs font-medium uppercase tracking-wide text-ink-3 sm:grid">
                  <span>{t('analyseExam.colTopic')}</span>
                  <span>{t('analyseExam.colScored')}</span>
                  <span>{t('analyseExam.colOutOf')}</span>
                </div>
                {rows.map((r, i) => (
                  <div key={i} className="grid grid-cols-[1fr_5rem_5rem_2.5rem] items-end gap-2 sm:grid-cols-[1fr_6rem_6rem_2.5rem]">
                    <TextField label={t('analyseExam.topicN', { number: i + 1 })} hideLabel value={r.topic} onChange={(e) => setRow(i, { topic: e.target.value })} placeholder={t('analyseExam.topicPlaceholder')} />
                    <TextField label={t('analyseExam.scoredN', { number: i + 1 })} hideLabel type="number" min={0} step="any" inputMode="decimal" value={r.score} onChange={(e) => setRow(i, { score: e.target.value })} placeholder="6" />
                    <TextField label={t('analyseExam.outOfN', { number: i + 1 })} hideLabel type="number" min={0} step="any" inputMode="decimal" value={r.outOf} onChange={(e) => setRow(i, { outOf: e.target.value })} placeholder="10" />
                    <button
                      type="button"
                      onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [{ ...EMPTY_ROW }]))}
                      aria-label={t('analyseExam.removeN', { number: i + 1 })}
                      className="flex h-10 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-3 hover:text-bad-ink"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                ))}
                <Button variant="secondary" size="sm" onClick={() => setRows((rs) => [...rs, { ...EMPTY_ROW }])} icon={<Plus className="size-4" aria-hidden />} disabled={rows.length >= 60}>
                  {t('analyseExam.addRow')}
                </Button>
              </CardBody>
            </Card>
          </div>

          <div className="space-y-6 xl:col-span-2">
            <Card>
              <CardHeader title={t('analyseExam.uploadTitle')} description={t('analyseExam.uploadDescription')} />
              <CardBody>
                <input ref={fileInput} type="file" accept={ACCEPT} onChange={chooseFile} className="sr-only" tabIndex={-1} aria-hidden />
                {file ? (
                  <div className="flex items-center gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
                    <FileText className="size-5 shrink-0 text-brand-ink" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                      <p className="text-xs text-ink-3">{t('analyseExam.fileMeta', { size: (file.size / 1024 / 1024).toFixed(1) })}</p>
                    </div>
                    <button type="button" onClick={() => setFile(null)} aria-label={t('analyseExam.removeDocument')} className="rounded-md p-1.5 text-ink-3 hover:bg-surface-3 hover:text-bad-ink">
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                ) : (
                  <Button variant="secondary" onClick={() => fileInput.current?.click()} className="w-full" icon={<Upload className="size-4" aria-hidden />}>
                    {t('analyseExam.uploadButton')}
                  </Button>
                )}
                <p className="mt-2 text-xs text-ink-3">{t('analyseExam.uploadNote')}</p>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title={t('analyseExam.reportTitle')} description={t('analyseExam.reportDescription')} />
              <CardBody>
                <TextArea
                  label={t('analyseExam.reportLabel')}
                  rows={8}
                  value={report}
                  onChange={(e) => setReport(e.target.value)}
                  maxLength={5000}
                  placeholder={t('analyseExam.reportPlaceholder')}
                  hint={t('analyseExam.reportHint')}
                />
              </CardBody>
            </Card>

            {error && (
              <p className="rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad-ink" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy || !studentId} className="w-full" icon={<Sparkles className="size-4" aria-hidden />}>
              {busy ? (stage === 'guidance' ? t('analyseExam.drafting') : t('analyseExam.analysing')) : t('analyseExam.submit')}
            </Button>
          </div>
        </form>
      )}
    </>
  )
}
