import { useState, type ReactNode } from 'react'

export const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
export function format(value: number | null | undefined, unit = ''): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? [numberFormat.format(value), unit].filter(Boolean).join(' ')
    : '—'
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
  return clean === '' ? null : /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean) ? Number(clean) : Number.NaN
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
