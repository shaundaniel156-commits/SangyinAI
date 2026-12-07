import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card, CardHeader } from '../../../../components/ui/Card'
import { Flag } from '../../../../components/ui/Flag'
import { LANGUAGES, uiLanguage, type Language } from '../../../../i18n'
import { chooseContentLanguage, chooseUiLanguage } from '../../../../i18n/account'
import { useContentLanguage } from '../../../../i18n/useContentLanguage'
import { cn } from '../../../../lib/cn'

/**
 * Two separate choices: the language of the screens, and the language the AI teaches and writes in.
 * Both apply at once and are saved on the account, so they come back on another device.
 */
export function LanguageSection() {
  const { t } = useTranslation('settings')
  const content = useContentLanguage()
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t('language.screenTitle')} description={t('language.screenDescription')} />
        <LanguageChoice name="ui-language" legend={t('language.screenTitle')} value={uiLanguage()} onChange={chooseUiLanguage} />
      </Card>
      <Card>
        <CardHeader title={t('language.contentTitle')} description={t('language.contentDescription')} />
        <LanguageChoice name="content-language" legend={t('language.contentTitle')} value={content} onChange={chooseContentLanguage} />
        <p className="border-t border-line px-5 py-4 text-sm text-ink-3">{t('language.contentNote')}</p>
      </Card>
    </div>
  )
}

function LanguageChoice({ name, legend, value, onChange }: { name: string; legend: string; value: Language; onChange: (language: Language) => void }) {
  return (
    <fieldset className="p-5">
      <legend className="sr-only">{legend}</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {LANGUAGES.map((l) => {
          const active = value === l.code
          return (
            <label
              key={l.code}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-500',
                active ? 'border-brand-500 bg-brand-soft' : 'border-line hover:bg-surface-2',
              )}
            >
              <input type="radio" name={name} value={l.code} checked={active} onChange={() => onChange(l.code)} className="sr-only" />
              <Flag language={l.code} className="h-5 w-7" />
              <span className="flex-1 text-sm font-medium text-ink" lang={l.code}>
                {l.name}
              </span>
              {active && <Check className="size-4 text-brand-ink" aria-hidden />}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
