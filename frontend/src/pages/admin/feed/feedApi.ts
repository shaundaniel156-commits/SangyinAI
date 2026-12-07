import i18n from '../../../i18n'
import { API_URL, getAuthToken } from '../../../lib/api'

/** Types and helpers for the Manual feed (backend: /feed/*). */

export type FeedKindKey = 'curriculum' | 'questions' | 'classes' | 'students' | 'staff'

export interface FeedColumn {
  key: string
  header: string
  aliases?: string[]
  required?: boolean
  example: string
  help: string
}

export interface FeedKindInfo {
  key: FeedKindKey
  label: string
  description: string
  columns: FeedColumn[]
}

export interface CheckedRow {
  row: number
  values: Record<string, string>
  problems: string[]
}

export interface PreviewResult {
  kind: FeedKindKey
  columns: FeedColumn[]
  rows: CheckedRow[]
  ready: number
  problems: number
}

export interface NewAccount {
  name: string
  email: string
  role: string
  tempPassword: string
  /** Whether the sign-in details reached them (set by the server when it tried). */
  emailSent?: boolean
  smsSent?: boolean
  deliveryError?: string
}

export interface CommitResult {
  created: number
  updated: number
  skipped: number
  notes: string[]
  accounts?: NewAccount[]
  rejected: CheckedRow[]
}

/** Fixed choices for some columns, shown as dropdowns in forms. `label` is a translation key (admin namespace), translated where it is drawn. */
export const CHOICES: Record<string, { value: string; label: string }[]> = {
  type: [
    { value: 'multiple_choice', label: 'feed.choices.type.multiple_choice' },
    { value: 'short_answer', label: 'feed.choices.type.short_answer' },
    { value: 'written_work', label: 'feed.choices.type.written_work' },
  ],
  difficulty: [
    { value: 'foundation', label: 'feed.choices.difficulty.foundation' },
    { value: 'core', label: 'feed.choices.difficulty.core' },
    { value: 'stretch', label: 'feed.choices.difficulty.stretch' },
  ],
  framework: [
    { value: 'uganda', label: 'feed.choices.framework.uganda' },
    { value: 'cambridge', label: 'feed.choices.framework.cambridge' },
    { value: 'institution', label: 'feed.choices.framework.institution' },
  ],
  role: [
    { value: 'teacher', label: 'feed.choices.role.teacher' },
    { value: 'admin', label: 'feed.choices.role.admin' },
  ],
}

/** Downloads a file from the backend (with the sign-in token) and saves it. */
export async function downloadFromApi(path: string, filename: string): Promise<void> {
  const token = getAuthToken()
  const res = await fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) throw new Error(i18n.t('admin:feed.upload.downloadFailed', { status: res.status }))
  saveBlob(await res.blob(), filename)
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** New accounts and their one-time passwords as a CSV, to hand out. */
export function accountsCsv(accounts: NewAccount[]): Blob {
  const headers = [i18n.t('common:words.name'), i18n.t('common:words.email'), i18n.t('admin:feed.results.role'), i18n.t('admin:feed.results.oneTimePassword')]
  const lines = [headers, ...accounts.map((a) => [a.name, a.email, a.role, a.tempPassword])]
  return new Blob(['﻿' + lines.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' })
}
