import { calculateCable, DEFAULT_CABLE_INPUT, type InstallationMethod, type ProtectionInput } from '../engineering'
import { applyCatalogueCable, findCatalogueCable } from '../engineering/catalogue'

function applianceCable(installation: InstallationMethod) {
  if (installation === 'open') return 'kkz-vvg-p-lsltx-ac1'
  if (installation === 'pipe') return 'kkz-vvg-p-lsltx-ac1-b2'
  return null
}

export const householdAppliances = [
  'Электроплита', 'Духовой шкаф', 'Бойлер', 'Стиральная машина', 'Холодильник',
  'Кондиционер', 'Электрическое отопление', 'Тёплый пол', 'Насос', 'Электрический котёл',
] as const

export interface HouseholdLoad {
  name: string
  mode: 'current' | 'power'
  value: number | null
  count: number | null
}

export interface HouseholdLine {
  loads: readonly HouseholdLoad[]
  powerFactor: number | null
  distanceM: number | null
  installation: InstallationMethod
  confirmed: boolean
  cooker: boolean
  protection: ProtectionInput | null
}

export function householdLine(input: HouseholdLine) {
  const valid = (value: number | null): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0
  const pf = input.powerFactor
  const hasPowerFactor = valid(pf) && pf <= 1
  const countsKnown = input.loads.length > 0 && input.loads.every(load => valid(load.count) && Number.isSafeInteger(load.count))
  const allLoadsKnown = countsKnown && input.loads.every(load => valid(load.value) && (load.mode === 'current' || hasPowerFactor))
  const current = allLoadsKnown ? input.loads.reduce((sum, load) =>
    sum + load.count! * (load.mode === 'current' ? load.value! : load.value! / (230 * pf!)), 0) : null

  if (!valid(current)) return {
    current: null, cable: null, message: 'Укажите ток или входную мощность каждого прибора и количество. Для мощности также нужен коэффициент мощности.',
  }
  if (!valid(input.distanceM)) return { current, cable: null, message: 'Укажите длину кабеля от щита до нагрузки.' }
  const catalogueId = applianceCable(input.installation)
  if (!catalogueId) return {
    current, cable: null, message: 'Для этой прокладки нет проверенного профиля сценария. Нужны данные выбранного кабеля и допустимый ток для трассы.',
  }
  if (!hasPowerFactor || !input.confirmed) return {
    current, cable: null, message: 'Уточните коэффициент мощности и подтвердите условия профиля.',
  }
  const base = applyCatalogueCable({ ...DEFAULT_CABLE_INPUT }, catalogueId)
  const cable = calculateCable({
    ...base, voltageV: 230, loadMode: 'current', currentA: current, powerFactor: pf, lengthM: input.distanceM,
    installation: input.installation, catalogueConditionsConfirmed: true, protection: input.protection,
    residentialCircuit: input.cooker ? 'cooker' : 'general',
  })
  return {
    current, cable, sourceUrl: findCatalogueCable(catalogueId)?.url,
    message: cable.profileCandidateSection === null ? 'Проверьте длину, нагрузку и параметры защиты. В профиле нет подходящего сечения.' : '',
  }
}
