import { DEFAULT_CABLE_INPUT } from './data'
import type { CableInput, CableProfileEntry, Supply } from './types'

export type CatalogueEntry = Omit<CableProfileEntry, 'ampacityA'> & { ampacityA: number | null }

interface CatalogueCable {
  id: string
  name: string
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
  russianMethodC?: true
  entries: readonly CatalogueEntry[]
}

export const CATALOGUE_DATA_VERSION = 'catalogue-2026-12-04.2'

const methodCConditions = 'РФ, 50 Гц, стационарная цепь. Кабель закреплён на поверхности стены или ближе 0,3 его диаметра. Однотипные, одинаково нагруженные кабели уложены вплотную в один слой. Без потолочной прокладки, трубы, теплоизоляции и брони. Пожарная пригодность, защита и условия оконцевания проверяются отдельно.'
const methodCSources = 'ГОСТ Р 50571.5.52-2011 (ИУС 8-2018 и 8-2025), табл. А.52.3 поз. 20, В.52.14, В.52.17 строка 2. R20: ГОСТ 22483-2021 (ИУС 4-2022 и 7-2022), табл. 3–4.'
const methodC = {
  russianMethodC: true,
  insulation: 'pvc',
  maxConductorTempC: 70,
  referenceAmbientC: 30,
  installation: 'open',
  groupCount: 1,
  circuitUse: 'fixed-power',
  conditions: methodCConditions,
  ambientFactors: { 25: 1.06, 30: 1, 35: 0.94, 40: 0.87, 45: 0.79, 50: 0.71 },
  groupFactors: { 1: 1, 2: 0.85, 3: 0.79, 4: 0.75, 5: 0.73, 6: 0.72, 7: 0.72, 8: 0.71, 9: 0.70 },
} as const

const kkzCopperCatalogue = 'https://kcab.ru/wp-content/uploads/2024/12/Прайс-лист-от-20-декабря-2024-г.pdf#page=1'
const copperTwoLoaded = [
  { sectionMm2: 1.5, ampacityA: 19.5, resistance20OhmKm: 12.1 },
  { sectionMm2: 2.5, ampacityA: 27, resistance20OhmKm: 7.41 },
  { sectionMm2: 4, ampacityA: 36, resistance20OhmKm: 4.61 },
  { sectionMm2: 6, ampacityA: 46, resistance20OhmKm: 3.08 },
]

