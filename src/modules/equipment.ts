import {
  calculator, current, efficiency, field, numeric, output, positive, requireInput, result, rows, select,
  table, voltage,
} from './model'

const equipment = calculator.bind(null, 'Двигатели и оборудование')
const acPhase = select('supply', 'Схема питания', 'Для трёхфазной схемы введите линейное напряжение.', [
  ['ac3', 'Симметричный трёхфазный AC'], ['ac1', 'Однофазный AC'],
])
const pf = field('pf', 'Коэффициент мощности cos φ', 'Паспортное значение для данной нагрузки.', { min: 1e-6, max: 1 })
const motorPower = field('power', 'Полезная мощность двигателя, кВт', 'Мощность на валу, указанная в паспорте.')
const margin = field('margin', 'Коэффициент запаса', 'Инженерный запас по выбранному сценарию. Введите 1, если запас не требуется.', { initial: '1', min: 1 })
const demand = field('kva', 'Рабочая полная мощность, кВА', 'Суммарная полная мощность одновременно работающей нагрузки.')
const peak = field('peakKva', 'Пиковая полная мощность, кВА', 'Суммарная мощность с учётом пуска и кратковременных нагрузок.')
const activeDemand = field('kw', 'Рабочая активная мощность, кВт', 'Суммарная активная мощность одновременно работающей нагрузки.')
const phaseVoltage = field('phaseVoltage', 'Фазное напряжение, В', 'Напряжение каждой фазы относительно нейтрали.', { min: 1e-6 })
const currents = ['L1', 'L2', 'L3'] as const
const conversion = select('direction', 'Направление перевода', 'Для перевода требуется коэффициент мощности.', [
  ['toKW', 'кВА → кВт'], ['toKVA', 'кВт → кВА'],
])

export const motorFactors = [acPhase, voltage, motorPower, pf, efficiency] as const

export function motorCurrent(powerKw: number, volts: number, factor: number, efficiencyPct: number, supply: string): number {
  return powerKw * 1000 / (volts * factor * efficiencyPct / 100 * (supply === 'ac3' ? Math.sqrt(3) : 1))
}

function phaseImbalance(values: number[]) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return { mean, imbalance: mean === 0 ? 0 : Math.max(...values.map((value) => Math.abs(value - mean))) / mean * 100 }
}

