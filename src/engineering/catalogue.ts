import { DEFAULT_CABLE_INPUT } from './data'
import type { CableInput, CableProfileEntry, Supply } from './types'

export type CatalogueEntry = Omit<CableProfileEntry, 'ampacityA'> & { ampacityA: number | null }

interface CatalogueCable {
  id: string
  name: string
  cableType?: string
  source: string
  url: string
  conditions: string
  supply: Supply
  material: CableInput['material']
  insulation: CableInput['insulation']
  maxVoltageV: number
  maxConductorTempC: number
  referenceAmbientC: number
  cores: number
  installation: CableInput['installation']
  groupCount: number
  groupFactors?: Readonly<Record<number, number>>
  circuitUse: CableInput['circuitUse']
  ambientFactors?: Readonly<Record<number, number>>
  usesGostWiringStandard?: true
  normative?: true
  entries: readonly CatalogueEntry[]
}

export const CATALOGUE_DATA_VERSION = 'catalogue-2026-12-06.1'

const methodCConditions = 'РФ, 50 Гц, стационарная цепь. Кабель закреплён на поверхности стены или ближе 0,3 его диаметра. Однотипные, одинаково нагруженные кабели уложены вплотную в один слой. Без потолочной прокладки, трубы, теплоизоляции и брони. Пожарная пригодность, защита и условия оконцевания проверяются отдельно.'
const wiringStandard = 'ГОСТ Р 50571.5.52-2011 (ИУС 8-2018 и 8-2025)'
const resistanceSource = 'R20: ГОСТ 22483-2021 (ИУС 4-2022 и 7-2022), табл. 3–4.'
const methodCSources = `${wiringStandard}, табл. А.52.3 поз. 20, В.52.14, В.52.17 строка 2. ${resistanceSource}`
const methodB2Sources = `${wiringStandard}, табл. А.52.3 поз. 5, п. В.52.6.1 b), табл. В.52.14. ${resistanceSource}`
const pvcInstallation = {
  usesGostWiringStandard: true,
  insulation: 'pvc',
  maxConductorTempC: 70,
  referenceAmbientC: 30,
  groupCount: 1,
  circuitUse: 'fixed-power',
  ambientFactors: { 25: 1.06, 30: 1, 35: 0.94, 40: 0.87, 45: 0.79, 50: 0.71 },
} as const
const methodC = {
  ...pvcInstallation,
  installation: 'open',
  conditions: methodCConditions,
  groupFactors: { 1: 1, 2: 0.85, 3: 0.79, 4: 0.75, 5: 0.73, 6: 0.72, 7: 0.72, 8: 0.71, 9: 0.70 },
} as const
const methodB2Conditions = 'РФ, 50 Гц, способ B2 по позиции 5. Один небронированный многожильный кабель в трубе, закреплённой непосредственно на деревянной или кирпичной стене. Без других кабелей в трубе и без соседних цепей, гофры, замоноличивания, теплоизоляции, прямого нагрева солнцем и непроветриваемых вертикальных участков. Пригодность кабеля и трубы для объекта, пожарная защита и оконцевание проверяются отдельно.'
const methodB2 = {
  ...pvcInstallation,
  installation: 'pipe',
  conditions: methodB2Conditions,
} as const

