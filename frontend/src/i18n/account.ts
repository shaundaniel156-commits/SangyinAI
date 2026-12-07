import { api, getAuthToken, type AuthProfile } from '../lib/api'
import { contentLanguage, isLanguage, languageChosenHere, setContentLanguage, setUiLanguage, uiLanguage, type Language } from './index'

/** Saves a language choice on the signed-in account, so it follows the person to another device. Quietly skipped when signed out or offline. */
export function saveLanguagesToAccount(choice: { uiLanguage?: Language; contentLanguage?: Language }): void {
  if (!getAuthToken()) return
  void api('/auth/preferences', { method: 'PATCH', body: choice }).catch(() => undefined)
}

/**
 * At sign-in: the languages saved on the account win, so they come back on any device. An account that has never
 * chosen takes the choice made on this device (for example on the sign-in page) and keeps it.
 */
export function applyAccountLanguages(profile: AuthProfile): void {
  const here = languageChosenHere()
  const missing: { uiLanguage?: Language; contentLanguage?: Language } = {}
  if (isLanguage(profile.uiLanguage)) void setUiLanguage(profile.uiLanguage)
  else if (here.ui) missing.uiLanguage = uiLanguage()
  if (isLanguage(profile.contentLanguage)) setContentLanguage(profile.contentLanguage)
  else if (here.content) missing.contentLanguage = contentLanguage()
  if (missing.uiLanguage || missing.contentLanguage) saveLanguagesToAccount(missing)
}

/** Changes the language of the screens now, and remembers it on this device and on the account. */
export function chooseUiLanguage(language: Language): void {
  void setUiLanguage(language)
  saveLanguagesToAccount({ uiLanguage: language })
}

/** Changes the language the AI teaches and writes in, and remembers it on this device and on the account. */
export function chooseContentLanguage(language: Language): void {
  setContentLanguage(language)
  saveLanguagesToAccount({ contentLanguage: language })
}
