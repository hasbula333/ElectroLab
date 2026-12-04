import {
  calculator, checkedSupply, current, factor, field, numeric, output, phase, positive,
  requireInput, result, rows, select, table, voltage,
} from './model'

const general = calculator.bind(null, 'Общие расчёты')
const hours = field('hours', 'Время работы, ч', 'Суммарное время работы за выбранный период.')
const watts = field('watts', 'Активная мощность, Вт', 'Потребляемая электрическая мощность.')

export const equipmentPresets = [
  ['Электрочайник', 2000], ['Холодильник', 150], ['Стиральная машина', 2200],
  ['Кондиционер', 1000], ['Бойлер', 1500], ['Электроплита', 6500], ['Насос', 750],
  ['Компрессор', 1500], ['Сварочный аппарат', 5000], ['Электродвигатель', 1500],
  ['ЧПУ-станок', 1500], ['Лазерный станок', 300], ['Освещение', 100], ['Отопление', 2000],
  ['Частный дом', 5000], ['Розетки', 2000], ['Светодиодная лента', 60], ['Аккумулятор', 120], ['Солнечная панель', 400],
] as const

const target = select('target', 'Найти', 'Выберите неизвестную величину для резистивной цепи.', [
  ['i', 'Ток'], ['u', 'Напряжение'], ['r', 'Сопротивление'],
])
const resistance = field('resistance', 'Сопротивление, Ом', 'Активное сопротивление участка.')
const resistanceList = table('resistances', 'Сопротивления, Ом', 'Одно неотрицательное значение на строку.', '10\n20')
const appliances = table('appliances', 'Потребители', 'Одна строка на вид. Столбцы: оборудование; мощность в ваттах; количество.', 'Электрочайник;2000;1\nОсвещение;60;5')

function resistors(value: string) {
  return rows(value, [1], 'Сопротивления').map(([resistor]) => {
    const ohms = numeric(resistor, 'Сопротивление')
    requireInput(ohms >= 0, 'Сопротивления должны быть неотрицательными.')
    return ohms
  })
}

function appliancePower(power: string, count: string) {
  const watts = numeric(power, 'Мощность')
  const quantity = numeric(count, 'Количество')
  requireInput(watts >= 0 && quantity >= 0 && Number.isInteger(quantity), 'Мощность должна быть неотрицательной, количество — целым неотрицательным.')
  return watts * quantity
}

function coefficient(value: string, label: string) {
  const number = numeric(value, label)
  requireInput(number >= 0 && number <= 1, `«${label}» должен находиться в диапазоне от 0 до 1.`)
  return number
}

const unitGroups = [
  { dimension: 'voltage', units: [['mV', 'мВ', 1e-3], ['V', 'В', 1], ['kV', 'кВ', 1e3]] },
  { dimension: 'current', units: [['uA', 'мкА', 1e-6], ['mA', 'мА', 1e-3], ['A', 'А', 1], ['kA', 'кА', 1e3]] },
  { dimension: 'power', units: [['W', 'Вт', 1], ['kW', 'кВт', 1e3], ['MW', 'МВт', 1e6]] },
  { dimension: 'apparent', units: [['VA', 'ВА', 1], ['kVA', 'кВА', 1e3], ['MVA', 'МВА', 1e6]] },
  { dimension: 'resistance', units: [['mOhm', 'мОм', 1e-3], ['Ohm', 'Ом', 1], ['kOhm', 'кОм', 1e3], ['MOhm', 'МОм', 1e6]] },
  { dimension: 'energy', units: [['Wh', 'Вт·ч', 1], ['kWh', 'кВт·ч', 1e3], ['MWh', 'МВт·ч', 1e6], ['J', 'Дж', 1 / 3600]] },
] as const
const units = new Map(unitGroups.flatMap(({ dimension, units }) =>
  units.map(([id, label, scale]) => [String(id), { label, scale, dimension }] as const),
))
const unitOptions: [string, string][] = Array.from(units, ([id, unit]) => [id, unit.label])

