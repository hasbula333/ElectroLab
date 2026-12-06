import {
  calculator, current, efficiency, field, numeric, output, positive, requireInput, result, rows, safetyNote, select,
  source, table, voltage, withinLimit, type FormValues,
} from './model'

const equipment = calculator.bind(null, 'Двигатели и оборудование')
const acPhase = select('supply', 'Схема питания', 'Для трёхфазной схемы введите линейное напряжение.', [
  ['ac3', 'Симметричный трёхфазный AC'], ['ac1', 'Однофазный AC'],
])
const pf = field('pf', 'Коэффициент мощности cos φ', 'Паспортное значение для данной нагрузки.', { min: 1e-6, max: 1 })
const motorPower = field('power', 'Полезная мощность двигателя, кВт', 'Мощность на валу для выбранной рабочей точки. Для холостого хода используйте измеренный входной ток.', { min: 1e-6 })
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

function phases(supply: string): number {
  requireInput(supply === 'ac1' || supply === 'ac3', 'Выберите однофазную или симметричную трёхфазную сеть.')
  return supply === 'ac3' ? Math.sqrt(3) : 1
}

export function motorCurrent(powerKw: number, volts: number, factor: number, efficiencyPct: number, supply: string): number {
  return powerKw * 1000 / (volts * factor * efficiencyPct / 100 * phases(supply))
}

const machine = select('machine', 'Оборудование', 'Тип оборудования определяет, какие паспортные данные нужны для расчёта.', [
  ['motor', 'Электродвигатель'],
  ['compressor', 'Компрессор'],
  ['welding', 'Сварочный аппарат'],
  ['cnc', 'Станок с ЧПУ'],
  ['vfd', 'Преобразователь частоты (ПЧ / VFD)'],
  ['pumps', 'Насосная станция'],
])
const motorData = select('motorData', 'Данные двигателя', 'Если ток указан на шильдике для выбранного подключения, используйте его напрямую.', [
  ['shaft', 'Мощность на валу, cos φ и КПД'],
  ['active', 'Потребляемая мощность и коэффициент мощности'],
  ['apparent', 'Полная входная мощность'],
  ['nameplate', 'Паспортный ток'],
])
const specialMachine = (values: FormValues) => values.machine !== 'motor'
const fromMotorPower = (values: FormValues) => values.machine === 'motor' && values.motorData !== 'nameplate'
const shaftPower = (values: FormValues) => values.machine === 'motor' && values.motorData === 'shaft'
const machinePassport = source('Укажите модель и паспортные данные для выбранного напряжения, подключения и рабочего режима.')
const equipmentDuty = select('duty', 'Паспортный режим', 'Перепишите ток для выбранной нагрузки и длительности по паспорту оборудования.', [
  ['run', 'Длительная работа'], ['peak', 'Кратковременная нагрузка'],
])
const compressorStart = select('compressorStart', 'Данные о запуске компрессора', 'Нужны данные выбранной модели. LRA обозначает ток заторможенного ротора.', [
  ['missing', 'Данных пока нет'], ['lra', 'Указан LRA'], ['rated', 'Указан пусковой ток'],
])
const equipmentCurrentFields = [
  machine,
  { ...motorData, visible: (values: FormValues) => values.machine === 'motor' },
  { ...acPhase, help: 'Выберите схему на входе оборудования. Для двигателя сверьте напряжения и соединение обмоток по шильдику.' },
  { ...voltage, visible: fromMotorPower },
  { ...motorPower, visible: shaftPower },
  { ...efficiency, visible: shaftPower },
  { ...pf, visible: shaftPower },
  field('activeKw', 'Потребляемая активная мощность, кВт', 'Электрическая мощность на входе. КПД повторно не применяется.', {
    visible: (values) => values.machine === 'motor' && values.motorData === 'active',
  }),
  field('truePf', 'Полный коэффициент мощности P/S', 'Используйте отношение паспортной активной мощности к полной для выбранного режима.', {
    min: 1e-6, max: 1, visible: (values) => values.machine === 'motor' && values.motorData === 'active',
  }),
  field('apparentKva', 'Полная мощность на входе, кВА', 'Паспортное значение для выбранного напряжения. Для трёх фаз укажите итог по всем фазам.', {
    visible: (values) => values.machine === 'motor' && values.motorData === 'apparent',
  }),
  field('nameplateAmps', 'Паспортный входной ток, А', 'Действующий ток сетевого ввода. Для ПЧ и ЧПУ используйте ток всего устройства со стороны сети.', {
    min: 1e-6,
    visible: (values) => values.machine !== 'welding' && (values.machine !== 'motor' || values.motorData === 'nameplate'),
  }),
  { ...equipmentDuty, visible: (values: FormValues) => values.machine === 'cnc' || values.machine === 'vfd' },
  { ...compressorStart, visible: (values: FormValues) => values.machine === 'compressor' },
  field('compressorStartAmps', 'Паспортный ток запуска, А', 'Введите LRA или пусковой ток, соответствующий выбранному выше виду данных.', {
    min: 1e-6, visible: (values) => values.machine === 'compressor' && values.compressorStart !== 'missing',
  }),
  field('weldMax', 'Максимальный ток питания I₁max, А', 'Перепишите паспортный ток сетевого питания I₁max для выбранного напряжения и режима сварки.', {
    min: 1e-6, visible: (values) => values.machine === 'welding',
  }),
  field('weldEffective', 'Эффективный ток питания I₁eff, А', 'Используйте указанный производителем I₁eff с учётом рабочего цикла, а не ток сварочной дуги.', {
    min: 1e-6, visible: (values) => values.machine === 'welding',
  }),
  field('pumpTotal', 'Одинаковых насосов в группе, шт.', 'Для разных насосов рассчитайте режимы отдельно. Выберите однофазные устройства на одной фазе или симметричную трёхфазную группу.', {
    min: 1, integer: true, visible: (values) => values.machine === 'pumps',
  }),
  field('pumpRunning', 'Уже работают перед пуском, шт.', 'Количество насосов, работающих в момент пуска другой части группы.', {
    integer: true, visible: (values) => values.machine === 'pumps',
  }),
  field('pumpStarting', 'Пускаются одновременно, шт.', 'Укажите явно. При частотном пуске считайте режим по току сетевого входа ПЧ.', {
    integer: true, visible: (values) => values.machine === 'pumps',
  }),
  field('pumpStartAmps', 'Пусковой входной ток одного насоса, А', 'Действующий ток, указанный для выбранного способа пуска и сетевого входа.', {
    min: 1e-6, visible: (values) => values.machine === 'pumps' && Number(values.pumpStarting?.replace(',', '.')) > 0,
  }),
  { ...machinePassport, visible: specialMachine },
]

