import { lineMetrics, STANDARD_SECTIONS, temperatureAdjustedResistance, type Supply } from '../engineering'
import { motorCurrent, motorFactors } from './equipment'
import {
  calculator, checkedSupply, current, factor, field, length, numeric, output, phase, positive,
  requireInput, result, rows, safetyNote, select, source, table, voltage, withinLimit,
} from './model'

const cables = calculator.bind(null, 'Электрические кабели')

const rOperating = field('resistance', 'Активное сопротивление R, Ом/км', 'Сопротивление одной жилы на километр при рабочей температуре и частоте.', { min: 1e-9 })
const xOperating = field('reactance', 'Реактивное сопротивление X, Ом/км', 'Реактивное сопротивление одной жилы на километр при фактической геометрии и частоте.', {
  visible: (values) => values.supply !== 'dc',
})
const pfKind = select('pfKind', 'Характер нагрузки', 'Сдвиг тока относительно напряжения влияет на знак реактивной составляющей.', [
  ['lagging', 'Индуктивная, cos φ с отставанием'], ['leading', 'Ёмкостная, cos φ с опережением'],
])
const acPfKind = { ...pfKind, visible: (values: Record<string, string>) => values.supply !== 'dc' }
const dropLimit = field('drop', 'Допустимое отклонение напряжения, %', 'Выделенный бюджет отклонения для этой трассы с учётом остальной линии.', { min: 1e-6, max: 99.999, initial: '3' })
const ampacity = field('ampacity', 'Допустимый длительный ток Iz, А', 'Паспортное или расчётное значение после поправок для фактических условий.')
const r20 = field('r20', 'Сопротивление жилы при 20 °C, Ом/км', 'Паспортное или измеренное сопротивление одной жилы.', { min: 1e-9 })
const alpha = field('alpha', 'Температурный коэффициент, 1/°C', 'Коэффициент температурной зависимости из документа на материал.')
const temperature = field('temperature', 'Температура жилы для оценки, °C', 'Ожидаемая рабочая температура. Это входной параметр, а не результат тепловой модели.', { min: -273.14, initial: '20' })
const activePower = field('power', 'Потребляемая мощность', 'Величина в выбранной единице.', { min: 1e-9 })
const powerUnit = select('unit', 'Единица мощности', 'Ватты для активной мощности, вольт-амперы для полной мощности AC.', [
  ['W', 'Вт'], ['kW', 'кВт'], ['VA', 'ВА'], ['kVA', 'кВА'],
], 'kW')
const time = field('hours', 'Время работы, ч', 'Продолжительность работы при заданном токе.')

type ReadNumbers = (name: string) => number
type ReadStrings = (name: string) => string

function powerCurrent(power: number, unit: string, supply: Supply, volts: number, pf: number): number {
  const apparent = unit === 'VA' || unit === 'kVA'
  requireInput(!apparent || supply !== 'dc', 'Для постоянного тока укажите мощность в ваттах.')
  const scaled = power * (unit === 'kW' || unit === 'kVA' ? 1000 : 1)
  return scaled / (volts * (supply === 'ac3' ? Math.sqrt(3) : 1) * (apparent || supply === 'dc' ? 1 : pf))
}

function circuit(n: ReadNumbers, s: ReadStrings, supply: Supply, amps: number, resistance: number, reactance?: number) {
  const powerFactor = supply === 'dc' ? 1 : n('factor')
  const result = lineMetrics({
    supply,
    currentA: amps,
    resistanceOhm: resistance,
    reactanceOhm: reactance ?? null,
    powerFactor,
    powerFactorKind: supply === 'dc' || s('pfKind') !== 'leading' ? 'lagging' : 'leading',
  })
  requireInput(result, 'Параметры линии выходят за допустимый диапазон.')
  return result
}

function operatingMetrics(n: ReadNumbers, s: ReadStrings, supply: Supply, amps: number, lengthM: number) {
  if (amps === 0 || lengthM === 0) return { voltageDropV: 0, powerLossW: 0 }
  const fraction = lengthM / 1000
  const pf = supply === 'dc' ? 1 : n('factor')
  const reactance = supply === 'dc' || pf === 1 ? undefined : n('reactance') * fraction
  return circuit(n, s, supply, amps, n('resistance') * fraction, reactance)
}

