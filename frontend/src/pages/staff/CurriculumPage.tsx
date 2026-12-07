import { Building2, FolderOpen, Library, School, Star } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { FrameworkBadge } from '../../components/domain/FrameworkBadge'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { DemoNotice } from '../../components/ui/DemoNotice'
import { EmptyState } from '../../components/ui/EmptyState'
import { SelectField } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'
import { useToast } from '../../context/ToastContext'
import { CURRICULUM_FRAMEWORKS, FRAMEWORK_LABEL, getFramework } from '../../data/curriculum'
import { SCHOOL } from '../../data/school'
import { classesInScope, studentsInScope } from '../../data/selectors'
import { api } from '../../lib/api'
import type { CurriculumCompetency, CurriculumFramework, LearningObjective } from '../../types'
import { CurriculumTree, type ObjectiveEditing } from './curriculum/CurriculumTree'
import { FrameworkPicker } from './curriculum/FrameworkPicker'
import { HierarchyPath } from './curriculum/HierarchyPath'
import { PrerequisitesPanel, TopicSupportPanel } from './curriculum/TopicSupportPanel'

export function CurriculumPage() {
  const { t } = useTranslation('staffAi')
  const { role } = useSession()
  const { notify } = useToast()
  const isAdmin = role === 'admin'
  const { live } = useLiveData()
  // Bumped after adding or removing an objective, so the tree redraws without losing the selected level and topic.
  const [, setRevision] = useState(0)

  // Teachers and admins add their school's official objectives under the outline's statements (saved through the API).
  const editing: ObjectiveEditing | undefined =
    live && (role === 'teacher' || isAdmin)
      ? {
          onAdd: async (competency: CurriculumCompetency, code: string, text: string) => {
            try {
              const added = await api<LearningObjective>('/curriculum/objectives', { body: { competencyId: competency.id, code, text } })
              competency.objectives.push(added)
              setRevision((n) => n + 1)
              notify(t('curriculum.addedToast'), { description: t('curriculum.addedToastDescription', { code }) })
            } catch (error) {
              notify(t('curriculum.notSavedToast'), { tone: 'info', description: (error as Error).message })
              throw error
            }
          },
          onRemove: async (competency: CurriculumCompetency, objectiveId: string) => {
            try {
              await api(`/curriculum/objectives/${objectiveId}`, { method: 'DELETE' })
              competency.objectives.splice(competency.objectives.findIndex((o) => o.id === objectiveId), 1)
              setRevision((n) => n + 1)
              notify(t('curriculum.removedToast'), { tone: 'info' })
            } catch (error) {
              notify(t('curriculum.notRemovedToast'), { tone: 'info', description: (error as Error).message })
            }
          },
        }
      : undefined

  // Local preview state only — nothing is persisted.
  const [primary, setPrimary] = useState<CurriculumFramework>(SCHOOL.primaryFramework)
  const [frameworkId, setFrameworkId] = useState<CurriculumFramework>(SCHOOL.primaryFramework)
  const framework = getFramework(frameworkId)

  const [levelId, setLevelId] = useState(framework.levels[0]?.id ?? '')
  const level = framework.levels.find((l) => l.id === levelId) ?? framework.levels[0]
  const [subjectId, setSubjectId] = useState(level?.subjects[0]?.id ?? '')
  const subject = level?.subjects.find((s) => s.id === subjectId) ?? level?.subjects[0]
  const topics = subject?.topics ?? []

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(topics[0] ? [topics[0].id] : []))
  const [focusTopicId, setFocusTopicId] = useState<string | undefined>(topics[0]?.id)
  const focusTopic = topics.find((t) => t.id === focusTopicId)

  const resetTree = (nextTopics: typeof topics) => {
    setExpanded(new Set(nextTopics[0] ? [nextTopics[0].id] : []))
    setFocusTopicId(nextTopics[0]?.id)
  }

  const selectFramework = (id: CurriculumFramework) => {
    const f = getFramework(id)
    const l = f.levels[0]
    setFrameworkId(id)
    setLevelId(l?.id ?? '')
    setSubjectId(l?.subjects[0]?.id ?? '')
    resetTree(l?.subjects[0]?.topics ?? [])
  }

  const selectLevel = (id: string) => {
    const l = framework.levels.find((x) => x.id === id)
    setLevelId(id)
    setSubjectId(l?.subjects[0]?.id ?? '')
    resetTree(l?.subjects[0]?.topics ?? [])
  }

  const selectSubject = (id: string) => {
    setSubjectId(id)
    resetTree(level?.subjects.find((s) => s.id === id)?.topics ?? [])
  }

  const toggleTopic = (id: string) => {
    const next = new Set(expanded)
    if (next.has(id)) next.delete(id)
    else {
      next.add(id)
      setFocusTopicId(id)
    }
    setExpanded(next)
  }

  const scopedClasses = classesInScope(role)
  const classCounts: Record<CurriculumFramework, number> = {
    uganda: scopedClasses.filter((c) => c.framework === 'uganda').length,
    cambridge: scopedClasses.filter((c) => c.framework === 'cambridge').length,
    institution: scopedClasses.filter((c) => c.framework === 'institution').length,
  }
  const frameworkClasses = scopedClasses.filter((c) => c.framework === frameworkId)
  const levelClasses = frameworkClasses.filter((c) => level && c.level.includes(level.name))
  const levelClassIds = new Set(levelClasses.map((c) => c.id))
  const levelStudents = studentsInScope(role).filter((s) => levelClassIds.has(s.classId))

  const setAsPrimary = () => {
    setPrimary(frameworkId)
    notify(t('curriculum.primaryToast', { name: framework.name }), {
      description: t('curriculum.primaryToastDescription'),
      tone: 'info',
    })
  }

  const competencyCount = focusTopic?.competencies.length
  const objectiveCount = focusTopic?.competencies.reduce((n, c) => n + c.objectives.length, 0)

  return (
    <>
      <PageHeader
        title={t('curriculum.title')}
        description={t('curriculum.description')}
        meta={<FrameworkBadge framework={primary} />}
        actions={
          isAdmin ? (
            <ButtonLink to="/admin/structure" variant="secondary" icon={<Building2 className="size-4" aria-hidden />}>
              {t('curriculum.perClass')}
            </ButtonLink>
          ) : undefined
        }
      />

      <DemoNotice className="mb-6">
        <Trans t={t} i18nKey={editing ? 'curriculum.noticeEditing' : 'curriculum.notice'} components={[<strong key="0" className="font-semibold text-ink" />]} />
      </DemoNotice>

      <section aria-labelledby="framework-heading">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="framework-heading" className="text-[15px] font-semibold text-ink">
              {t('curriculum.frameworkHeading')}
            </h2>
            <p className="text-sm text-ink-3">
              {isAdmin
                ? t('curriculum.frameworkAdmin')
                : t('curriculum.frameworkTeacher')}
            </p>
          </div>
          {isAdmin && (
            <Button
              variant={frameworkId === primary ? 'secondary' : 'primary'}
              disabled={frameworkId === primary}
              onClick={setAsPrimary}
              icon={<Star className="size-4" aria-hidden />}
            >
              {frameworkId === primary ? t('curriculum.isPrimary') : t('curriculum.setPrimary')}
            </Button>
          )}
        </div>
        <FrameworkPicker
          frameworks={CURRICULUM_FRAMEWORKS}
          value={frameworkId}
          onChange={selectFramework}
          primary={primary}
          classCounts={classCounts}
        />
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            icon={<Library className="size-5" aria-hidden />}
            title={t('curriculum.browser')}
            description={t('curriculum.outline', { name: framework.name })}
          />
          <div className="space-y-4 border-b border-line px-5 py-4">
            <HierarchyPath
              steps={[
                { kind: t('curriculum.frameworkHeading'), value: framework.shortName },
                { kind: t('curriculum.level'), value: level?.name },
                { kind: t('common:words.subject'), value: subject?.name },
                { kind: t('common:words.topic'), value: focusTopic?.name },
                { kind: t('common:words.competency'), value: competencyCount !== undefined ? t('curriculum.listed', { count: competencyCount }) : undefined },
                { kind: t('curriculum.objective'), value: objectiveCount !== undefined ? t('curriculum.listed', { count: objectiveCount }) : undefined },
              ]}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectField
                label={t('curriculum.level')}
                value={level?.id ?? ''}
                onChange={(e) => selectLevel(e.target.value)}
                options={framework.levels.map((l) => ({ value: l.id, label: `${l.name} · ${l.stage}` }))}
              />
              <SelectField
                label={t('common:words.subject')}
                value={subject?.id ?? ''}
                onChange={(e) => selectSubject(e.target.value)}
                disabled={!level?.subjects.length}
                options={
                  level?.subjects.length
                    ? level.subjects.map((s) => ({ value: s.id, label: s.name }))
                    : [{ value: '', label: t('curriculum.noSubjects') }]
                }
              />
            </div>
          </div>
          {topics.length ? (
            <CurriculumTree topics={topics} expanded={expanded} onToggle={toggleTopic} editing={editing} />
          ) : (
            <EmptyState
              icon={FolderOpen}
              title={subject ? t('curriculum.emptyTopicsTitle') : t('curriculum.emptySubjectsTitle')}
              description={
                subject
                  ? t('curriculum.emptyTopics', { subject: subject.name, level: level?.name })
                  : t('curriculum.emptySubjects', { level: level?.name ?? t('curriculum.thisLevel') })
              }
            />
          )}
        </Card>

        <div className="space-y-6">
          {topics.length > 0 && <TopicSupportPanel topics={topics} students={levelStudents} />}
          {topics.length > 0 && <PrerequisitesPanel topics={topics} />}
          <Card>
            <CardHeader
              icon={<School className="size-5" aria-hidden />}
              title={t('curriculum.classesTitle')}
              description={isAdmin ? t('curriculum.classesAdmin') : t('curriculum.classesTeacher')}
            />
            <CardBody>
              {frameworkClasses.length ? (
                <ul className="space-y-2">
                  {frameworkClasses.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink">{c.name}</span>
                        <span className="block truncate text-xs text-ink-3">{c.level}</span>
                      </span>
                      <span className="tabular shrink-0 text-ink-3">{t('shared.students', { count: c.studentCount })}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-3">{t('curriculum.noClasses', { framework: FRAMEWORK_LABEL[frameworkId] })}</p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  )
}
