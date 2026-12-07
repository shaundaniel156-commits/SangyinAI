import { ArrowRight, Camera, Check, Download, FileSpreadsheet, Mic, Server, UploadCloud, X } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { DemoNotice } from '../../components/ui/DemoNotice'
import { SelectField } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { useToast } from '../../context/ToastContext'
import { getClass } from '../../data/classes'
import { assessmentsInScope } from '../../data/selectors'
import { getStudentsByClass } from '../../data/students'
import { api } from '../../lib/api'
import { cn } from '../../lib/cn'
import { downloadCsv } from '../../lib/csv'

// Each step's name is the text importResults.steps.<step>.
const STEPS = ['upload', 'match', 'review']

/** The server's reading of an uploaded file: which column means what, and each row matched to a student (or why not). */
interface ImportPreview {
  assessment: { id: string; title: string; maxScore: number }
  columns: { name: string | null; studentId: string | null; score: string; remark: string | null }
  rows: { row: number; name: string; studentId: string | null; score: number | null; remark?: string; problem: string | null }[]
  ready: number
  problems: number
  saved: boolean
}

/** Example column mapping, shown until a file has been read. `field` is a translation key. */
const EXAMPLE_MAPPING = [
  { column: 'Learner Name', field: 'importResults.fields.studentName' },
  { column: 'Class', field: 'common:words.class' },
  { column: 'Marks', field: 'common:words.score' },
  { column: 'Comment', field: 'shared.remarkOptional' },
]

/**
 * Alternative data sources from the project spec (SIS connector, paper-report capture). UI only.
 * Their texts are importResults.sources.<id>.label / description / action / later.
 */
const OTHER_SOURCES = [
  {
    id: 'sis',
    icon: Server,
  },
  {
    id: 'photo',
    icon: Camera,
  },
  {
    id: 'voice',
    icon: Mic,
  },
]

