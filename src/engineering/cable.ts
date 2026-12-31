import { INSTALLATION_METHODS, MATERIAL_ESTIMATES, STANDARD_SECTIONS } from './data'
import { catalogueMinimum, findCatalogueCable, resolveCatalogueEntries, type CatalogueEntry } from './catalogue'
import { lineMetrics, temperatureAdjustedResistance } from './electrical'
import type { CableCheck, CableInput, CableProfile, CableResult, SectionMetrics } from './types'

const isPositive = (value: number) => Number.isFinite(value) && value > 0
const isRatio = (value: number) => isPositive(value) && value <= 1
const isPositiveInteger = (value: number) => Number.isSafeInteger(value) && value > 0
const isStandard = (section: number) => STANDARD_SECTIONS.some(value => value === section)
const formatNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const atMost = (value: number, limit: number) =>
  value <= limit || value - limit <= 4 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(limit))

function validate(input: CableInput): string[] {
  const errors: string[] = []
  if (!['dc', 'ac1', 'ac3'].includes(input.supply)) errors.push('Выберите схему питания.')
  if (!['power', 'current'].includes(input.loadMode)) errors.push('Выберите ввод мощности или тока.')
  if (!isPositive(input.voltageV)) errors.push('Напряжение должно быть больше нуля.')
  if (!isPositive(input.lengthM)) errors.push('Длина трассы должна быть больше нуля.')
  if (!isRatio(input.simultaneity)) errors.push('Коэффициент одновременности должен быть больше 0 и не больше 1.')
  if (!Number.isFinite(input.reserveFactor) || input.reserveFactor < 1) errors.push('Коэффициент запаса должен быть не меньше 1.')
  if (!isPositive(input.maxDropPct) || input.maxDropPct >= 100) errors.push('Допустимое отклонение напряжения должно быть между 0 и 100%.')
  if (!isPositiveInteger(input.cores) || !isPositiveInteger(input.loadedCores) || input.loadedCores > input.cores) {
    errors.push('Число нагруженных жил должно быть целым и не превышать число жил кабеля.')
  }
  if (!isPositiveInteger(input.groupCount)) errors.push('Количество кабелей должно быть целым положительным числом.')
  if (!Object.hasOwn(MATERIAL_ESTIMATES, input.material)) errors.push('Выберите материал жилы.')
  if (!INSTALLATION_METHODS.some(method => method.value === input.installation)) errors.push('Выберите способ прокладки.')
  if (!input.cableType.trim()) errors.push('Укажите тип кабеля.')
  if (!['pvc', 'xlpe', 'rubber', 'other'].includes(input.insulation)) errors.push('Выберите тип изоляции.')
  if (!['fixed-power', 'lighting', 'other'].includes(input.circuitUse)) errors.push('Выберите назначение цепи.')
  if (!['TN', 'TT', 'IT', 'unknown'].includes(input.earthing)) errors.push('Укажите систему заземления.')
  if (
    ![input.ambientTempC, input.conductorTempC, input.maxConductorTempC].every(value => Number.isFinite(value) && value > -273.15) ||
    input.conductorTempC < input.ambientTempC || input.conductorTempC > input.maxConductorTempC
  ) errors.push('Расчётная температура жилы должна быть не ниже температуры среды и не выше допустимой температуры жилы.')
  if (input.supply !== 'dc') {
    if (!isRatio(input.powerFactor)) errors.push('Коэффициент мощности должен быть больше 0 и не больше 1.')
    if (!['lagging', 'leading'].includes(input.powerFactorKind)) errors.push('Укажите характер нагрузки переменного тока.')
    if (input.reactanceOhmKm !== null && (!Number.isFinite(input.reactanceOhmKm) || input.reactanceOhmKm < 0)) {
      errors.push('Реактивное сопротивление должно быть неотрицательным.')
    }
  }
  if (input.loadMode === 'current') {
    if (!isPositive(input.currentA)) errors.push('Ток нагрузки должен быть больше нуля.')
  } else {
    if (!isPositive(input.power)) errors.push('Мощность нагрузки должна быть больше нуля.')
    if (!['W', 'kW', 'VA', 'kVA'].includes(input.powerUnit)) errors.push('Выберите единицу измерения мощности.')
    if (!['input', 'output'].includes(input.powerKind)) errors.push('Укажите вид мощности.')
    const apparent = input.powerUnit === 'VA' || input.powerUnit === 'kVA'
    if (apparent && (input.supply === 'dc' || input.powerKind === 'output')) {
      errors.push('Полная мощность в ВА или кВА применима к входной мощности нагрузки переменного тока.')
    }
    if (input.powerKind === 'output' && !isRatio(input.efficiency)) errors.push('КПД должен быть больше 0 и не больше 1.')
  }
  if (input.installation === 'ground') {
    if (input.soilResistivity !== null && !isPositive(input.soilResistivity)) errors.push('Тепловое сопротивление грунта должно быть больше нуля.')
    if (input.burialDepthM !== null && !isPositive(input.burialDepthM)) errors.push('Глубина прокладки должна быть больше нуля.')
  }
  if (!isStandard(input.trialSectionMm2)) errors.push('Выберите пробное сечение из стандартного ряда.')
  return errors
}

