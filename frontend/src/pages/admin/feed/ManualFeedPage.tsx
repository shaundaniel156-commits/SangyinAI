import { BookOpen, FileText, Library, Trash2, Users } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../../components/ui/Card'
import { DemoNotice } from '../../../components/ui/DemoNotice'
import { SelectField, TextArea, TextField } from '../../../components/ui/Field'
import { PageHeader } from '../../../components/ui/PageHeader'
import { StatusBadge } from '../../../components/ui/StatusBadge'
import { Tabs } from '../../../components/ui/Tabs'
import { useLiveData } from '../../../context/LiveDataContext'
import { useSession } from '../../../context/SessionContext'
import { useToast } from '../../../context/ToastContext'
import { CLASSES } from '../../../data/classes'
import { api } from '../../../lib/api'
import { BulkUpload } from './BulkUpload'
import { RowForm } from './RowForm'
import type { FeedKindInfo, FeedKindKey } from './feedApi'

type TabId = 'curriculum' | 'references' | 'questions' | 'people' | 'students'

/**
 * The Manual feed: everything an institution adds by hand or by spreadsheet — curriculum and courses,
 * reference material for the AI, the question bank, and people and classes. Works for primary and
 * secondary schools and for universities (programmes → years → course units).
 */
export function ManualFeedPage() {
  const { t } = useTranslation('admin')
  const { role } = useSession()
  const { live, refresh } = useLiveData()
  const [params, setParams] = useSearchParams()
  const [kinds, setKinds] = useState<Partial<Record<FeedKindKey, FeedKindInfo>>>({})
  const isAdmin = role === 'admin'
  const tabs: { id: TabId; label: string }[] = [
    ...(isAdmin ? [{ id: 'curriculum' as const, label: t('feed.tabs.curriculum') }] : []),
    { id: 'references', label: t('feed.tabs.references') },
    { id: 'questions', label: t('feed.tabs.questions') },
    // Admins add staff and classes, and students (with their parents) in any class; teachers add the students in their own classes.
    { id: 'people' as const, label: isAdmin ? t('feed.tabs.staff') : t('feed.tabs.students') },
    ...(isAdmin ? [{ id: 'students' as const, label: t('feed.tabs.students') }] : []),
  ]
  const tab = (tabs.find((x) => x.id === params.get('tab'))?.id ?? tabs[0]!.id) as TabId

  // Other pages show this data too; reload it once when leaving the page if anything changed.
  const changed = useRef(false)
  const markChanged = useCallback(() => { changed.current = true }, [])
  useEffect(() => () => { if (changed.current) void refresh(true) }, [refresh])

  useEffect(() => {
    if (!live) return
    api<FeedKindInfo[]>('/feed/kinds').then((list) => setKinds(Object.fromEntries(list.map((k) => [k.key, k])))).catch(() => setKinds({}))
  }, [live])

  return (
    <>
      <PageHeader
        title={t('feed.title')}
        description={t('feed.description')}
      />
      {!live ? (
        <DemoNotice>{t('feed.offline')}</DemoNotice>
      ) : (
        <>
          <Tabs tabs={tabs} value={tab} onChange={(id) => setParams({ tab: id }, { replace: true })} label={t('feed.tabsLabel')} className="mb-6" />
          {tab === 'curriculum' && kinds.curriculum && <CurriculumTab kind={kinds.curriculum} onChanged={markChanged} />}
          {tab === 'references' && <ReferencesTab onChanged={markChanged} />}
          {tab === 'questions' && kinds.questions && <QuestionsTab kind={kinds.questions} onChanged={markChanged} canDeleteAll={isAdmin} />}
          {tab === 'people' && (isAdmin ? <PeopleTab kinds={kinds} onChanged={markChanged} /> : <StudentsTab kinds={kinds} onChanged={markChanged} />)}
          {tab === 'students' && <StudentsTab kinds={kinds} onChanged={markChanged} isAdmin />}
        </>
      )}
    </>
  )
}

/** A form and a spreadsheet upload for one kind of data, side by side. */
function AddPanels({ kind, onSaved, formTitle }: { kind: FeedKindInfo; onSaved: () => void; formTitle: string }) {
  const { t } = useTranslation('admin')
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title={formTitle} description={kind.description} />
        <CardBody>
          <RowForm kind={kind} onSaved={onSaved} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={t('feed.bulkTitle')} description={t('feed.bulkDescription')} />
        <CardBody>
          <BulkUpload kind={kind} onSaved={onSaved} />
        </CardBody>
      </Card>
    </div>
  )
}

