import {
  calculator, field, numeric, output, positive, requireInput, result, rows, safetyNote, select, source, table, withinLimit,
} from './model'

const protection = calculator.bind(null, 'Электрическая защита')

const ib = field('ib', 'Расчётный ток нагрузки Ib, А', 'Ток проектной нагрузки участка.')
const iz = field('iz', 'Допустимый ток кабеля Iz, А', 'Длительно допустимый ток после всех применимых поправок.', { min: 1e-6 })
const nominal = field('nominal', 'Номинальный ток In, А', 'Номинальный ток устройства по паспорту.', { min: 1e-6 })
const i2 = field('i2', 'Ток срабатывания I₂, А', 'Условный ток гарантированного срабатывания защиты от перегрузки по применимой документации.', { min: 1e-6 })
const product = source('Укажите применимый пункт методики и паспорт выбранного аппарата.')
const zLoop = field('z', 'Полное сопротивление Zs, Ом', 'Модуль полного сопротивления петли от источника до места повреждения и обратно.', { min: 1e-9 })
const uLoop = field('u', 'Фазное напряжение U₀, В', 'Напряжение между фазой и нейтралью источника.', { min: 1e-6 })
const voltageCorrection = field('correction', 'Коэффициент напряжения c', 'Значение для рассматриваемого сценария максимального или минимального тока КЗ.', { min: 1e-6 })
const jouleIntegral = field('integral', 'Интеграл Джоуля I²t, А²·с', 'Пропускаемая энергия из паспорта защиты или расчёта КЗ.', { min: 1e-6 })
const k = field('k', 'Коэффициент k, А·√с/мм²', 'Значение для выбранного материала, изоляции и начальной и конечной температур.', { min: 1e-6 })
const faultTime = field('time', 'Время отключения, с', 'Время отключения в рассматриваемом режиме по кривой или измерению.', { min: 1e-6 })
const methodTime = field('limit', 'Предельное время метода, с', 'Граница применения адиабатического приближения по выбранной методике.', { min: 1e-6 })
const earth = select('earthing', 'Система заземления', 'Выберите систему заземления рассматриваемой цепи.', [
  ['tn', 'TN'], ['tt', 'TT'], ['it', 'IT'],
])

function overload(load: number, ampacity: number, rated: number, operating: number): boolean {
  requireInput(operating >= rated, 'Проверьте паспортный I₂: он должен быть не меньше In.')
  return load <= rated && rated <= ampacity && withinLimit(operating, 1.45 * ampacity)
}