function currentFor(input: CableInput): { loadCurrentA: number; designCurrentA: number } | null {
  let current = input.currentA
  if (input.loadMode === 'power') {
    const multiplier = input.powerUnit === 'kW' || input.powerUnit === 'kVA' ? 1000 : 1
    const apparent = input.powerUnit === 'VA' || input.powerUnit === 'kVA'
    const powerFactor = apparent || input.supply === 'dc' ? 1 : input.powerFactor
    const efficiency = input.powerKind === 'output' ? input.efficiency : 1
    const phases = input.supply === 'ac3' ? Math.sqrt(3) : 1
    current = (input.power * multiplier) / (input.voltageV * phases * powerFactor * efficiency)
  }

  const loadCurrentA = current * (input.loadMode === 'power' ? input.simultaneity : 1)
  const designCurrentA = loadCurrentA * input.reserveFactor
  return isPositive(loadCurrentA) && isPositive(designCurrentA) ? { loadCurrentA, designCurrentA } : null
}

export function cableProfileContextKey(input: CableInput): string {
  const context = [
    input.cableType.trim(),
    input.material,
    input.insulation,
    input.supply,
    input.voltageV,
    input.cores,
    input.loadedCores,
    input.installation,
    input.groupCount,
    input.ambientTempC,
    input.maxConductorTempC,
    input.conductorTempC,
    input.circuitUse,
    input.earthing,
    input.installation === 'ground' ? input.soilResistivity : null,
    input.installation === 'ground' ? input.burialDepthM : null,
  ]
  if (input.residentialCircuit && input.residentialCircuit !== 'general') context.push(input.residentialCircuit)
  return JSON.stringify(context)
}

function matchingManualProfile(input: CableInput): { profile: CableProfile | null; reason: string } {
  const profile = input.verifiedProfile
  if (profile === null) return { profile: null, reason: 'Добавьте паспортные данные для выбранного кабеля и условий прокладки.' }
  if (profile.contextKey !== cableProfileContextKey(input)) {
    return { profile: null, reason: 'Условия изменились. Сверьте применимость и подтвердите профиль повторно.' }
  }
  if (input.installation === 'ground' && (input.soilResistivity === null || input.burialDepthM === null)) {
    return { profile: null, reason: 'Для применения данных грунтовой прокладки укажите тепловое сопротивление грунта и глубину.' }
  }
  if (
    !profile.source.trim() || !profile.conditions.trim() || !isPositive(profile.minimumSectionMm2) ||
    !profile.entries.length ||
    !profile.entries.every(entry =>
      isStandard(entry.sectionMm2) && isPositive(entry.ampacityA) && isPositive(entry.resistance20OhmKm) &&
      (entry.acResistanceFactor === undefined || (Number.isFinite(entry.acResistanceFactor) && entry.acResistanceFactor >= 1))
    ) ||
    new Set(profile.entries.map(entry => entry.sectionMm2)).size !== profile.entries.length
  ) {
    return { profile: null, reason: 'Проверьте документ, условия, нормативный минимум и уникальные строки сечения, тока и сопротивления.' }
  }
  return { profile, reason: '' }
}