const startMethod = select('method', 'Способ пуска', 'Кратность или ток должны относиться к этой схеме и данному оборудованию.', [
  ['direct', 'Прямой пуск'],
  ['star-delta', 'Звезда → треугольник'],
  ['soft', 'Устройство плавного пуска'],
  ['vfd', 'Преобразователь частоты (ПЧ / VFD)'],
  ['other', 'Другой паспортный режим'],
])
const startData = select('startData', 'Паспортные данные о пуске', 'Введите измеренный или паспортный сетевой ток либо применимую кратность.', [
  ['multiple', 'Известна кратность к рабочему току'],
  ['rated', 'Известен ток на входе'],
  ['missing', 'Данных пока нет'],
])
const hasPeakTime = select('hasPeakTime', 'Продолжительность пуска', 'Используйте время для того же режима, для которого указан ток.', [
  ['missing', 'Время пока неизвестно'], ['known', 'Время известно'],
])

const passportMode = select('passportMode', 'Проверка конкретной модели', 'Сравнить требования с паспортом при заданных условиях работы.', [
  ['estimate', 'Оценить требуемую мощность'],
  ['compare', 'Проверить паспортные пределы'],
])
const comparing = (values: FormValues) => values.passportMode === 'compare'
const checkTransformerPeak = (values: FormValues) => comparing(values) && values.transient === 'present'
const seconds = field('peakTime', 'Продолжительность пика нагрузки, с', 'Время действия вводимой пиковой нагрузки.', { min: 1e-6 })
const limitSeconds = field('ratedPeakTime', 'Допустимая длительность пика, с', 'Допустимое время при введённой кратковременной мощности по паспорту.', { min: 1e-6 })
const peakCapacity = field('ratedPeakKva', 'Паспортная кратковременная мощность, кВА', 'Допустимая мощность для заданной длительности и условий эксплуатации.', { min: 1e-6 })
const passport = source('Укажите модель, режим и условия применимости: температура, высота, охлаждение и длительность пика по необходимости.')
const ratedKva = field('ratedKva', 'Паспортная длительная мощность, кВА', 'Доступная мощность модели в выбранном длительном режиме.')
const rankedKva = { ...ratedKva, min: 1e-6, visible: comparing }
const peakKw = field('peakKw', 'Пиковая активная мощность, кВт', 'Наибольшая суммарная активная мощность во время пуска.')
const reportComparison = (ok: boolean) => ok ? 'Условие выполнено' : 'Предел превышен'