export const equipmentModules = [
  equipment(21, 'motor-current', 'Рабочий ток электродвигателя', 'Расчёт тока по полезной мощности на валу, cos φ и КПД.', motorFactors,
    ({ n, s }) => result([output('Рабочий ток', motorCurrent(n('power'), n('voltage'), n('pf'), n('efficiency'), s('supply')), 'А')], [
      'I = Pвал / (m × U × cos φ × η), где m = √3 для трёхфазной и m = 1 для однофазной схемы.',
    ])),
  equipment(22, 'motor-start', 'Пусковой ток двигателя', 'Оценка пускового тока по паспортной кратности для заданного способа пуска.', [
    current, field('multiple', 'Кратность пускового тока', 'Отношение пускового тока к рабочему по данным двигателя и способа пуска.', { min: 1e-6 }),
  ], ({ n }) => result([output('Ожидаемый пусковой ток', n('current') * n('multiple'), 'А')], ['Iпуск = Iраб × kпуск. Длительность и провал напряжения проверяются отдельно.'])),
  equipment(23, 'motor-power', 'Мощность трёхфазного двигателя', 'Потребляемая и полезная мощность по измеренному току.', [
    voltage, current, pf, efficiency,
  ], ({ n }) => {
    const active = Math.sqrt(3) * n('voltage') * n('current') * n('pf') / 1000
    return result([output('Мощность на валу', active * n('efficiency') / 100, 'кВт'), output('Потребляемая мощность', active, 'кВт')], [
      'Pвход = √3 × U × I × cos φ; Pвал = Pвход × η',
    ])
  }),
  equipment(25, 'transformer', 'Мощность трансформатора', 'Предварительная полная мощность трансформатора по нагрузке и запасу.', [
    demand, margin,
    field('loading', 'Допустимая загрузка, %', 'Предельная длительная загрузка для температуры, вентиляции и режима работы.', { min: 1e-6, max: 100 }),
  ], ({ n }) => result([output('Требуемая паспортная мощность', n('kva') * n('margin') * 100 / n('loading'), 'кВА')], [
    'Проверьте пусковые нагрузки, гармоники, охлаждение, фазировку и требования к току КЗ.',
  ])),
  equipment(26, 'kva-kw', 'Перевод кВА и кВт', 'Перевести полную мощность в активную и обратно.', [
    conversion, field('amount', 'Мощность в исходной единице', 'Для направления кВА → кВт введите кВА, для обратного — кВт.'), pf,
  ], ({ n, s }) => s('direction') === 'toKW'
    ? result([output('Активная мощность', n('amount') * n('pf'), 'кВт')], ['P = S × cos φ'])
    : result([output('Полная мощность', n('amount') / n('pf'), 'кВА')], ['S = P / cos φ'])),
  equipment(27, 'generator', 'Предварительный подбор генератора', 'Оценить длительную и пиковую мощность генератора.', [
    activeDemand, demand, peak, margin,
    field('peakKw', 'Пиковая активная мощность, кВт', 'Суммарная активная мощность во время пуска.'),
  ], ({ n }) => {
    const kva = n('kva')
    const kw = n('kw')
    const peakKva = n('peakKva')
    const peakKw = n('peakKw')
    requireInput(kw <= kva && peakKw <= peakKva, 'В каждом режиме активная мощность не может превышать полную.')
    requireInput(peakKva >= kva && peakKw >= kw, 'Пиковая нагрузка должна быть не меньше длительной.')
    const k = n('margin')
    return result([
      output('Длительная полная мощность', kva * k, 'кВА'), output('Длительная активная мощность', kw * k, 'кВт'),
      output('Пиковая полная мощность', peakKva * k, 'кВА'), output('Пиковая активная мощность', peakKw * k, 'кВт'),
    ], ['Сопоставьте с паспортом генератора допустимое время пуска, кратковременную перегрузку и падение напряжения.'])
  }),
  equipment(28, 'stabilizer', 'Предварительный подбор стабилизатора', 'Учесть длительную нагрузку и ограничение мощности при минимальном входном напряжении.', [
    demand, peak, margin,
    field('derating', 'Доступная мощность при низком U, %', 'Доля номинальной мощности по паспорту при минимальном входном напряжении.', { min: 1e-6, max: 100 }),
  ], ({ n }) => {
    const kva = n('kva')
    const peakKva = n('peakKva')
    requireInput(peakKva >= kva, 'Пиковая нагрузка должна быть не меньше длительной.')
    return result([output('Требуемый длительный номинал', kva * n('margin') * 100 / n('derating'), 'кВА'),
      output('Требуемая кратковременная выходная мощность', peakKva * n('margin'), 'кВА')], [
      'Кратковременную мощность и её длительность проверяйте по характеристике перегрузки при минимальном входном напряжении.',
    ])
  }),
  equipment(29, 'phase-load', 'Нагрузка на фазы', 'Суммировать активные и реактивные нагрузки на каждой фазе.', [
    phaseVoltage, table('loads', 'Нагрузки по фазам', 'Одна цепь на строку. Столбцы: L1, L2, L3 или 3Ф; активная мощность, Вт; реактивная мощность, вар. Запись 3Ф распределяется поровну.', 'L1;2300;0\nL2;1150;0\nL3;460;0'),
  ], ({ n, s }) => {
    const powers = currents.map(() => ({ watts: 0, vars: 0 }))
    for (const [phase, active, reactive] of rows(s('loads'), [3], 'Нагрузки по фазам')) {
      const phaseIndex = currents.findIndex((key) => key === phase.toUpperCase())
      const three = phase.toUpperCase() === '3Ф'
      requireInput(three || phaseIndex >= 0, 'Укажите фазу L1, L2, L3 или 3Ф.')
      const p = numeric(active, 'Активная мощность')
      const q = numeric(reactive, 'Реактивная мощность')
      requireInput(p >= 0, 'Введите неотрицательную активную мощность нагрузки.')
      powers.forEach((value, index) => {
        if (three || index === phaseIndex) {
          value.watts += p / (three ? 3 : 1)
          value.vars += q / (three ? 3 : 1)
        }
      })
    }
    const voltage = positive(n('phaseVoltage'), 'Фазное напряжение')
    const amps = powers.map(({ watts, vars }) => Math.hypot(watts, vars) / voltage)
    const { mean, imbalance } = phaseImbalance(amps)
    return result([...amps.map((value, index) => output(`Ток ${currents[index]}`, value, 'А')),
      output('Максимальное отклонение от среднего', mean === 0 ? 'Нагрузка отсутствует' : imbalance, mean > 0 ? '%' : undefined)], [
      'Iф = √[(ΣPф)² + (ΣQф)²] / Uф. Реактивная мощность индуктивной нагрузки положительна, ёмкостной отрицательна.',
      'Модель предполагает синусоидальный режим и одинаковые фазные напряжения. Ток нейтрали и гармоники требуют отдельной оценки.',
    ])
  }),
  equipment(30, 'phase-imbalance', 'Неравномерность фазной нагрузки', 'Сравнить действующие фазные токи по максимальному отклонению от среднего.', [
    ...currents.map((key) => field(key, `Ток ${key}, А`, 'Измеренный или расчётный действующий фазный ток.')),
  ], ({ n }) => {
    const values = currents.map(n)
    const { mean, imbalance } = phaseImbalance(values)
    return result([output('Максимальное отклонение от среднего', mean === 0 ? 'Нагрузка отсутствует' : imbalance, mean > 0 ? '%' : undefined),
      output('Средний ток', mean, 'А'), output('Наибольший фазный ток', Math.max(...values), 'А')], [
      'Показатель разброса токов по трём фазам. Для расчёта составляющих симметрии требуются фазовые углы.',
    ])
  }),
]

