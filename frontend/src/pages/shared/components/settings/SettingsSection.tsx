import { Save } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../../components/ui/Button'
import { Card, CardHeader } from '../../../../components/ui/Card'

interface SettingsSectionProps {
  title: string
  description?: string
  children: ReactNode
  /** The Save button's label ("Save changes" when not given); false for a section with nothing to save. */
  saveLabel?: string | false
  /** What Save does. A section without it shows no Save button. */
  onSave?: () => Promise<void> | void
}

/** Card wrapper for one settings section, with a Save button when there is something to save. */
export function SettingsSection({ title, description, children, saveLabel, onSave }: SettingsSectionProps) {
  const { t } = useTranslation()
  const label = saveLabel === undefined ? t('actions.saveChanges') : saveLabel
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (onSave) void onSave()
  }
  return (
    <Card>
      <form onSubmit={submit}>
        <CardHeader title={title} description={description} />
        <div className="p-5">{children}</div>
        {label && onSave && (
          <div className="flex justify-end border-t border-line px-5 py-4">
            <Button type="submit" icon={<Save className="size-4" aria-hidden />}>
              {label}
            </Button>
          </div>
        )}
      </form>
    </Card>
  )
}
