import { describe, expect, it } from 'vitest'
import { householdLine, type HouseholdLine } from './appliance-plan'

const line: HouseholdLine = {
  loads: [{ name: 'Бойлер', mode: 'power', value: 2300, count: 1 }, { name: 'Насос', mode: 'current', value: 2, count: 2 }],
  powerFactor: 1, distanceM: 10, installation: 'open', confirmed: true, cooker: false, protection: null,
}

describe('Сценарий бытовой линии', () => {
  it('суммирует 10 А бойлера и два насоса по 2 А при общем коэффициенте мощности 1', () => {
    const result = householdLine(line)
    expect(result.current).toBe(14)
    expect(result.cable?.profileCandidateSection).toBe(1.5)
    expect(result.cable?.breaker).toBeNull()
  })
  it('отдельно проверяет аппарат по введённым In и I₂', () => {
    const result = householdLine({ ...line, protection: { nominalA: 16, operatingCurrentA: 23.2, source: 'Контрольный пример' } })
    expect(result.cable?.breaker?.nominalA).toBe(16)
    expect(result.cable?.checks.find(check => check.id === 'short-circuit')?.status).toBe('pending')
  })
  it('применяет минимум 6 мм² для отдельной однофазной электроплиты', () => {
    const result = householdLine({ ...line, loads: [{ name: 'Электроплита', mode: 'current', value: 20, count: 1 }], cooker: true })
    expect(result.cable?.profileCandidateSection).toBe(6)
    expect(result.cable?.normativeSection).toBe(6)
  })
  it('сохраняет расчёт тока без применения неприменимого профиля и отклоняет неполную нагрузку', () => {
    expect(householdLine({ ...line, installation: 'ground' })).toMatchObject({ current: 14, cable: null })
    expect(householdLine({ ...line, installation: 'pipe' }).cable?.metrics?.ampacityA).toBe(16.5)
    expect(householdLine({ ...line, confirmed: false }).cable).toBeNull()
    expect(householdLine({ ...line, powerFactor: null }).current).toBeNull()
    expect(householdLine({ ...line, loads: [{ name: 'Насос', mode: 'current', value: 2, count: 0.5 }] }).current).toBeNull()
  })
})