export const protectionModules = [
  protection(13, 'breaker', 'Предварительный подбор автомата', 'Проверить номиналы серии по условиям координации с кабелем.', [
    ib, iz, table('candidates', 'Аппараты серии', 'Одна строка на аппарат: In, А; I₂, А; отключающая способность, кА (если известна).'),
    field('faultMax', 'Максимальный ток КЗ, кА', 'Максимальный ожидаемый ток в точке установки. Для аппарата и тока КЗ должны совпадать схема и напряжение.', { min: 1e-6, optional: true }),
    product,
  ], ({ n, s, has }) => {
    const maximumFault = has('faultMax') ? n('faultMax') : null
    const load = n('ib')
    const ampacity = n('iz')
    const applicable = rows(s('candidates'), [2, 3], 'Аппараты серии')
      .map(([rated, operating, capacity]) => ({
        rated: positive(numeric(rated, 'In'), 'In'),
        operating: positive(numeric(operating, 'I₂'), 'I₂'),
        capacity: capacity === undefined ? null : positive(numeric(capacity, 'Отключающая способность'), 'Отключающая способность'),
      }))
      .filter(({ rated, operating }) => overload(load, ampacity, rated, operating))
      .sort((left, right) => left.rated - right.rated)
    const knownSuitable = maximumFault === null ? undefined
      : applicable.find(row => row.capacity !== null && withinLimit(maximumFault, row.capacity))
    const candidate = knownSuitable ?? applicable.find(row => maximumFault === null || row.capacity === null)
    return result([
      output('Предварительный номинал', candidate?.rated ?? 'Подходящего аппарата нет', candidate && 'А'),
      output('Предельное значение I₂', 1.45 * ampacity, 'А'),
      output('Отключающая способность', knownSuitable ? 'Достаточна по введённым данным' : candidate ? 'Нужны данные о максимальном КЗ и аппарате' : 'Подходящего аппарата нет'),
    ], [
      'Проверены Ib ≤ In ≤ Iz и I₂ ≤ 1,45 × Iz для введённой серии.',
      'Минимальный ток КЗ, время отключения, характеристика аппарата и пуск нагрузки проверяются отдельно.',
      `Документ: ${s('source')}`, safetyNote,
    ], candidate ? knownSuitable ? 'passed' : 'incomplete' : 'failed')
  }),
  protection(14, 'rcd-rating', 'Номинальный ток УЗО', 'Проверить номинальный ток УЗО по нагрузке и координации с аппаратом защиты.', [
    earth, ib, nominal,
    field('manufacturer', 'Минимальный In по паспорту, А', 'Минимальный номинал УЗО для вышестоящего аппарата и условий данной цепи по документации.', { min: 1e-6 }),
    select('coordination', 'Совместимость по паспорту', 'Проверьте вышестоящее устройство, допустимую защиту УЗО от перегрузки и условный ток КЗ.', [
      ['unknown', 'Требует проверки'], ['verified', 'Подтверждена пользователем'],
    ]),
    product,
  ], ({ n, s }) => {
    const rated = n('nominal')
    const minimum = Math.max(n('ib'), n('manufacturer'))
    const documented = s('coordination') === 'verified'
    return result([output('Требуемый номинал по введённым условиям', minimum, 'А'), output('Проверка выбранного In', rated >= minimum ? 'По току подходит' : 'Номинал недостаточен')], [
      `Система ${s('earthing').toUpperCase()}. Документ: ${s('source')}`,
      'Тип УЗО, IΔn, время отключения и возможность применения в данной системе требуют отдельной проверки.',
      safetyNote,
    ], rated < minimum ? 'failed' : documented ? 'passed' : 'incomplete')
  }),
  protection(15, 'rcbo', 'Подбор дифференциального автомата', 'Проверить выбранный аппарат по перегрузке и введённым требованиям дифференциальной защиты.', [
    earth, ib, iz, nominal, i2,
    field('residual', 'Паспортный IΔn, мА', 'Номинальный дифференциальный ток выбранного устройства.', { min: 1e-6 }),
    field('maxResidual', 'Предельный IΔn, мА', 'Предельный ток для выбранной функции защиты по проверенной методике.', { min: 1e-6 }),
    select('shape', 'Совместимость типа с нагрузкой', 'Подтвердите применимость паспортного типа по форме тока утечки и условиям цепи.', [
      ['unknown', 'Требует проверки'], ['verified', 'Подтверждена пользователем'],
    ]), product,
  ], ({ n, s }) => {
    const coordination = overload(n('ib'), n('iz'), n('nominal'), n('i2'))
    const residual = n('residual') <= n('maxResidual')
    return result([
      output('Координация по перегрузке', coordination ? 'Выполнена' : 'Условия нарушены'),
      output('Введённый предел IΔn', residual ? 'Соблюдён' : 'Превышен'),
    ], [
      `Система ${s('earthing').toUpperCase()}. Документ: ${s('source')}`,
      'Необходима отдельная проверка времени отключения, КЗ, отключающей способности и селективности.',
      safetyNote,
    ], !coordination || !residual ? 'failed' : s('shape') === 'verified' ? 'passed' : 'incomplete')
  }),
  protection(16, 'fault-current', 'Ожидаемый ток короткого замыкания', 'Расчёт по известному эквивалентному сопротивлению для заданного вида КЗ.', [
    select('kind', 'Вид повреждения', 'Модель симметричной трёхфазной цепи или однофазной петли повреждения.', [
      ['loop', 'Однофазное КЗ'], ['three', 'Симметричное трёхфазное КЗ'],
    ]),
    { ...uLoop, label: 'Напряжение, В', help: 'Для однофазной петли укажите фазное напряжение, для трёхфазного КЗ — линейное.' },
    { ...zLoop, label: 'Полное сопротивление Z, Ом', help: 'Для однофазного КЗ укажите импеданс всей петли, для симметричного трёхфазного — эквивалент одной фазы.' },
    voltageCorrection,
    source('Укажите источник коэффициента напряжения и сценарий, для которого определено сопротивление.'),
  ], ({ n, s }) => {
    const three = s('kind') === 'three'
    return result([output('Ожидаемый ток КЗ', n('correction') * n('u') / ((three ? Math.sqrt(3) : 1) * n('z')), 'А')], [
      three ? 'Ik = c × Uлинейное / (√3 × Zфазы)' : 'Ik = c × Uфазное / Zпетли',
      `Документ: ${s('source')}`, 'Для максимума и минимума используйте соответствующие значения c и Z.', safetyNote,
    ])
  }),
  protection(17, 'thermal-withstand', 'Термическая стойкость кабеля', 'Адиабатическая проверка по пропускаемой энергии и данным проводника.', [
    field('section', 'Сечение проводника, мм²', 'Сечение жилы, по которой протекает ток повреждения.', { min: 1e-6 }),
    jouleIntegral, k, faultTime, methodTime, product,
  ], ({ n, s }) => {
    const required = Math.sqrt(n('integral')) / n('k')
    const withinTime = n('time') <= n('limit')
    const passed = withinLimit(required, n('section'))
    return result([
      output('Расчётный минимум', withinTime ? required : 'Не определяется', withinTime ? 'мм²' : undefined),
      output('Результат проверки', withinTime ? passed ? 'Условие выполнено' : 'Сечение недостаточно' : 'Вне области адиабатической модели'),
    ], ['I²t ≤ k²S²', `Документ: ${s('source')}`, safetyNote], withinTime ? passed ? 'passed' : 'failed' : 'incomplete')
  }),
  protection(18, 'fault-loop', 'Петля фаза–ноль', 'Сложить активные и реактивные составляющие петли и оценить ток повреждения.', [
    uLoop, voltageCorrection,
    table('segments', 'Составляющие петли', 'Одна строка на элемент. Столбцы: элемент; R, Ом; X, Ом. Включите источник, фазный и обратный пути с поправками.'),
    source('Укажите источник сопротивлений и условия температуры, а также применимый коэффициент напряжения.'),
  ], ({ n, s }) => {
    let resistance = 0
    let reactance = 0
    for (const [, r, x] of rows(s('segments'), [3], 'Составляющие петли')) {
      const term = numeric(r, 'R')
      requireInput(term >= 0, 'Активная составляющая должна быть неотрицательной.')
      resistance += term
      reactance += numeric(x, 'X')
    }
    const impedance = positive(Math.hypot(resistance, reactance), 'Сопротивление петли')
    return result([output('Сопротивление петли', impedance, 'Ом'), output('Ожидаемый ток повреждения', n('correction') * n('u') / impedance, 'А')], [
      'Z = √[(ΣR)² + (ΣX)²]. Учитывайте реактивность по фактической геометрии петли и температуру жил.',
      `Документ: ${s('source')}`, safetyNote,
    ])
  }),
  protection(19, 'protective-conductor', 'Сечение проводника PE', 'Подобрать сечение PE по адиабатическому и введённому нормативному минимумам.', [
    jouleIntegral, k, faultTime, methodTime,
    field('minimum', 'Нормативный минимум PE, мм²', 'Минимум для материала и способа прокладки, включая механическую защиту.', { min: 1e-6 }),
    table('available', 'Доступные сечения, мм²', 'Одно сечение подтверждённого сортамента на строку.'), product,
  ], ({ n, s }) => {
    const thermal = Math.sqrt(n('integral')) / n('k')
    const minimum = Math.max(thermal, n('minimum'))
    const withinTime = n('time') <= n('limit')
    const candidate = rows(s('available'), [1], 'Доступные сечения')
      .map(([size]) => positive(numeric(size, 'Сечение'), 'Сечение')).sort((a, b) => a - b).find((size) => withinLimit(minimum, size))
    return result([
      output('Предварительное сечение PE', withinTime ? candidate ?? 'В сортаменте отсутствует' : 'Вне области адиабатической модели', withinTime && candidate ? 'мм²' : undefined),
      output('Адиабатический минимум', withinTime ? thermal : 'Не определяется', withinTime ? 'мм²' : undefined),
      output('Заданный нормативный минимум', n('minimum'), 'мм²'),
    ], [`Документ: ${s('source')}`, safetyNote], withinTime ? candidate ? 'passed' : 'failed' : 'incomplete')
  }),
  protection(20, 'automatic-disconnection', 'Автоматическое отключение питания', 'Частичная проверка условий TN, TT с УЗО или первого повреждения IT.', [
    earth,
    { ...zLoop, visible: (values) => values.earthing === 'tn' },
    { ...uLoop, visible: (values) => values.earthing === 'tn' },
    { ...voltageCorrection, visible: (values) => values.earthing === 'tn' },
    field('ia', 'Ток отключения Ia, А', 'Ток гарантированного отключения за требуемое время по кривой защитного аппарата.', { min: 1e-9, visible: (values) => values.earthing === 'tn' }),
    field('ra', 'Сопротивление заземления RA, Ом', 'Сопротивление заземлителя и применимой части защитной цепи.', { min: 1e-9, visible: (values) => values.earthing !== 'tn' }),
    field('touch', 'Предельное напряжение прикосновения, В', 'Введите применимый предел для системы заземления и условий помещения.', { min: 1e-6, visible: (values) => values.earthing !== 'tn' }),
    field('residual', 'Номинальный ток УЗО IΔn, мА', 'Паспортное значение для выбранного УЗО.', { min: 1e-6, visible: (values) => values.earthing === 'tt' }),
    field('firstFault', 'Расчётный ток первого замыкания Id, А', 'Ожидаемый ток первого повреждения с учётом утечек и импеданса установки.', { visible: (values) => values.earthing === 'it' }),
    field('faultMin', 'Минимальный ток повреждения, А', 'Минимальный ожидаемый ток в цепи. Время УЗО указывайте именно при этом токе.', { min: 1e-9, optional: true, visible: (values) => values.earthing === 'tt' }),
    { ...faultTime, help: 'Гарантированное время срабатывания УЗО при расчётном токе повреждения. Проверьте кривую аппарата или применимые результаты измерения.', visible: (values) => values.earthing === 'tt' },
    field('requiredTime', 'Допустимое время отключения, с', 'Требование применимой методики для рассматриваемой цепи.', { min: 1e-6, visible: (values) => values.earthing === 'tt' }),
    product,
  ], ({ n, s, has }) => {
    const earthType = s('earthing')
    const notes = [`Документ: ${s('source')}`, safetyNote]
    if (earthType === 'tn') {
      const fault = n('u') * n('correction') / n('z')
      const required = n('ia')
      return result([output('Ток повреждения', fault, 'А'), output('Ток отключения Ia', required, 'А')], [
        'Проверка TN по условию c × U₀ / Zs ≥ Ia.',
        ...notes,
      ], withinLimit(required, fault) ? 'passed' : 'failed')
    }
    if (earthType === 'it') {
      const product = n('ra') * n('firstFault')
      const allowed = withinLimit(product, n('touch'))
      return result([output('RA × Id', product, 'В'), output('Оценка первого повреждения', allowed ? 'Предел соблюдён' : 'Предел превышен')], [
        'Проверка отключения при втором повреждении IT требует отдельного расчёта и проверки контроля изоляции.',
        ...notes,
      ], allowed ? 'incomplete' : 'failed')
    }
    const product = n('ra') * n('residual') / 1000
    const time = withinLimit(n('time'), n('requiredTime'))
    const fault = has('faultMin') ? n('faultMin') : null
    const sufficientCurrent = fault !== null && withinLimit(n('residual') / 1000, fault)
    const passesLimits = withinLimit(product, n('touch')) && time
    return result([
      output('RA × IΔn', product, 'В'),
      output('Проверка времени', !time ? 'Предел превышен' : !sufficientCurrent ? 'Не подтверждена' : 'Выполнена'),
      output('Ток повреждения', fault ?? 'Требуется минимальный ток', fault === null ? undefined : 'А'),
    ], ['Время отключения проверяется по паспортной кривой или измерению именно при минимальном токе повреждения.', ...notes],
      !passesLimits || (fault !== null && !sufficientCurrent) ? 'failed' : sufficientCurrent ? 'passed' : 'incomplete')
  }),
]