const kkzCopperCatalogue = 'https://kcab.ru/wp-content/uploads/2024/12/Прайс-лист-от-20-декабря-2024-г.pdf#page=1'
const kkzAluminiumCatalogue = 'https://kcab.ru/wp-content/uploads/2024/06/Прайс-лист-от-24-июня-2024-г.pdf#page=1'
const copperTwoLoadedType = 'ККЗ ВВГ-Пнг(А)-LSLTx · 3 жилы · 1 фаза'
const copperThreeLoadedType = 'ККЗ ВВГнг(А)-LSLTx · 5 жил · 3 фазы'
const aluminiumThreeLoadedType = 'ККЗ АВВГнг(А)-LS · 4 жилы · 3 фазы'
const aluminiumConditions = ' Нейтральный проводник рабочего тока не несёт. Только электротехнический алюминий с жилами класса 1/2, без сплавов 8030/8176.'
const copperTwoLoaded = [
  { sectionMm2: 1.5, ampacityA: 19.5, resistance20OhmKm: 12.1 },
  { sectionMm2: 2.5, ampacityA: 27, resistance20OhmKm: 7.41 },
  { sectionMm2: 4, ampacityA: 36, resistance20OhmKm: 4.61 },
  { sectionMm2: 6, ampacityA: 46, resistance20OhmKm: 3.08 },
]
const copperThreeLoaded = [
  { sectionMm2: 1.5, ampacityA: 17.5, resistance20OhmKm: 12.1 },
  { sectionMm2: 2.5, ampacityA: 24, resistance20OhmKm: 7.41 },
  { sectionMm2: 4, ampacityA: 32, resistance20OhmKm: 4.61 },
  { sectionMm2: 6, ampacityA: 41, resistance20OhmKm: 3.08 },
]
const aluminiumThreeLoaded = [
  { sectionMm2: 10, ampacityA: 44, resistance20OhmKm: 3.08 },
  { sectionMm2: 16, ampacityA: 59, resistance20OhmKm: 1.91 },
  { sectionMm2: 25, ampacityA: 73, resistance20OhmKm: 1.20 },
  { sectionMm2: 35, ampacityA: 90, resistance20OhmKm: 0.868 },
]

function withAmpacity(rows: readonly CatalogueEntry[], values: Readonly<Record<number, number>>) {
  return rows.map(row => ({ ...row, ampacityA: values[row.sectionMm2] ?? null }))
}