function matchingProfile(input: CableInput) {
  const { profile: manual, reason } = matchingManualProfile(input)
  if (manual) {
    return {
      entries: manual.entries, minimum: manual.minimumSectionMm2, minimumSource: manual.source,
      source: manual.source, conditions: manual.conditions, manual: true, annexG: false, reason: '',
    }
  }
  const cable = findCatalogueCable(input.catalogueId)
  if (!cable) return { entries: [], minimum: null, minimumSource: null, source: null, conditions: null, manual: false, annexG: false, reason }
  const lookup = resolveCatalogueEntries(input)
  const factors = lookup.factors
    ? ` kT = ${formatNumber.format(lookup.factors.ambient)}, kG = ${formatNumber.format(lookup.factors.group)}.` : ''
  const minimum = lookup.entries ? catalogueMinimum(cable, input) : null
  return {
    entries: lookup.entries ?? [],
    minimum: minimum?.sectionMm2 ?? null,
    minimumSource: minimum?.source ?? null,
    source: lookup.entries ? cable.source : null,
    conditions: lookup.entries ? cable.conditions + factors : null,
    manual: false, annexG: Boolean(lookup.entries && cable.usesGostWiringStandard && input.supply !== 'dc'), reason: lookup.reason,
  }
}

function supportedCircuit(input: CableInput): boolean {
  return input.loadedCores === (input.supply === 'ac3' ? 3 : 2)
}

interface EvaluatedSection {
  metrics: SectionMetrics
  enoughVoltageData: boolean
  noPhasorSolution: boolean
}

// Given the magnitude of the supply voltage and the receiving-end current,
// choose the phasor solution continuous from zero current or length.
function phasorVoltage(
  input: CableInput, currentA: number, resistanceOhm: number, reactanceOhm: number,
): { voltageDropV: number | null; maxLengthM: number | null } {
  const factor = input.supply === 'ac3' ? Math.sqrt(3) : 2
  const sinPhi = (input.powerFactorKind === 'leading' ? -1 : 1) *
    Math.sqrt((1 - input.powerFactor) * (1 + input.powerFactor))
  const relativeR = factor * currentA * (resistanceOhm / input.voltageV)
  const relativeX = factor * currentA * (reactanceOhm / input.voltageV)
  const inPhase = relativeR * input.powerFactor + relativeX * sinPhi
  const transverse = Math.abs(relativeX * input.powerFactor - relativeR * sinPhi)
  const magnitude = Math.hypot(inPhase, transverse)
  if (!Number.isFinite(magnitude)) return { voltageDropV: null, maxLengthM: null }
  if (magnitude === 0) return { voltageDropV: 0, maxLengthM: null }

  // Solve (q + a·x)² + (b·x)² = 1 for both voltage limits q,
  // where x is the relative magnitude of the impedance drop at the new length.
  const axis = inPhase / magnitude
  const limit = input.maxDropPct / 100
  const low = 1 - limit
  const lowTerm = limit * (2 - limit)
  const lowCenter = low * axis
  const lowRoot = Math.sqrt(lowCenter ** 2 + lowTerm)
  const lowerCrossing = lowCenter < 0 ? lowRoot - lowCenter : lowTerm / (lowRoot + lowCenter)
  const high = 1 + limit
  const highTerm = limit * (2 + limit)
  const highCenter = -high * axis
  const highDiscriminant = highCenter ** 2 - highTerm
  const upperCrossing = highCenter > 0 && highDiscriminant > 0
    ? highTerm / (highCenter + Math.sqrt(highDiscriminant)) : Infinity
  const firstCrossing = Math.min(
    low + axis * lowerCrossing >= 0 ? lowerCrossing : Infinity,
    Number.isFinite(upperCrossing) && high + axis * upperCrossing >= 0 ? upperCrossing : Infinity,
  )
  const maxLength = firstCrossing / magnitude * input.lengthM
  const maxLengthM = isPositive(maxLength) ? maxLength : null
  if (transverse > 1) return { voltageDropV: null, maxLengthM }

  const projection = Math.sqrt((1 - transverse) * (1 + transverse))
  if (projection <= inPhase) return { voltageDropV: null, maxLengthM }
  const voltageDropV = input.voltageV * (inPhase + transverse * (transverse / (1 + projection)))
  return { voltageDropV: Number.isFinite(voltageDropV) ? voltageDropV : null, maxLengthM }
}

