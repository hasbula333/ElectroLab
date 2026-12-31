import { describe, expect, it } from 'vitest'
import { prepareAutomaticCable } from './automatic'
import { calculateCable, estimateTrialDropPct, evaluateSection } from './cable'
import { DEFAULT_CABLE_INPUT } from './data'
import type { CableInput } from './types'

const draft: CableInput = {
  ...DEFAULT_CABLE_INPUT, automaticConditionsConfirmed: true, lengthM: 10, loadMode: 'current', currentA: 5,
}

function calculate(overrides: Partial<CableInput>) {
  const prepared = prepareAutomaticCable({ ...draft, ...overrides })
  return { ...prepared, result: calculateCable(prepared.input) }
}

describe('автоматический нормативный профиль', () => {
  it.each([
    [12, 12.0647, 10], [24, 6.0324, 4], [48, 3.0162, 2.5],
  ])('DC %i В при 5 А и 10 м', (voltageV, trialDrop, section) => {
    const { input, result } = calculate({ supply: 'dc', voltageV })
    // 2 × 5 А × (12.1 Ом/км × 1.1965 × 0.01 км) / U × 100.
    expect(evaluateSection(input, 1.5)?.voltageDropPct).toBeCloseTo(trialDrop, 3)
    expect(result.recommendedSection).toBe(section)
  })

  it('труба в теплоизолированной стене, 230 В, две жилы', () => {
    const { result } = calculate({ installation: 'insulation', currentA: 15, automaticPurpose: 'lighting' })
    expect(result.normativeSection).toBe(1.5)
    expect(result.profileCandidateSection).toBe(2.5)
    expect(result.metrics?.ampacityA).toBe(18.5)
    expect(result.metrics?.voltageDropV).toBeCloseTo(2.7, 8)
    expect(result.profileSource).toContain('В.52.2 графа 3')
  })

  it('труба на стене, 400 В, три жилы и поправка на среду', () => {
    const { result } = calculate({ supply: 'ac3', voltageV: 400, powerFactor: 0.8, currentA: 18, ambientTempC: 40, installation: 'pipe', automaticPurpose: 'motor' })
    expect(result.profileCandidateSection).toBe(4)
    expect(result.metrics?.ampacityA).toBeCloseTo(23.49, 8)
    expect(result.metrics?.voltageDropV).toBeCloseTo(1.418, 3)
    expect(result.profileSource).toContain('В.52.4 графа 5')
    expect(result.breaker).toBeNull()
  })

  it('алюминий вне жилого здания, A2, 400 В', () => {
    const { result } = calculate({ supply: 'ac3', voltageV: 400, material: 'aluminium', installation: 'insulation', automaticPurpose: 'industrial', currentA: 31 })
    expect(result.normativeSection).toBe(10)
    expect(result.profileCandidateSection).toBe(10)
    expect(result.metrics?.ampacityA).toBe(31)
  })

  it('два кабеля C при 40 °C: 36 А × 0,87 × 0,85', () => {
    const { result } = calculate({ currentA: 20, ambientTempC: 40, groupCount: 2, automaticPurpose: 'socket' })
    expect(result.normativeSection).toBe(2.5)
    expect(result.profileCandidateSection).toBe(4)
    expect(result.metrics?.ampacityA).toBeCloseTo(26.622, 8)
  })

  it.each<Partial<CableInput>>([
    { installation: 'ground' }, { installation: 'pipe', groupCount: 2 }, { ambientTempC: 37 },
    { material: 'aluminium' }, { material: 'aluminium', supply: 'ac3', voltageV: 400, automaticPurpose: 'general' },
    { automaticPurpose: 'socket', supply: 'ac3', voltageV: 400 }, { automaticConditionsConfirmed: false },
  ])('сохраняет только оценку отклонения для %j', overrides => {
    const { result, issue } = calculate(overrides)
    expect(issue).not.toBe('')
    expect(result.profileCandidateSection).toBeNull()
    expect(result.recommendedSection).toBeNull()
    expect(result.metrics?.voltageDropPct).toBeGreaterThan(0)
    expect(result.metrics?.ampacityA).toBeNull()
  })

  it('оценивает падение по приложению G для двигателя 400 В без профиля', () => {
    const { input, result } = calculate({
      supply: 'ac3', voltageV: 400, powerFactor: 0.8, currentA: 18, installation: 'ground',
      automaticPurpose: 'motor', trialSectionMm2: 4,
    })
    expect(result.profileCandidateSection).toBeNull()
    // 1.4179 В на 400 В, тот же участок, что в проверенном примере B2.
    expect(estimateTrialDropPct(input)).toBeCloseTo(0.35448, 5)
  })

  it('не выводит сечение, если падение выше предела для всех строк', () => {
    const { result } = calculate({ supply: 'dc', voltageV: 12, lengthM: 500 })
    expect(result.recommendedSection).toBeNull()
    expect(result.profileCandidateSection).toBeNull()
    expect(result.thermalSection).toBe(1.5)
  })
})