function checkGeneratorPeak(values: FormValues) {
  const read = (name: string) => Number(values[name]?.replace(',', '.'))
  return comparing(values) && (read('peakKva') > read('kva') || read('peakKw') > read('kw'))
}

function phaseImbalance(values: number[]) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return { mean, imbalance: mean === 0 ? 0 : Math.max(...values.map((value) => Math.abs(value - mean))) / mean * 100 }
}

interface PhasePower {
  watts: number
  vars: number
}

function neutralCurrent([one, two, three]: [PhasePower, PhasePower, PhasePower], voltage: number) {
  const sin120 = Math.sqrt(3) / 2
  const real = one.watts - (two.watts + three.watts) / 2 + sin120 * (three.vars - two.vars)
  const imaginary = -one.vars + (two.vars + three.vars) / 2 + sin120 * (three.watts - two.watts)
  return Math.hypot(real, imaginary) / voltage
}

export const equipmentModules = [
  equipment(21, 'motor-current', 'Рабочий ток двигателя и оборудования', 'Паспортные режимы двигателя, компрессора, сварочного аппарата, ЧПУ, ПЧ (VFD) и насосной станции.', equipmentCurrentFields,
    ({ n, s }) => {
      const machine = s('machine')
      const supply = s('supply')
      if (machine === 'motor') {
        const method = s('motorData')
        if (method === 'nameplate') {
          return result([output('Рабочий ток', n('nameplateAmps'), 'А')], [
            'Использован паспортный ток для выбранной схемы питания. Сверьте напряжение, частоту и соединение обмоток на шильдике.',
          ])
        }
        const volts = n('voltage')
        const phaseFactor = phases(supply)
        const phaseNote = 'Множитель m = √3 для симметричных трёх фаз с линейным напряжением. Для одной фазы m = 1.'
        if (method === 'active') {
          return result([output('Рабочий ток', n('activeKw') * 1000 / (phaseFactor * volts * n('truePf')), 'А')], [
            'I = Pвход / (m × U × PF). Использована потребляемая мощность.', phaseNote,
          ])
        }
        if (method === 'apparent') {
          return result([output('Рабочий ток', n('apparentKva') * 1000 / (phaseFactor * volts), 'А')], [
            'I = Sвход / (m × U).', phaseNote,
          ])
        }
        return result([output('Рабочий ток', motorCurrent(n('power'), volts, n('pf'), n('efficiency'), supply), 'А')], [
          'I = Pвал / (m × U × cos φ × η).', phaseNote,
        ])
      }

      const document = s('source')
      const notes = [`Паспорт: ${document}`, safetyNote]
      if (machine === 'welding') {
        const max = n('weldMax')
        const effective = n('weldEffective')
        requireInput(withinLimit(effective, max), 'I₁eff не должен превышать I₁max для одного режима.')
        return result([output('Максимальный ток питания I₁max', max, 'А'), output('Эффективный ток питания I₁eff', effective, 'А')], [
          'Оба значения относятся к сетевому вводу. В расчёте линии и защиты учитывайте требования изготовителя и рабочий цикл.',
          ...notes,
        ])
      }

      const runningCurrent = n('nameplateAmps')
      if (machine === 'compressor') {
        const starting = s('compressorStart')
        const readings = [output('Паспортный рабочий ток компрессора', runningCurrent, 'А')]
        if (starting !== 'missing') readings.push(output(starting === 'lra' ? 'Паспортный ток заторможенного ротора LRA' : 'Паспортный пусковой ток', n('compressorStartAmps'), 'А'))
        return result(readings, [
          starting === 'missing' ? 'Для проверки пуска нужен паспортный или измеренный пусковой ток.'
            : 'Проверьте ток и длительность пуска для фактического пускового устройства. LRA описывает режим заторможенного ротора.',
          ...notes,
        ], starting === 'missing' ? 'incomplete' : 'calculated')
      }
      if (machine === 'pumps') {
        const running = n('pumpRunning')
        const starting = n('pumpStarting')
        const afterStart = running + starting
        requireInput(afterStart <= n('pumpTotal'), 'Число работающих и пускаемых насосов превышает число установленных.')
        const groupStartCurrent = running * runningCurrent + (starting > 0 ? starting * n('pumpStartAmps') : 0)
        return result([
          output('Суммарный ток после пуска', afterStart * runningCurrent, 'А'),
          output('Верхняя оценка тока в момент пуска', groupStartCurrent, 'А'),
          output('Работающих после пуска', afterStart),
        ], [
          'В верхней оценке одновременно работающие насосы учитываются по рабочему току, пускаемые — по пусковому. Оценка относится к одинаковым насосам на одной фазе или трём симметричным фазам.',
          ...notes,
        ])
      }
      const duty = s('duty')
      return result([output(duty === 'peak' ? 'Кратковременный ток сетевого ввода' : 'Длительный ток сетевого ввода', runningCurrent, 'А')], [
        machine === 'vfd'
          ? 'Использован паспортный ток входа ПЧ. Ток двигателя на выходе преобразователя учитывается отдельно.'
          : 'Использован ток полного сетевого ввода станка. Сопоставьте режим с длительностью нагрузки и составом одновременно работающих приводов.',
        ...notes,
      ])
    }),
  equipment(22, 'motor-start', 'Пусковой ток двигателя', 'Оценка пускового тока по паспортной кратности для заданного способа пуска.', [
    startMethod, startData,
    { ...current, visible: (values) => values.startData !== 'rated' },
    field('multiple', 'Кратность пускового тока', 'Отношение пускового тока к рабочему по данным двигателя и выбранного способа пуска.', {
      min: 1e-6, visible: (values) => values.startData === 'multiple',
    }),
    field('ratedStart', 'Паспортный или измеренный пусковой ток, А', 'Укажите действующий ток на стороне сети, измеренный или заданный для способа пуска.', {
      min: 1e-6, visible: (values) => values.startData === 'rated',
    }),
    { ...machinePassport, visible: (values) => values.startData === 'rated' },
    { ...hasPeakTime, visible: (values) => values.startData !== 'missing' },
    { ...seconds, label: 'Длительность пуска, с', visible: (values) => values.startData !== 'missing' && values.hasPeakTime === 'known' },
  ], ({ n, s }) => {
    const data = s('startData')
    const methodId = s('method')
    const method = startMethod.options.find(({ value }) => value === methodId)?.label
    const notes = [`Способ пуска: ${method}`, 'Провал напряжения и согласование защиты требуют отдельного расчёта.', safetyNote]
    if (data === 'missing') {
      return result([output('Рабочий ток', n('current'), 'А')], ['Пусковой ток неизвестен. Введите применимую кратность или паспортный ток.', ...notes], 'incomplete')
    }
    const amps = data === 'rated' ? n('ratedStart') : n('current') * n('multiple')
    const values = [output('Ожидаемый пусковой ток', amps, 'А')]
    if (s('hasPeakTime') === 'known') values.push(output('Введённая длительность пуска', n('peakTime'), 'с'))
    else notes.unshift('Длительность пуска не задана.')
    return result(values, [data === 'rated' ? `Паспорт: ${s('source')}` : 'Iпуск = Iраб × kпуск. Использована введённая кратность.', ...notes])
  }),
  equipment(23, 'motor-power', 'Мощность трёхфазного двигателя', 'Потребляемая и полезная мощность по измеренному току.', [
    voltage, current, pf, efficiency,
  ], ({ n }) => {
    const active = Math.sqrt(3) * n('voltage') * n('current') * n('pf') / 1000
    return result([output('Мощность на валу', active * n('efficiency') / 100, 'кВт'), output('Потребляемая мощность', active, 'кВт')], [
      'Pвход = √3 × U × I × cos φ; Pвал = Pвход × η',
    ])
  }),
  equipment(25, 'transformer', 'Мощность трансформатора', 'Оценка мощности по нагрузке и проверка паспортных длительного и кратковременного режимов.', [
    demand, margin,
    field('loading', 'Допустимая загрузка, %', 'Доля номинала, пригодная для длительной работы по проектному допущению или для температуры и охлаждения по паспорту.', { min: 1e-6, max: 100 }),
    passportMode,
    { ...rankedKva, label: 'Номинальная мощность трансформатора, кВА', help: 'Полная номинальная мощность вторичной стороны по паспорту. Ограничение длительной загрузки задаётся отдельно.' },
    { ...acPhase, visible: comparing },
    field('primaryV', 'Первичное номинальное напряжение, В', 'Паспортное напряжение на первичной стороне. Для трёх фаз используется линейное.', { min: 1e-6, visible: comparing }),
    field('secondaryV', 'Вторичное номинальное напряжение, В', 'Паспортное напряжение на вторичной стороне. Для трёх фаз используется линейное.', { min: 1e-6, visible: comparing }),
    { ...select('transient', 'Кратковременная нагрузка', 'Включите сравнение, если для пуска или другой нагрузки известна паспортная перегрузочная характеристика.', [
      ['unknown', 'Проверка пика не задана'], ['present', 'Проверить заданный пик'],
    ]), visible: comparing },
    { ...peak, visible: checkTransformerPeak },
    { ...seconds, visible: checkTransformerPeak },
    { ...peakCapacity, visible: checkTransformerPeak },
    { ...limitSeconds, visible: checkTransformerPeak },
    { ...passport, visible: comparing },
  ], ({ n, s }) => {
    const demandKva = n('kva')
    const reserve = n('margin')
    const loading = n('loading') / 100
    const required = demandKva * reserve / loading
    const readings = [output('Требуемая паспортная мощность', required, 'кВА')]
    const notes = ['Sном ≥ Sнаг × kзап / kдоп. Проверьте охлаждение, гармоники, перекос фаз, ток намагничивания и параметры КЗ.', safetyNote]
    if (s('passportMode') === 'estimate') return result(readings, notes)

    const plateKva = n('ratedKva')
    const phaseFactor = phases(s('supply'))
    const runningOk = withinLimit(required, plateKva)
    readings.push(
      output('Длительная нагрузка', reportComparison(runningOk)),
      output('Номинальный вторичный ток', plateKva * 1000 / (phaseFactor * n('secondaryV')), 'А'),
      output('Расчётный первичный ток при номинальной мощности', plateKva * 1000 / (phaseFactor * n('primaryV')), 'А'),
    )
    notes.push(`Паспорт: ${s('source')}`, 'Первичный ток оценён по полной номинальной мощности. Ток холостого хода и потери отдельно не учтены.')
    if (s('transient') !== 'present') {
      notes.push('Кратковременная нагрузка не проверялась.')
      return result(readings, notes, runningOk ? 'incomplete' : 'failed')
    }

    const peak = n('peakKva')
    requireInput(withinLimit(demandKva, peak), 'Пиковая мощность должна быть не меньше длительной.')
    const powerOk = withinLimit(peak * reserve, n('ratedPeakKva'))
    const timeOk = withinLimit(n('peakTime'), n('ratedPeakTime'))
    readings.push(
      output('Пиковая нагрузка с запасом', peak * reserve, 'кВА'),
      output('Паспортный предел пиковой мощности', reportComparison(powerOk)),
      output('Паспортная длительность пика', reportComparison(timeOk)),
    )
    return result(readings, notes, runningOk && powerOk && timeOk ? 'passed' : 'failed')
  }),
  equipment(26, 'kva-kw', 'Перевод кВА и кВт', 'Перевести полную мощность в активную и обратно.', [
    conversion, field('amount', 'Мощность в исходной единице', 'Для направления кВА → кВт введите кВА, для обратного — кВт.'), pf,
  ], ({ n, s }) => s('direction') === 'toKW'
    ? result([output('Активная мощность', n('amount') * n('pf'), 'кВт')], ['P = S × cos φ'])
    : result([output('Полная мощность', n('amount') / n('pf'), 'кВА')], ['S = P / cos φ'])),
  equipment(27, 'generator', 'Предварительный подбор генератора', 'Оценка требований и сравнение с паспортом по кВт, кВА и длительности пуска.', [
    activeDemand, demand, peakKw, peak, margin,
    passportMode,
    field('ratedKw', 'Паспортная длительная активная мощность, кВт', 'Доступная длительная мощность в заданной категории применения, с учётом высоты и температуры.', {
      min: 1e-6, visible: comparing,
    }),
    rankedKva,
    field('ratedPeakKw', 'Паспортная пиковая активная мощность, кВт', 'Допустимая активная мощность на пике заданной длительности.', {
      min: 1e-6, visible: checkGeneratorPeak,
    }),
    { ...peakCapacity, visible: checkGeneratorPeak },
    { ...seconds, visible: checkGeneratorPeak },
    { ...limitSeconds, visible: checkGeneratorPeak },
    { ...passport, visible: comparing },
  ], ({ n, s }) => {
    const kva = n('kva')
    const kw = n('kw')
    const peakKva = n('peakKva')
    const peakKw = n('peakKw')
    requireInput(withinLimit(kw, kva) && withinLimit(peakKw, peakKva), 'В каждом режиме активная мощность не может превышать полную.')
    requireInput(withinLimit(kva, peakKva) && withinLimit(kw, peakKw), 'Пиковая нагрузка должна быть не меньше длительной.')
    const k = n('margin')
    const readings = [
      output('Длительная полная мощность', kva * k, 'кВА'), output('Длительная активная мощность', kw * k, 'кВт'),
      output('Пиковая полная мощность', peakKva * k, 'кВА'), output('Пиковая активная мощность', peakKw * k, 'кВт'),
    ]
    const notes = ['Проверьте допустимый шаг нагружения, провал напряжения, отклонение частоты и пуск наиболее мощного оборудования.', safetyNote]
    if (s('passportMode') === 'estimate') return result(readings, notes)

    const ratedKw = n('ratedKw')
    const ratedKva = n('ratedKva')
    requireInput(withinLimit(ratedKw, ratedKva), 'Паспортное значение кВт не должно превышать кВА для того же режима.')
    const runningOk = withinLimit(kw * k, ratedKw) && withinLimit(kva * k, ratedKva)
    readings.push(output('Паспортный длительный режим', reportComparison(runningOk)))
    notes.push(`Паспорт: ${s('source')}`)
    if (peakKva <= kva && peakKw <= kw) {
      notes.push('Отдельное увеличение нагрузки при пуске не задано. Проверены введённые длительные пределы.')
      return result(readings, notes, runningOk ? 'passed' : 'failed')
    }

    const ratedPeakKw = n('ratedPeakKw')
    const ratedPeakKva = n('ratedPeakKva')
    requireInput(withinLimit(ratedPeakKw, ratedPeakKva), 'Паспортное пиковое значение кВт не должно превышать кВА.')
    const peakOk = withinLimit(peakKw * k, ratedPeakKw) && withinLimit(peakKva * k, ratedPeakKva)
    const durationOk = withinLimit(n('peakTime'), n('ratedPeakTime'))
    readings.push(
      output('Паспортный пиковый режим', reportComparison(peakOk)),
      output('Паспортная длительность пика', reportComparison(durationOk)),
    )
    return result(readings, notes, runningOk && peakOk && durationOk ? 'passed' : 'failed')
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
    const powers: [PhasePower, PhasePower, PhasePower] = [{ watts: 0, vars: 0 }, { watts: 0, vars: 0 }, { watts: 0, vars: 0 }]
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
      output('Максимальное отклонение от среднего', mean === 0 ? 'Нагрузка отсутствует' : imbalance, mean > 0 ? '%' : undefined),
      output('Ток нейтрали (основная гармоника)', neutralCurrent(powers, voltage), 'А')], [
      'Iф = √[(ΣPф)² + (ΣQф)²] / Uф. Реактивная мощность индуктивной нагрузки положительна, ёмкостной отрицательна.',
      'Для нейтрали суммируются фазные токи как векторы. Углы напряжений L1/L2/L3 равны 0°, −120°, +120° при одинаковых модулях. Гармоники и перекос напряжений требуют отдельного расчёта.',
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