function annexGLine(input: CableInput, currentA: number, sectionMm2: number) {
  // ГОСТ Р 50571.5.52-2011, приложение G: справочные ρ и λ для оценки ΔU.
  return lineMetrics({
    supply: input.supply,
    currentA,
    resistanceOhm: (input.material === 'copper' ? 0.0225 : 0.036) * input.lengthM / sectionMm2,
    reactanceOhm: (input.reactanceOhmKm ?? 0.08) * (input.lengthM / 1000),
    powerFactor: input.powerFactor,
    powerFactorKind: input.powerFactorKind,
  })
}

export function estimateTrialDropPct(input: CableInput): number | null {
  if (input.supply === 'dc') return evaluateSection({ ...input, catalogueId: '', verifiedProfile: null }, input.trialSectionMm2)?.voltageDropPct ?? null
  const currents = validate(input).length ? null : currentFor(input)
  if (!currents || !isPositive(input.trialSectionMm2)) return null
  const volts = annexGLine(input, currents.designCurrentA, input.trialSectionMm2)?.voltageDropV
  const percent = volts == null ? Number.NaN : volts / input.voltageV * 100
  return Number.isFinite(percent) ? percent : null
}

function evaluate(
  input: CableInput,
  currentA: number,
  sectionMm2: number,
  profileEntry?: CatalogueEntry,
  annexG = false,
): EvaluatedSection | null {
  if (!supportedCircuit(input) || !isStandard(sectionMm2)) return null

  const material = MATERIAL_ESTIMATES[input.material]
  const lengthKm = input.lengthM / 1000
  const resistance20Ohm = profileEntry
    ? profileEntry.resistance20OhmKm * lengthKm
    : material.resistivityOhmMm2M * input.lengthM / sectionMm2
  const resistanceAtTemperature = temperatureAdjustedResistance(resistance20Ohm, material.alphaPerC, input.conductorTempC)
  if (resistanceAtTemperature === null) return null

  const acFactor = input.supply === 'dc' ? 1 : (profileEntry?.acResistanceFactor ?? 1)
  const conductorResistanceOhm = resistanceAtTemperature * acFactor
  const reactanceOhm = input.reactanceOhmKm === null ? null : input.reactanceOhmKm * lengthKm
  const result = lineMetrics({
    supply: input.supply,
    currentA,
    resistanceOhm: conductorResistanceOhm,
    reactanceOhm,
    powerFactor: input.powerFactor,
    powerFactorKind: input.powerFactorKind,
  })
  if (!result) return null

  const useAnnexG = annexG && profileEntry && (input.powerFactorKind === 'lagging' || input.powerFactor === 1)
  const referenceDrop = useAnnexG ? annexGLine(input, currentA, sectionMm2) : null
  const phasor = !referenceDrop && input.supply !== 'dc' && reactanceOhm !== null
    ? phasorVoltage(input, currentA, conductorResistanceOhm, reactanceOhm) : null
  const voltageDropV = referenceDrop ? referenceDrop.voltageDropV : phasor ? phasor.voltageDropV : result.voltageDropV
  const { powerLossW } = result
  const dropPct = voltageDropV === null ? null : (voltageDropV / input.voltageV) * 100
  const voltageDropPct = dropPct !== null && Number.isFinite(dropPct) ? dropPct : null
  const endVoltage = voltageDropV === null ? null : input.voltageV - voltageDropV
  const linearMaxLength = voltageDropPct === null || voltageDropPct === 0
    ? null
    : (input.maxDropPct / Math.abs(voltageDropPct)) * input.lengthM
  const ampacityA = profileEntry?.ampacityA ?? null
  const utilization = ampacityA === null ? null : (currentA / ampacityA) * 100

  return {
    enoughVoltageData: Boolean(profileEntry) && (input.supply === 'dc' || profileEntry?.acResistanceFactor !== undefined) &&
      (voltageDropPct !== null || phasor !== null),
    noPhasorSolution: phasor !== null && phasor.voltageDropV === null,
    metrics: {
      sectionMm2,
      ampacityA,
      voltageDropV,
      voltageDropPct,
      endVoltageV: endVoltage !== null && Number.isFinite(endVoltage) && endVoltage > 0 ? endVoltage : null,
      conductorResistanceOhm,
      powerLossW,
      utilizationPct: utilization !== null && Number.isFinite(utilization) ? utilization : null,
      maxLengthM: phasor ? phasor.maxLengthM
        : linearMaxLength !== null && Number.isFinite(linearMaxLength) ? linearMaxLength : null,
    },
  }
}

