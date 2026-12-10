// Turns an AI answer (plain text) into a Word document and downloads it. The Word library is large, so it is
// loaded only when someone asks for a document.

/** Stray Markdown marks the AI was told not to use, removed so they do not show in the document. */
const clean = (line: string) =>
  line
    .replace(/^#{1,6}\s+/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trimEnd()

/** A short line that names what follows ("Example 1: Sharing mangoes", "Steps:"), shown in bold. */
const isHeading = (line: string) => line.length <= 80 && !/^\d+[.)]\s/.test(line) && !/^[-•*]\s/.test(line) && !/[.?!]$/.test(line) && (/:$/.test(line) || /^(Example|Step|Part|Section|Lesson|Activity|Mfano|Hatua|Sehemu|Ekyokulabirako|Omutendera)\b/i.test(line))

/** A file name from the document's first line: letters, digits and spaces only. */
function fileName(title: string): string {
  const words = title.replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim().split(/\s+/).slice(0, 8).join(' ')
  return `${words.slice(0, 60).trim() || 'Sangezi Academia'}.docx`
}

/** Makes a Word document of the text and hands it to the browser to save. */
export async function downloadAsWord(text: string): Promise<void> {
  const { AlignmentType, Document, Footer, Packer, Paragraph, TextRun } = await import('docx')
  const lines = text.split('\n').map(clean)
  while (lines.length && !lines[0]!.trim()) lines.shift()
  while (lines.length && !lines.at(-1)!.trim()) lines.pop()

  // The first line is the title when it is short and more follows it.
  const first = lines[0]?.trim() ?? ''
  const titled = lines.length > 1 && first.length <= 90
  const body = titled ? lines.slice(1) : lines
  const FONT = 'Arial'

  const children = [
    ...(titled ? [new Paragraph({ children: [new TextRun({ text: first.replace(/:$/, ''), bold: true, size: 32, font: FONT, color: '1F5FBF' })], spacing: { after: 240 } })] : []),
    ...body.map((raw) => {
      const line = raw.trim()
      // An empty line in the answer is a gap between paragraphs.
      if (!line) return new Paragraph({ children: [], spacing: { after: 60 } })
      const heading = isHeading(line)
      return new Paragraph({
        children: [new TextRun({ text: line, bold: heading, font: FONT, size: 22 })],
        spacing: { before: heading ? 160 : 0, after: 80, line: 300 },
        keepNext: heading,
      })
    }),
  ]

  const doc = new Document({
    creator: 'Sangezi Academia',
    title: titled ? first : 'Sangezi Academia',
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [
      {
        properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Sangezi Academia', size: 18, color: '6B7A90', font: FONT })] })] }) },
        children,
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName(titled ? first : '')
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
