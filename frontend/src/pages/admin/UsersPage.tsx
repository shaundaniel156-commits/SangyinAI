import { KeyRound, Trash2, UserPlus, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { FilterBar } from '../../components/ui/FilterBar'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchBar } from '../../components/ui/SearchBar'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { USER_ACCOUNTS, type UserAccount } from '../../data/adminUsers'
import { ROLE_LABEL } from '../../data/users'
import type { Role } from '../../types'
import { ACCOUNT_STATUS_KEY, AccountStatusBadge } from './components/AccountStatusBadge'
import { DeleteUserModal } from './components/DeleteUserModal'
import { InviteModal } from './components/InviteModal'
import { SetPasswordModal } from './components/SetPasswordModal'
import { useLiveData } from '../../context/LiveDataContext'
import { useSession } from '../../context/SessionContext'

const ROLES: Role[] = ['teacher', 'admin', 'parent', 'student']

export function UsersPage() {
  const { t } = useTranslation('admin')
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('all')
  const [status, setStatus] = useState('all')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [toDelete, setToDelete] = useState<UserAccount | null>(null)
  const [toReset, setToReset] = useState<UserAccount | null>(null)
  const { user: me } = useSession()
  // In the list below: it is worked out again each time the data is reloaded.
  const { version } = useLiveData()

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return USER_ACCOUNTS.filter(
      (u) =>
        (role === 'all' || u.role === role) &&
        (status === 'all' || u.status === status) &&
        (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
    )
    // `version` is here on purpose: the data lists are refilled in place on a reload, so nothing else changes.
  }, [query, role, status, version])

  const counts = ROLES.map((r) => ({ role: r, count: USER_ACCOUNTS.filter((u) => u.role === r).length }))

  return (
    <>
      <PageHeader
        title={t('users.title')}
        description={t('users.description')}
        actions={
          <Button onClick={() => setInviteOpen(true)} icon={<UserPlus className="size-4" aria-hidden />}>
            {t('users.invite')}
          </Button>
        }
        meta={counts.map((c) => (
          <StatusBadge key={c.role} tone="neutral">
            {ROLE_LABEL[c.role]}: <span className="tabular">{c.count}</span>
          </StatusBadge>
        ))}
      />

      <Card>
        <div className="border-b border-line p-4">
          <FilterBar
            search={<SearchBar value={query} onChange={setQuery} placeholder={t('users.searchPlaceholder')} label={t('users.searchLabel')} />}
            filters={[
              {
                id: 'role',
                label: t('users.filterRole'),
                value: role,
                onChange: setRole,
                options: [{ value: 'all', label: t('users.allRoles') }, ...ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))],
              },
              {
                id: 'status',
                label: t('filters.byStatus'),
                value: status,
                onChange: setStatus,
                options: [
                  { value: 'all', label: t('filters.allStatuses') },
                  ...Object.entries(ACCOUNT_STATUS_KEY).map(([value, key]) => ({ value, label: t(key) })),
                ],
              },
            ]}
          />
        </div>
        <DataTable<UserAccount>
          caption={t('users.caption')}
          rows={rows}
          rowKey={(u) => `${u.role}-${u.id}`}
          empty={<EmptyState icon={UserX} title={t('users.emptyTitle')} description={t('filters.tryDifferent')} />}
          columns={[
            {
              id: 'name',
              header: t('common:words.name'),
              cell: (u) => (
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar initials={u.initials} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{u.name}</p>
                    <p className="truncate text-xs text-ink-3">{u.email}</p>
                  </div>
                </div>
              ),
            },
            { id: 'role', header: t('users.role'), cell: (u) => <span className="whitespace-nowrap text-ink-2">{ROLE_LABEL[u.role]}</span> },
            { id: 'detail', header: t('users.linkedTo'), hideBelow: 'lg', cell: (u) => <span className="text-ink-2">{u.detail}</span> },
            { id: 'status', header: t('common:words.status'), hideBelow: 'sm', cell: (u) => <AccountStatusBadge status={u.status} /> },
            { id: 'last', header: t('users.lastActive'), hideBelow: 'md', className: 'whitespace-nowrap text-ink-2', cell: (u) => u.lastActive },
            {
              id: 'actions',
              header: '',
              align: 'right',
              cell: (u) => (
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setToReset(u)} icon={<KeyRound className="size-4" aria-hidden />} aria-label={t('users.setPasswordFor', { name: u.name })}>
                    <span className="hidden sm:inline">{t('common:words.password')}</span>
                  </Button>
                  {u.id !== me.id && (
                    <Button variant="ghost" size="sm" onClick={() => setToDelete(u)} icon={<Trash2 className="size-4" aria-hidden />} aria-label={t('users.deleteName', { name: u.name })}>
                      <span className="hidden sm:inline">{t('common:actions.delete')}</span>
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <DeleteUserModal user={toDelete} onClose={() => setToDelete(null)} />
      <SetPasswordModal user={toReset} onClose={() => setToReset(null)} />
    </>
  )
}
