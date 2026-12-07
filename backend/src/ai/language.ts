import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import { prisma } from '../db/client.ts'

// The language the AI writes learning content in: English, Kiswahili or Luganda. Each person chooses theirs
// (saved on their account as contentLanguage); a teacher's form can also choose one for a single request.

export type ContentLanguage = 'en' | 'sw' | 'lg'
export const ContentLanguageSchema = z.enum(['en', 'sw', 'lg'])
// For a request's optional `language` field: a value that is not one of the three is ignored, not refused.
export const BodyLanguageSchema = ContentLanguageSchema.optional().catch(undefined)

const valid = (value: unknown): ContentLanguage | null => {
  const parsed = ContentLanguageSchema.safeParse(typeof value === 'string' ? value.trim().toLowerCase() : value)
  return parsed.success ? parsed.data : null
}

/**
 * The content language for this request: the form's own choice (the body's `language`) first, then the
 * X-Content-Language header the app sends, then the language saved on the signed-in user's account, then English.
 * Anything that is not en, sw or lg is ignored.
 */
export async function contentLanguageOf(request: FastifyRequest, bodyLanguage?: unknown): Promise<ContentLanguage> {
  const chosen = valid(bodyLanguage) ?? valid(request.headers['x-content-language'])
  if (chosen) return chosen
  const id = request.user?.sub
  if (!id) return 'en'
  // A failure here must never stop the AI answering: English, as before.
  const saved = await prisma.user.findUnique({ where: { id }, select: { contentLanguage: true } }).catch(() => null)
  return valid(saved?.contentLanguage) ?? 'en'
}

const NAME: Record<Exclude<ContentLanguage, 'en'>, string> = { sw: 'Kiswahili', lg: 'Luganda' }
const STANDARD: Record<Exclude<ContentLanguage, 'en'>, string> = {
  sw: 'standard Kiswahili (Kiswahili sanifu), as it is taught and used in Uganda and East Africa',
  lg: 'natural, grammatical Luganda, as it is spoken and written in Uganda, in the standard spelling',
}

/** The language's own name, for a prompt. */
export const languageName = (language: ContentLanguage): string => (language === 'en' ? 'English' : NAME[language])

/**
 * The rules added to a prompt so the AI writes in the content language. Empty for English, so English prompts
 * stay exactly as they were.
 */
export function languageInstruction(language: ContentLanguage): string {
  if (language === 'en') return ''
  const name = NAME[language]
  return `LANGUAGE: write in ${name}. This rule comes before any instruction above to write in English.
Write every text a learner, a teacher or a parent will read in ${STANDARD[language]}: questions, answer options, explanations, feedback, messages, notes, plans, steps, titles and replies. Where the instructions above say "simple English", write simple, clear ${name} at the same level instead. Write whole sentences in ${name}: do not mix English sentences in, and do not add an English translation.
Information you are given may be in English (a teacher's notes, a report, reference material, a model answer, evidence). Read it as it is and write your own text in ${name}.

Keep these exactly as they are, never translated:
- Mathematical formulas, numbers, units and their symbols (cm, kg, %, UGX), scientific symbols, programming code and examination notation.
- People's names and curriculum objective codes.
- Everything the program compares or stores: JSON field names; fixed values such as question types (multiple_choice, short_answer, written_work), difficulty levels (foundation, core, stretch) and levels (strength, developing, needs_support); and any competency or topic name given in the request, which is copied word for word as it was given.
- A competency or topic NAME you choose yourself (a "competency" or "topic" field when none was given) is written in English, the way the curriculum names it ("Fractions", "Measurement"), so the same topic always has one name in the school's records. Only the name: what you write about it is in ${name}.
- A recognised curriculum or technical term with no clear ${name} equivalent stays in English; where it helps, add a short explanation in ${name} in brackets the first time.

Answers a computer marks:
- For short_answer the "answer" is still the bare value and nothing else. A number stays a number written in digits, with no unit or currency word. A word or short phrase is in ${name}, matching the question. Alternative right answers are still separated by " / ".
- For multiple_choice the "answer" still copies the correct option exactly as that option is written.

When the subject itself is a language (English or French, for example), the words, sentences and passages being studied or tested stay in that language; the instructions, explanations and feedback around them are in ${name}.`
}

/** A system prompt with the language rules after it. Unchanged for English. */
export function withLanguage(systemPrompt: string, language: ContentLanguage): string {
  const rules = languageInstruction(language)
  return rules ? `${systemPrompt}\n\n${rules}` : systemPrompt
}

/** One line for the end of a request's own message, so the language is not forgotten. Empty for English. */
export function languageReminder(language: ContentLanguage): string {
  return language === 'en' ? '' : `\n\nWrite everything people will read in ${NAME[language]}, following the language rules.`
}
