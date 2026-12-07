import { Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'
import { inputClasses } from './Field'

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label?: string
  className?: string
}

export function SearchBar({ value, onChange, placeholder, label, className }: SearchBarProps) {
  const { t } = useTranslation('ui')
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? t('search.placeholder')}
        aria-label={label ?? t('common:actions.search')}
        className={cn(inputClasses, 'h-10 pl-9')}
      />
    </div>
  )
}