function verifiedCandidates(
  n: ReadNumbers, s: ReadStrings, supply: Supply, amps: number, volts: number, lengthM: number,
) {
  const source = s('source')
  const conditions = s('conditions')
  const minimum = n('minimum')
  const reserve = n('reserve')
  const design = positive(amps, 'Рабочий ток') * reserve
  const lengthKm = positive(lengthM, 'Длина трассы') / 1000
  const limit = n('drop')
  const pf = supply === 'dc' ? 1 : n('factor')
  const entries = rows(s('candidates'), supply === 'dc' || pf === 1 ? [3, 4] : [4], 'Сортамент')
    .map(([area, ampacity, r, x]) => {
      const areaMm = numeric(area, 'Сечение')
      requireInput(STANDARD_SECTIONS.some((value) => value === areaMm), 'Используйте сечения стандартного ряда от 0,5 до 630 мм².')
      const capacity = positive(numeric(ampacity, 'Допустимый ток'), 'Допустимый ток')
      const resistance = positive(numeric(r, 'R'), 'Сопротивление R') * lengthKm
      const reactance = x === undefined || supply === 'dc' ? undefined : numeric(x, 'X') * lengthKm
      const metrics = circuit(n, s, supply, design, resistance, reactance)
      const delta = metrics.voltageDropV
      requireInput(delta !== null, 'Для выбранного cos φ укажите реактивное сопротивление.')
      return { areaMm, capacity, delta, drop: delta / volts * 100, losses: metrics.powerLossW }
    }).sort((a, b) => a.areaMm - b.areaMm)
  requireInput(new Set(entries.map(({ areaMm }) => areaMm)).size === entries.length, 'Укажите каждое сечение только один раз.')
  const thermal = entries.find(({ capacity }) => withinLimit(design, capacity))?.areaMm
  const voltageSection = entries.find(({ drop }) => withinLimit(Math.abs(drop), limit))?.areaMm
  const smallest = entries.find(({ areaMm, capacity, drop }) =>
    areaMm >= minimum && withinLimit(design, capacity) && withinLimit(Math.abs(drop), limit),
  )
  const formReadings = [
    output('Предварительное сечение', smallest?.areaMm ?? 'Подходящего сечения в сортаменте нет', smallest ? 'мм²' : undefined),
    output('Ток нагрузки', amps, 'А'), output('Ток с запасом', design, 'А'),
    output('Сечение по нагреву', thermal ?? 'Отсутствует', thermal ? 'мм²' : undefined),
    output('Сечение по напряжению', voltageSection ?? 'Отсутствует', voltageSection ? 'мм²' : undefined),
    output('Нормативный минимум из исходных данных', minimum, 'мм²'),
  ]
  if (smallest) formReadings.push(
    output('Допустимый длительный ток', smallest.capacity, 'А'), output('Отклонение напряжения', smallest.drop, '%'),
    output('Напряжение на нагрузке', volts - smallest.delta, 'В'), output('Потери при токе с запасом', smallest.losses, 'Вт'),
  )
  return result(formReadings, [
    smallest
      ? 'Выбрано первое сечение сортамента, которое проходит одновременно по длительному току, напряжению и заданному минимуму.'
      : 'Ни одна строка введённого сортамента одновременно не проходит по длительному току, напряжению и заданному минимуму.',
    `Документ: ${source}`, `Условия: ${conditions}`,
    'При изменении условий сверяйте введённый сортамент и допустимые токи. Проверка короткого замыкания и аппаратов защиты не выполнена.',
    safetyNote], smallest ? 'passed' : 'failed')
}

const powerFactorForMotor = { ...factor, help: 'Паспортный коэффициент мощности двигателя при рабочей нагрузке.' }
const minSection = field('minimum', 'Нормативный минимум, мм²', 'Введите минимум, применимый к конкретной цепи и монтажу.', { min: 1e-6 })
const reserveFactor = field('reserve', 'Коэффициент запаса', 'Коэффициент, применяемый к расчётному току при проверке сечения.', { min: 1, initial: '1' })
const profiles = table('candidates', 'Подтверждённый сортамент', 'Столбцы: S, мм²; Iz с поправками, А; R на рабочей температуре и частоте, Ом/км; X, Ом/км (для AC при cos φ < 1).')
const cablePassport = source('Укажите документ сортамента, таблицы допустимого тока и источник нормативного минимума.')
const conditions = {
  kind: 'text', name: 'conditions', label: 'Кабель и условия прокладки',
  help: 'Укажите марку, материал, изоляцию, число нагруженных жил, температуру среды и жил, прокладку и число совместно проложенных кабелей.',
} as const
const selection = [length, dropLimit, reserveFactor, minSection, cablePassport, conditions, profiles] as const
const acLine = [phase, factor, acPfKind, rOperating, xOperating] as const

