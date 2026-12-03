import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib'
import fontUrl from './fonts/DejaVuSans.ttf?url'
import type { Report } from './format'

const pageWidth = 595.28
const pageHeight = 841.89
const margin = 44
const textWidth = pageWidth - margin * 2

function wrapLine(text: string, font: PDFFont, size: number): string[] {
  const lines: string[] = []
  let current = ''
  const fits = (value: string) => font.widthOfTextAtSize(value, size) <= textWidth

  for (const word of text.split(/\s+/u).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word
    if (fits(next)) {
      current = next
      continue
    }
    if (current) lines.push(current)
    current = ''
    for (const character of word) {
      if (current && !fits(current + character)) {
        lines.push(current)
        current = ''
      }
      current += character
    }
  }

  return [...lines, current]
}

export async function renderPdf(report: Report, fontData: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  pdf.setTitle(report.title)
  pdf.setCreator('ЭлектроLab')
  const font = await pdf.embedFont(fontData, { subset: true })
  const characterSet = new Set(font.getCharacterSet())
  const supportedText = (text: string) => Array.from(text, (character) => {
    const code = character.codePointAt(0)
    return code !== undefined && (characterSet.has(code) || /\s/u.test(character)) ? character : '?'
  }).join('')

  const ink = rgb(0.09, 0.1, 0.13)
  const accent = rgb(0.42, 0.27, 0.05)
  const muted = rgb(0.31, 0.34, 0.39)
  let page = pdf.addPage([pageWidth, pageHeight])
  let y = pageHeight - margin

  function reserve(height: number) {
    if (y - height >= margin + 16) return
    page = pdf.addPage([pageWidth, pageHeight])
    y = pageHeight - margin
  }

  function paragraph(text: string, size: number, color = ink) {
    const lineHeight = size * 1.45
    for (const block of supportedText(text).split(/\r?\n/u)) {
      for (const line of wrapLine(block, font, size)) {
        reserve(lineHeight)
        if (line) page.drawText(line, { x: margin, y: y - size, size, font, color })
        y -= lineHeight
      }
    }
  }

  paragraph('ЭЛЕКТРОLAB · ИНЖЕНЕРНЫЙ ОТЧЁТ', 9, accent)
  y -= 10
  paragraph(report.title, 20)
  y -= 12

  for (const group of report.groups) {
    reserve(44)
    paragraph(group.title, 13, accent)
    y -= 4
    for (const row of group.rows) paragraph(`${row.label}: ${row.value}`, 10)
    y -= 14
  }

  if (report.notes?.length) {
    reserve(44)
    paragraph('Примечания', 13, accent)
    y -= 4
    for (const note of report.notes) paragraph(`• ${note}`, 10)
  }

  for (const [index, sheet] of pdf.getPages().entries()) {
    const folio = `${index + 1} / ${pdf.getPageCount()}`
    sheet.drawText(folio, {
      x: pageWidth - margin - font.widthOfTextAtSize(folio, 9),
      y: margin - 12,
      size: 9,
      font,
      color: muted,
    })
  }
  return pdf.save()
}

export async function exportPdf(report: Report): Promise<Blob> {
  const response = await fetch(fontUrl)
  if (!response.ok) throw new Error('Шрифт отчёта недоступен. Проверьте офлайн-кеш.')
  const bytes = await renderPdf(report, await response.arrayBuffer())
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
}
