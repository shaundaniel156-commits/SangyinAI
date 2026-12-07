import { useSyncExternalStore } from 'react'
import { contentLanguage, onContentLanguageChange, type Language } from './index'

/** The language the AI teaches and writes in, kept up to date when it is changed. */
export function useContentLanguage(): Language {
  return useSyncExternalStore(onContentLanguageChange, contentLanguage)
}
