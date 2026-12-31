import { describe, expect, it } from 'vitest'
import type { FormValues, Status } from './model'
import { modules } from './registry'

interface Example {
  id: string
  input: FormValues
  expected: number | string
  status?: Status
}

const profile = {
  source: 'Синтетический контрольный пример',
  conditions: 'Тест с известным сопротивлением жил и заданным Iz',
  minimum: '1,5',
  candidates: '1,5;15;12;0,2\n2,5;23;8;0,2\n4;28;4;0,2\n6;34;3;0,2',
  length: '50',
}

const resistanceLine = { supply: 'dc', voltage: '100', current: '5', resistance: '4', length: '200' }
const exampleSource = 'Параметры контрольной установки'
const protection = { source: exampleSource, ib: '12', iz: '20', nominal: '16', i2: '23,2' }

const examples: Example[] = [
  { id: 'section-by-power', input: { ...profile, supply: 'dc', voltage: '230', power: '4,6' }, expected: 6, status: 'passed' },
  { id: 'section-by-current', input: { ...profile, supply: 'dc', voltage: '230', current: '20' }, expected: 6, status: 'passed' },
  { id: 'section-by-length', input: { ...profile, supply: 'dc', voltage: '230', current: '20', length: '30' }, expected: 4, status: 'passed' },
  // 3 V / (2 × 5 A × 4 Ω/km) = 0.075 km.
  { id: 'max-length', input: resistanceLine, expected: 75 },
  // At 200 m the loop resistance is 1.6 Ω, so the 3 V budget permits 1.875 A.
  { id: 'max-cable-power', input: { ...resistanceLine, ampacity: '5' }, expected: 0.1875 },
  { id: 'ampacity', input: { base: '30', correction: '0,8', source: exampleSource, conditions: 'Два нагруженных проводника' }, expected: 24 },
  { id: 'voltage-drop', input: resistanceLine, expected: 8 },
  // R20 = 0.6 Ω; ΔT = 30 °C and α = 0.004/°C.
  { id: 'conductor-resistance', input: { r20: '6', length: '100', alpha: '0,004', temperature: '50' }, expected: 0.672 },
  { id: 'power-loss', input: { ...resistanceLine, hours: '5' }, expected: 40 },
  { id: 'diameter-area', input: { diameter: '2', strands: '3' }, expected: 9.42477796076938 },
  { id: 'copper-aluminium', input: { ...resistanceLine, copper: '2', aluminium: '3' }, expected: 0.4 },
  // The 0.1 Ω branch carries two thirds. Its 10 A limit sets total current to 15 A.
  { id: 'parallel-cables', input: { supply: 'dc', current: '12', branches: '0,1;10\n0,2;10', source: exampleSource }, expected: 15, status: 'passed' },
  { id: 'breaker', input: { ...protection, candidates: '10;14,5;6\n16;23,2;6\n20;30;6', faultMax: '4' }, expected: 16, status: 'passed' },
  { id: 'rcd-rating', input: { ...protection, manufacturer: '16', coordination: 'verified' }, expected: 16, status: 'passed' },
  { id: 'rcbo', input: { ...protection, residual: '30', maxResidual: '30', shape: 'verified' }, expected: 'Выполнена', status: 'passed' },
  { id: 'fault-current', input: { u: '230', z: '0,46', correction: '1', source: exampleSource }, expected: 500 },
  { id: 'thermal-withstand', input: { section: '4', integral: '160000', k: '100', time: '0,1', limit: '5', source: exampleSource }, expected: 4, status: 'passed' },
  { id: 'fault-loop', input: { u: '230', correction: '1', segments: 'Источник;0,1;0,1\nЛиния;0,2;0,3', source: exampleSource }, expected: 0.5 },
  { id: 'protective-conductor', input: { integral: '810000', k: '100', minimum: '10', time: '0,1', limit: '5', available: '6\n10\n16', source: exampleSource }, expected: 10, status: 'passed' },
  { id: 'automatic-disconnection', input: { u: '230', z: '0,46', correction: '1', ia: '350', source: exampleSource }, expected: 500, status: 'passed' },
  { id: 'motor-current', input: { supply: 'ac1', voltage: '230', power: '0,92', pf: '0,8', efficiency: '50' }, expected: 10 },
  { id: 'motor-start', input: { current: '16', multiple: '6' }, expected: 96 },
  { id: 'motor-power', input: { voltage: '400', current: '5', pf: '0,8', efficiency: '75' }, expected: 2.078460969082653 },
  { id: 'motor-cable', input: { ...profile, minimum: '2,5', supply: 'ac3', voltage: '400', power: '4,8', factor: '0,8', efficiency: '75' }, expected: 2.5, status: 'passed' },
  { id: 'transformer', input: { kva: '8', margin: '1,25', loading: '80' }, expected: 12.5 },
  { id: 'kva-kw', input: { amount: '10', pf: '0,8' }, expected: 8 },
  { id: 'generator', input: { kw: '4', kva: '5', peakKw: '10', peakKva: '12', margin: '1,2' }, expected: 6 },
  { id: 'stabilizer', input: { kva: '6', peakKva: '8', derating: '75' }, expected: 8 },
  { id: 'phase-load', input: { phaseVoltage: '230', loads: 'L1;2300;0\nL2;0;0\nL3;0;0' }, expected: 10 },
  { id: 'phase-imbalance', input: { L1: '5', L2: '10', L3: '15' }, expected: 50 },
  // The 12 V budget is 0.36 V. At 1 m the 2.5 mm² pair drops 0.32 V.
  { id: 'low-voltage-wire', input: { ...profile, current: '20', length: '1' }, expected: 2.5, status: 'passed' },
  // At 2.5 m the 4 and 6 mm² pairs drop 0.40 and 0.30 V respectively.
  { id: 'vehicle-wire', input: { ...profile, voltage: '12', current: '20', length: '2,5' }, expected: 6, status: 'passed' },
  { id: 'led-supply', input: { voltage: '24', wattsPerMetre: '10', stripLength: '5', reserve: '1,25' }, expected: 62.5 },
  { id: 'led-drop', input: { voltage: '24', wattsPerMetre: '12', stripLength: '4', length: '10', cableR: '5', stripR: '0,2' }, expected: 0.2 },
  { id: 'battery-capacity', input: { batteryVoltage: '10', power: '100', efficiency: '80', idle: '5', depth: '65', hours: '2' }, expected: 40 },
  { id: 'battery-runtime', input: { batteryVoltage: '10', power: '100', efficiency: '80', idle: '5', depth: '65', capacity: '40' }, expected: 2 },
  { id: 'inverter', input: { batteryVoltage: '24', power: '100', peakPower: '300', powerFactor: '0,8', efficiency: '80', reserve: '1,2' }, expected: 120 },
  { id: 'battery-bank', input: { voltage: '12', capacity: '100', series: '3', parallel: '2' }, expected: 36, status: 'incomplete' },
  { id: 'ohm-law', input: { voltage: '230', resistance: '46' }, expected: 5 },
  { id: 'electric-power', input: { supply: 'ac3', voltage: '400', current: '10', factor: '0,8' }, expected: 5542.562584220407 },
  { id: 'series-resistance', input: { resistances: '1,5\n4,5\n6' }, expected: 12 },
  { id: 'parallel-resistance', input: { resistances: '30\n60' }, expected: 20 },
  { id: 'unit-converter', input: { amount: '0,9', from: 'kWh', to: 'J' }, expected: 3240000 },
  { id: 'energy', input: { watts: '2000', hours: '3' }, expected: 6 },
  { id: 'energy-cost', input: { watts: '2000', hours: '3', rate: '6,25' }, expected: 37.5 },
  { id: 'appliance-total', input: { appliances: 'Чайник;2000;1\nСвет;60;5' }, expected: 2.3 },
  { id: 'site-demand', input: { groups: '1;2000;2;0,8;0,5\n2;100;10;1;0,8' }, expected: 2.4 },
]

