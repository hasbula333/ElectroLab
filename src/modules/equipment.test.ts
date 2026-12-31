import { describe, expect, it } from 'vitest'
import { equipmentModules } from './equipment'
import type { FormValues } from './model'

function calculate(id: string, input: FormValues) {
  const module = equipmentModules.find((item) => item.id === id)
  if (!module) throw new Error(`Отсутствует калькулятор ${id}`)
  return module.calculate(input)
}

const document = 'Контрольный паспорт, режим при заданном питании'

describe('Паспортные данные оборудования', () => {
  it('использует линейное напряжение и коэффициент √3 для трёхфазного двигателя', () => {
    const calculated = calculate('motor-current', { supply: 'ac3', power: '4,8', voltage: '400', pf: '0,8', efficiency: '75' })
    expect(calculated.values[0]?.value).toBeCloseTo(11.5470053838, 8)
  })

  it('различает входные кВт и кВА, а ток с шильдика принимает напрямую', () => {
    expect(calculate('motor-current', {
      motorData: 'active', supply: 'ac1', voltage: '230', activeKw: '3,68', truePf: '0,8', efficiency: '0',
    }).values[0]?.value).toBe(20)
    expect(calculate('motor-current', {
      motorData: 'apparent', supply: 'ac3', voltage: '400', apparentKva: '4,8', truePf: '0',
    }).values[0]?.value).toBeCloseTo(6.9282032303, 8)
    expect(calculate('motor-current', {
      motorData: 'nameplate', supply: 'ac3', nameplateAmps: '11,2', voltage: '',
    }).values[0]?.value).toBe(11.2)
  })

  it('отклоняет применение формулы рабочей точки к нулевой мощности на валу', () => {
    expect(() => calculate('motor-current', {
      supply: 'ac3', power: '0', voltage: '400', pf: '0,8', efficiency: '75',
    })).toThrow(/Полезная мощность/)
  })

  it('сохраняет LRA отдельным параметром и показывает незавершённость пуска без данных', () => {
    const input = { machine: 'compressor', supply: 'ac1', nameplateAmps: '6,3', source: document }
    expect(calculate('motor-current', input).status).toBe('incomplete')
    const withLra = calculate('motor-current', { ...input, compressorStart: 'lra', compressorStartAmps: '39' })
    expect(withLra.values).toMatchObject([
      { value: 6.3, unit: 'А' },
      { label: 'Паспортный ток заторможенного ротора LRA', value: 39, unit: 'А' },
    ])
  })

  it('различает максимальный и эффективный ток сетевого ввода сварочного аппарата', () => {
    const input = { machine: 'welding', supply: 'ac1', weldMax: '28', weldEffective: '17', source: document }
    const result = calculate('motor-current', input)
    expect(result.values.map(({ value }) => value)).toEqual([28, 17])
    expect(() => calculate('motor-current', { ...input, weldEffective: '29' })).toThrow(/I₁eff/)
  })

  it.each([
    { machine: 'cnc', duty: 'peak', nameplateAmps: '21,5', label: 'Кратковременный ток сетевого ввода', value: 21.5 },
    { machine: 'vfd', duty: 'run', nameplateAmps: '9,2', label: 'Длительный ток сетевого ввода', value: 9.2 },
  ])('использует только ток сетевого ввода для $machine', ({ label, value, ...input }) => {
    const result = calculate('motor-current', { ...input, source: document, current: '12', power: '55' })
    expect(result.values[0]).toMatchObject({ label, value, unit: 'А' })
    expect(() => calculate('motor-current', input)).toThrow(/Документ/)
  })

  it('складывает рабочие и пусковые токи выбранного сценария насосной станции', () => {
    const input = { machine: 'pumps', nameplateAmps: '8', pumpTotal: '3', pumpRunning: '2', pumpStarting: '1', pumpStartAmps: '34', source: document }
    expect(calculate('motor-current', input).values.map(({ value }) => value)).toEqual([24, 50, 3])
    expect(calculate('motor-current', { ...input, pumpStarting: '0', pumpStartAmps: '' }).values.map(({ value }) => value)).toEqual([16, 16, 2])
    expect(() => calculate('motor-current', { ...input, pumpTotal: '2' })).toThrow(/превышает/)
  })

  it('применяет введённую кратность пуска без множителей по названию способа', () => {
    const result = calculate('motor-start', { method: 'star-delta', current: '11', multiple: '2,5' })
    expect(result.values[0]?.value).toBe(27.5)
    expect(calculate('motor-start', { method: 'vfd', startData: 'missing', current: '11' }).status).toBe('incomplete')
  })

  it('принимает паспортный пусковой ток ПЧ и длительность без пересчёта по току двигателя', () => {
    const result = calculate('motor-start', {
      method: 'vfd', startData: 'rated', ratedStart: '22', hasPeakTime: 'known', peakTime: '0,4', source: document, current: '99',
    })
    expect(result.values.map(({ value }) => value)).toEqual([22, 0.4])
  })
})

