import { useState, type ReactNode } from 'react'

export const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const smallNumberFormat = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 3 })
const scientificFormat = new Intl.NumberFormat('ru-RU', { notation: 'scientific', maximumSignificantDigits: 3 })
export function format(value: number | null | undefined, unit = ''): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  const magnitude = Math.abs(value)
  const formatter = magnitude > 0 && magnitude < 0.0001 ? scientificFormat
    : magnitude > 0 && magnitude < 0.01 ? smallNumberFormat : numberFormat
  return [formatter.format(value), unit].filter(Boolean).join(' ')
}
export function localGet(key: string) {
  try { return localStorage.getItem('electrolab:' + key) } catch { return null }
}
export function localSet(key: string, value: string) {
  try { localStorage.setItem('electrolab:' + key, value) } catch { /* Сеанс остаётся доступен */ }
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}
function parseDecimal(raw: string): number | null {
  const clean = raw.trim().replace(',', '.')
  if (clean === '') return null
  const match = /^([-+]?(?:\d+(?:\.\d*)?|\.\d+))(?:e[-+]?\d+)?$/i.exec(clean)
  if (!match) return Number.NaN
  const value = Number(clean)
  return !Number.isFinite(value) || (value === 0 && /[1-9]/.test(match[1] ?? '')) ? Number.NaN : value
}

export interface NumericRange {
  min: number
  max: number
  step: number
}

export function NumericSlider({ label, value, range, onChange }: {
  label: string; value: number | null; range: NumericRange; onChange: (value: number) => void
}) {
  const { min, max, step } = range
  const position = value === null || !Number.isFinite(value) ? min : Math.max(min, Math.min(max, value))
  return <input className="calculator-slider" type="range" aria-label={`Ползунок · ${label}`}
    min={min} max={max} step={step} value={position} onChange={event => onChange(event.currentTarget.valueAsNumber)} />
}

export function QuickChoices<T extends string | number>({ label, value, choices, onChange }: {
  label: string; value: T | null; choices: readonly { value: T; label: string }[]; onChange: (value: T) => void
}) {
  return <div className="quick-choices" role="group" aria-label={label}>
    {choices.map(choice => <button key={choice.value} type="button" aria-pressed={choice.value === value}
      onClick={() => onChange(choice.value)}>{choice.label}</button>)}
  </div>
}

export function numericChoices(options: readonly number[], unit: string) {
  return options.map(value => ({ value, label: format(value, unit) }))
}

export function NumberField({ label, value, onChange, hint, unit, range, quick }: {
  label: string; value: number | null; onChange: (value: number | null) => void; hint?: string; unit?: string;
  range?: NumericRange; quick?: readonly number[]
}) {
  const display = (number: number | null) => number === null || Number.isNaN(number) ? '' : String(number).replace('.', ',')
  const [draft, setDraft] = useState(() => display(value))
  const [previous, setPrevious] = useState(value)
  if (!Object.is(previous, value)) {
    setPrevious(value)
    if (!Object.is(parseDecimal(draft), value) && !(draft.trim() === '' && Number.isNaN(value))) setDraft(display(value))
  }
  function choose(number: number) {
    setDraft(display(number))
    onChange(number)
  }
  const input = <Field label={label} hint={hint}>
    <span className="number-field">
      <input type="text" inputMode="decimal" value={draft} onChange={event => {
        setDraft(event.currentTarget.value)
        onChange(parseDecimal(event.currentTarget.value))
      }} />
      {unit && <span aria-hidden="true">{unit}</span>}
    </span>
  </Field>
  return range || quick ? <div className="numeric-control">
    {input}
    {range && <NumericSlider label={label} value={value} range={range} onChange={choose} />}
    {quick && <QuickChoices label={`Быстрый выбор · ${label}`} value={value} choices={numericChoices(quick, unit ?? '')} onChange={choose} />}
  </div> : input
}
