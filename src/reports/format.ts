export interface ReportRow {
  label: string
  value: string | number
}

export interface ReportGroup {
  title: string
  rows: readonly ReportRow[]
}

export interface Report {
  title: string
  groups: readonly ReportGroup[]
  notes?: readonly string[]
}

export function asText(report: Report): string {
  const groups = report.groups.map(({ title, rows }) =>
    [title, ...rows.map(({ label, value }) => `${label}: ${value}`)].join('\n'))
  return [report.title, ...groups, ...(report.notes ?? [])].join('\n\n')
}

function csvCell(value: string | number): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  const raw = String(value)
  const safe = /^[\t\r\n]|^\s*[=+@\-＝＋＠－]/u.test(raw) ? `'${raw}` : raw
  return `"${safe.replaceAll('"', '""')}"`
}

export function asCsv(report: Report): string {
  const rows: (string | number)[][] = [
    ['Раздел', 'Параметр', 'Значение'],
    ['Отчёт', 'Название', report.title],
  ]
  for (const group of report.groups) {
    for (const row of group.rows) rows.push([group.title, row.label, row.value])
  }
  for (const note of report.notes ?? []) rows.push(['Примечания', 'Примечание', note])
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`
}
