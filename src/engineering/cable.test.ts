import { describe, expect, it } from 'vitest'
import {
  calculateCable, cableProfileContextKey, DEFAULT_CABLE_INPUT, evaluateSection,
  lineMetrics, STANDARD_SECTIONS, temperatureAdjustedResistance,
} from './index'
import { applyCatalogueCable } from './catalogue'
import type { CableInput } from './index'

const input = (changes: Partial<CableInput> = {}): CableInput => ({ ...DEFAULT_CABLE_INPUT, ...changes })

// Synthetic inputs isolate the algorithm. They are not manufacturer data or permissible currents.
function withSyntheticProfile(changes: Partial<CableInput> = {}): CableInput {
  const values = input(changes)
  return {
    ...values,
    verifiedProfile: {
      source: 'Синтетический контрольный пример',
      conditions: 'Условные значения для проверки ветвлений',
      contextKey: cableProfileContextKey(values),
      minimumSectionMm2: 2,
      entries: [
        { sectionMm2: 4, ampacityA: 32, resistance20OhmKm: 5, acResistanceFactor: 1 },
        { sectionMm2: 1.5, ampacityA: 12, resistance20OhmKm: 12, acResistanceFactor: 1 },
        { sectionMm2: 2.5, ampacityA: 20, resistance20OhmKm: 8, acResistanceFactor: 1 },
      ],
    },
  }
}

describe('Контрольные примеры электрических формул', () => {
  const line = {
    currentA: 10,
    resistanceOhm: 0.2,
    reactanceOhm: 0.1,
    powerFactor: 0.8,
    powerFactorKind: 'lagging',
  } as const

  it('учитывает два проводника в цепи DC', () => {
    expect(lineMetrics({ ...line, supply: 'dc' })).toEqual({ voltageDropV: 4, powerLossW: 40 })
  })

  it('учитывает активную и реактивную части в однофазной цепи', () => {
    const result = lineMetrics({ ...line, supply: 'ac1' })
    expect(result?.voltageDropV).toBeCloseTo(4.4, 10)
    expect(result?.powerLossW).toBe(40)
  })

  it('переводит падение в линейное напряжение и суммирует потери трёх фаз', () => {
    const result = lineMetrics({ ...line, supply: 'ac3' })
    expect(result?.voltageDropV).toBeCloseTo(3.81051177665, 10)
    expect(result?.powerLossW).toBe(60)
  })

  it('меняет знак реактивного вклада при опережении', () => {
    expect(lineMetrics({ ...line, supply: 'ac1', powerFactorKind: 'leading' })?.voltageDropV).toBeCloseTo(2, 10)
  })

  it('сохраняет расчёт потерь при неизвестном реактивном сопротивлении', () => {
    expect(lineMetrics({ ...line, supply: 'ac1', reactanceOhm: null })).toEqual({ voltageDropV: null, powerLossW: 40 })
  })

  it('обрабатывает покой и температуру относительно 20 °C', () => {
    expect(lineMetrics({ ...line, supply: 'ac1', reactanceOhm: null, currentA: 0 })).toEqual({ voltageDropV: 0, powerLossW: 0 })
    expect(temperatureAdjustedResistance(0.25, 0.004, 70)).toBeCloseTo(0.3, 10)
    expect(temperatureAdjustedResistance(0.25, 0.004, -30)).toBeCloseTo(0.2, 10)
    expect(temperatureAdjustedResistance(-1, 0.004, 20)).toBeNull()
  })
})