// --- Curriculum and courses ------------------------------------------------------------

interface OwnLevel {
  id: string
  name: string
  programme: { id: string; code: string; name: string; award: string | null; years: number } | null
  classes: number
  subjects: { id: string; name: string; code: string | null; term: string | null; creditUnits: number | null; topics: number }[]
}

function CurriculumTab({ kind, onChanged }: { kind: FeedKindInfo; onChanged: () => void }) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const [levels, setLevels] = useState<OwnLevel[] | null>(null)
  const load = useCallback(() => { api<OwnLevel[]>('/feed/curriculum').then(setLevels).catch(() => setLevels([])) }, [])
  useEffect(load, [load])
  const saved = () => { onChanged(); load() }

  const remove = async (what: 'levels' | 'subjects', id: string, label: string) => {
    if (!window.confirm(t('feed.curriculum.confirmDelete', { label }))) return
    try {
      await api(`/feed/curriculum/${what}/${id}`, { method: 'DELETE' })
      notify(t('feed.curriculum.deleted', { label }), { tone: 'info' })
      saved()
    } catch (error) {
      notify(t('feed.notDeleted'), { tone: 'info', description: (error as Error).message })
    }
  }

  return (
    <div className="space-y-6">
      <AddPanels kind={kind} onSaved={saved} formTitle={t('feed.curriculum.formTitle')} />
      <Card>
        <CardHeader
          icon={<Library className="size-5" aria-hidden />}
          title={t('feed.curriculum.title')}
          description={t('feed.curriculum.description')}
        />
        <CardBody>
          {levels === null ? (
            <p className="text-sm text-ink-3">{t('common:state.loading')}</p>
          ) : levels.length === 0 ? (
            <p className="text-sm text-ink-3">{t('feed.curriculum.empty')}</p>
          ) : (
            <ul className="space-y-4">
              {levels.map((l) => (
                <li key={l.id} className="rounded-lg border border-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-ink">{l.name}</p>
                      <p className="text-sm text-ink-3">
                        {l.programme ? `${l.programme.name}${l.programme.award ? ` · ${l.programme.award}` : ''} · ${t('feed.curriculum.years', { count: l.programme.years })}` : t('feed.curriculum.ownLevel')} · {t('feed.curriculum.classesLinked', { count: l.classes })}
                      </p>
                    </div>
                    <button type="button" onClick={() => void remove('levels', l.id, l.name)} className="rounded p-1 text-ink-3 hover:bg-surface-3 hover:text-bad-ink" aria-label={t('feed.deleteName', { name: l.name })}>
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                  <ul className="mt-3 divide-y divide-line rounded-md bg-surface-2">
                    {l.subjects.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                        <span className="text-ink">
                          {s.code && <code className="mr-2 rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs">{s.code}</code>}
                          {s.name}
                        </span>
                        <span className="flex items-center gap-3 text-xs text-ink-3">
                          {[s.term, s.creditUnits !== null ? t('feed.curriculum.creditUnits', { units: s.creditUnits }) : null, t('feed.curriculum.topics', { count: s.topics })].filter(Boolean).join(' · ')}
                          <button type="button" onClick={() => void remove('subjects', s.id, s.name)} className="rounded p-1 hover:bg-surface-3 hover:text-bad-ink" aria-label={t('feed.deleteName', { name: s.name })}>
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
          <Link to="/curriculum" className="mt-4 inline-block text-sm font-medium text-brand-ink hover:underline">
            {t('feed.curriculum.openCurriculum')}
          </Link>
        </CardBody>
      </Card>
    </div>
  )
}

// --- Reference material ------------------------------------------------------------------

interface ReferenceDoc {
  id: string
  title: string
  kind: string
  subject: string | null
  level: string | null
  filename: string | null
  passages: number
  createdByName: string | null
  createdAt: string
}

// `label` is a translation key (admin namespace), translated where it is drawn.
const REFERENCE_KINDS = [
  { value: 'notes', label: 'feed.references.kinds.notes' },
  { value: 'scheme_of_work', label: 'feed.references.kinds.scheme_of_work' },
  { value: 'lesson_plan', label: 'feed.references.kinds.lesson_plan' },
  { value: 'course_outline', label: 'feed.references.kinds.course_outline' },
  { value: 'past_paper', label: 'feed.references.kinds.past_paper' },
  { value: 'other', label: 'feed.references.kinds.other' },
]

function ReferencesTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const [docs, setDocs] = useState<ReferenceDoc[] | null>(null)
  const [mode, setMode] = useState<'file' | 'text'>('file')
  const [file, setFile] = useState<File | null>(null)
  const [form, setForm] = useState({ title: '', kind: 'notes', subject: '', level: '', text: '' })
  const [rights, setRights] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => { api<ReferenceDoc[]>('/feed/references').then(setDocs).catch(() => setDocs([])) }, [])
  useEffect(load, [load])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!rights) return notify(t('feed.references.confirmRights'), { tone: 'info' })
    setBusy(true)
    try {
      let added: { title: string; passages: number }
      if (mode === 'file') {
        if (!file) return notify(t('feed.references.chooseFile'), { tone: 'info' })
        const data = new FormData()
        for (const [k, v] of Object.entries(form)) if (k !== 'text' && v) data.append(k, v)
        data.append('rightsConfirmed', 'true')
        data.append('file', file, file.name)
        added = await api('/feed/references', { form: data })
      } else {
        added = await api('/feed/references', { body: { title: form.title, kind: form.kind, subject: form.subject || undefined, level: form.level || undefined, text: form.text, rightsConfirmed: true } })
      }
      notify(t('feed.references.added'), { description: t('feed.references.addedDescription', { title: added.title, count: added.passages }) })
      setFile(null)
      setForm({ title: '', kind: form.kind, subject: form.subject, level: form.level, text: '' })
      setRights(false)
      onChanged()
      load()
    } catch (error) {
      notify(t('feed.references.notAdded'), { tone: 'info', description: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (d: ReferenceDoc) => {
    if (!window.confirm(t('feed.references.confirmDelete', { title: d.title }))) return
    try {
      await api(`/feed/references/${d.id}`, { method: 'DELETE' })
      load()
    } catch (error) {
      notify(t('feed.notDeleted'), { tone: 'info', description: (error as Error).message })
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader
          icon={<FileText className="size-5" aria-hidden />}
          title={t('feed.references.title')}
          description={t('feed.references.description')}
        />
        <CardBody>
          <form onSubmit={submit} className="space-y-3">
            <div className="flex gap-2 text-sm">
              {(['file', 'text'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-md px-3 py-1.5 ${mode === m ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink-2 hover:bg-surface-2'}`}>
                  {m === 'file' ? t('feed.references.modeFile') : t('feed.references.modeText')}
                </button>
              ))}
            </div>
            {mode === 'file' ? (
              <TextField label={t('feed.references.fileLabel')} type="file" accept=".pdf,.docx,.txt,.md" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            ) : (
              <TextArea label={t('feed.references.textLabel')} rows={6} value={form.text} onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))} placeholder={t('feed.references.textPlaceholder')} />
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label={mode === 'file' ? t('feed.references.titleOptional') : t('feed.references.titleLabel')} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required={mode === 'text'} />
              <SelectField label={t('common:words.type')} value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))} options={REFERENCE_KINDS.map((k) => ({ value: k.value, label: t(k.label) }))} />
              <TextField label={t('feed.references.subjectLabel')} value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder={t('feed.references.subjectPlaceholder')} hint={t('feed.references.subjectHint')} />
              <TextField label={t('feed.references.levelLabel')} value={form.level} onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))} placeholder={t('feed.references.levelPlaceholder')} />
            </div>
            <label className="flex items-start gap-2 text-sm text-ink-2">
              <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 size-4 accent-brand-600" />
              {t('feed.references.rights')}
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? t('feed.references.adding') : t('feed.references.add')}
            </Button>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={t('feed.references.listTitle')} description={t('feed.references.listDescription')} />
        <CardBody>
          {docs === null ? (
            <p className="text-sm text-ink-3">{t('common:state.loading')}</p>
          ) : docs.length === 0 ? (
            <p className="text-sm text-ink-3">{t('feed.references.empty')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {docs.map((d) => (
                <li key={d.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{d.title}</p>
                    <p className="text-xs text-ink-3">
                      {REFERENCE_KINDS.filter((k) => k.value === d.kind).map((k) => t(k.label))} · {[d.subject, d.level].filter(Boolean).join(' · ') || t('feed.references.anySubject')} · {t('feed.references.passages', { count: d.passages })}
                      {d.createdByName ? ` · ${t('feed.references.addedBy', { name: d.createdByName })}` : ''}
                    </p>
                  </div>
                  <button type="button" onClick={() => void remove(d)} className="rounded p-1 text-ink-3 hover:bg-surface-3 hover:text-bad-ink" aria-label={t('feed.deleteName', { name: d.title })}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

// --- Question bank ---------------------------------------------------------------------

interface BankItem {
  id: string
  subject: string
  level: string | null
  competency: string
  type: 'multiple_choice' | 'short_answer' | 'written_work'
  difficulty: string
  prompt: string
  options: string[]
  answer: string
  explanation: string
  createdById: string | null
  createdByName: string | null
}

function QuestionsTab({ kind, onChanged, canDeleteAll }: { kind: FeedKindInfo; onChanged: () => void; canDeleteAll: boolean }) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const { user } = useSession()
  const [items, setItems] = useState<BankItem[] | null>(null)
  const [filter, setFilter] = useState('')
  const load = useCallback(() => { api<BankItem[]>('/feed/questions').then(setItems).catch(() => setItems([])) }, [])
  useEffect(load, [load])
  const saved = () => { onChanged(); load() }

  const remove = async (q: BankItem) => {
    if (!window.confirm(t('feed.questions.confirmDelete'))) return
    try {
      await api(`/feed/questions/${q.id}`, { method: 'DELETE' })
      saved()
    } catch (error) {
      notify(t('feed.notDeleted'), { tone: 'info', description: (error as Error).message })
    }
  }

  const shown = (items ?? []).filter((q) => !filter || [q.subject, q.competency, q.level ?? '', q.prompt].join(' ').toLowerCase().includes(filter.toLowerCase()))
  return (
    <div className="space-y-6">
      <AddPanels kind={kind} onSaved={saved} formTitle={t('feed.questions.formTitle')} />
      <Card>
        <CardHeader icon={<BookOpen className="size-5" aria-hidden />} title={items ? t('feed.questions.titleCount', { number: items.length }) : t('feed.questions.title')} description={t('feed.questions.description')} />
        <CardBody className="space-y-3">
          <TextField label={t('common:actions.search')} hideLabel placeholder={t('feed.questions.searchPlaceholder')} value={filter} onChange={(e) => setFilter(e.target.value)} />
          {items === null ? (
            <p className="text-sm text-ink-3">{t('common:state.loading')}</p>
          ) : shown.length === 0 ? (
            <p className="text-sm text-ink-3">{items.length ? t('feed.questions.noMatch') : t('feed.questions.empty')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {shown.slice(0, 200).map((q) => (
                <li key={q.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                      <StatusBadge>{q.subject}</StatusBadge>
                      <span>{q.competency}</span>
                      {q.level && <span>· {q.level}</span>}
                      <span>· {q.difficulty}</span>
                    </p>
                    <p className="text-sm text-ink">{q.prompt}</p>
                    {q.options.length > 0 && <p className="text-xs text-ink-3">{q.options.join(' · ')}</p>}
                    <p className="text-xs text-good-ink">{t('feed.questions.answer', { answer: q.answer })}</p>
                  </div>
                  {(canDeleteAll || q.createdById === user.id) && (
                    <button type="button" onClick={() => void remove(q)} className="shrink-0 rounded p-1 text-ink-3 hover:bg-surface-3 hover:text-bad-ink" aria-label={t('feed.questions.deleteQuestion')}>
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

// --- People and classes -------------------------------------------------------------------

interface StaffMember {
  id: string
  name: string
  email: string
  role: string
  status: string
  subjects: string[]
  classes: string[]
}

// `label` is a translation key (admin namespace), translated where it is drawn.
const INSTITUTION_TYPES = [
  { value: 'primary', label: 'feed.people.types.primary' },
  { value: 'secondary', label: 'feed.people.types.secondary' },
  { value: 'mixed', label: 'feed.people.types.mixed' },
  { value: 'university', label: 'feed.people.types.university' },
]

/** Students, with each student's and parent's account: a teacher adds only into classes they teach, an administrator into any class in the school. */
function StudentsTab({ kinds, onChanged, isAdmin = false }: { kinds: Partial<Record<FeedKindKey, FeedKindInfo>>; onChanged: () => void; isAdmin?: boolean }) {
  const { t } = useTranslation('admin')
  const kind = kinds.students
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        {CLASSES.length
          ? <Trans t={t} i18nKey={isAdmin ? 'feed.students.introAdmin' : 'feed.students.introTeacher'} values={{ classes: CLASSES.map((c) => c.name).join(', ') }} components={[<strong key="0" className="text-ink" />]} />
          : isAdmin
            ? t('feed.students.noClassesAdmin')
            : t('feed.students.noClassesTeacher')}
      </p>
      {kind && CLASSES.length > 0 && <AddPanels kind={kind} onSaved={onChanged} formTitle={t('feed.students.formTitle')} />}
    </div>
  )
}

function PeopleTab({ kinds, onChanged }: { kinds: Partial<Record<FeedKindKey, FeedKindInfo>>; onChanged: () => void }) {
  const { t } = useTranslation('admin')
  const { notify } = useToast()
  const [section, setSection] = useState<'staff' | 'classes'>('staff')
  const [institution, setInstitution] = useState<{ name: string; district: string | null; type: string } | null>(null)
  const [staff, setStaff] = useState<StaffMember[] | null>(null)
  const loadStaff = useCallback(() => { api<StaffMember[]>('/feed/staff').then(setStaff).catch(() => setStaff([])) }, [])
  useEffect(() => { api<{ name: string; district: string | null; type: string }>('/feed/institution').then(setInstitution).catch(() => setInstitution(null)) }, [])
  useEffect(loadStaff, [loadStaff])

  const saveInstitution = async (e: FormEvent) => {
    e.preventDefault()
    if (!institution) return
    try {
      setInstitution(await api('/feed/institution', { method: 'PATCH', body: { name: institution.name, type: institution.type, district: institution.district ?? undefined } }))
      notify(t('feed.people.institutionSaved'))
      onChanged()
    } catch (error) {
      notify(t('feed.notSaved'), { tone: 'info', description: (error as Error).message })
    }
  }

  const kind = kinds[section]
  const saved = () => { onChanged(); if (section === 'staff') loadStaff() }
  return (
    <div className="space-y-6">
      {institution && (
        <Card>
          <CardHeader title={t('feed.people.institutionTitle')} description={t('feed.people.institutionDescription')} />
          <CardBody>
            <form onSubmit={saveInstitution} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-4">
              <TextField label={t('common:words.name')} value={institution.name} onChange={(e) => setInstitution({ ...institution, name: e.target.value })} className="sm:col-span-2" />
              <SelectField label={t('common:words.type')} value={institution.type} onChange={(e) => setInstitution({ ...institution, type: e.target.value })} options={INSTITUTION_TYPES.map((k) => ({ value: k.value, label: t(k.label) }))} />
              <Button type="submit">{t('common:actions.save')}</Button>
            </form>
          </CardBody>
        </Card>
      )}

      <div className="flex flex-wrap gap-2 text-sm" role="group" aria-label={t('feed.people.whatToAdd')}>
        {(['staff', 'classes'] as const).map((s) => (
          <button key={s} type="button" onClick={() => setSection(s)} className={`rounded-md px-3 py-1.5 ${section === s ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink-2 hover:bg-surface-2'}`}>
            {s === 'staff' ? t('feed.people.sectionStaff') : t('feed.people.sectionClasses')}
          </button>
        ))}
      </div>
      <p className="text-xs text-ink-3">{t('feed.people.order')}</p>
      {kind && <AddPanels key={section} kind={kind} onSaved={saved} formTitle={section === 'staff' ? t('feed.people.formStaff') : t('feed.people.formClass')} />}

      {section === 'staff' && (
        <Card>
          <CardHeader icon={<Users className="size-5" aria-hidden />} title={t('feed.people.staffAccounts')} />
          <CardBody>
            {staff === null ? (
              <p className="text-sm text-ink-3">{t('common:state.loading')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {staff.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span>
                      <span className="font-medium text-ink">{s.name}</span> <span className="text-ink-3">· {s.email}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                      <StatusBadge tone={s.role === 'admin' ? 'accent' : 'neutral'}>{s.role === 'admin' ? t('feed.people.roleAdmin') : t('feed.people.roleTeacher')}</StatusBadge>
                      {s.classes.length > 0 && <span>{s.classes.join(', ')}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  )
}