export function ImportResultsPage() {
  const { role } = useSession()
  const { t } = useTranslation('staff')
  const { notify } = useToast()
  const { live, refresh } = useLiveData()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const assessments = assessmentsInScope(role).filter((a) => a.status !== 'completed')
  const [assessmentId, setAssessmentId] = useState(assessments[0]?.id ?? '')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [busy, setBusy] = useState(false)

  // Sends the file to the server: without confirm it only reads and matches; with confirm it saves the matched rows.
  const upload = (f: File, id: string, confirm = false) => {
    const form = new FormData()
    form.append('file', f, f.name)
    return api<ImportPreview>(`/assessments/import?assessmentId=${encodeURIComponent(id)}${confirm ? '&confirm=true' : ''}`, { form })
  }

  const choose = async (f: File | null, id = assessmentId) => {
    setFile(f)
    setPreview(null)
    if (!f || !live || !id) return
    setBusy(true)
    try {
      setPreview(await upload(f, id))
    } catch (error) {
      notify(t('importResults.toast.notRead'), { tone: 'info', description: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const confirmImport = async () => {
    if (!live || !file || !preview) {
      notify(t('importResults.toast.previewOnly'), { tone: 'info', description: t('importResults.toast.previewOnlyDescription') })
      return
    }
    setBusy(true)
    try {
      const saved = await upload(file, assessmentId, true)
      await refresh()
      const skipped = saved.problems ? ` ${t('importResults.toast.skipped', { n: saved.problems })}` : ''
      notify(t('importResults.toast.imported'), { description: `${t('importResults.toast.savedTo', { count: saved.ready, title: saved.assessment.title })}${skipped}` })
      navigate(`/assessments/${saved.assessment.id}`)
    } catch (error) {
      notify(t('importResults.toast.notImported'), { tone: 'info', description: (error as Error).message })
      setBusy(false)
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) void choose(f)
  }

  // A CSV to fill in: the columns the import reads, with a row for each student in the chosen assessment's class
  // (name and ID already filled in, so every row matches), or one example row when no assessment is chosen.
  const downloadTemplate = () => {
    const chosen = assessments.find((a) => a.id === assessmentId)
    const students = chosen ? getStudentsByClass(chosen.classId) : []
    const rows = students.length ? students.map((s) => [s.name, s.id, '', '']) : [['Amina Nakato', '', '15', '']]
    const slug = chosen ? `-${chosen.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}` : ''
    downloadCsv(`sangezi-results-template${slug}.csv`, [['Learner Name', 'Student ID', 'Marks', 'Comment'], ...rows])
    notify(t('importResults.toast.templateDownloaded'), {
      description: students.length
        ? t('importResults.toast.templateForClass', { className: getClass(chosen!.classId)?.name ?? t('importResults.toast.theClass'), max: chosen!.maxScore })
        : t('importResults.toast.templateBlank'),
    })
  }

  // Column mapping from the file once read, otherwise the example.
  const mapping = preview
    ? [
        ...(preview.columns.name ? [{ column: preview.columns.name, field: t('importResults.fields.studentName') }] : []),
        ...(preview.columns.studentId ? [{ column: preview.columns.studentId, field: t('importResults.fields.studentId') }] : []),
        { column: preview.columns.score, field: t('common:words.score') },
        ...(preview.columns.remark ? [{ column: preview.columns.remark, field: t('shared.remarkOptional') }] : []),
      ]
    : EXAMPLE_MAPPING.map((m) => ({ column: m.column, field: t(m.field) }))

  return (
    <>
      <PageHeader
        back={{ to: '/assessments', label: t('common:words.assessments') }}
        title={t('shared.importResults')}
        description={t('importResults.description')}
        actions={
          <Button variant="secondary" icon={<Download className="size-4" aria-hidden />} onClick={downloadTemplate}>
            {t('importResults.downloadTemplate')}
          </Button>
        }
      />

      <ol className="mb-6 flex flex-wrap items-center gap-2 text-sm" aria-label={t('importResults.stepsLabel')}>
        {STEPS.map((s, i) => {
          const done = (i === 0 && file !== null) || (i === 1 && preview !== null)
          const current = (i === 0 && !file) || (i === 1 && file !== null && !preview) || (i === 2 && preview !== null)
          return (
            <li key={s} className="flex items-center gap-2">
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full text-xs font-semibold',
                  done ? 'bg-good text-white' : current ? 'bg-brand-600 text-white' : 'bg-surface-3 text-ink-3',
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn(current ? 'font-medium text-ink' : 'text-ink-3')} aria-current={current ? 'step' : undefined}>
                {t(`importResults.steps.${s}`)}
              </span>
              {i < STEPS.length - 1 && <ArrowRight className="mx-1 size-4 text-ink-3" aria-hidden />}
            </li>
          )
        })}
      </ol>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={t('importResults.chooseTitle')} />
            <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label={t('common:words.assessment')}
                value={assessmentId}
                onChange={(e) => {
                  setAssessmentId(e.target.value)
                  void choose(file, e.target.value)
                }}
                options={[
                  ...assessments.map((a) => ({ value: a.id, label: a.title })),
                  ...(live ? [] : [{ value: 'new', label: t('importResults.newFromFile') }]),
                ]}
              />
              <SelectField
                label={t('importResults.fileType')}
                options={[
                  { value: 'xlsx', label: 'Excel (.xlsx, .xls)' },
                  { value: 'csv', label: 'CSV (.csv)' },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('importResults.uploadTitle')} />
            <CardBody>
              {file ? (
                <div className="flex items-center gap-3 rounded-lg border border-line bg-surface-2 p-4">
                  <FileSpreadsheet className="size-8 shrink-0 text-good" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                    <p className="text-xs text-ink-3">
                      {(file.size / 1024).toFixed(1)} KB ·{' '}
                      {!live ? t('importResults.fileStatus.offline') : busy ? t('importResults.fileStatus.reading') : preview ? t('importResults.fileStatus.checked', { ready: preview.ready, problems: preview.problems }) : t('importResults.fileStatus.selected')}
                    </p>
                  </div>
                  <button type="button" onClick={() => void choose(null)} className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink" aria-label={t('importResults.removeFile')}>
                    <X className="size-5" aria-hidden />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors',
                    dragging ? 'border-brand-500 bg-brand-soft' : 'border-line-strong bg-surface-2',
                  )}
                >
                  <UploadCloud className="size-10 text-ink-3" aria-hidden />
                  <p className="mt-3 text-sm font-medium text-ink">{t('importResults.dropHere')}</p>
                  <p className="mt-1 text-sm text-ink-3">{t('importResults.dropHint')}</p>
                  <Button variant="secondary" className="mt-4" onClick={() => inputRef.current?.click()}>
                    {t('importResults.browse')}
                  </Button>
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="sr-only"
                    tabIndex={-1}
                    aria-label={t('importResults.chooseFile')}
                    onChange={(e) => void choose(e.target.files?.[0] ?? null)}
                  />
                </div>
              )}
            </CardBody>
          </Card>

          <Card className={cn(!file && 'opacity-60')}>
            <CardHeader
              title={t('importResults.matchTitle')}
              description={preview ? t('importResults.matchDescriptionFound') : t('importResults.matchDescriptionExample')}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-2">
                    <th scope="col" className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-ink-3">{t('importResults.columnInFile')}</th>
                    <th scope="col" className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-ink-3">{t('importResults.mapsTo')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {mapping.map((m) => (
                    <tr key={m.column}>
                      <td className="px-5 py-3 font-mono text-[13px] text-ink-2">{m.column}</td>
                      <td className="px-5 py-3 text-ink">{m.field}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {preview && (
            <Card>
              <CardHeader
                title={t('importResults.reviewTitle')}
                description={t('importResults.reviewDescription', { count: preview.ready, problems: preview.problems, max: preview.assessment.maxScore })}
              />
              <div className="max-h-105 overflow-y-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">{t('importResults.rowsCaption')}</caption>
                  <thead className="sticky top-0 bg-surface-2">
                    <tr className="border-b border-line">
                      <th scope="col" className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-ink-3">{t('importResults.row')}</th>
                      <th scope="col" className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-ink-3">{t('common:words.student')}</th>
                      <th scope="col" className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wide text-ink-3">{t('common:words.score')}</th>
                      <th scope="col" className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-ink-3">{t('shared.result')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {preview.rows.map((p) => (
                      <tr key={p.row}>
                        <td className="tabular px-5 py-2.5 text-ink-3">{p.row}</td>
                        <td className="px-5 py-2.5 text-ink">{p.name || p.studentId || '—'}</td>
                        <td className="tabular px-5 py-2.5 text-right">{p.score ?? '—'}</td>
                        <td className={cn('px-5 py-2.5', p.problem ? 'text-bad-ink' : 'text-good-ink')}>{p.problem ?? t('importResults.ready')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('importResults.otherWaysTitle')} description={t('importResults.otherWaysDescription')} />
            <ul className="divide-y divide-line">
              {OTHER_SOURCES.map((s) => (
                <li key={s.id} className="flex items-start gap-3 px-6 py-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
                    <s.icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{t(`importResults.sources.${s.id}.label`)}</p>
                    <p className="mt-0.5 text-sm text-ink-3">{t(`importResults.sources.${s.id}.description`)}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-2"
                      onClick={() => notify(t('importResults.sources.notConnected', { source: t(`importResults.sources.${s.id}.label`) }), { tone: 'info', description: t(`importResults.sources.${s.id}.later`) })}
                    >
                      {t(`importResults.sources.${s.id}.action`)}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title={t('importResults.beforeTitle')} />
            <CardBody>
              <ul className="space-y-3 text-sm text-ink-2">
                {[
                  t('importResults.tips.oneRow'),
                  t('importResults.tips.namesMatch'),
                  t('importResults.tips.maxScore'),
                  t('importResults.tips.unmatched'),
                ].map((tip) => (
                  <li key={tip} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />
                    {tip}
                  </li>
                ))}
              </ul>
              <Button className="mt-6 w-full" disabled={!file || busy || (live && !preview?.ready)} onClick={confirmImport}>
                {busy ? t('importResults.working') : preview ? t('importResults.saveMatched', { count: preview.ready }) : t('importResults.continueToReview')}
              </Button>
            </CardBody>
          </Card>
          {!live && (
            <DemoNotice>
              <p className="font-medium text-ink">{t('importResults.offlineTitle')}</p>
              <p className="mt-0.5">{t('importResults.offlineDescription')}</p>
            </DemoNotice>
          )}
        </div>
      </div>
    </>
  )
}
