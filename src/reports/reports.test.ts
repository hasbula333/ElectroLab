import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { asCsv, asText, type Report } from './format'
import { renderPdf } from './pdf'
import { readShareUrl } from './share'

const report: Report = {
  title: 'Проверка цепи 230 В',
  groups: [
    { title: 'Расчёт', rows: [
      { label: 'Длина', value: '25 м' },
      { label: '=HYPERLINK("https://example.test")', value: -45 },
      { label: 'Комментарий', value: 'Текст; с "кавычками"' },
    ] },
  ],
  notes: ['Проверка КЗ не выполнена'],
}

function shareHash(data: unknown) {
  return `#/cable?${new URLSearchParams({ calc: JSON.stringify(data) })}`
}

describe('Инженерный отчёт', () => {
  it('сохраняет группы, значения и предупреждения в тексте', () => {
    expect(asText(report)).toContain('Расчёт\nДлина: 25 м')
    expect(asText(report)).toMatch(/Проверка КЗ не выполнена$/)
  })

  it('экранирует ячейки CSV и блокирует исполнение формул', () => {
    const csv = asCsv(report)
    expect(csv.startsWith('\uFEFF"Раздел";"Параметр";"Значение"\r\n')).toBe(true)
    expect(csv).toContain('"Расчёт";"\'=HYPERLINK(""https://example.test"")";-45\r\n')
    expect(csv).toContain('"Текст; с ""кавычками"""')
    expect(csv).toContain('"Проверка КЗ не выполнена"')
  })

  it('создаёт PDF с кириллическим заголовком и несколькими страницами', async () => {
    const font = await readFile(new URL('./fonts/DejaVuSans.ttf', import.meta.url))
    const longReport = {
      ...report,
      groups: [{
        title: 'Расчёт',
        rows: Array.from({ length: 60 }, (_, i) => ({ label: `Параметр ${i + 1}`, value: 'Жила, мм²' })),
      }],
    }
    const file = await renderPdf(longReport, font)
    const parsed = await PDFDocument.load(file)
    expect(parsed.getTitle()).toBe(report.title)
    expect(parsed.getPageCount()).toBe(2)
  })
})

describe('Ссылка на расчёт', () => {
  it('принимает версионированное содержимое и сохраняет строки с запятыми', () => {
    const input = { length: '25,4', note: 'Cu + Al' }
    expect(readShareUrl(shareHash({ version: 1, calculatorId: 'cable', input })))
      .toEqual({ calculatorId: 'cable', input })
  })

  it('отклоняет чужую версию, неверный id, повреждённый или слишком большой ввод', () => {
    expect(readShareUrl(shareHash({ version: 2, calculatorId: 'cable', input: {} }))).toBeNull()
    expect(readShareUrl(shareHash({ version: 1, calculatorId: '../cable', input: {} }))).toBeNull()
    expect(readShareUrl(shareHash({ version: 1, calculatorId: 'cable', input: ['bad'] }))).toBeNull()
    expect(readShareUrl('#/cable?calc=x')).toBeNull()
    expect(readShareUrl('#/cable?calc=' + '1'.repeat(12_001))).toBeNull()
  })
})
