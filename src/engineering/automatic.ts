import { NORMATIVE_CABLES } from './catalogue'
import type { CableInput } from './types'

export const AUTOMATIC_INSTALLATIONS = {
  open: 'Открыто на стене (C)',
  pipe: 'В отдельной трубе на стене (B2)',
  insulation: 'В трубе внутри теплоизолированной стены (A2)',
} as const

export function prepareAutomaticCable(draft: CableInput) {
  const purpose = draft.automaticPurpose ?? 'general'
  const residential = purpose === 'lighting' || purpose === 'socket' || purpose === 'cooker'
  const input: CableInput = {
    ...draft, catalogueId: '', catalogueConditionsConfirmed: false, verifiedProfile: null, protection: null,
    cores: draft.supply === 'ac3' ? 5 : 3, loadedCores: draft.supply === 'ac3' ? 3 : 2,
    insulation: 'pvc', conductorTempC: 70, maxConductorTempC: 70, reactanceOhmKm: null,
    reserveFactor: 1, simultaneity: 1, powerKind: 'input', efficiency: 1,
    powerFactorKind: 'lagging', earthing: 'unknown',
    circuitUse: purpose === 'lighting' ? 'lighting' : 'fixed-power',
    residentialCircuit: residential ? purpose : 'general',
  }

  const profile = NORMATIVE_CABLES.find(cable => cable.supply === input.supply && cable.material === input.material &&
    cable.installation === input.installation)

  let issue = ''
  if (residential && (input.supply !== 'ac1' || ![220, 230].includes(input.voltageV))) {
    issue = 'Сценарий жилого здания рассчитан на однофазную линию 220 или 230 В. Уточните тип сети или назначение.'
  } else if (input.material === 'aluminium' && purpose !== 'industrial') {
    issue = 'Автоподбор для алюминия доступен для трёхфазной стационарной линии вне жилого здания. Уточните назначение, материал и пригодность оконцевателей.'
  } else if (purpose === 'motor' && input.supply === 'dc') {
    issue = 'Для двигателя постоянного тока уточните рабочий и пусковой режимы в профессиональном режиме.'
  } else if (!profile || ![12, 24, 48, 220, 230, 380, 400].includes(input.voltageV) ||
    input.voltageV > profile.maxVoltageV || (input.supply === 'ac3' && input.voltageV < 380) ||
    (input.supply === 'ac1' && input.voltageV < 220)) {
    issue = 'Для этого напряжения, материала или способа прокладки нет проверенного профиля. Уточните, как закреплён кабель и есть ли труба, теплоизоляция или грунт.'
  } else if (!profile.ambientFactors?.[input.ambientTempC]) {
    issue = 'Уточните максимальную температуру воздуха. Для указанной температуры нет проверенного коэффициента.'
  } else if (profile.groupFactors ? !profile.groupFactors[input.groupCount] : input.groupCount !== 1) {
    issue = 'Уточните количество и расположение кабелей. Для такой группы нет проверенного коэффициента.'
  } else if (!draft.automaticConditionsConfirmed) {
    issue = 'Сверьте условия прокладки и допущения по нагрузке под полями ввода.'
  }
  if (!profile || issue) return { input, profile, issue }
  return {
    input: { ...input, catalogueId: profile.id, catalogueConditionsConfirmed: true, cableType: profile.name, cores: profile.cores },
    profile, issue,
  }
}
