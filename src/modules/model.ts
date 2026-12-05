export type FormValues = Record<string, string>

export interface Choice {
  label: string
  value: string
}

interface BaseField {
  name: string
  label: string
  help: string
  initial?: string
  visible?: (values: FormValues) => boolean
}

export type Field = BaseField & (
  | { kind: 'number'; min?: number; max?: number; integer?: boolean; optional?: boolean }
  | { kind: 'select'; options: readonly Choice[] }
  | { kind: 'text' | 'table'; optional?: boolean }
)
type NumberField = Extract<Field, { kind: 'number' }>
type SelectField = Extract<Field, { kind: 'select' }>

export interface Reading {
  label: string
  value: number | string
  unit?: string
}

export type Status = 'calculated' | 'passed' | 'failed' | 'incomplete'

export interface Calculation {
  values: Reading[]
  status: Status
  notes: string[]
}

export interface Calculator {
  number: number
  id: string
  title: string
  group: string
  description: string
  fields: readonly Field[]
  calculate: (values: FormValues) => Calculation
}

export function requireInput(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

export function numeric(value: string | undefined, label: string): number {
  const clean = value?.trim().replace(',', '.') ?? ''
  requireInput(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(clean), `Укажите число в поле «${label}».`)
  const result = Number(clean)
  requireInput(Number.isFinite(result) && Math.abs(result) <= 1e12, `Проверьте диапазон поля «${label}».`)
  requireInput(result !== 0 || !/[1-9]/.test(clean.replace(/e[+-]?\d+$/i, '')), `Проверьте диапазон поля «${label}».`)
  return result
}

export function withinLimit(value: number, limit: number): boolean {
  // Allow for floating-point arithmetic at exact equality with a calculated limit.
  return value <= limit || (
    Number.isFinite(value) && Number.isFinite(limit) &&
    value - limit <= 4 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(limit))
  )
}

export function field(name: string, label: string, help: string, options: {
  initial?: string; min?: number; max?: number; integer?: boolean; optional?: boolean; visible?: BaseField['visible']
} = {}): NumberField {
  return { kind: 'number', name, label, help, min: 0, ...options }
}

export function select(
  name: string, label: string, help: string, options: readonly [string, string][], initial = options[0]?.[0] ?? '',
): SelectField {
  return { kind: 'select', name, label, help, options: options.map(([value, name]) => ({ value, label: name })), initial }
}

export function table(name: string, label: string, help: string, initial?: string): Field {
  return { kind: 'table', name, label, help, initial }
}

export function source(help: string): Field {
  return { kind: 'text', name: 'source', label: 'Документ или паспорт', help }
}

interface RowWidth {
  1: [string]
  2: [string, string]
  3: [string, string, string]
  4: [string, string, string, string]
  5: [string, string, string, string, string]
}

export function rows<N extends keyof RowWidth>(value: string, widths: readonly N[], label: string): RowWidth[N][] {
  const lines = value.trim().split(/\r?\n/).filter((line) => line.trim())
  requireInput(lines.length > 0 && lines.length <= 100, `В таблице «${label}» должно быть от 1 до 100 строк.`)
  return lines.map((line, index) => {
    const cells = line.split(';').map((cell) => cell.trim())
    requireInput(widths.some((width) => cells.length === width) && cells.every(Boolean), `Проверьте столбцы строки ${index + 1} таблицы «${label}».`)
    return cells as RowWidth[N]
  })
}

export function positive(value: number, label: string): number {
  requireInput(value > 0, `Значение «${label}» должно быть больше нуля.`)
  return value
}

export function output(label: string, value: Reading['value'], unit?: string): Reading {
  requireInput(typeof value === 'string' || Number.isFinite(value), 'Параметры выходят за допустимый диапазон вычислений.')
  return { label, value, unit }
}

export function result(values: Reading[], notes: string[] = [], status: Status = 'calculated'): Calculation {
  return { values, notes, status }
}

interface Input {
  n: (name: string) => number
  s: (name: string) => string
  has: (name: string) => boolean
}

export function calculator(
  group: string, number: number, id: string, title: string, description: string, fields: readonly Field[],
  calculate: (input: Input) => Calculation,
): Calculator {
  return {
    group, number, id, title, description, fields,
    calculate(rawValues) {
      const values = initialForm(fields, rawValues)
      const n = (name: string): number => {
        const definition = fields.find((item) => item.name === name)
        requireInput(definition?.kind === 'number', 'Поле расчёта недоступно.')
        const value = numeric(values[name], definition.label)
        requireInput(
          (definition.min === undefined || value >= definition.min) &&
          (definition.max === undefined || value <= definition.max) &&
          (!definition.integer || Number.isInteger(value)),
          `Проверьте диапазон поля «${definition.label}».`,
        )
        return value
      }
      const s = (name: string): string => {
        const definition = fields.find((item) => item.name === name)
        requireInput(definition && definition.kind !== 'number', 'Поле расчёта недоступно.')
        const value = values[name]?.trim() ?? ''
        requireInput(value || (definition.kind !== 'select' && definition.optional), `Заполните поле «${definition.label}».`)
        if (definition.kind === 'select') {
          requireInput(definition.options.some((option) => option.value === value), `Проверьте выбор в поле «${definition.label}».`)
        }
        return value
      }
      return calculate({ n, s, has: name => Boolean(values[name]?.trim()) })
    },
  }
}

export function initialForm(fields: readonly Field[], stored?: unknown): FormValues {
  const entry = stored && typeof stored === 'object' ? stored as Record<string, unknown> : {}
  return Object.fromEntries(fields.map((item) => {
    const value = entry[item.name]
    return [item.name, typeof value === 'string' ? value.slice(0, 20_000) : (item.initial ?? '')]
  }))
}

const formatter = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 6 })
const scientific = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 4, notation: 'scientific' })

export function format(value: string | number): string {
  if (typeof value === 'string') return value
  const magnitude = Math.abs(value)
  return magnitude >= 1e9 || (magnitude > 0 && magnitude < 1e-4) ? scientific.format(value) : formatter.format(value)
}

export const phase = select('supply', 'Схема питания', 'Для трёхфазной схемы нагрузка должна быть симметричной.', [
  ['dc', 'Постоянный ток'],
  ['ac1', 'Однофазный AC'],
  ['ac3', 'Симметричный трёхфазный AC'],
], 'ac1')

export function checkedSupply(value: string): 'dc' | 'ac1' | 'ac3' {
  requireInput(value === 'dc' || value === 'ac1' || value === 'ac3', 'Выберите схему питания.')
  return value
}

export const voltage = field('voltage', 'Напряжение, В', 'Введите напряжение на источнике. Для трёхфазной цепи используйте линейное.', { min: 1e-6 })
export const current = field('current', 'Ток нагрузки, А', 'Действующее значение для переменного тока.')
export const factor = field('factor', 'Коэффициент мощности cos φ', 'Отношение активной мощности к полной для синусоидальной нагрузки.', {
  min: 1e-6, max: 1, visible: (values) => values.supply !== 'dc',
})
export const efficiency = field('efficiency', 'КПД, %', 'Отношение полезной выходной мощности к потребляемой.', { min: 1e-6, max: 100 })
export const length = field('length', 'Длина трассы, м', 'Расстояние от источника до нагрузки в одном направлении.')
export const safetyNote = 'Предварительная проверка по введённым данным. Для проектирования требуется независимая инженерная проверка.'