export const motorCable = calculator('Двигатели и оборудование', 24, 'motor-cable', 'Кабель для электродвигателя',
  'Подбор по длительному режиму двигателя и введённому сортаменту кабеля.', [
    ...motorFactors.filter(({ name }) => name !== 'pf'), powerFactorForMotor, pfKind, ...selection,
  ], ({ n, s }) => {
    const supply = checkedSupply(s('supply'))
    const volts = n('voltage')
    const amps = motorCurrent(n('power'), volts, n('factor'), n('efficiency'), supply)
    const selection = verifiedCandidates(n, s, supply, amps, volts, n('length'))
    return { ...selection, notes: [...selection.notes, 'Падение при пуске и пусковая координация требуют отдельной проверки.'] }
  })

export const dcWire = calculator('Низковольтное оборудование', 31, 'low-voltage-wire', 'Провод для 12, 24 и 48 В',
  'Подбор для двухпроводной линии постоянного тока.', [
    select('bus', 'Напряжение, В', 'Номинальное напряжение источника.', [['12', '12 В'], ['24', '24 В'], ['48', '48 В']]),
    current, ...selection,
  ], ({ n, s }) => verifiedCandidates(n, s, 'dc', n('current'), Number(s('bus')), n('length')))

export const carWire = calculator('Низковольтное оборудование', 32, 'vehicle-wire', 'Провод для автомобильного оборудования',
  'Подбор для двухпроводной DC-линии по данным конкретного автомобильного провода.', [
    voltage, current, ...selection,
  ], ({ n, s }) => {
    const preliminary = verifiedCandidates(n, s, 'dc', n('current'), n('voltage'), n('length'))
    return { ...preliminary, notes: [...preliminary.notes, 'Проверьте температурный режим автомобиля, защиту, жгуты и надёжность контактов. Модель использует одинаковые прямой и обратный проводники.'] }
  })

