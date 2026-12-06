import { describe, expect, it } from 'vitest'
import { format, type FormValues, type Status } from './model'
import { modules } from './registry'

type ExpectedReading = [value: string | number, unit?: string]
interface Control {
  id: string
  input: FormValues
  readings: ExpectedReading[]
  status?: Status
}

const source = 'Синтетический контрольный протокол'
const cable = {
  source,
  conditions: 'Контрольные значения сопротивления и допустимых токов при одной и той же температуре',
  minimum: '1,5',
  candidates: '1,5;20;12;0,2\n2,5;23;8;0,2\n4;28;4;0,2\n6;34;3;0,2',
}
const coordination = { source, ib: '14', iz: '14', nominal: '14', i2: '20,3' }
const thermal = { source, integral: '250000', k: '100', time: '5', limit: '5' }

const controls: Control[] = [
  // 6 kVA at 400 V gives 8.660 A independent of cos φ. At 2.5 mm² the projection is 0.38 Ω.
  { id: 'section-by-power', input: { ...cable, supply: 'ac3', voltage: '400', power: '6', unit: 'kVA', factor: '0,8', length: '100', drop: '1,5', candidates: '1,5;20;6;1\n2,5;10;4;1' }, readings: [[2.5, 'мм²'], [8.66025403784439, 'А'], [8.66025403784439, 'А'], [1.5, 'мм²'], [2.5, 'мм²'], [1.5, 'мм²'], [10, 'А'], [1.425, '%']], status: 'passed' },
  { id: 'section-by-current', input: { ...cable, supply: 'dc', voltage: '100', current: '0,1', reserve: '3', length: '100', candidates: '1,5;0,3;0,5' }, readings: [[1.5, 'мм²'], [0.1, 'А'], [0.3, 'А']], status: 'passed' },
  { id: 'section-by-length', input: { ...cable, supply: 'dc', voltage: '100', current: '20', length: '1000', candidates: '1,5;100;0,1' }, readings: [['Подходящего сечения в сортаменте нет'], [20, 'А'], [20, 'А'], [1.5, 'мм²'], ['Отсутствует']], status: 'failed' },
  { id: 'max-length', input: { supply: 'ac1', voltage: '230', current: '0', factor: '0,8' }, readings: [['Предел не определяется этой моделью']] },
  { id: 'max-cable-power', input: { supply: 'ac1', voltage: '250', length: '0', factor: '0,8', ampacity: '10' }, readings: [[2, 'кВт'], [2.5, 'кВА'], [10, 'А'], ['Допустимый длительный ток']] },
  { id: 'ampacity', input: { ...cable, base: '100', correction: '0,8' }, readings: [[80, 'А']] },
  { id: 'voltage-drop', input: { supply: 'dc', voltage: '20', current: '10', length: '1000', resistance: '1' }, readings: [[20, 'В'], [100, '%'], ['Вне области расчёта']], status: 'incomplete' },
  { id: 'conductor-resistance', input: { r20: '4', length: '250', alpha: '0,004', temperature: '-5' }, readings: [[0.9, 'Ом']] },
  { id: 'power-loss', input: { supply: 'ac3', current: '10', resistance: '2', length: '250', hours: '2' }, readings: [[150, 'Вт'], [0.3, 'кВт·ч']] },
  { id: 'diameter-area', input: { diameter: '1,2', strands: '7' }, readings: [[7.916813487046278, 'мм²']] },
  { id: 'copper-aluminium', input: { supply: 'ac3', current: '10', length: '100', copper: '4', aluminium: '6' }, readings: [[0.4, 'Ом'], [0.6, 'Ом'], [120, 'Вт'], [180, 'Вт'], [1.5]] },
  { id: 'parallel-cables', input: { source, supply: 'ac3', current: '36', equal: 'checked', branches: '0,1;12\n0,1;15\n0,1;20' }, readings: [[36, 'А'], [12, 'А'], [12, 'А'], [12, 'А']], status: 'passed' },
  { id: 'breaker', input: { ...coordination, candidates: '14;20,3;4\n16;20,3;6', faultMax: '4' }, readings: [[14, 'А'], [20.3, 'А']], status: 'passed' },
  { id: 'rcd-rating', input: { source, ib: '20', manufacturer: '16', nominal: '16', coordination: 'verified' }, readings: [[20, 'А'], ['Номинал недостаточен']], status: 'failed' },
  { id: 'rcbo', input: { ...coordination, residual: '100', maxResidual: '30', shape: 'verified' }, readings: [['Выполнена'], ['Превышен']], status: 'failed' },
  { id: 'fault-current', input: { source, kind: 'three', u: '400', z: '0,2', correction: '1,1' }, readings: [[1270.1705922171766, 'А']] },
  { id: 'thermal-withstand', input: { ...thermal, section: '5', time: '6' }, readings: [['Не определяется'], ['Вне области адиабатической модели']], status: 'incomplete' },
  { id: 'fault-loop', input: { source, u: '120', correction: '0,9', segments: 'Источник;0,1;0,3\nУчасток;0,2;-0,3' }, readings: [[0.3, 'Ом'], [360, 'А']] },
  { id: 'protective-conductor', input: { ...thermal, minimum: '4', available: '10\n4\n6' }, readings: [[6, 'мм²'], [5, 'мм²'], [4, 'мм²']], status: 'passed' },
  // 50 mA at 1 kΩ gives 50 V. Both input bounds are reached.
  { id: 'automatic-disconnection', input: { source, earthing: 'tt', ra: '1000', residual: '50', touch: '50', faultMin: '0,5', time: '0,2', requiredTime: '0,2' }, readings: [[50, 'В'], ['Выполнена']], status: 'passed' },
  { id: 'motor-current', input: { supply: 'ac3', voltage: '400', power: '3,6', pf: '0,8', efficiency: '90' }, readings: [[7.216878364870323, 'А']] },
  { id: 'motor-start', input: { current: '2,5', multiple: '4,4' }, readings: [[11, 'А']] },
  { id: 'motor-power', input: { voltage: '400', current: '10', pf: '0,8', efficiency: '90' }, readings: [[4.988306325798367, 'кВт'], [5.542562584220407, 'кВт']] },
  // 800 W shaft output at 50% efficiency and cos φ = 0.8 is 10 A at 200 V.
  { id: 'motor-cable', input: { ...cable, supply: 'ac1', voltage: '200', power: '0,8', factor: '0,8', efficiency: '50', length: '50' }, readings: [[4, 'мм²'], [10, 'А']], status: 'passed' },
  { id: 'transformer', input: { kva: '10', margin: '1,1', loading: '50' }, readings: [[22, 'кВА']] },
  { id: 'kva-kw', input: { direction: 'toKVA', amount: '9,6', pf: '0,8' }, readings: [[12, 'кВА']] },
  { id: 'generator', input: { kva: '7,5', kw: '6', peakKva: '12,5', peakKw: '10', margin: '1,2' }, readings: [[9, 'кВА'], [7.2, 'кВт'], [15, 'кВА'], [12, 'кВт']] },
  { id: 'stabilizer', input: { kva: '9', peakKva: '16', derating: '60', margin: '1,1' }, readings: [[16.5, 'кВА'], [17.6, 'кВА']] },
  { id: 'phase-load', input: { phaseVoltage: '200', loads: '3Ф;6000;3000\nL2;0;-1000\nL1;1000;0' }, readings: [[15.8113883008419, 'А'], [10, 'А'], [11.180339887498949, 'А']] },
  { id: 'phase-imbalance', input: { L1: '0', L2: '0', L3: '0' }, readings: [['Нагрузка отсутствует'], [0, 'А'], [0, 'А']] },
  { id: 'low-voltage-wire', input: { ...cable, bus: '24', current: '7', length: '10' }, readings: [[4, 'мм²'], [7, 'А']], status: 'passed' },
  { id: 'vehicle-wire', input: { ...cable, voltage: '12', current: '5', length: '20' }, readings: [['Подходящего сечения в сортаменте нет'], [5, 'А']], status: 'failed' },
  { id: 'led-supply', input: { voltage: '12', wattsPerMetre: '4,8', stripLength: '5', reserve: '1,25' }, readings: [[30, 'Вт'], [2.5, 'А'], [24, 'Вт'], [12, 'В']] },
  // The feeder carries 2 A through 0.2 Ω. The strip's mean track current is 1 A.
  { id: 'led-drop', input: { voltage: '12', wattsPerMetre: '12', stripLength: '2', length: '20', cableR: '5', stripR: '0,6' }, readings: [[0.4, 'В'], [1.2, 'В'], [10.4, 'В'], [2, 'А']] },
  { id: 'battery-capacity', input: { batteryVoltage: '12', power: '60', efficiency: '75', idle: '10', depth: '75', hours: '3', reserve: '1,2' }, readings: [[36, 'А·ч'], [324, 'Вт·ч']] },
  { id: 'battery-runtime', input: { batteryVoltage: '12', power: '0', efficiency: '80', depth: '50', capacity: '50' }, readings: [['Нагрузка отсутствует'], [300, 'Вт·ч'], [0, 'Вт']] },
  { id: 'inverter', input: { batteryVoltage: '24', power: '400', peakPower: '800', powerFactor: '0,8', efficiency: '80', idle: '10', reserve: '1,2' }, readings: [[480, 'Вт'], [960, 'Вт'], [600, 'ВА'], [1200, 'ВА'], [25.416666666666668, 'А'], [50.416666666666664, 'А']] },
  { id: 'battery-bank', input: { source, voltage: '12', capacity: '60', series: '4', parallel: '3', compatible: 'confirmed', maxSeries: '3', maxParallel: '3' }, readings: [[48, 'В'], [180, 'А·ч'], [8640, 'Вт·ч'], [12]], status: 'failed' },
  { id: 'ohm-law', input: { target: 'u', current: '1,25', resistance: '4' }, readings: [[5, 'В']] },
  { id: 'electric-power', input: { supply: 'dc', voltage: '48', current: '5' }, readings: [[240, 'Вт']] },
  { id: 'series-resistance', input: { resistances: '0\n0,2\n0,3' }, readings: [[0.5, 'Ом']] },
  { id: 'parallel-resistance', input: { resistances: '1e-12\n0\n1e12' }, readings: [[0, 'Ом']] },
  { id: 'unit-converter', input: { amount: '-2,5', from: 'mA', to: 'uA' }, readings: [[-2500, 'мкА']] },
  { id: 'energy', input: { watts: '125', hours: '0,5' }, readings: [[0.0625, 'кВт·ч']] },
  { id: 'energy-cost', input: { watts: '500', hours: '1', rate: '6,4' }, readings: [[3.2, '₽'], [0.5, 'кВт·ч']] },
  { id: 'appliance-total', input: { appliances: 'Потребитель 1;1000;0\nПотребитель 2;8e2;2' }, readings: [[1.6, 'кВт'], [2]] },
  { id: 'site-demand', input: { groups: '1;250;6;0,8;0,5\n2;600;2;0,5;0,25' }, readings: [[0.75, 'кВт'], [2.7, 'кВт'], [0.6, 'кВт'], [0.15, 'кВт']] },
]