export function evaluateSection(input: CableInput, sectionMm2: number): SectionMetrics | null {
  if (validate(input).length) return null
  const current = currentFor(input)
  if (!current) return null
  const { entries, annexG } = matchingProfile(input)
  return evaluate(input, current.designCurrentA, sectionMm2, entries.find(entry => entry.sectionMm2 === sectionMm2), annexG)?.metrics ?? null
}

function fitsVoltage(section: EvaluatedSection, maxDropPct: number): boolean {
  return section.enoughVoltageData && section.metrics.voltageDropPct !== null &&
    atMost(Math.abs(section.metrics.voltageDropPct), maxDropPct)
}

const shortCircuit: CableCheck = {
  id: 'short-circuit',
  label: 'Защита при коротком замыкании',
  status: 'pending',
  detail: 'Проверка не выполнена. Нужны данные о токах КЗ, отключающей способности, времени отключения и термической стойкости.',
}

function verifyOverload(input: CableInput, designCurrentA: number, ampacityA: number | null): CableCheck {
  const check: CableCheck = {
    id: 'overload',
    label: 'Координация защиты от перегрузки',
    status: 'pending',
    detail: 'Нужны длительный ток выбранного кабеля и паспортные значения In и I₂ аппарата.',
  }
  const device = input.protection
  if (
    ampacityA === null || !device || !device.source.trim() || !isPositive(device.nominalA) ||
    !Number.isFinite(device.operatingCurrentA) || device.operatingCurrentA < device.nominalA
  ) return check

  const fits = atMost(designCurrentA, device.nominalA) && atMost(device.nominalA, ampacityA) &&
    atMost(device.operatingCurrentA, 1.45 * ampacityA)
  return {
    ...check,
    status: fits ? 'passed' : 'failed',
    detail: fits
      ? 'По введённым данным выполнены условия Ib ≤ In ≤ Iz и I₂ ≤ 1,45 × Iz.'
      : 'По введённым данным нарушено условие Ib ≤ In ≤ Iz или I₂ ≤ 1,45 × Iz.',
  }
}

function invalidResult(errors: string[]): CableResult {
  return {
    status: 'invalid',
    errors,
    warnings: [],
    checks: [shortCircuit],
    loadCurrentA: null,
    designCurrentA: null,
    thermalSection: null,
    voltageSection: null,
    estimatedVoltageSection: null,
    normativeSection: null,
    recommendedSection: null,
    profileCandidateSection: null,
    profileSource: null,
    profileConditions: null,
    minimumSource: null,
    candidateSection: null,
    metrics: null,
    breaker: null,
    limitingFactors: [],
  }
}

