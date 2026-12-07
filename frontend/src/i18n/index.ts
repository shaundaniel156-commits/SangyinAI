import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { readStorage, writeStorage } from '../lib/storage'

/**
 * The app's languages. Texts live in src/locales/<language>/<namespace>.json, one file per area of the app
 * (common, nav, auth, admin, ...). English is built into the app; Kiswahili and Luganda are fetched the first
 * time they are chosen. A text missing in one language shows in English.
 */
export type Language = 'en' | 'sw' | 'lg'

export const LANGUAGES: { code: Language; name: string; english: string }[] = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'sw', name: 'Kiswahili', english: 'Kiswahili' },
  { code: 'lg', name: 'Luganda', english: 'Luganda' },
]

const UI_KEY = 'sangyin.lang'
const CONTENT_KEY = 'sangyin.contentLang'

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'sw' || value === 'lg'
}

type Bundle = Record<string, unknown>
const english = import.meta.glob<Bundle>('../locales/en/*.json', { eager: true, import: 'default' })
const others = import.meta.glob<Bundle>('../locales/{sw,lg}/*.json', { import: 'default' })

const namespaceOf = (path: string) => path.split('/').pop()!.replace('.json', '')
const NAMESPACES = Object.keys(english).map(namespaceOf)
const loaded = new Set<Language>(['en'])

/** Fetches a language's texts (once). */
async function load(language: Language): Promise<void> {
  if (loaded.has(language)) return
  const paths = Object.keys(others).filter((p) => p.includes(`/locales/${language}/`))
  const bundles = await Promise.all(paths.map((p) => others[p]!()))
  paths.forEach((p, i) => i18n.addResourceBundle(language, namespaceOf(p), bundles[i], true, true))
  loaded.add(language)
}

/** The language of the screens. */
export function uiLanguage(): Language {
  return isLanguage(i18n.language) ? i18n.language : 'en'
}

/** Changes the language of the screens at once, and remembers it on this device. */
export async function setUiLanguage(language: Language): Promise<void> {
  try {
    await load(language)
  } catch {
    return // the texts could not be fetched (offline): stay in the current language
  }
  await i18n.changeLanguage(language)
  writeStorage(UI_KEY, language)
  document.documentElement.lang = language
}

/** The language the AI teaches and writes in, kept apart from the language of the screens. */
export function contentLanguage(): Language {
  const stored = readStorage(CONTENT_KEY)
  return isLanguage(stored) ? stored : 'en'
}

const contentListeners = new Set<() => void>()
export function setContentLanguage(language: Language): void {
  writeStorage(CONTENT_KEY, language)
  contentListeners.forEach((listener) => listener())
}
export function onContentLanguageChange(listener: () => void): () => void {
  contentListeners.add(listener)
  return () => contentListeners.delete(listener)
}

/** True when a language was chosen on this device (and not just the English it starts in). */
export function languageChosenHere(): { ui: boolean; content: boolean } {
  return { ui: isLanguage(readStorage(UI_KEY)), content: isLanguage(readStorage(CONTENT_KEY)) }
}

/** Starts i18next. Called once, before the app is drawn. */
export async function initI18n(): Promise<void> {
  const resources: Record<string, Bundle> = {}
  for (const [path, bundle] of Object.entries(english)) resources[namespaceOf(path)] = bundle
  await i18n.use(initReactI18next).init({
    resources: { en: resources },
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: ['en', 'sw', 'lg'],
    ns: NAMESPACES,
    defaultNS: 'common',
    interpolation: { escapeValue: false }, // React escapes what it draws
    returnNull: false,
    saveMissing: import.meta.env.DEV,
    missingKeyHandler: (languages, namespace, key) => console.warn(`[i18n] missing text: ${namespace}:${key} (${languages.join(', ')})`),
  })
  const stored = readStorage(UI_KEY)
  if (isLanguage(stored) && stored !== 'en') await setUiLanguage(stored)
  document.documentElement.lang = uiLanguage()
}

export default i18n
