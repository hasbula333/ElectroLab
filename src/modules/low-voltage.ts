import { ledLoadPower } from './led-plan'
import { carWire, dcWire } from './cables'
import {
  calculator, efficiency, field, length, output, requireInput, result, select, source, voltage,
} from './model'

const lowVoltage = calculator.bind(null, 'Низковольтное оборудование')
const watts = field('power', 'Мощность нагрузки, Вт', 'Потребляемая мощность оборудования по паспорту.')
const wattsPerMetre = field('wattsPerMetre', 'Мощность ленты, Вт/м', 'Паспортная электрическая мощность одного метра при номинальном напряжении.')
const stripLength = field('stripLength', 'Длина ленты, м', 'Длина одного участка с односторонней подачей питания.', { min: 1e-6 })
const dcVoltage = field('batteryVoltage', 'Напряжение аккумулятора, В', 'Расчётное напряжение входа инвертора под нагрузкой.', { min: 1e-6 })
const capacity = field('capacity', 'Номинальная ёмкость, А·ч', 'Ёмкость по паспорту при применимой температуре и режиме разряда.', { min: 1e-6 })
const discharge = field('depth', 'Допустимая глубина разряда, %', 'Используемая доля ёмкости по паспорту и требованиям срока службы.', { min: 1e-6, max: 100 })
const duration = field('hours', 'Требуемое время работы, ч', 'Время работы с введённой средней мощностью.')
const idle = field('idle', 'Мощность холостого хода, Вт', 'Собственное потребление преобразователя со стороны батареи, если оно не включено в КПД.', { initial: '0' })
const reserve = field('reserve', 'Коэффициент запаса', 'Введите 1, если запас учтён в исходных данных.', { initial: '1', min: 1 })

function batteryInputPower(load: number, eta: number, idle: number): number {
  return load * 100 / eta + idle
}

