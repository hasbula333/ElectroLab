import { calculateCable, DEFAULT_CABLE_INPUT } from '../engineering'
import { applyCatalogueCable, findCatalogueCable } from '../engineering/catalogue'
import type { InstallationMethod, Material } from '../engineering'

export const ledVoltages = [5, 12, 24, 48] as const
export type LedVoltage = typeof ledVoltages[number]

export interface LedFeed {
  distanceM: number | null
  material: Material
  installation: InstallationMethod
  confirmed: boolean
  dropLimitPct: number | null
}

export interface LedBranch {
  lengthM: number | null
  wattsPerMetre: number | null
  feed: LedFeed
}

export interface LedMains {
  efficiencyPct: number | null
  powerFactor: number | null
  sinusoidalLagging: boolean
  feed: LedFeed
}

export const ledLoadPower = (lengthM: number, wattsPerMetre: number) => lengthM * wattsPerMetre

function positive(value: number | null): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function feedCable(feed: LedFeed, currentA: number, voltageV: number, acPowerFactor?: number) {
  const id = acPowerFactor === undefined ? 'kkz-vvg-p-dc' : 'kkz-vvg-p-lsltx-ac1'
  const catalogue = findCatalogueCable(id)
  const base = applyCatalogueCable({ ...DEFAULT_CABLE_INPUT }, id)
  const calculation = calculateCable({
    ...base, loadMode: 'current', currentA, voltageV,
    powerFactor: acPowerFactor ?? 1, catalogueConditionsConfirmed: feed.confirmed,
    material: feed.material, installation: feed.installation,
    lengthM: feed.distanceM ?? NaN, maxDropPct: feed.dropLimitPct ?? NaN,
  })
  const applicable = Boolean(catalogue && calculation.profileSource === catalogue.source)
  const section = applicable
    ? acPowerFactor === undefined ? calculation.recommendedSection : calculation.profileCandidateSection
    : null
  const reason = !positive(feed.distanceM) || !positive(feed.dropLimitPct) || feed.dropLimitPct >= 100
    ? 'Укажите длину провода больше нуля и предел падения от 0 до 100%.'
    : feed.material !== 'copper' || feed.installation !== 'open'
      ? 'Для этого материала или способа прокладки нет проверенного профиля. Нужны данные выбранного кабеля и допустимый ток для этой трассы.'
      : !feed.confirmed
        ? 'Подтвердите исполнение кабеля и условия открытой прокладки.'
        : section === null
          ? 'В доступном сортаменте нет подходящего сечения по току и падению напряжения. Сверьте нагрузку, расстояние и предел падения.'
          : null
  return {
    section, reason, metrics: section === null ? null : calculation.metrics,
    source: applicable ? calculation.profileSource : null, url: catalogue?.url,
    conditions: applicable ? calculation.profileConditions : null, minimumSource: applicable ? calculation.minimumSource : null,
  }
}

export function calculateLedBranch(voltage: LedVoltage, branch: LedBranch) {
  if (!ledVoltages.includes(voltage) || !positive(branch.lengthM) || !positive(branch.wattsPerMetre)) return null
  const powerW = ledLoadPower(branch.lengthM, branch.wattsPerMetre)
  const currentA = powerW / voltage
  if (!positive(powerW) || !positive(currentA)) return null
  return { powerW, currentA, cable: feedCable(branch.feed, currentA, voltage) }
}

export function calculateLedSupply(voltage: LedVoltage, branches: readonly LedBranch[], reservePct: number | null) {
  const segments = branches.map(branch => calculateLedBranch(voltage, branch))
  const completeLoads = segments.length > 0 && segments.every(segment => segment !== null)
  const total = segments.reduce((sum, segment) => sum + (segment?.powerW ?? 0), 0)
  const losses = segments.reduce((sum, segment) => sum + (segment?.cable.metrics?.powerLossW ?? 0), 0)
  const budget = (total + losses) * (1 + (reservePct ?? NaN) / 100)
  return {
    segments,
    powerW: completeLoads && positive(total) ? total : null,
    requiredW: completeLoads && reservePct !== null && reservePct >= 0 && positive(budget) ? budget : null,
    lossesComplete: completeLoads && segments.every(segment => segment?.cable.metrics != null),
  }
}

export function calculateLedMains(requiredW: number | null, mains: LedMains, lossesComplete: boolean) {
  if (!positive(requiredW) || !positive(mains.efficiencyPct) || mains.efficiencyPct > 100 ||
      !positive(mains.powerFactor) || mains.powerFactor > 1) return null
  const activeW = requiredW / (mains.efficiencyPct / 100)
  const currentA = activeW / (230 * mains.powerFactor)
  if (!positive(activeW) || !positive(currentA)) return null
  return {
    activeW, currentA,
    cable: lossesComplete && mains.sinusoidalLagging ? feedCable(mains.feed, currentA, 230, mains.powerFactor) : null,
  }
}
