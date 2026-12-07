import {
  Bell,
  BookOpenCheck,
  Building2,
  DatabaseZap,
  FileSearch,
  ClipboardList,
  FileBarChart2,
  GraduationCap,
  HeartHandshake,
  Home,
  LayoutDashboard,
  Library,
  LineChart,
  type LucideIcon,
  MessageSquareText,
  PencilRuler,
  School,
  Settings,
  Sparkles,
  Stethoscope,
  Target,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
  Wand2,
} from 'lucide-react'
import i18n from '../i18n'
import type { Role } from '../types'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Show in the mobile bottom bar (parent & student). */
  mobile?: boolean
  /** Short label for the mobile bottom bar. */
  mobileLabel?: string
}

export interface NavGroup {
  /** Names the Account group, whatever language its label is shown in. */
  id?: 'account'
  label?: string
  items: NavItem[]
}

/**
 * A menu item. Its texts (nav:items.<key>, nav:mobile.<key>) are read in the current language each time they are
 * shown, not when the app loads. `mobile`: true shows it in the mobile bottom bar; a key gives it a short label there.
 */
function item(key: string, to: string, icon: LucideIcon, mobile?: true | string): NavItem {
  return {
    to,
    icon,
    ...(mobile ? { mobile: true } : {}),
    get label() {
      return i18n.t(`nav:items.${key}`)
    },
    get mobileLabel() {
      return typeof mobile === 'string' ? i18n.t(`nav:mobile.${mobile}`) : undefined
    },
  }
}

/** A labelled group of menu items (nav:groups.<key>). */
function group(key: string, items: NavItem[]): NavGroup {
  return {
    ...(key === 'account' ? { id: 'account' as const } : {}),
    get label() {
      return i18n.t(`nav:groups.${key}`)
    },
    items,
  }
}

/** Role-aware navigation. Each role only sees the areas specified for it. */
export const NAVIGATION: Record<Role, NavGroup[]> = {
  teacher: [
    { items: [item('dashboard', '/dashboard', LayoutDashboard)] },
    group('learners', [
      item('students', '/students', GraduationCap),
      item('classes', '/classes', Users),
      item('addPeople', '/data?tab=people', UserPlus),
    ]),
    group('assessmentInsight', [
      item('assessments', '/assessments', ClipboardList),
      item('performance', '/performance', LineChart),
      item('diagnostics', '/diagnostics', Stethoscope),
      item('analyseExam', '/diagnostics/new', FileSearch),
      item('askAi', '/ask-ai', MessageSquareText),
      item('aiGuidance', '/guidance', Sparkles),
      item('aiAssessmentBuilder', '/ai-assessments', Wand2),
    ]),
    group('planning', [
      item('curriculum', '/curriculum', Library),
      item('manualFeed', '/data', DatabaseZap),
      item('reports', '/reports', FileBarChart2),
    ]),
    group('account', [item('notifications', '/notifications', Bell), item('settings', '/settings', Settings)]),
  ],
  admin: [
    { items: [item('dashboard', '/dashboard', LayoutDashboard)] },
    group('school', [
      item('academicStructure', '/admin/structure', Building2),
      item('users', '/admin/users', UserCog),
      item('teachers', '/admin/teachers', School),
      item('students', '/students', GraduationCap),
      item('classes', '/classes', Users),
    ]),
    group('academics', [
      item('askAi', '/ask-ai', MessageSquareText),
      item('curriculum', '/curriculum', Library),
      item('manualFeed', '/data', DatabaseZap),
      item('reports', '/reports', FileBarChart2),
    ]),
    group('account', [item('notifications', '/notifications', Bell), item('settings', '/settings', Settings)]),
  ],
  parent: [
    {
      items: [
        item('dashboard', '/parent/dashboard', Home, 'home'),
        item('myChildren', '/parent/children', Users),
        item('progress', '/parent/progress', TrendingUp, true),
        item('learningFocus', '/parent/focus', Target, 'focus'),
        item('homeSupport', '/parent/home-support', HeartHandshake, 'help'),
        item('askAi', '/ask-ai', Sparkles, 'askAi'),
      ],
    },
    group('account', [item('notifications', '/notifications', Bell, 'alerts'), item('profileSettings', '/settings', Settings)]),
  ],
  student: [
    {
      items: [
        item('dashboard', '/student/dashboard', Home, 'home'),
        item('myLearning', '/student/learning', BookOpenCheck, 'learning'),
        item('practice', '/student/practice', PencilRuler, true),
        item('progress', '/student/progress', TrendingUp, true),
        item('askAi', '/ask-ai', Sparkles, 'askAi'),
        item('feedback', '/student/feedback', MessageSquareText),
      ],
    },
    group('account', [item('notifications', '/notifications', Bell, 'alerts'), item('profileSettings', '/settings', Settings)]),
  ],
}

/** Page titles (nav:titles.<key>) for routes not directly listed in the navigation. */
const EXTRA_TITLES: { prefix: string; title: string }[] = [
  { prefix: '/students/', title: 'studentProfile' },
  { prefix: '/classes/', title: 'classDetails' },
  { prefix: '/assessments/new', title: 'createAssessment' },
  { prefix: '/assessments/import', title: 'importResults' },
  { prefix: '/assessments/', title: 'assessmentDetails' },
  { prefix: '/diagnostics/', title: 'diagnosticReport' },
  { prefix: '/guidance/', title: 'guidanceReview' },
  { prefix: '/ai-assessments/new', title: 'generateAssessment' },
  { prefix: '/ai-assessments/', title: 'reviewAiAssessment' },
]

export function titleForPath(role: Role, pathname: string): string {
  const extra = EXTRA_TITLES.find((e) => pathname.startsWith(e.prefix))
  if (extra) return i18n.t(`nav:titles.${extra.title}`)
  for (const group of NAVIGATION[role]) {
    for (const item of group.items) {
      if (pathname === item.to || pathname.startsWith(item.to + '/')) return item.label
    }
  }
  return 'Sangezi Academia'
}
