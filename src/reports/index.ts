import { asCsv, asText, type Report } from './format'

export { asCsv, asText, type Report, type ReportGroup, type ReportRow } from './format'
export { createShareUrl, readShareUrl } from './share'

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

async function copyText(text: string) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // Some browser permissions block the Clipboard API while allowing copy.
    }
  }

  const focus = document.activeElement
  const field = document.createElement('textarea')
  field.value = text
  field.readOnly = true
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.append(field)
  field.select()
  try {
    if (!document.execCommand('copy')) throw new Error('Браузер заблокировал копирование.')
  } finally {
    field.remove()
    if (focus instanceof HTMLElement) focus.focus()
  }
}

export function copyReport(report: Report): Promise<void> {
  return copyText(asText(report))
}

export function downloadCsv(report: Report) {
  download(new Blob([asCsv(report)], { type: 'text/csv;charset=utf-8' }), 'ElectroLab-отчёт.csv')
}

export async function downloadPdf(report: Report) {
  const { exportPdf } = await import('./pdf')
  download(await exportPdf(report), 'ElectroLab-отчёт.pdf')
}

export async function shareReport(report: Report, url?: string): Promise<'shared' | 'copied' | 'cancelled'> {
  const text = asText(report)
  if (navigator.share) {
    try {
      await navigator.share({ title: report.title, text, url })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  await copyText(url ? `${text}\n\n${url}` : text)
  return 'copied'
}