export const generalModules = [
  general(39, 'ohm-law', 'Закон Ома', 'Найти ток, напряжение или сопротивление на резистивном участке.', [
    target, { ...voltage, min: 0, help: 'Напряжение на резистивном участке.', visible: (values) => values.target !== 'u' },
    { ...current, visible: (values) => values.target !== 'i' },
    { ...resistance, visible: (values) => values.target !== 'r' },
  ], ({ n, s }) => {
    switch (s('target')) {
      case 'u': return result([output('Напряжение', n('current') * n('resistance'), 'В')], ['U = I × R'])
      case 'r': return result([output('Сопротивление', n('voltage') / positive(n('current'), 'Ток'), 'Ом')], ['R = U / I'])
      default: return result([output('Ток', n('voltage') / positive(n('resistance'), 'Сопротивление'), 'А')], ['I = U / R'])
    }
  }),
  general(40, 'electric-power', 'Электрическая мощность', 'Активная и полная мощность по напряжению и току.', [
    phase, voltage, current, factor,
  ], ({ n, s }) => {
    const supply = checkedSupply(s('supply'))
    const apparent = n('voltage') * n('current') * (supply === 'ac3' ? Math.sqrt(3) : 1)
    if (supply === 'dc') return result([output('Активная мощность', apparent, 'Вт')], ['P = U × I'])
    const pf = n('factor')
    return result([output('Активная мощность', apparent * pf, 'Вт'), output('Полная мощность', apparent, 'ВА')], [
      supply === 'ac3' ? 'P = √3 × U × I × cos φ' : 'P = U × I × cos φ',
    ])
  }),
  general(41, 'series-resistance', 'Последовательное соединение сопротивлений', 'Найти эквивалентное сопротивление последовательной цепи.', [
    resistanceList,
  ], ({ s }) => result([output('Эквивалентное сопротивление', resistors(s('resistances')).reduce((a, b) => a + b, 0), 'Ом')], ['R = ΣRi'])),
  general(42, 'parallel-resistance', 'Параллельное соединение сопротивлений', 'Найти эквивалентное сопротивление параллельной цепи.', [
    resistanceList,
  ], ({ s }) => {
    const values = resistors(s('resistances'))
    const least = Math.min(...values)
    const total = least === 0 ? 0 : least / values.reduce((sum, item) => sum + least / item, 0)
    return result([output('Эквивалентное сопротивление', total, 'Ом')], ['1 / R = Σ(1 / Ri). Идеальная ветвь с R = 0 шунтирует остальные.'])
  }),
  general(43, 'unit-converter', 'Перевод электрических единиц', 'Преобразовать единицы напряжения, тока, мощности, сопротивления и энергии.', [
    field('amount', 'Значение', 'Число в исходной единице.', { min: -1e12 }),
    select('from', 'Исходная единица', 'Единица введённой величины.', unitOptions, 'kW'),
    select('to', 'Единица результата', 'Выбирайте единицу той же физической величины.', unitOptions, 'W'),
  ], ({ n, s }) => {
    const from = units.get(s('from'))
    const to = units.get(s('to'))
    requireInput(from && to && from.dimension === to.dimension, 'Выберите единицы одной физической величины.')
    return result([output('Результат', n('amount') * from.scale / to.scale, to.label)])
  }),
  general(44, 'energy', 'Потребление электроэнергии', 'Расход энергии по мощности и времени работы.', [watts, hours], ({ n }) =>
    result([output('Энергия', n('watts') * n('hours') / 1000, 'кВт·ч')], ['E = P × t'])),
  general(45, 'energy-cost', 'Стоимость электроэнергии', 'Расход энергии и стоимость по одному тарифу.', [
    watts, hours, field('rate', 'Тариф, ₽/кВт·ч', 'Цена единицы электроэнергии для выбранного периода.'),
  ], ({ n }) => {
    const energy = n('watts') * n('hours') / 1000
    return result([output('Стоимость', energy * n('rate'), '₽'), output('Энергия', energy, 'кВт·ч')])
  }),
  general(46, 'appliance-total', 'Суммарная мощность оборудования', 'Сумма установленных мощностей с учётом количества устройств.', [
    appliances,
  ], ({ s }) => {
    const entries = rows(s('appliances'), [3], 'Потребители')
    return result([output('Установленная мощность', entries.reduce((sum, [, power, count]) => sum + appliancePower(power, count), 0) / 1000, 'кВт'),
      output('Видов потребителей', entries.length)], ['Редактируйте значения по паспортам оборудования.'])
  }),
  general(47, 'site-demand', 'Нагрузка дома или мастерской', 'Оценка расчётной мощности по группам оборудования.', [
    table('groups', 'Группы оборудования', 'Одна группа на строку. Столбцы: группа; мощность в ваттах; количество; коэффициент спроса; коэффициент одновременности.', 'Освещение;100;10;1;0,8'),
  ], ({ s }) => {
    const entries = rows(s('groups'), [5], 'Группы оборудования')
    let installed = 0
    let demand = 0
    const details = entries.map(([name, power, count, kd, ks]) => {
      const connected = appliancePower(power, count)
      const group = connected * coefficient(kd, 'Коэффициент спроса') * coefficient(ks, 'Коэффициент одновременности')
      installed += connected
      demand += group
      return output(name, group / 1000, 'кВт')
    })
    return result([output('Расчётная мощность', demand / 1000, 'кВт'), output('Установленная мощность', installed / 1000, 'кВт'), ...details], [
      'Pрасч = Σ(Pуст × Kспроса × Kодновременности). Применяйте оба коэффициента, если они относятся к независимым уровням нагрузки.',
    ])
  }),
]