describe('Нормализация нагрузки', () => {
  it('считает DC, однофазную и симметричную трёхфазную нагрузки в совместимых единицах', () => {
    expect(calculateCable(input({ supply: 'dc', voltageV: 24, power: 480, powerUnit: 'W' })).loadCurrentA).toBe(20)
    expect(calculateCable(input({ voltageV: 230, power: 4.6, powerUnit: 'kW' })).loadCurrentA).toBe(20)
    expect(calculateCable(input({ supply: 'ac3', voltageV: 400, power: 10, powerUnit: 'kW', loadedCores: 3, powerFactor: 0.8 })).loadCurrentA)
      .toBeCloseTo(18.0421959122, 10)
  })

  it('учитывает КПД только у выходной мощности и не делит полную мощность на cos φ', () => {
    const values = input({ voltageV: 230, power: 1.84, powerUnit: 'kW', powerFactor: 0.8, efficiency: 0.8 })
    expect(calculateCable(values).loadCurrentA).toBeCloseTo(10, 10)
    expect(calculateCable({ ...values, powerKind: 'output' }).loadCurrentA).toBeCloseTo(12.5, 10)
    expect(calculateCable({ ...values, powerUnit: 'kVA' }).loadCurrentA).toBeCloseTo(8, 10)
    expect(calculateCable({ ...values, powerUnit: 'kVA', powerKind: 'output' }).status).toBe('invalid')
  })

  it('показывает ток с одновременностью и расчётный ток с запасом', () => {
    const values = input({ voltageV: 230, power: 4.6, powerUnit: 'kW', simultaneity: 0.75, reserveFactor: 1.2 })
    expect(calculateCable(values).loadCurrentA).toBe(15)
    expect(calculateCable(values).designCurrentA).toBe(18)
    const measured = calculateCable({ ...values, loadMode: 'current', currentA: 20 })
    expect(measured.loadCurrentA).toBe(20)
    expect(measured.designCurrentA).toBe(24)
  })

  it('проверяет малые нагрузки, переполнение и повреждённые единицы из сохранённого расчёта', () => {
    const small = calculateCable(input({ supply: 'dc', voltageV: 5, power: 0.001, powerUnit: 'W' }))
    expect(small.loadCurrentA).toBeCloseTo(0.0002, 10)
    expect(calculateCable(input({ power: Number.MAX_VALUE })).status).toBe('invalid')
    const malformedUnit = 'MW' as CableInput['powerUnit']
    expect(calculateCable(input({ powerUnit: malformedUnit })).status).toBe('invalid')
  })

  it.each([
    { lengthM: 0 }, { voltageV: -1 }, { voltageV: Infinity }, { power: 0 }, { powerFactor: 1.01 },
    { simultaneity: 0 }, { maxDropPct: 0 }, { reactanceOhmKm: -1 }, { groupCount: 1.3 },
    { conductorTempC: 80, maxConductorTempC: 70 }, { cores: 2, loadedCores: 3 },
  ])('останавливает расчёт при некорректном вводе %j', (invalid) => {
    const result = calculateCable(input(invalid))
    expect(result.status).toBe('invalid')
    expect(result.metrics).toBeNull()
    expect(result.recommendedSection).toBeNull()
  })
})

