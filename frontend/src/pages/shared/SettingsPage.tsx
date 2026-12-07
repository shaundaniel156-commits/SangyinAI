import { Bell, BookOpenCheck, Building2, Languages, LockKeyhole, Palette, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react'
import { useState, type ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { useSession } from '../../context/SessionContext'
import type { Role } from '../../types'
import { AppearanceSection } from './components/settings/AppearanceSection'
import { CurriculumSection } from './components/settings/CurriculumSection'
import { LanguageSection } from './components/settings/LanguageSection'
import { NotificationPrefsSection } from './components/settings/NotificationPrefsSection'
import { PrivacySection } from './components/settings/PrivacySection'
import { ProfileSection } from './components/settings/ProfileSection'
import { SchoolSection } from './components/settings/SchoolSection'
import { SecuritySection } from './components/settings/SecuritySection'
import { SettingsNav } from './components/settings/SettingsNav'

type SectionId = 'profile' | 'school' | 'curriculum' | 'notifications' | 'privacy' | 'appearance' | 'language' | 'security'

// Each section's name is the text settings:sections.<id>.
const SECTIONS: { id: SectionId; icon: LucideIcon; roles: Role[]; component: ComponentType }[] = [
  { id: 'profile', icon: UserRound, roles: ['teacher', 'admin', 'parent', 'student'], component: ProfileSection },
  { id: 'school', icon: Building2, roles: ['admin'], component: SchoolSection },
  { id: 'curriculum', icon: BookOpenCheck, roles: ['teacher', 'admin'], component: CurriculumSection },
  { id: 'notifications', icon: Bell, roles: ['teacher', 'admin', 'parent', 'student'], component: NotificationPrefsSection },
  { id: 'privacy', icon: LockKeyhole, roles: ['teacher', 'admin', 'parent', 'student'], component: PrivacySection },
  { id: 'appearance', icon: Palette, roles: ['teacher', 'admin', 'parent', 'student'], component: AppearanceSection },
  { id: 'language', icon: Languages, roles: ['teacher', 'admin', 'parent', 'student'], component: LanguageSection },
  { id: 'security', icon: ShieldCheck, roles: ['teacher', 'admin', 'parent', 'student'], component: SecuritySection },
]

export function SettingsPage() {
  const { t } = useTranslation('settings')
  const { role } = useSession()
  const sections = SECTIONS.filter((s) => s.roles.includes(role))
  // A link can open a section directly: /settings?section=language
  const [params] = useSearchParams()
  const [active, setActive] = useState<SectionId>(() => (params.get('section') as SectionId | null) ?? 'profile')
  const current = sections.find((s) => s.id === active) ?? sections[0]!
  const Section = current.component
  const personal = role === 'parent' || role === 'student'

  return (
    <>
      <PageHeader title={personal ? t('page.titlePersonal') : t('page.title')} description={personal ? t('page.descriptionPersonal') : t('page.description')} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <SettingsNav items={sections.map((s) => ({ id: s.id, label: t(`sections.${s.id}`), icon: s.icon }))} value={current.id} onChange={setActive} />
        </aside>
        <div className="min-w-0 max-w-3xl" key={current.id}>
          <Section />
        </div>
      </div>
    </>
  )
}