export const CATALOGUE_CABLES: readonly CatalogueCable[] = [
  {
    ...methodC,
    id: 'kkz-vvg-p-lsltx-ac1',
    name: copperTwoLoadedType,
    source: `ККЗ, сортамент от 20.12.2024, разд. 2. ${methodCSources} Токи: В.52.2, графа 6.`,
    url: kkzCopperCatalogue,
    supply: 'ac1', material: 'copper', maxVoltageV: 380, cores: 3,
    entries: copperTwoLoaded,
  },
  {
    ...methodC,
    id: 'kkz-vvg-p-dc',
    name: 'ККЗ ВВГ-П · 3 жилы · DC',
    source: `ККЗ, руководство по эксплуатации ТУ 16-705.499-2010, стр. 1–2, сортамент от 20.12.2024, стр. 1. ${methodCSources} Токи: В.52.2, графа 6.`,
    url: 'https://kcab.ru/wp-content/uploads/2025/06/АВВГ2.pdf#page=1',
    supply: 'dc', material: 'copper', maxVoltageV: 600, cores: 3,
    groupFactors: { 1: 1 },
    conditions: 'РФ, стационарная цепь DC до 600 В. Один небронированный кабель закреплён на поверхности стены или ближе 0,3 его диаметра. Две одинаковые нагруженные жилы. Без группы, трубы и теплоизоляции.',
    entries: copperTwoLoaded,
  },
  {
    ...methodC,
    id: 'kkz-vvg-lsltx-ac3',
    name: copperThreeLoadedType,
    source: `ККЗ, сортамент от 20.12.2024, разд. 2. ${methodCSources} Токи: В.52.4, графа 6.`,
    url: kkzCopperCatalogue,
    supply: 'ac3', material: 'copper', maxVoltageV: 660, cores: 5,
    entries: copperThreeLoaded,
  },
  {
    ...methodC,
    id: 'kkz-avvg-ls-ac3',
    name: aluminiumThreeLoadedType,
    source: `ККЗ, сортамент от 24.06.2024, ТУ 27.32.13-022-22901100-2024. ${methodCSources} Токи: В.52.4, графа 6.`,
    url: kkzAluminiumCatalogue,
    supply: 'ac3', material: 'aluminium', maxVoltageV: 660, cores: 4,
    conditions: methodCConditions + aluminiumConditions,
    entries: aluminiumThreeLoaded,
  },
  {
    id: 'prysmian-tecsun-pv-pair',
    name: 'Prysmian TECSUN (PV) H1Z2Z2-K · 2 × 1 жила',
    source: 'Prysmian, каталог Photovoltaic Systems V9, стр. 12 и 20, EN 50618, табл. A.3/A.4',
    url: 'https://de.prysmian.com/sites/de.prysmian.com/files/media/documents/PGDE_SOLARCABLES_DE_28pgA4_v9_lowres.pdf#page=20',
    conditions: 'Фотовольтаическая цепь DC. Два одинаковых одножильных кабеля, без соседних цепей. Для оценки отклонения используется R20. Таблица токов EN 50618 A.3 рассчитана для жилы при 120 °C и не применяется к непрерывному режиму 90 °C.',
    supply: 'dc', material: 'copper', insulation: 'other', maxVoltageV: 1500, maxConductorTempC: 90,
    referenceAmbientC: 60, cores: 2, installation: 'open', groupCount: 2, circuitUse: 'other',
    entries: [
      { sectionMm2: 4, ampacityA: null, resistance20OhmKm: 5.09 },
      { sectionMm2: 6, ampacityA: null, resistance20OhmKm: 3.39 },
    ],
  },
  {
    ...methodB2,
    id: 'kkz-vvg-p-lsltx-ac1-b2',
    name: `${copperTwoLoadedType} · B2, труба на стене`,
    cableType: copperTwoLoadedType,
    source: `ККЗ, сортамент от 20.12.2024, разд. 2. ${methodB2Sources} Токи: В.52.2, графа 5, печ. стр. 29.`,
    url: kkzCopperCatalogue,
    supply: 'ac1', material: 'copper', maxVoltageV: 380, cores: 3,
    entries: withAmpacity(copperTwoLoaded, { 1.5: 16.5, 2.5: 23, 4: 30, 6: 38 }),
  },
  {
    ...methodB2,
    id: 'kkz-vvg-lsltx-ac3-b2',
    name: `${copperThreeLoadedType} · B2, труба на стене`,
    cableType: copperThreeLoadedType,
    source: `ККЗ, сортамент от 20.12.2024, разд. 2. ${methodB2Sources} Токи: В.52.4, графа 5, печ. стр. 31.`,
    url: kkzCopperCatalogue,
    supply: 'ac3', material: 'copper', maxVoltageV: 660, cores: 5,
    conditions: methodB2Conditions + ' Нейтральный проводник рабочего тока не несёт.',
    entries: withAmpacity(copperThreeLoaded, { 1.5: 15, 2.5: 20, 4: 27, 6: 34 }),
  },
  {
    ...methodB2,
    id: 'kkz-avvg-ls-ac3-b2',
    name: `${aluminiumThreeLoadedType} · B2, труба на стене`,
    cableType: aluminiumThreeLoadedType,
    source: `ККЗ, сортамент от 24.06.2024, ТУ 27.32.13-022-22901100-2024. ${methodB2Sources} Токи: В.52.4, графа 5, печ. стр. 32.`,
    url: kkzAluminiumCatalogue,
    supply: 'ac3', material: 'aluminium', maxVoltageV: 660, cores: 4,
    conditions: methodB2Conditions + aluminiumConditions,
    entries: withAmpacity(aluminiumThreeLoaded, { 10: 36, 16: 48, 25: 62, 35: 77 }),
  },
]

const methodA2 = {
  ...pvcInstallation,
  installation: 'insulation',
  conditions: 'Способ A2. Один многожильный кабель в металлической или пластмассовой трубе внутри теплоизолированной стены. Тепло отводится только через внутреннюю обшивку с теплопередачей не менее 10 Вт/(м²·К).',
} as const

const normativeMethods = [
  { ...methodC, code: 'C', column: 6, position: 20,
    two: { 10: 63, 16: 85 }, three: { 10: 57, 16: 76 }, aluminium: { 10: 44, 16: 59, 25: 73, 35: 90 } },
  { ...methodB2, code: 'B2', column: 5, position: 5,
    two: { 1.5: 16.5, 2.5: 23, 4: 30, 6: 38, 10: 52, 16: 69 },
    three: { 1.5: 15, 2.5: 20, 4: 27, 6: 34, 10: 46, 16: 62 }, aluminium: { 10: 36, 16: 48, 25: 62, 35: 77 } },
  { ...methodA2, code: 'A2', column: 3, position: 2,
    two: { 1.5: 14, 2.5: 18.5, 4: 25, 6: 32, 10: 43, 16: 57 },
    three: { 1.5: 13, 2.5: 17.5, 4: 23, 6: 29, 10: 39, 16: 52 }, aluminium: { 10: 31, 16: 41, 25: 53, 35: 65 } },
] as const

