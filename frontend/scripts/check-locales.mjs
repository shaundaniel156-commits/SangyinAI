// Checks the translation files: every namespace exists in all three languages with exactly the same keys,
// the same {{placeholders}}, and no empty texts. Run: node scripts/check-locales.mjs [namespace ...]
import fs from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..', 'src', 'locales')
const languages = ['en', 'sw', 'lg']
const only = process.argv.slice(2)
const flatten = (obj, prefix = '', out = {}) => {
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') flatten(v, `${prefix}${k}.`, out)
    else out[prefix + k] = v
  }
  return out
}
const placeholders = (s) => [...String(s).matchAll(/\{\{\s*([\w.]+)[^}]*\}\}|<\/?\d+>/g)].map((m) => m[0].replace(/\s/g, '')).sort().join(',')
const namespaces = fs.readdirSync(path.join(root, 'en')).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).filter((n) => !only.length || only.includes(n))
let problems = 0
const say = (m) => { problems++; console.log(m) }
for (const ns of namespaces) {
  const data = {}
  for (const l of languages) {
    const file = path.join(root, l, `${ns}.json`)
    if (!fs.existsSync(file)) { say(`${l}/${ns}.json is missing`); continue }
    try { data[l] = flatten(JSON.parse(fs.readFileSync(file, 'utf8'))) } catch (e) { say(`${l}/${ns}.json is not valid JSON: ${e.message}`) }
  }
  if (!data.en) continue
  for (const l of languages.slice(1)) {
    if (!data[l]) continue
    for (const k of Object.keys(data.en)) {
      if (!(k in data[l])) say(`${l}/${ns}: missing key ${k}`)
      else if (placeholders(data.en[k]) !== placeholders(data[l][k])) say(`${l}/${ns}: placeholders differ in ${k}`)
    }
    for (const k of Object.keys(data[l])) if (!(k in data.en)) say(`${l}/${ns}: extra key ${k}`)
  }
  for (const l of languages) for (const [k, v] of Object.entries(data[l] ?? {})) if (typeof v !== 'string' || !v.trim()) say(`${l}/${ns}: empty text at ${k}`)
  console.log(`${ns}: ${Object.keys(data.en).length} keys`)
}
console.log(problems ? `${problems} problem(s)` : 'All translation files match.')
process.exit(problems ? 1 : 0)
