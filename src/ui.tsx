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

export function NumberField({ label, value, onChange, hint, unit }: { label: string; value: number | null; onChange: (value: number | null) => void; hint?: string; unit?: string }) {
  const display = (number: number | null) => number === null || Number.isNaN(number) ? '' : String(number).replace('.', ',')
  const [draft, setDraft] = useState(() => display(value))
  const [previous, setPrevious] = useState(value)
  if (!Object.is(previous, value)) {
    setPrevious(value)
    if (!Object.is(parseDecimal(draft), value) && !(draft.trim() === '' && Number.isNaN(value))) setDraft(display(value))
  }
  return <Field label={label} hint={hint}>
    <span className="number-field">
      <input type="text" inputMode="decimal" value={draft} onChange={event => {
        setDraft(event.currentTarget.value)
        onChange(parseDecimal(event.currentTarget.value))
      }} />
      {unit && <span aria-hidden="true">{unit}</span>}
    </span>
  </Field>
}
