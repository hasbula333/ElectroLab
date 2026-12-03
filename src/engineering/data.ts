import type { CableInput, InstallationMethod, Material } from './types'

export const STANDARD_SECTIONS = [
  0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16, 25, 35,
  50, 70, 95, 120, 150, 185, 240, 300, 400, 500, 630,
] as const

export const INSTALLATION_METHODS: readonly { value: InstallationMethod; label: string }[] = [
  { value: 'open', label: 'Открытая прокладка' },
  { value: 'air', label: 'В воздухе' },
  { value: 'pipe', label: 'В трубе' },
  { value: 'conduit', label: 'В гофре' },
  { value: 'duct', label: 'В кабель-канале' },
  { value: 'wall', label: 'В стене' },
  { value: 'plaster', label: 'Под штукатуркой' },
  { value: 'insulation', label: 'В теплоизоляции' },
  { value: 'ground', label: 'В земле' },
  { value: 'tray', label: 'На кабельном лотке' },
]

export const SUPPORTED_NOMINALS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125] as const

// Bulk-material estimates for explicit trial sections.
// They must not substitute for the resistance specified for a cable product.
export const MATERIAL_ESTIMATES: Record<Material, { resistivityOhmMm2M: number; alphaPerC: number }> = {
  copper: { resistivityOhmMm2M: 0.01724, alphaPerC: 0.00393 },
  aluminium: { resistivityOhmMm2M: 0.02826, alphaPerC: 0.00403 },
}

export const DEFAULT_CABLE_INPUT: Readonly<CableInput> = {
  supply: 'ac1',
  voltageV: 230,
  loadMode: 'power',
  power: 3.5,
  powerUnit: 'kW',
  currentA: 16,
  powerKind: 'input',
  lengthM: 25,
  material: 'copper',
  cores: 3,
  loadedCores: 2,
  cableType: 'ВВГнг-LS',
  insulation: 'pvc',
  maxConductorTempC: 70,
  conductorTempC: 70,
  ambientTempC: 30,
  powerFactor: 1,
  efficiency: 1,
  simultaneity: 1,
  maxDropPct: 3,
  reserveFactor: 1,
  groupCount: 1,
  installation: 'open',
  reactanceOhmKm: null,
  powerFactorKind: 'lagging',
  soilResistivity: null,
  burialDepthM: null,
  circuitUse: 'fixed-power',
  earthing: 'unknown',
  trialSectionMm2: 2.5,
  verifiedProfile: null,
  protection: null,
}