describe('Выбор сечения по явно заданному профилю', () => {
  it('выводит расчёт пробной жилы без рекомендации и универсального допустимого тока', () => {
    const result = calculateCable(input({ supply: 'dc', voltageV: 24, lengthM: 10, loadMode: 'current', currentA: 10, conductorTempC: 20, ambientTempC: 20 }))
    expect(result.status).toBe('partial')
    expect(result.candidateSection).toBe(2.5)
    expect(result.recommendedSection).toBeNull()
    expect(result.metrics?.ampacityA).toBeNull()
    expect(result.metrics?.conductorResistanceOhm).toBeCloseTo(0.06896, 10)
    expect(result.metrics?.voltageDropV).toBeCloseTo(1.3792, 10)
    expect(result.metrics?.powerLossW).toBeCloseTo(13.792, 10)
  })

  it('отличает сопротивление меди и алюминия и пересчитывает сопротивление при изменении длины', () => {
    const values = input({ supply: 'dc', material: 'aluminium', lengthM: 10, conductorTempC: 20, ambientTempC: 20 })
    expect(evaluateSection(values, 2.5)?.conductorResistanceOhm).toBeCloseTo(0.11304, 10)
    expect(evaluateSection({ ...values, lengthM: 50 }, 2.5)?.conductorResistanceOhm).toBeCloseTo(0.5652, 10)
  })

  it('перебирает сечения по возрастанию и соблюдает одновременно все пределы', () => {
    const values = withSyntheticProfile({ voltageV: 230, lengthM: 30, loadMode: 'current', currentA: 20, conductorTempC: 20, ambientTempC: 20 })
    const result = calculateCable(values)
    expect(result.status).toBe('preliminary')
    expect(result.thermalSection).toBe(2.5)
    expect(result.voltageSection).toBe(4)
    expect(result.normativeSection).toBe(2)
    expect(result.recommendedSection).toBe(4)
    expect(result.limitingFactors).toContain('Отклонение напряжения')
    expect(result.metrics?.voltageDropV).toBeCloseTo(6, 10)
    expect(result.metrics?.endVoltageV).toBeCloseTo(224, 10)
    expect(result.metrics?.powerLossW).toBeCloseTo(120, 10)
    expect(result.metrics?.maxLengthM).toBeCloseTo(34.5, 10)
    const atLimit = evaluateSection({ ...values, lengthM: 34.5 }, 4)
    expect(atLimit?.voltageDropPct).toBeCloseTo(3, 10)
  })

  it('округляет нормативный минимум вверх до доступного сечения и соблюдает границу допустимого тока', () => {
    const values = withSyntheticProfile({ loadMode: 'current', currentA: 20, lengthM: 2 })
    expect(calculateCable(values).recommendedSection).toBe(2.5)
    expect(calculateCable({ ...values, currentA: 20.001 }).recommendedSection).toBe(4)
  })

  it('отличает нагрузку вне диапазона от нехватки данных', () => {
    const values = withSyntheticProfile({ loadMode: 'current', currentA: 200 })
    expect(calculateCable(values).status).toBe('no-fit')
    expect(calculateCable({ ...values, verifiedProfile: null }).status).toBe('partial')
  })

  it('оставляет непроверенную схему без рекомендации', () => {
    const values = withSyntheticProfile({ supply: 'ac3', cores: 5, loadedCores: 4 })
    expect(calculateCable(values).recommendedSection).toBeNull()
    expect(calculateCable(values).metrics).toBeNull()
  })

  it('не применяет профиль после смены прокладки и учитывает данные о грунте', () => {
    const values = withSyntheticProfile()
    expect(calculateCable({ ...values, installation: 'ground' }).recommendedSection).toBeNull()
    const ground = withSyntheticProfile({ installation: 'ground', soilResistivity: 2.5, burialDepthM: 0.7 })
    expect(calculateCable(ground).recommendedSection).not.toBeNull()
    expect(calculateCable({ ...ground, burialDepthM: null }).recommendedSection).toBeNull()
    expect(calculateCable(withSyntheticProfile({ installation: 'ground' })).recommendedSection).toBeNull()
  })

  it('требует нового подтверждения нормативного минимума при смене назначения групповой линии', () => {
    const lighting = withSyntheticProfile({ residentialCircuit: 'lighting' })
    expect(calculateCable(lighting).normativeSection).toBe(2)
    expect(calculateCable({ ...lighting, residentialCircuit: 'socket' }).normativeSection).toBeNull()
    const defaultScenario = withSyntheticProfile()
    expect(calculateCable({ ...defaultScenario, residentialCircuit: 'general' }).normativeSection).toBe(2)
  })

  it('проверяет поперечную составляющую встречной реактивности и первую границу отклонения', () => {
    const values = withSyntheticProfile({
      loadMode: 'current', currentA: 10, voltageV: 230, lengthM: 100, maxDropPct: 0.3,
      powerFactorKind: 'leading', powerFactor: 0.8, reactanceOhmKm: 8,
      conductorTempC: 20, ambientTempC: 20,
    })
    if (!values.verifiedProfile) throw new Error('В примере должен быть профиль')
    const line: CableInput = {
      ...values,
      verifiedProfile: {
        ...values.verifiedProfile,
        entries: [{ sectionMm2: 2.5, ampacityA: 20, resistance20OhmKm: 6, acResistanceFactor: 1 }],
      },
    }
    // R = 0.6 Ом, X = 0.8 Ом. Продольный вектор равен нулю,
    // поперечный равен 20 В. Конец линии: √(230² − 20²).
    const result = calculateCable(line)
    expect(result).toMatchObject({ status: 'no-fit', recommendedSection: null, profileCandidateSection: null })
    expect(result.metrics?.voltageDropV).toBeCloseTo(0.871215252208, 10)
    expect(result.metrics?.maxLengthM).toBeCloseTo(89.01178292788, 8)
    expect(calculateCable({ ...line, lengthM: 80 }).recommendedSection).toBe(2.5)
    const infeasible = calculateCable({ ...line, lengthM: 2000 })
    expect(infeasible.metrics?.endVoltageV).toBeNull()
    expect(infeasible.recommendedSection).toBeNull()
    expect(infeasible.warnings.some(warning => warning.includes('не может обеспечить'))).toBe(true)
  })

  it('использует линейное напряжение в фазорной модели трёхфазной цепи', () => {
    const values = withSyntheticProfile({
      supply: 'ac3', voltageV: 400, loadMode: 'current', currentA: 10, lengthM: 40,
      cores: 4, loadedCores: 3, powerFactor: 1, reactanceOhmKm: 2.5,
      conductorTempC: 20, ambientTempC: 20,
    })
    expect(evaluateSection(values, 4)?.voltageDropV).toBeCloseTo(3.467851632716, 10)
  })

  it('учитывает первую границу повышения напряжения при опережающей нагрузке', () => {
    const values = withSyntheticProfile({
      loadMode: 'current', currentA: 10, voltageV: 230, lengthM: 10, maxDropPct: 1,
      powerFactorKind: 'leading', powerFactor: 0.8, reactanceOhmKm: 8,
      conductorTempC: 20, ambientTempC: 20,
    })
    if (!values.verifiedProfile) throw new Error('В примере должен быть профиль')
    const line: CableInput = {
      ...values,
      verifiedProfile: {
        ...values.verifiedProfile,
        entries: [{ sectionMm2: 2.5, ampacityA: 20, resistance20OhmKm: 2, acResistanceFactor: 1 }],
      },
    }
    expect(calculateCable(line).metrics?.maxLengthM).toBeCloseTo(37.0127699857, 8)
    expect(calculateCable({ ...line, lengthM: 37.0127699857 }).metrics?.voltageDropPct).toBeCloseTo(-1, 10)
  })

  it('требует AC-данные для проверенного выбора и даёт расчёт для всего ряда пробных сечений', () => {
    const values = withSyntheticProfile()
    if (!values.verifiedProfile) throw new Error('В примере должен быть профиль')
    const verifiedProfile = {
      ...values.verifiedProfile,
      entries: values.verifiedProfile.entries.map(entry => ({ ...entry, acResistanceFactor: undefined })),
    }
    expect(calculateCable({ ...values, verifiedProfile }).recommendedSection).toBeNull()
    expect(STANDARD_SECTIONS).toHaveLength(22)
    expect(STANDARD_SECTIONS.every(section => evaluateSection(input(), section)?.conductorResistanceOhm)).toBe(true)
  })

  it('различает координацию перегрузки и проверку при КЗ', () => {
    const values = withSyntheticProfile({
      loadMode: 'current', currentA: 16, lengthM: 5,
      protection: { nominalA: 16, operatingCurrentA: 25, source: 'Синтетический пример' },
    })
    expect(calculateCable(values).breaker?.nominalA).toBe(16)
    expect(calculateCable(values).checks.find(check => check.id === 'short-circuit')?.status).toBe('pending')
    const requiresLargerSection = { ...values, protection: { nominalA: 16, operatingCurrentA: 30, source: 'Синтетический пример' } }
    expect(calculateCable(requiresLargerSection).recommendedSection).toBe(4)
    const i2TooHigh = { ...values, protection: { nominalA: 16, operatingCurrentA: 60, source: 'Синтетический пример' } }
    expect(calculateCable(i2TooHigh).breaker).toBeNull()
    expect(calculateCable(i2TooHigh).checks.find(check => check.id === 'overload')?.status).toBe('failed')
  })

  it('не выдаёт номинал автомата, когда оценка падения отвергла все сечения', () => {
    const catalogue = applyCatalogueCable(input(), 'kkz-vvg-p-lsltx-ac1')
    const result = calculateCable({
      ...catalogue,
      loadMode: 'current',
      currentA: 10,
      lengthM: 400,
      catalogueConditionsConfirmed: true,
      protection: { nominalA: 16, operatingCurrentA: 25, source: 'Синтетический пример' },
    })
    expect(result).toMatchObject({ profileCandidateSection: null, breaker: null })
    expect(result.checks.find(check => check.id === 'overload')?.status).toBe('pending')
  })
})
