import type { NumericRange } from '../ui'
import type { Field } from './model'

export const conductorChoices = [{ value: 'copper', label: 'Медь' }, { value: 'aluminium', label: 'Алюминий' }] as const

export function sliderRange(field: Extract<Field, { kind: 'number' }>): NumericRange | undefined {
  const label = field.label.toLowerCase()
  if (/паспорт|номинал|предельн|допустим|отключ|срабатыван|пуск|коротко|кпд|опорн|защит|сечени/.test(label)) return
  const unit = label.split(', ').at(-1)
  const range = unit === 'м' ? { min: 1, max: 100, step: 1 }
    : unit === 'а' ? { min: 0, max: 100, step: 0.5 }
      : unit === 'в' ? { min: 1, max: 500, step: 1 }
        : unit === 'вт' ? { min: 10, max: 5000, step: 10 }
          : unit === 'квт' || unit === 'ква' ? { min: 0.1, max: 20, step: 0.1 }
            : unit === 'ч' ? { min: 0, max: 24, step: 0.5 }
              : undefined
  if (!range) return
  const step = field.integer ? Math.ceil(range.step) : range.step
  const min = Math.max(range.min, Math.ceil((field.min ?? range.min) / step) * step)
  const max = Math.min(range.max, field.max ?? range.max)
  return max > min ? { min, max, step } : undefined
}