function find(id: string) {
  const match = modules.find((calculator) => calculator.id === id)
  if (!match) throw new Error(`Отсутствует калькулятор ${id}`)
  return match
}

describe('Каталог расчётов', () => {
  it('содержит 47 самостоятельных калькуляторов с уникальными маршрутами и контрольными примерами', () => {
    expect(modules.map(({ number }) => number)).toEqual(Array.from({ length: 47 }, (_, index) => index + 1))
    expect(new Set(modules.map(({ id }) => id))).toEqual(new Set(examples.map(({ id }) => id)))
    expect(examples).toHaveLength(47)
  })

  it.each(examples)('$id воспроизводит независимый контрольный пример', ({ id, input, expected, status }) => {
    const actual = find(id).calculate(input)
    if (typeof expected === 'number') expect(actual.values[0]?.value).toBeCloseTo(expected, 8)
    else expect(actual.values[0]?.value).toBe(expected)
    if (status) expect(actual.status).toBe(status)
  })

  it('не подбирает сечение без источника и подтверждённого ряда', () => {
    expect(() => find('section-by-power').calculate({ ...profile, source: '', supply: 'dc', voltage: '230', power: '4,6' })).toThrow(/Документ/)
  })

  it('сохраняет cos φ в модели падения напряжения, не применяя его повторно к полной мощности', () => {
    const actual = find('section-by-power').calculate({ ...profile, supply: 'ac1', voltage: '200', power: '4', unit: 'kVA', factor: '0,8' })
    expect(actual.values[1]?.value).toBe(20)
  })

  it('отказывает при неизвестном распределении переменного тока по ветвям', () => {
    const actual = find('parallel-cables').calculate({
      supply: 'ac1', current: '12', branches: '0,1;10\n0,2;10', source: exampleSource, equal: 'checked',
    })
    expect(actual.status).toBe('incomplete')
  })

  it('различает недостаточный номинал и невыполненную проверку защиты', () => {
    const rcd = find('rcd-rating')
    expect(rcd.calculate({ ...protection, manufacturer: '16' }).status).toBe('incomplete')
    expect(rcd.calculate({ ...protection, manufacturer: '25' }).status).toBe('failed')
  })

  it('отклоняет деление на ноль и несовместимые размерности', () => {
    expect(() => find('ohm-law').calculate({ voltage: '230', resistance: '0' })).toThrow(/больше нуля/)
    expect(() => find('unit-converter').calculate({ amount: '1', from: 'kW', to: 'kVA' })).toThrow(/одной физической/)
    expect(() => find('motor-current').calculate({ voltage: '230', power: '1', pf: '1', efficiency: '0', supply: 'ac1' })).toThrow(/КПД/)
  })

  it('проверяет AC1, AC3 и опережение по фазирующей составляющей отдельно', () => {
    const calculator = find('voltage-drop')
    const data = { factor: '0,8', voltage: '230', current: '10', length: '100', resistance: '2', reactance: '1' }
    expect(calculator.calculate({ ...data, supply: 'ac1' }).values[0]?.value).toBeCloseTo(4.4, 12)
    expect(calculator.calculate({ ...data, supply: 'ac3' }).values[0]?.value).toBeCloseTo(3.810511776652, 12)
    expect(calculator.calculate({ ...data, supply: 'ac1', pfKind: 'leading' }).values[0]?.value).toBeCloseTo(2, 12)
  })
})