export const CATALOGUE_CABLES: readonly CatalogueCable[] = [
  {
    ...methodC,
    id: 'kkz-vvg-p-lsltx-ac1',
    name: 'ККЗ ВВГ-Пнг(А)-LSLTx · 3 жилы · 1 фаза',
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
    name: 'ККЗ ВВГнг(А)-LSLTx · 5 жил · 3 фазы',
    source: `ККЗ, сортамент от 20.12.2024, разд. 2. ${methodCSources} Токи: В.52.4, графа 6.`,
    url: kkzCopperCatalogue,
    supply: 'ac3', material: 'copper', maxVoltageV: 660, cores: 5,
    entries: [
      { sectionMm2: 1.5, ampacityA: 17.5, resistance20OhmKm: 12.1 },
      { sectionMm2: 2.5, ampacityA: 24, resistance20OhmKm: 7.41 },
      { sectionMm2: 4, ampacityA: 32, resistance20OhmKm: 4.61 },
      { sectionMm2: 6, ampacityA: 41, resistance20OhmKm: 3.08 },
    ],
  },
  {
    ...methodC,
    id: 'kkz-avvg-ls-ac3',
    name: 'ККЗ АВВГнг(А)-LS · 4 жилы · 3 фазы',
    source: `ККЗ, сортамент от 24.06.2024, ТУ 27.32.13-022-22901100-2024. ${methodCSources} Токи: В.52.4, графа 6.`,
    url: 'https://kcab.ru/wp-content/uploads/2024/06/Прайс-лист-от-24-июня-2024-г.pdf#page=1',
    supply: 'ac3', material: 'aluminium', maxVoltageV: 660, cores: 4,
    conditions: methodCConditions + ' Нейтральный проводник рабочего тока не несёт. Только электротехнический алюминий с жилами класса 1/2, без сплавов 8030/8176.',
    entries: [
      { sectionMm2: 10, ampacityA: 44, resistance20OhmKm: 3.08 },
      { sectionMm2: 16, ampacityA: 59, resistance20OhmKm: 1.91 },
      { sectionMm2: 25, ampacityA: 73, resistance20OhmKm: 1.20 },
      { sectionMm2: 35, ampacityA: 90, resistance20OhmKm: 0.868 },
    ],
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
]

export const SIMPLE_ROUTES = [
  { method: 'C', installation: 'open', label: 'Кабель закреплён на стене', column: 6 },
  { method: 'B2', installation: 'pipe', label: 'Кабель в трубе на поверхности стены', column: 5 },
  { method: 'A2', installation: 'insulation', label: 'Кабель в трубе внутри утеплённой стены', column: 3 },
] as const

// Сечение, R20, допустимый ток для C, B2 и A2 соответственно.
const referenceRows = [
  { supply: 'ac1', material: 'copper', table: 'В.52.2', rows: [[1.5, 12.1, 19.5, 16.5, 14], [2.5, 7.41, 27, 23, 18.5], [4, 4.61, 36, 30, 25], [6, 3.08, 46, 38, 32], [10, 1.83, 63, 52, 43], [16, 1.15, 85, 69, 57]] },
  { supply: 'ac3', material: 'copper', table: 'В.52.4', rows: [[1.5, 12.1, 17.5, 15, 13], [2.5, 7.41, 24, 20, 17.5], [4, 4.61, 32, 27, 23], [6, 3.08, 41, 34, 29], [10, 1.83, 57, 46, 39], [16, 1.15, 76, 62, 52]] },
  { supply: 'ac1', material: 'aluminium', table: 'В.52.2', rows: [[10, 3.08, 49, 41, 33], [16, 1.91, 66, 54, 44], [25, 1.20, 83, 71, 58], [35, 0.868, 103, 86, 71]] },
  { supply: 'ac3', material: 'aluminium', table: 'В.52.4', rows: [[10, 3.08, 44, 36, 31], [16, 1.91, 59, 48, 41], [25, 1.20, 73, 62, 53], [35, 0.868, 90, 77, 65]] },
] as const

export const REFERENCE_CABLES: readonly CatalogueCable[] = referenceRows.flatMap(data =>
  SIMPLE_ROUTES.map((route, index) => ({
    ...methodC,
    id: `reference-${data.supply}-${data.material}-${route.method}`,
    name: `Небронированный многожильный кабель с ПВХ, ${data.material === 'copper' ? 'медь' : 'электротехнический алюминий'}`,
    source: `ГОСТ Р 50571.5.52-2011, ИУС 8-2018 и 8-2025, ${data.table}, графа ${route.column}, В.52.1 и В.52.14. R20: ГОСТ 22483-2021, табл. 3–4.`,
    url: 'https://protect.gost.ru/gost/details/9ad936e3-1370-4745-a211-ad1c7737bb68',
    conditions: `${route.label}. Одна цепь, 50 Гц, без соседних кабелей и прямого солнца. ПВХ, класс жилы 1/2, предел 70 °C. Применимость конкретной марки и пожарные требования проверяются отдельно.`,
    supply: data.supply, material: data.material, cores: data.supply === 'ac1' ? 3 : 5,
    maxVoltageV: data.supply === 'ac1' ? 380 : 660,
    installation: route.installation,
    groupFactors: { 1: 1 },
    entries: data.rows.map(([sectionMm2, resistance20OhmKm, ...currents]) =>
      ({ sectionMm2, resistance20OhmKm, ampacityA: currents[index] ?? null })),
  })))

export function findCatalogueCable(id: string | undefined) {
  return CATALOGUE_CABLES.find(cable => cable.id === id) ?? REFERENCE_CABLES.find(cable => cable.id === id)
}

export function simpleCableInput(input: CableInput, route: string): CableInput {
  if (!route || input.catalogueId || input.verifiedProfile) return input
  if (input.material === 'aluminium' && input.residentialCircuit && input.residentialCircuit !== 'general') return input
  const installation = SIMPLE_ROUTES.find(item => item.method === route)?.installation
  const cable = input.supply === 'dc' && input.material === 'copper' && installation === 'open'
    ? findCatalogueCable('kkz-vvg-p-dc')
    : REFERENCE_CABLES.find(item => item.supply === input.supply && item.material === input.material && item.installation === installation)
  if (!cable || input.voltageV > cable.maxVoltageV) return { ...input, maxDropPct: 3 }
  return {
    ...applyCatalogueCable(input, cable.id),
    voltageV: input.voltageV,
    residentialCircuit: input.residentialCircuit,
    catalogueConditionsConfirmed: true,
    maxDropPct: input.residentialCircuit === 'socket' || input.residentialCircuit === 'cooker' ? 5 : 3,
  }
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
    cableType: cable.name,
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
  if (
    input.cableType !== cable.name || input.material !== cable.material || input.insulation !== cable.insulation ||
    input.supply !== cable.supply || input.voltageV > cable.maxVoltageV || input.cores !== cable.cores ||
    input.loadedCores !== (cable.supply === 'ac3' ? 3 : 2) ||
    input.maxConductorTempC !== cable.maxConductorTempC || input.installation !== cable.installation ||
    (input.circuitUse !== cable.circuitUse && !(cable.russianMethodC && input.circuitUse === 'lighting'))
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
  if (!cable.russianMethodC || cable.material !== 'copper') return null
  if (input.residentialCircuit === 'lighting' || input.residentialCircuit === 'socket' ||
      (input.residentialCircuit === 'cooker' && input.supply === 'ac1')) {
    return {
      sectionMm2: { lighting: 1.5, socket: 2.5, cooker: 6 }[input.residentialCircuit],
      source: 'СП 256.1325800.2016, изм. № 9, п. 15.46, табл. 15.3 (указанная сеть жилого здания)',
    }
  }
  return { sectionMm2: 1.5, source: 'ГОСТ Р 50571.5.52-2011, п. 524.1, табл. 52.2 (базовый минимум)' }
}