export function calculateCable(input: CableInput): CableResult {
  const errors = validate(input)
  if (errors.length) return invalidResult(errors)
  const currents = currentFor(input)
  if (!currents) return invalidResult(['Расчётный ток выходит за допустимый числовой диапазон.'])

  const { designCurrentA } = currents
  const profile = matchingProfile(input)
  const { reason, minimum: normativeSection, source: profileSource, conditions: profileConditions, minimumSource } = profile
  const entries = [...profile.entries].sort((a, b) => a.sectionMm2 - b.sectionMm2)
  const hasEntries = entries.length > 0
  const hasAmpacity = hasEntries && entries.every(entry => entry.ampacityA !== null)
  const evaluated = entries.flatMap(entry => {
    const section = evaluate(input, designCurrentA, entry.sectionMm2, entry, profile.annexG)
    return section ? [section] : []
  })
  const thermalSection = entries.find(entry => entry.ampacityA !== null && atMost(designCurrentA, entry.ampacityA))?.sectionMm2 ?? null
  const voltageSection = evaluated.find(section => fitsVoltage(section, input.maxDropPct))?.metrics.sectionMm2 ?? null
  const usesAnnexG = profile.annexG && (input.powerFactorKind === 'lagging' || input.powerFactor === 1)
  const fitsEstimate = ({ voltageDropPct }: SectionMetrics) => voltageDropPct !== null && atMost(Math.abs(voltageDropPct), input.maxDropPct)
  const estimatedVoltageSection = usesAnnexG
    ? evaluated.find(section => fitsEstimate(section.metrics))?.metrics.sectionMm2 ?? null : null
  const eligible = evaluated.filter(({ metrics, enoughVoltageData, noPhasorSolution }) =>
    !noPhasorSolution && metrics.ampacityA !== null && atMost(designCurrentA, metrics.ampacityA) &&
    (normativeSection === null || metrics.sectionMm2 >= normativeSection) &&
    (!enoughVoltageData || (metrics.voltageDropPct !== null && atMost(Math.abs(metrics.voltageDropPct), input.maxDropPct))))
  const withProtection = eligible.filter(section => verifyOverload(input, designCurrentA, section.metrics.ampacityA).status !== 'failed')
  const suggested = normativeSection === null ? undefined : withProtection.find(section => fitsVoltage(section, input.maxDropPct))
  const recommendedSection = suggested?.metrics.sectionMm2 ?? null
  const profileCandidate = suggested ?? (usesAnnexG
    ? withProtection.find(section => fitsEstimate(section.metrics))
    : withProtection[0])
  const profileCandidateSection = profileCandidate?.metrics.sectionMm2 ?? null
  const candidateSection = profileCandidateSection ?? input.trialSectionMm2
  const evaluatedCandidate = profileCandidate ?? evaluate(
    input, designCurrentA, candidateSection, entries.find(entry => entry.sectionMm2 === candidateSection), profile.annexG,
  )
  const metrics = evaluatedCandidate?.metrics ?? null
  const enoughVoltageData = hasEntries && evaluated.length === entries.length && evaluated.every(section => section.enoughVoltageData)
  const minimumFits = normativeSection !== null && entries.some(entry => entry.sectionMm2 >= normativeSection)
  const overloadAmpacity = profileCandidate?.metrics.ampacityA ??
    (withProtection.length === 0 ? eligible[0]?.metrics.ampacityA : null) ?? null
  const overload = verifyOverload(input, designCurrentA, overloadAmpacity)
  if (!profileCandidate && overload.status === 'pending' && input.protection) {
    overload.detail = 'Номинал не подтверждён для итогового сечения. Сначала нужен применимый кандидат.'
  }

  const activeEntry = entries.find(entry => entry.sectionMm2 === candidateSection)
  const warnings = ['Для применения в проекте нужна независимая инженерная проверка исходных данных, результатов и защиты.']
  if (profile.manual) warnings.push('Паспортные данные и нормативный минимум введены пользователем. Их применимость нужно сверить с документом.')
  if (reason) warnings.push(reason)
  if (!supportedCircuit(input)) warnings.push('Расчёт линии требует двух нагруженных проводников для DC и одной фазы или трёх для симметричной трёхфазной сети.')
  if (input.supply !== 'dc') {
    warnings.push(input.reactanceOhmKm !== null && !(usesAnnexG && activeEntry)
      ? 'Фазорная модель AC использует заданный ток и коэффициент мощности на конце линии в установившемся режиме без гармоник.'
      : 'Падение напряжения в AC оценено линейно для установившейся нагрузки без гармоник.')
    if (usesAnnexG) warnings.push('Отклонение оценено по приложению G ГОСТ Р 50571.5.52-2011. Для проверки нужны фактические параметры AC выбранного кабеля.')
    else if (input.powerFactor < 1 && input.reactanceOhmKm === null) warnings.push('Введите реактивное сопротивление жилы для оценки падения напряжения.')
    if (hasEntries && !enoughVoltageData && !usesAnnexG) warnings.push('Проверьте сопротивление переменному току и полноту данных для всех доступных сечений.')
  }
  if (metrics && !activeEntry) warnings.push('Сопротивление пробной жилы оценено по удельному сопротивлению материала. Сортамент и допустимость не подтверждены.')
  if (metrics && input.supply !== 'dc' && activeEntry?.acResistanceFactor === undefined) {
    warnings.push(usesAnnexG && activeEntry
      ? 'Потери оценены по сопротивлению постоянному току, приведённому к принятой температуре жилы.'
      : 'В оценке потерь и падения напряжения сопротивление переменному току приближено сопротивлением постоянному току.')
  }
  if (evaluatedCandidate?.noPhasorSolution) {
    warnings.push('При заданных напряжении и импедансе линия не может обеспечить расчётный ток по фазорной модели.')
  } else if (metrics && metrics.voltageDropV !== null && metrics.endVoltageV === null) {
    warnings.push('Расчётное падение сравнимо с напряжением питания. Линейная модель не даёт применимого напряжения в конце линии.')
  }
  if (metrics?.voltageDropPct !== null && metrics?.voltageDropPct !== undefined && metrics.voltageDropPct < 0) {
    warnings.push('Отрицательное падение соответствует повышению напряжения. Порог проверяется по модулю отклонения.')
  }

  const checks: CableCheck[] = [
    {
      id: 'thermal',
      label: 'Допустимый длительный ток',
      status: thermalSection !== null ? 'passed' : hasAmpacity ? 'failed' : 'pending',
      detail: thermalSection !== null ? `От ${formatNumber.format(thermalSection)} мм² по применимым данным профиля.`
        : hasAmpacity ? 'Расчётный ток превышает длительный допустимый ток всех сечений профиля.'
          : reason || 'Нет применимого длительно допустимого тока для непрерывного режима.',
    },
    {
      id: 'voltage-drop',
      label: 'Отклонение напряжения',
      status: voltageSection !== null ? 'passed' : enoughVoltageData ? 'failed' : 'pending',
      detail: voltageSection !== null ? `От ${formatNumber.format(voltageSection)} мм² среди сечений с достаточными данными.`
        : enoughVoltageData ? 'Введённые сечения не укладываются в порог отклонения.'
          : estimatedVoltageSection !== null ? `Ориентир от ${formatNumber.format(estimatedVoltageSection)} мм² по приложению G. Параметры AC требуют подтверждения.`
            : usesAnnexG ? 'Оценка по приложению G не нашла сечения в пределах порога.'
              : 'Для проверки отклонения нужны параметры кабеля и схемы.',
    },
    {
      id: 'minimum',
      label: 'Минимальное сечение',
      status: normativeSection === null ? 'pending' : minimumFits ? 'passed' : 'failed',
      detail: normativeSection === null ? 'Нужен применимый нормативный минимум с указанием источника.'
        : minimumFits ? `Минимум ${formatNumber.format(normativeSection)} мм². Источник: ${minimumSource}.`
          : 'Сечения в профиле меньше указанного нормативного минимума.',
    },
    overload,
    shortCircuit,
  ]

  const limitingFactors: string[] = []
  if (recommendedSection !== null) {
    const strictest = Math.max(thermalSection ?? 0, voltageSection ?? 0, normativeSection ?? 0)
    if (thermalSection === strictest) limitingFactors.push('Нагрев')
    if (voltageSection === strictest) limitingFactors.push('Отклонение напряжения')
    if (normativeSection === strictest) limitingFactors.push('Нормативный минимум')
    if (recommendedSection > strictest) limitingFactors.push(overload.status === 'passed'
      ? 'Доступные сечения и координация защиты' : 'Доступные сечения и одновременное выполнение проверок')
  }
  const breaker = profileCandidate && overload.status === 'passed' && input.protection
    ? { nominalA: input.protection.nominalA, detail: overload.detail }
    : null

  return {
    status: recommendedSection !== null ? 'preliminary'
      : hasAmpacity && (thermalSection === null || (supportedCircuit(input) && withProtection.length === 0)) ? 'no-fit' : 'partial',
    errors,
    warnings,
    checks,
    ...currents,
    thermalSection,
    voltageSection,
    estimatedVoltageSection,
    normativeSection,
    recommendedSection,
    profileCandidateSection,
    profileSource,
    profileConditions,
    minimumSource,
    candidateSection,
    metrics,
    breaker,
    limitingFactors,
  }
}