describe('Проверка генератора и трансформатора', () => {
  it('сравнивает длительную и пиковую мощность трансформатора с паспортными режимами', () => {
    const input = {
      kva: '8', margin: '1,25', loading: '80', passportMode: 'compare', ratedKva: '15', supply: 'ac3',
      primaryV: '10000', secondaryV: '400', transient: 'present', peakKva: '12', ratedPeakKva: '16',
      peakTime: '0,75', ratedPeakTime: '1', source: document,
    }
    const result = calculate('transformer', input)
    expect(result.status).toBe('passed')
    expect(result.values[0]?.value).toBe(12.5)
    expect(result.values[2]?.value).toBeCloseTo(21.6506350946, 8)
    expect(result.values[3]?.value).toBeCloseTo(0.8660254038, 8)
    expect(calculate('transformer', { ...input, transient: 'unknown' }).status).toBe('incomplete')
    expect(calculate('transformer', { ...input, ratedPeakTime: '0,5' }).status).toBe('failed')
    expect(calculate('transformer', { ...input, ratedKva: '12' }).status).toBe('failed')
  })

  it('проверяет независимые предельные кВт, кВА и время генератора', () => {
    const input = {
      kw: '4', kva: '5', peakKw: '10', peakKva: '12', margin: '1,2', passportMode: 'compare',
      ratedKw: '5', ratedKva: '7', ratedPeakKw: '12', ratedPeakKva: '16',
      peakTime: '2,5', ratedPeakTime: '3', source: document,
    }
    const result = calculate('generator', input)
    expect(result.status).toBe('passed')
    expect(result.values[0]?.value).toBe(6)
    expect(result.values[2]?.value).toBeCloseTo(14.4, 8)
    expect(calculate('generator', { ...input, ratedPeakKw: '11' }).status).toBe('failed')
    expect(calculate('generator', { ...input, ratedPeakKva: '14' }).status).toBe('failed')
    expect(calculate('generator', { ...input, ratedPeakTime: '2' }).status).toBe('failed')
    expect(calculate('generator', { ...input, peakKw: '4', peakKva: '5', ratedPeakKw: '', ratedPeakKva: '' }).status).toBe('passed')
  })
})

describe('Ток нейтрали', () => {
  it('использует знак и угол реактивной нагрузки при сумме фазных токов', () => {
    const result = calculate('phase-load', { phaseVoltage: '100', loads: 'L1;1000;0\nL2;0;1000' })
    expect(result.values.slice(0, 3).map(({ value }) => value)).toEqual([10, 10, 0])
    // Два вектора по 10 А под углом 150° дают 20 × cos(75°).
    expect(result.values[4]?.value).toBeCloseTo(5.17638090205, 8)
  })

  it('уравновешивает три фазы даже при ненулевой реактивной мощности', () => {
    const result = calculate('phase-load', { phaseVoltage: '230', loads: '3Ф;6900;6900' })
    expect(result.values[4]?.value).toBe(0)
  })
})