const largerCopperRows: CatalogueEntry[] = [
  { sectionMm2: 10, ampacityA: null, resistance20OhmKm: 1.83 },
  { sectionMm2: 16, ampacityA: null, resistance20OhmKm: 1.15 },
]

export const NORMATIVE_CABLES: readonly CatalogueCable[] = normativeMethods.flatMap(method =>
  (['dc', 'ac1', 'ac3'] as const).flatMap(supply =>
    (supply === 'ac3' ? ['copper', 'aluminium'] as const : ['copper'] as const).map(material => {
      const three = supply === 'ac3'
      const aluminium = material === 'aluminium'
      const copper = three ? copperThreeLoaded : copperTwoLoaded
      const currents: Readonly<Record<number, number>> = three ? method.three : method.two
      const entries = aluminium ? withAmpacity(aluminiumThreeLoaded, method.aluminium)
        : [...copper, ...largerCopperRows].map(row => ({ ...row, ampacityA: currents[row.sectionMm2] ?? row.ampacityA }))
      return {
        ...method, normative: true, material, supply, entries,
        id: `norm-${method.code}-${supply}-${material}`,
        name: `${aluminium ? 'Алюминий' : 'Медь'} · ПВХ 70 °C · ${method.code} · ${three ? 3 : 2} нагруженные жилы`,
        source: `${wiringStandard}, А.52.3 поз. ${method.position}, В.52.6.1, В.52.${three ? 4 : 2} графа ${method.column}, В.52.14${method.code === 'C' ? ', В.52.17 строка 2' : ''}. ${resistanceSource}`,
        url: 'https://protect.gost.ru/gost/details/9ad936e3-1370-4745-a211-ad1c7737bb68',
        conditions: (supply === 'dc' ? method.conditions.replace('50 Гц, ', '') : method.conditions) +
          ' Стационарный небронированный многожильный кабель с ПВХ-изоляцией на 70 °C и жилами класса 1 или 2.' +
          (three ? ' Симметричная нагрузка, без рабочего тока в нейтрали.' : '') +
          (aluminium ? aluminiumConditions + ' Только вне жилых зданий. Оконцеватели должны быть испытаны для алюминиевых жил.' : ''),
        maxVoltageV: supply === 'dc' ? 48 : three ? 400 : 230,
        cores: three ? aluminium ? 4 : 5 : 3,
      } satisfies CatalogueCable
    }),
  ),
)

export function findCatalogueCable(id: string | undefined) {
  return CATALOGUE_CABLES.find(cable => cable.id === id) ?? NORMATIVE_CABLES.find(cable => cable.id === id)
}

export function supportsNormativeVoltage(supply: Supply, voltageV: number): boolean {
  const voltages: Record<Supply, readonly number[]> = { dc: [12, 24, 48], ac1: [220, 230], ac3: [380, 400] }
  return voltages[supply]?.includes(voltageV) ?? false
}

export function applyCatalogueCable(input: CableInput, id: string): CableInput {
  const cable = findCatalogueCable(id)
  if (!cable) return { ...input, catalogueId: '', catalogueConditionsConfirmed: false }
  const supply = cable.supply
  const defaultVoltage = supply === 'dc' ? 24 : supply === 'ac3' ? 400 : DEFAULT_CABLE_INPUT.voltageV
  return {
    ...input,
    catalogueId: cable.id,
    catalogueConditionsConfirmed: false,
    residentialCircuit: 'general',
    cableType: cable.cableType ?? cable.name,
    supply,
    voltageV: input.supply === supply && input.voltageV <= cable.maxVoltageV ? input.voltageV : defaultVoltage,
    powerUnit: supply === 'dc' && (input.powerUnit === 'VA' || input.powerUnit === 'kVA') ? 'kW' : input.powerUnit,
    material: cable.material,
    insulation: cable.insulation,
    maxConductorTempC: cable.maxConductorTempC,
    conductorTempC: cable.maxConductorTempC,
    ambientTempC: cable.referenceAmbientC,
    cores: cable.cores,
    loadedCores: supply === 'ac3' ? 3 : 2,
    installation: cable.installation,
    groupCount: cable.groupCount,
    circuitUse: cable.circuitUse,
    trialSectionMm2: cable.entries[0]?.sectionMm2 ?? input.trialSectionMm2,
    reactanceOhmKm: null,
  }
}