export const cableModules = [
  cables(1, 'section-by-power', 'Подбор сечения по мощности', 'Проверить сортамент по мощности, нагреву и отклонению напряжения.', [
    phase, voltage, activePower, powerUnit, factor, acPfKind, ...selection,
  ], ({ n, s }) => {
    const supply = checkedSupply(s('supply'))
    const volts = n('voltage')
    return verifiedCandidates(n, s, supply, powerCurrent(n('power'), s('unit'), supply, volts, supply === 'dc' ? 1 : n('factor')), volts, n('length'))
  }),
  cables(2, 'section-by-current', 'Подбор сечения по току', 'Проверить сортамент по известному току и условиям линии.', [
    phase, voltage, current, factor, acPfKind, ...selection,
  ], ({ n, s }) => verifiedCandidates(n, s, checkedSupply(s('supply')), n('current'), n('voltage'), n('length'))),
  cables(3, 'section-by-length', 'Подбор сечения по длине', 'Подобрать сечение с учётом длины и выделенного бюджета отклонения напряжения.', [
    ...selection.slice(0, 2), phase, voltage, current, factor, acPfKind, ...selection.slice(2),
  ], ({ n, s }) => verifiedCandidates(n, s, checkedSupply(s('supply')), n('current'), n('voltage'), n('length'))),
  cables(4, 'max-length', 'Максимальная длина кабеля', 'Найти длину трассы по допустимому отклонению напряжения.', [
    ...acLine, voltage, current, dropLimit,
  ], ({ n, s }) => {
    const { voltageDropV } = operatingMetrics(n, s, checkedSupply(s('supply')), n('current'), 1000)
    requireInput(voltageDropV !== null, 'Укажите параметры для оценки отклонения напряжения.')
    return result([output('Максимальная длина по напряжению',
      voltageDropV === 0 ? 'Предел не определяется этой моделью' : 10 * n('voltage') * n('drop') / Math.abs(voltageDropV),
      voltageDropV === 0 ? undefined : 'м')], [
      'Это ограничение по напряжению при заданном токе. Нагрев и условия защитного отключения проверяются отдельно.',
    ])
  }),
  cables(5, 'max-cable-power', 'Максимальная мощность кабеля', 'Допустимая мощность из ограничений по заданным Iz и отклонению напряжения.', [
    ...acLine, voltage, length, ampacity, dropLimit,
  ], ({ n, s }) => {
    const supply = checkedSupply(s('supply'))
    const volts = n('voltage')
    const { voltageDropV } = operatingMetrics(n, s, supply, 1, n('length'))
    requireInput(voltageDropV !== null, 'Укажите параметры для оценки отклонения напряжения.')
    const thermal = n('ampacity')
    const voltageLimit = voltageDropV === 0 ? Infinity : volts * n('drop') / 100 / Math.abs(voltageDropV)
    const amps = Math.min(thermal, voltageLimit)
    const apparent = volts * amps * (supply === 'ac3' ? Math.sqrt(3) : 1)
    return result([output('Максимальная активная мощность', apparent * (supply === 'dc' ? 1 : n('factor')) / 1000, 'кВт'),
      ...(supply === 'dc' ? [] : [output('Максимальная полная мощность', apparent / 1000, 'кВА')]),
      output('Допустимый ток по двум ограничениям', amps, 'А'),
      output('Определяющее условие', thermal <= voltageLimit ? 'Допустимый длительный ток' : 'Отклонение напряжения')], [safetyNote])
  }),
  cables(6, 'ampacity', 'Допустимый ток кабеля', 'Применить к базовому допустимому току поправку из выбранной методики.', [
    field('base', 'Базовый допустимый ток, А', 'Значение для конкретного типа кабеля и опорных условий.', { min: 1e-6 }),
    field('correction', 'Совокупный коэффициент', 'Множитель для фактической температуры, группировки и прокладки, рассчитанный по одной применимой методике.', { min: 1e-6 }),
    source('Укажите документ, таблицу, строку и условия применения поправки.'), conditions,
  ], ({ n, s }) => result([output('Допустимый длительный ток Iz', n('base') * n('correction'), 'А')], [
    'Iz = Iтабл × Kсовместный', `Документ: ${s('source')}`, `Условия: ${s('conditions')}`, safetyNote,
  ])),
  cables(7, 'voltage-drop', 'Падение напряжения', 'Оценить отклонение на конце линии по параметрам одной жилы.', [
    ...acLine, voltage, current, length,
  ], ({ n, s }) => {
    const volts = n('voltage')
    const { voltageDropV } = operatingMetrics(n, s, checkedSupply(s('supply')), n('current'), n('length'))
    requireInput(voltageDropV !== null, 'Укажите параметры для оценки отклонения напряжения.')
    const acceptable = !withinLimit(volts, Math.abs(voltageDropV))
    return result([output('Падение напряжения', voltageDropV, 'В'), output('Относительное отклонение', voltageDropV / volts * 100, '%'),
      output('Напряжение на нагрузке', acceptable ? volts - voltageDropV : 'Вне области расчёта', acceptable ? 'В' : undefined)], [
      'Отрицательное падение соответствует повышению напряжения. AC использует линейное приближение для установившейся нагрузки.',
      ...(acceptable ? [] : ['Отклонение равно напряжению питания или превышает его по модулю. Проверьте исходные данные и модель.']),
    ], acceptable ? 'calculated' : 'incomplete')
  }),
  cables(8, 'conductor-resistance', 'Сопротивление проводника', 'Рассчитать сопротивление одной жилы с поправкой на заданную температуру.', [
    r20, alpha, temperature, length,
  ], ({ n }) => {
    const resistance = temperatureAdjustedResistance(n('r20') * n('length') / 1000, n('alpha'), n('temperature'))
    requireInput(resistance !== null, 'Выход за температурный диапазон линейной модели.')
    return result([output('Сопротивление жилы', resistance, 'Ом')], ['R(T) = R₂₀ × [1 + α × (T − 20)]'])
  }),
  cables(9, 'power-loss', 'Потери мощности и энергии', 'Рассчитать суммарные потери активной мощности нагруженных жил.', [
    phase, current, length, rOperating, time,
  ], ({ n, s }) => {
    const supply = checkedSupply(s('supply'))
    const metrics = lineMetrics({
      supply, currentA: n('current'), resistanceOhm: n('resistance') * n('length') / 1000,
      reactanceOhm: null, powerFactor: 1, powerFactorKind: 'lagging',
    })
    requireInput(metrics, 'Проверьте данные для расчёта потерь.')
    return result([output('Потери мощности', metrics.powerLossW, 'Вт'),
      output('Потери энергии', metrics.powerLossW * n('hours') / 1000, 'кВт·ч')], [
      'Pпот = m × I² × Rжилы, где m = 2 для DC и одной фазы, m = 3 для симметричных трёх фаз.',
    ])
  }),
  cables(10, 'diameter-area', 'Сечение по диаметру жилы', 'Найти площадь круглой жилы или сумму площадей одинаковых проволок.', [
    field('diameter', 'Диаметр металла, мм', 'Диаметр круглой жилы или отдельной проволоки без изоляции.', { min: 1e-9 }),
    field('strands', 'Количество проволок', 'Для сплошной круглой жилы оставьте 1.', { min: 1, integer: true, initial: '1' }),
  ], ({ n }) => result([output('Геометрическая площадь металла', n('strands') * Math.PI * n('diameter') ** 2 / 4, 'мм²')], [
    'Сечение вычисляется по диаметру металла. Номинальное сечение зависит от маркировки и документации жилы.',
  ])),
  cables(11, 'copper-aluminium', 'Сравнение меди и алюминия', 'Сравнить сопротивления и потери двух конкретных кабелей при одинаковом токе.', [
    phase, current, length,
    field('copper', 'R медной жилы, Ом/км', 'Документированное сопротивление выбранного медного проводника при рабочей температуре и частоте.', { min: 1e-9 }),
    field('aluminium', 'R алюминиевой жилы, Ом/км', 'Документированное сопротивление выбранного алюминиевого проводника при рабочей температуре и частоте.', { min: 1e-9 }),
  ], ({ n, s }) => {
    const amps = n('current')
    const fraction = n('length') / 1000
    const copper = n('copper') * fraction
    const aluminium = n('aluminium') * fraction
    const cores = s('supply') === 'ac3' ? 3 : 2
    return result([
      output('Сопротивление медной жилы', copper, 'Ом'), output('Сопротивление алюминиевой жилы', aluminium, 'Ом'),
      output('Потери в медном кабеле', cores * amps ** 2 * copper, 'Вт'),
      output('Потери в алюминиевом кабеле', cores * amps ** 2 * aluminium, 'Вт'),
      output('Отношение сопротивлений Al/Cu', n('aluminium') / n('copper')),
    ], ['Допустимый ток и применение кабелей проверяются для каждой марки и прокладки отдельно.'])
  }),
  cables(12, 'parallel-cables', 'Параллельные кабели', 'Оценить распределение тока по ветвям и допустимую суммарную нагрузку.', [
    phase, current,
    table('branches', 'Параллельные ветви', 'Одна ветвь на строку. Столбцы: R прямой и обратной жил или фазного пути, Ом; допустимый ток после поправок, А.'),
    select('equal', 'Равномерное распределение AC', 'Для AC подтвердите идентичность ветвей, геометрии, импедансов, подключения и условий прокладки.', [
      ['unknown', 'Требует проверки'], ['checked', 'Подтверждено пользователем'],
    ]),
    source('Укажите проектные данные расчёта ветвей и группировочных поправок.'),
  ], ({ n, s }) => {
    const supply = checkedSupply(s('supply'))
    const branches = rows(s('branches'), [2], 'Параллельные ветви').map(([resistance, capacity]) => ({
      resistance: positive(numeric(resistance, 'R'), 'Сопротивление ветви'),
      capacity: positive(numeric(capacity, 'Iz'), 'Допустимый ток ветви'),
    }))
    requireInput(branches.length > 1, 'Укажите минимум две параллельные ветви.')
    const source = s('source')
    const least = Math.min(...branches.map(({ resistance }) => resistance))
    if (supply !== 'dc' && (s('equal') !== 'checked' || branches.some(({ resistance }) => resistance !== least))) {
      return result([output('Распределение тока', 'Требуются данные об импедансах и взаимной связи ветвей')], [
        'В AC расчёт равных токов доступен только для подтверждённо одинаковых ветвей.', `Документ: ${source}`,
      ], 'incomplete')
    }
    const conductance = branches.reduce((sum, { resistance }) => sum + least / resistance, 0)
    const distribution = branches.map(({ capacity, resistance }) => ({ capacity, fraction: (least / resistance) / conductance }))
    const max = Math.min(...distribution.map(({ capacity, fraction }) => capacity / fraction))
    const amps = n('current')
    return result([output('Допустимый суммарный ток по нагреву', max, 'А'),
      ...distribution.map(({ fraction }, index) => output(`Ток ветви ${index + 1}`, amps * fraction, 'А'))], [
      'DC распределяет ток обратно пропорционально сопротивлению полного пути. AC поддерживает равномерное распределение при подтверждённой эквивалентности.',
      `Документ: ${source}`, safetyNote,
    ], withinLimit(amps, max) ? 'passed' : 'failed')
  }),
]
