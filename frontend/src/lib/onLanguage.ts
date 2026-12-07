import i18n from '../i18n'

/**
 * Runs `update` once the texts are ready, and again each time the language of the screens changes. For a text that
 * is exported as a plain value (e.g. NO_RESULTS) and so cannot be translated at the moment it is read.
 */
export function onLanguage(update: () => void): void {
  const run = () => {
    if (i18n.isInitialized) update()
  }
  i18n.on('initialized', run)
  i18n.on('languageChanged', run)
  run()
}
