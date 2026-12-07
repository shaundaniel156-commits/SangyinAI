import { BellOff, CheckCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NotificationItem } from '../../components/domain/NotificationItem'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Tabs } from '../../components/ui/Tabs'
import { useNotifications } from '../../context/NotificationsContext'
import { useSession } from '../../context/SessionContext'
import type { NotificationKind } from '../../types'

type Filter = 'all' | 'unread' | NotificationKind

/** Display order for kind filters (only kinds present for the role are shown). */
const KIND_ORDER: NotificationKind[] = [
  'assessment_results',
  'guidance_review',
  'student_attention',
  'parent_communication',
  'practice_update',
  'system',
]

export function NotificationsPage() {
  const { t } = useTranslation('shared')
  const { role } = useSession()
  const { items, unreadCount, markRead, markAllRead } = useNotifications()
  const [filter, setFilter] = useState<Filter>('all')
  const simple = role === 'parent' || role === 'student'

  const tabs = useMemo(() => {
    const kinds = KIND_ORDER.filter((k) => items.some((n) => n.kind === k))
    return [
      { id: 'all' as Filter, label: t('notifications.tabs.all'), count: items.length },
      { id: 'unread' as Filter, label: t('notifications.tabs.unread'), count: unreadCount },
      ...kinds.map((k) => ({ id: k as Filter, label: t(`notifications.kinds.${k}`), count: items.filter((n) => n.kind === k).length })),
    ]
  }, [items, unreadCount, t])

  const visible = items.filter((n) => (filter === 'all' ? true : filter === 'unread' ? !n.read : n.kind === filter))

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        description={
          simple ? t('notifications.descriptionSimple') : t('notifications.descriptionStaff')
        }
        actions={
          <Button variant="secondary" onClick={markAllRead} disabled={unreadCount === 0} icon={<CheckCheck className="size-4" aria-hidden />}>
            {t('notifications.markAllRead')}
          </Button>
        }
      />

      <Card className="mx-auto max-w-3xl overflow-hidden">
        <Tabs label={t('notifications.filterLabel')} tabs={tabs} value={filter} onChange={setFilter} className="px-3" />
        {visible.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title={filter === 'unread' ? t('notifications.emptyUnreadTitle') : t('notifications.emptyTitle')}
            description={filter === 'unread' ? t('notifications.emptyUnreadDescription') : t('notifications.emptyDescription')}
            action={
              filter !== 'all' ? (
                <Button variant="ghost" size="sm" onClick={() => setFilter('all')}>
                  {t('notifications.showAll')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {visible.map((n) => (
              <li key={n.id}>
                <NotificationItem notification={n} onOpen={(item) => markRead(item.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