function calculate(id: string, input: FormValues) {
  const calculator = modules.find((item) => item.id === id)
  if (!calculator) throw new Error(`Отсутствует калькулятор ${id}`)
  return calculator.calculate(input)
}

describe('Аудит дополнительных калькуляторов', () => {
  it('покрывает каждый калькулятор отдельным контрольным примером', () => {
    expect(controls.map(({ id }) => id)).toEqual(modules.map(({ id }) => id))
  })

  it.each(controls)('$id: контрольный расчёт и единицы', ({ id, input, readings, status = 'calculated' }) => {
    const actual = calculate(id, input)
    expect(actual.status).toBe(status)
    for (const [index, [value, unit]] of readings.entries()) {
      const actualReading = actual.values[index]
      expect(actualReading?.unit).toBe(unit)
      if (typeof value === 'number') expect(actualReading?.value).toBeCloseTo(value, 10)
      else expect(actualReading?.value).toBe(value)
    }
  })

  it('отклоняет превышение предела I₂ за пределами погрешности арифметики', () => {
    expect(calculate('breaker', { ...coordination, candidates: '14;20,300000001' }).status).toBe('failed')
  })

  it('возвращает только применимый независимый минимум PE вне области адиабатической модели', () => {
    const actual = calculate('protective-conductor', { ...thermal, time: '5,01', minimum: '4', available: '4\n6' })
    expect(actual.status).toBe('incomplete')
    expect(actual.values.map(({ value }) => value)).toEqual(['Вне области адиабатической модели', 'Не определяется', 4])
  })

  it('оставляет проверку первого повреждения IT частичной даже при допустимом напряжении', () => {
    const actual = calculate('automatic-disconnection', { source, earthing: 'it', ra: '500', firstFault: '0,1', touch: '50' })
    expect(actual.values[0]?.value).toBe(50)
    expect(actual.status).toBe('incomplete')
  })

  it('различает нулевую нагрузку и баланс трёх ненулевых фаз', () => {
    const idle = calculate('phase-load', { phaseVoltage: '230', loads: '3Ф;0;0' })
    const balanced = calculate('phase-load', { phaseVoltage: '230', loads: '3Ф;6900;0' })
    expect(idle.values[3]).toMatchObject({ value: 'Нагрузка отсутствует', unit: undefined })
    expect(balanced.values[3]).toMatchObject({ value: 0, unit: '%' })
  })

  it('не заменяет введённое ненулевое число нулём при потере порядка', () => {
    expect(() => calculate('parallel-resistance', { resistances: '1e-999\n10' })).toThrow(/диапазон/)
    expect(calculate('parallel-resistance', { resistances: '0e-999\n10' }).values[0]?.value).toBe(0)
  })

  it('показывает малые ненулевые значения и округляет только при форматировании', () => {
    expect(format(0.0000123456)).toMatch(/1,235.*-5/)
    const actual = calculate('unit-converter', { amount: '1,23456789', from: 'V', to: 'V' })
    expect(actual.values[0]?.value).toBe(1.23456789)
    expect(format(1.23456789)).toBe('1,23457')
  })
})

describe('Недостающие проверки устройств защиты', () => {
  it('требует отключающую способность для известного максимального КЗ', () => {
    const required = { ...coordination, faultMax: '5' }
    expect(calculate('breaker', { ...required, candidates: '14;20,3' }).status).toBe('incomplete')
    expect(calculate('breaker', { ...required, candidates: '14;20,3;4' }).status).toBe('failed')
    expect(calculate('breaker', { ...required, candidates: '14;20,3;4\n14;20,3;6' }).status).toBe('passed')
  })

  it('оставляет TT непроверенной при неизвестном минимальном токе и отклоняет ток ниже IΔn', () => {
    const values = { source, earthing: 'tt', ra: '1000', residual: '50', touch: '50', time: '0,2', requiredTime: '0,2' }
    expect(calculate('automatic-disconnection', values).status).toBe('incomplete')
    expect(calculate('automatic-disconnection', { ...values, faultMin: '0,04' }).status).toBe('failed')
    expect(calculate('automatic-disconnection', { ...values, faultMin: '0,05' }).status).toBe('passed')
  })
})
