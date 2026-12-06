export type Supply = 'dc' | 'ac1' | 'ac3'
export type Material = 'copper' | 'aluminium'
export type InstallationMethod =
  'open' | 'air' | 'pipe' | 'conduit' | 'duct' | 'wall' | 'plaster' | 'insulation' | 'ground' | 'tray'

export interface CableProfileEntry {
  sectionMm2: number
  ampacityA: number
  resistance20OhmKm: number
  acResistanceFactor?: number
}

export interface CableProfile {
  source: string
  conditions: string
  contextKey: string
  minimumSectionMm2: number
  entries: CableProfileEntry[]
}

export interface ProtectionInput {
  nominalA: number
  operatingCurrentA: number
  source: string
}

export interface CableInput {
  catalogueId?: string
  catalogueConditionsConfirmed?: boolean
  residentialCircuit?: 'general' | 'lighting' | 'socket' | 'cooker'
  automaticConditionsConfirmed?: boolean
  automaticPurpose?: 'general' | 'lighting' | 'socket' | 'cooker' | 'appliance' | 'motor' | 'industrial'
  supply: Supply
  voltageV: number
  loadMode: 'power' | 'current'
  power: number
  powerUnit: 'W' | 'kW' | 'VA' | 'kVA'
  currentA: number
  powerKind: 'input' | 'output'
  lengthM: number
  material: Material
  cores: number
  loadedCores: number
  cableType: string
  insulation: 'pvc' | 'xlpe' | 'rubber' | 'other'
  maxConductorTempC: number
  conductorTempC: number
  ambientTempC: number
  powerFactor: number
  efficiency: number
  simultaneity: number
  maxDropPct: number
  reserveFactor: number
  groupCount: number
  installation: InstallationMethod
  reactanceOhmKm: number | null
  powerFactorKind: 'lagging' | 'leading'
  soilResistivity: number | null
  burialDepthM: number | null
  circuitUse: 'fixed-power' | 'lighting' | 'other'
  earthing: 'TN' | 'TT' | 'IT' | 'unknown'
  trialSectionMm2: number
  verifiedProfile: CableProfile | null
  protection: ProtectionInput | null
}

export interface SectionMetrics {
  sectionMm2: number
  ampacityA: number | null
  voltageDropV: number | null
  voltageDropPct: number | null
  endVoltageV: number | null
  conductorResistanceOhm: number
  powerLossW: number
  utilizationPct: number | null
  maxLengthM: number | null
}

export interface CableCheck {
  id: 'thermal' | 'voltage-drop' | 'minimum' | 'overload' | 'short-circuit'
  label: string
  status: 'passed' | 'failed' | 'pending'
  detail: string
}

export interface CableResult {
  status: 'invalid' | 'partial' | 'no-fit' | 'preliminary'
  errors: string[]
  warnings: string[]
  checks: CableCheck[]
  loadCurrentA: number | null
  designCurrentA: number | null
  thermalSection: number | null
  voltageSection: number | null
  estimatedVoltageSection: number | null
  normativeSection: number | null
  recommendedSection: number | null
  profileCandidateSection: number | null
  profileSource: string | null
  profileConditions: string | null
  minimumSource: string | null
  candidateSection: number | null
  metrics: SectionMetrics | null
  breaker: { nominalA: number; detail: string } | null
  limitingFactors: string[]
}