export function resolveCatalogueEntries(input: CableInput): {
  entries: readonly CatalogueEntry[] | null
  reason: string
  factors?: { ambient: number; group: number }
} {
  const cable = findCatalogueCable(input.catalogueId)
  if (!cable) return { entries: null, reason: 'Исполнение из справочника недоступно.' }
  if (!input.catalogueConditionsConfirmed) {
    return { entries: null, reason: 'Подтвердите совпадение трассы с условиями паспорта.' }
  }
  if (cable.normative && !supportsNormativeVoltage(input.supply, input.voltageV)) {
    return { entries: null, reason: 'Напряжение вышло за проверенную область нормативного профиля.' }
  }
  if (cable.normative && input.residentialCircuit && input.residentialCircuit !== 'general' &&
      (cable.material === 'aluminium' || input.supply !== 'ac1')) {
    return { entries: null, reason: 'Выбранный нормативный профиль не применяется к указанной сети жилого здания.' }
  }
  if (
    input.cableType !== (cable.cableType ?? cable.name) || input.material !== cable.material || input.insulation !== cable.insulation ||
    input.supply !== cable.supply || input.voltageV > cable.maxVoltageV || input.cores !== cable.cores ||
    input.loadedCores !== (cable.supply === 'ac3' ? 3 : 2) ||
    input.maxConductorTempC !== cable.maxConductorTempC || input.installation !== cable.installation ||
    (input.circuitUse !== cable.circuitUse && !(cable.usesGostWiringStandard && input.circuitUse === 'lighting'))
  ) {
    return { entries: null, reason: 'Схема, напряжение, исполнение или прокладка вышли за область паспортного профиля.' }
  }
  if (!cable.ambientFactors) {
    return input.groupCount === cable.groupCount
      ? { entries: cable.entries, reason: '' }
      : { entries: null, reason: 'Для профиля нужна одна двухпроводная PV-цепь.' }
  }
  const ambient = cable.ambientFactors[input.ambientTempC]
  if (ambient === undefined) {
    return { entries: null, reason: 'Для выбранной температуры среды нет подтверждённого коэффициента в наборе данных.' }
  }
  const group = cable.groupFactors ? cable.groupFactors[input.groupCount] : input.groupCount === cable.groupCount ? 1 : undefined
  if (group === undefined) {
    return { entries: null, reason: 'Для выбранного числа кабелей и геометрии нет подтверждённого коэффициента группировки.' }
  }
  return {
    entries: cable.entries.map(row => ({ ...row, ampacityA: row.ampacityA === null ? null : row.ampacityA * ambient * group })),
    reason: '',
    factors: { ambient, group },
  }
}

export function catalogueMinimum(cable: CatalogueCable, input: CableInput) {
  if (!cable.usesGostWiringStandard) return null
  if (cable.material === 'aluminium') {
    return cable.normative ? {
      sectionMm2: 10, source: 'ГОСТ Р 50571.5.52-2011, п. 524.1, табл. 52.2, прим. 1 (базовый минимум для стационарной силовой цепи вне жилого здания)',
    } : null
  }
  if (input.residentialCircuit === 'lighting' || input.residentialCircuit === 'socket' ||
      (input.residentialCircuit === 'cooker' && input.supply === 'ac1')) {
    return {
      sectionMm2: { lighting: 1.5, socket: 2.5, cooker: 6 }[input.residentialCircuit],
      source: 'СП 256.1325800.2016, изм. № 9, п. 15.46, табл. 15.3 (указанная сеть жилого здания)',
    }
  }
  return { sectionMm2: 1.5, source: 'ГОСТ Р 50571.5.52-2011, п. 524.1, табл. 52.2 (базовый минимум)' }
}
