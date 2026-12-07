import { Clock, HeartHandshake, MessageSquareText, Printer, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { DemoNotice } from '../../components/ui/DemoNotice'
import { PageHeader } from '../../components/ui/PageHeader'
import { NO_RESULTS } from '../../lib/competency'
import { formatDate } from '../../lib/format'
import { ChildSwitcher } from './components/ChildSwitcher'
import { getChildSummary } from './components/childSummary'
import { useSelectedChild } from './components/useSelectedChild'

export function ParentHomeSupportPage() {
  const { t } = useTranslation('parent')
  const { children, child, setChildId } = useSelectedChild()
  const summary = getChildSummary(child)
  const today = formatDate(new Date().toISOString())
  const tip = summary.tips[0]
  // Kept within a single 160-character SMS for low-cost delivery.
  const status = summary.focus ? t('homeSupport.smsWorking', { name: child.name, topic: summary.focus }) : t('homeSupport.smsNoResults', { name: child.name })
  const sms = (tip ? t('homeSupport.sms', { status, tip: t('homeSupport.smsTip', { title: tip.title, minutes: tip.minutes }) }) : t('homeSupport.smsNoTip', { status })).slice(0, 160)

  return (
    <>
      <div className="no-print">
        <PageHeader
          title={t('homeSupport.title')}
          description={t('homeSupport.description')}
          actions={
            <>
              <ChildSwitcher childList={children} value={child.id} onChange={setChildId} />
              <Button variant="secondary" icon={<Printer className="size-4" aria-hidden />} onClick={() => window.print()}>
                {t('homeSupport.print')}
              </Button>
            </>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card as="article" className="print:border-0 print:shadow-none">
            <div className="border-b border-line px-5 py-4">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-3">{t('homeSupport.noteLabel')}</p>
              <h2 className="mt-1 text-lg font-semibold text-ink">{child.name}</h2>
              <p className="text-sm text-ink-3">
                {summary.className} · {today}
              </p>
            </div>
            <CardBody className="space-y-5">
              <div>
                <p className="text-sm text-ink-3">{t('shared.currentLearningFocus')}</p>
                <p className="text-base font-semibold text-ink">{summary.focus || NO_RESULTS}</p>
              </div>

              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <HeartHandshake className="size-4 text-accent-600" aria-hidden />
                  {t('shared.howYouCanHelp')}
                </h3>
                <ol className="mt-3 space-y-3">
                  {summary.tips.map((item, i) => (
                    <li key={item.id} className="flex gap-3 rounded-lg border border-line p-3.5">
                      <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">{item.title}</p>
                        <p className="mt-0.5 text-sm text-ink-2">{item.tip}</p>
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-ink-3">
                          <Clock className="size-3.5" aria-hidden />
                          {t('shared.aboutMinutes', { minutes: item.minutes })}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {summary.strengths.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Sparkles className="size-4 text-good" aria-hidden />
                    {t('homeSupport.praiseTitle')}
                  </h3>
                  <p className="mt-1 text-sm text-ink-2">
                    {t('homeSupport.praise', { topics: summary.strengths.map((s) => s.name).join(', ') })}
                  </p>
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="no-print space-y-4">
          <Card>
            <CardHeader title={t('homeSupport.tipsTitle')} />
            <CardBody>
              <ul className="list-disc space-y-2 pl-5 text-sm text-ink-2">
                <li>{t('homeSupport.tip1')}</li>
                <li>{t('homeSupport.tip2')}</li>
                <li>{t('homeSupport.tip3')}</li>
                <li>{t('homeSupport.tip4')}</li>
              </ul>
            </CardBody>
          </Card>
          <Card>
            <CardHeader
              title={t('homeSupport.smsTitle')}
              description={t('homeSupport.smsDescription')}
              icon={<MessageSquareText className="size-5" aria-hidden />}
            />
            <CardBody>
              <p className="rounded-2xl rounded-bl-sm bg-surface-3 px-4 py-3 text-sm text-ink">{sms}</p>
              <p className="tabular mt-2 text-xs text-ink-3">{t('homeSupport.smsCount', { length: sms.length })}</p>
            </CardBody>
          </Card>
          <DemoNotice>{t('homeSupport.notice')}</DemoNotice>
        </div>
      </div>
    </>
  )
}