export const lowVoltageModules = [
  dcWire,
  carWire,
  lowVoltage(33, 'led-supply', 'Блок питания светодиодной ленты', 'Рассчитать необходимую выходную мощность источника постоянного напряжения.', [
    voltage, wattsPerMetre, stripLength, reserve,
  ], ({ n }) => {
    const load = ledLoadPower(n('stripLength'), n('wattsPerMetre'))
    const required = load * n('reserve')
    return result([output('Требуемая выходная мощность', required, 'Вт'), output('Требуемый выходной ток', required / n('voltage'), 'А'),
      output('Мощность ленты', load, 'Вт'), output('Выходное напряжение источника', n('voltage'), 'В')], [
      'Проверьте паспортный диапазон напряжения ленты, ток разъёмов, падение напряжения, допустимую длину и условия охлаждения источника.',
    ])
  }),
  lowVoltage(34, 'led-drop', 'Падение напряжения на ленте и кабеле', 'Раздельный расчёт для питающей линии и ленты с питанием с одного конца.', [
    voltage, wattsPerMetre, stripLength, length,
    field('cableR', 'Сопротивление жилы кабеля, Ом/км', 'Сопротивление одной жилы питающего кабеля при рабочей температуре. Прямой и обратный проводники одинаковые.'),
    field('stripR', 'Сопротивление пары дорожек, Ом/м', 'Суммарное погонное сопротивление прямой и обратной дорожек ленты.'),
  ], ({ n }) => {
    const volts = n('voltage')
    const strip = n('stripLength')
    const amps = ledLoadPower(strip, n('wattsPerMetre')) / volts
    const cableDrop = 2 * amps * n('length') * n('cableR') / 1000
    const ledDrop = amps * strip * n('stripR') / 2
    const end = volts - cableDrop - ledDrop
    return result([output('Падение на кабеле', cableDrop, 'В'), output('Падение на ленте', ledDrop, 'В'),
      output('Оценка напряжения на конце ленты', end > 0 ? end : 'Вне области расчёта', end > 0 ? 'В' : undefined),
      output('Расчётный ток на входе ленты', amps, 'А')], [
      'Линейная оценка для равномерно распределённого тока, одинаковых метров ленты и односторонней подачи питания. Характеристика светодиодов и блока питания отдельно не моделируется.',
    ], end > 0 ? 'calculated' : 'incomplete')
  }),
  lowVoltage(35, 'battery-capacity', 'Ёмкость аккумулятора', 'Оценка ёмкости по мощности, времени работы, КПД и глубине разряда.', [
    dcVoltage, watts, duration, efficiency, discharge, idle, reserve,
  ], ({ n }) => {
    const input = batteryInputPower(n('power'), n('efficiency'), n('idle'))
    const energy = input * n('hours') * n('reserve')
    return result([output('Требуемая номинальная ёмкость', energy * 100 / (n('batteryVoltage') * n('depth')), 'А·ч'),
      output('Требуемая полезная энергия', energy, 'Вт·ч')], [
      'Расчёт использует усреднённое напряжение. Проверьте кривую разряда по паспорту, температуру, старение и токовые пределы BMS.',
    ])
  }),
  lowVoltage(36, 'battery-runtime', 'Время автономной работы', 'Оценка времени работы по ёмкости и средней нагрузке.', [
    dcVoltage, capacity, watts, efficiency, discharge, idle,
  ], ({ n }) => {
    const input = batteryInputPower(n('power'), n('efficiency'), n('idle'))
    const useful = n('batteryVoltage') * n('capacity') * n('depth') / 100
    return result([output('Оценка автономности', input === 0 ? 'Нагрузка отсутствует' : useful / input, input === 0 ? undefined : 'ч'),
      output('Полезная энергия', useful, 'Вт·ч'), output('Потребляемая от батареи мощность', input, 'Вт')], [
      'Оценка применима при постоянной средней мощности и паспортной ёмкости для рассматриваемого режима разряда.',
    ])
  }),
  lowVoltage(37, 'inverter', 'Мощность инвертора', 'Оценка требуемой мощности и входного тока при длительной и пусковой нагрузке.', [
    dcVoltage, watts, field('peakPower', 'Пусковая мощность, Вт', 'Пиковая выходная мощность нагрузки при пуске.'),
    field('powerFactor', 'Коэффициент мощности нагрузки', 'Отношение активной мощности к полной в обоих режимах. При разных значениях используйте наименьшее.', { min: 1e-6, max: 1 }),
    efficiency, idle, reserve,
  ], ({ n }) => {
    const running = n('power') * n('reserve')
    const peak = n('peakPower') * n('reserve')
    requireInput(peak >= running, 'Пусковая мощность должна быть не меньше длительной.')
    const eta = n('efficiency')
    const overhead = n('idle')
    const voltage = n('batteryVoltage')
    const pf = n('powerFactor')
    return result([
      output('Длительная выходная мощность', running, 'Вт'), output('Пусковая выходная мощность', peak, 'Вт'),
      output('Полная мощность инвертора', running / pf, 'ВА'), output('Пусковая полная мощность', peak / pf, 'ВА'),
      output('Длительный входной ток', batteryInputPower(running, eta, overhead) / voltage, 'А'),
      output('Пиковый входной ток', batteryInputPower(peak, eta, overhead) / voltage, 'А'),
    ], ['Проверьте допуск инвертора по форме нагрузки и длительности пуска, а также ток батареи, BMS и DC‑защиту.'])
  }),
  lowVoltage(38, 'battery-bank', 'Соединение аккумуляторов', 'Рассчитать параметры одинаковых аккумуляторов в последовательных и параллельных ветвях.', [
    voltage, capacity,
    field('series', 'Аккумуляторов последовательно', 'Число последовательно соединённых аккумуляторов в одной одинаковой ветви.', { min: 1, max: 1000, integer: true, initial: '1' }),
    field('parallel', 'Ветвей параллельно', 'Число равных последовательных ветвей, соединённых параллельно.', { min: 1, max: 1000, integer: true, initial: '1' }),
    select('compatible', 'Совместимость по паспорту', 'Проверьте одинаковые модели, напряжение, ёмкость, состояние, уровень заряда, балансировку и допустимые схемы BMS.', [
      ['unknown', 'Требует проверки'], ['confirmed', 'Подтверждена пользователем'],
    ]),
    field('maxSeries', 'Допустимо последовательно, шт.', 'Предел для одной ветви из документации производителя.', {
      min: 1, integer: true, visible: (values) => values.compatible === 'confirmed',
    }),
    field('maxParallel', 'Допустимо параллельно, шт.', 'Предел для конкретной схемы по документации производителя.', {
      min: 1, integer: true, visible: (values) => values.compatible === 'confirmed',
    }),
    { ...source('Укажите документ производителя, разрешающий выбранное соединение.'), visible: (values) => values.compatible === 'confirmed' },
  ], ({ n, s }) => {
    const series = n('series')
    const parallel = n('parallel')
    const volts = n('voltage') * series
    const total = n('capacity') * parallel
    const confirmed = s('compatible') === 'confirmed'
    const limits = confirmed && series <= n('maxSeries') && parallel <= n('maxParallel')
    return result([output('Номинальное напряжение', volts, 'В'), output('Номинальная ёмкость', total, 'А·ч'),
      output('Номинальная энергия', volts * total, 'Вт·ч'), output('Количество аккумуляторов', series * parallel)], [
      limits ? `Ограничения по количеству соблюдены по документу ${s('source')}.`
        : confirmed ? `Превышено допустимое количество по документу ${s('source')}.`
          : 'Показаны арифметические параметры. Возможность соединения требует проверки модели, BMS и схемы защиты.',
    ], limits ? 'passed' : confirmed ? 'failed' : 'incomplete')
  }),
]

