import { calculateCable, type CableInput } from '../engineering'

export type Phase = 'L1' | 'L2' | 'L3' | 'three' | 'unassigned'
export type ProjectKind = 'apartment' | 'house' | 'garage' | 'workshop' | 'industrial' | 'other'

export const projectKindLabels: Record<ProjectKind, string> = {
  apartment: 'Квартира',
  house: 'Частный дом',
  garage: 'Гараж',
  workshop: 'Мастерская',
  industrial: 'Производственное помещение',
  other: 'Другой объект',
}

export const phaseLabels: Record<Phase, string> = {
  L1: 'L1',
  L2: 'L2',
  L3: 'L3',
  three: 'L1–L3',
  unassigned: 'Фаза не указана',
}

export interface Device {
  id: string
  name: string
  powerW: string
  count: string
}

export interface Group {
  id: string
  name: string
  phase: Phase
  lengthM: string
  powerFactor: string
  diversity: string
  devices: Device[]
  cableSettings: { id: string; label: string; input: CableInput } | null
  cablePrice: string
  breakerPrice: string
  dinModules?: string
}

export interface Room {
  id: string
  name: string
  groups: Group[]
}

export interface Floor {
  id: string
  name: string
  rooms: Room[]
}

export interface Project {
  id: string
  name: string
  updatedAt: string
  voltage1V: string
  voltage3V: string
  floors: Floor[]
  kind?: ProjectKind
  board?: {
    rails: string
    modulesPerRail: string
    inletModules: string
  }
}

function id(): string {
  return crypto.randomUUID()
}

export function newProject(kind: ProjectKind = 'other'): Project {
  return {
    id: id(),
    name: 'Новый объект',
    updatedAt: new Date().toISOString(),
    voltage1V: '230',
    voltage3V: '400',
    floors: [],
    kind,
  }
}

export const newFloor = (): Floor => ({ id: id(), name: 'Новый этаж', rooms: [] })
export const newRoom = (): Room => ({ id: id(), name: 'Новое помещение', groups: [] })

export function newGroup(): Group {
  return {
    id: id(),
    name: 'Новая группа',
    phase: 'L1',
    lengthM: '',
    powerFactor: '',
    diversity: '1',
    devices: [],
    cableSettings: null,
    cablePrice: '',
    breakerPrice: '',
  }
}

export const newDevice = (): Device => ({ id: id(), name: 'Новый потребитель', powerW: '', count: '1' })

export function decimal(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return null
  const number = Number(normalized)
  return Number.isFinite(number) ? number : null
}

export function groupLoad(group: Group) {
  let installedW = 0
  for (const device of group.devices) {
    const powerW = decimal(device.powerW)
    const count = decimal(device.count)
    if (powerW === null || powerW < 0 || count === null || !Number.isSafeInteger(count) || count < 1) {
      return null
    }
    installedW += powerW * count
  }
  const diversity = decimal(group.diversity)
  if (group.devices.length === 0 || !Number.isFinite(installedW) || diversity === null || diversity <= 0 || diversity > 1) {
    return null
  }
  const powerW = installedW * diversity
  const factor = decimal(group.powerFactor)
  const apparentVA = factor !== null && factor > 0 && factor <= 1 ? powerW / factor : null
  return { installedW, powerW, apparentVA: Number.isFinite(apparentVA) ? apparentVA : null }
}

export function groupCable(group: Group, project: Project, load: ReturnType<typeof groupLoad>) {
  const lengthM = decimal(group.lengthM)
  const voltageV = decimal(group.phase === 'three' ? project.voltage3V : project.voltage1V)
  const factor = decimal(group.powerFactor)
  if (group.phase === 'unassigned' || !load || load.apparentVA === null || factor === null || lengthM === null || lengthM <= 0
    || voltageV === null || voltageV <= 0 || !group.cableSettings) return null

  return calculateCable({
    ...group.cableSettings.input,
    supply: group.phase === 'three' ? 'ac3' : 'ac1',
    voltageV,
    lengthM,
    power: load.powerW,
    powerUnit: 'W',
    loadMode: 'power',
    powerKind: 'input',
    powerFactor: factor,
    simultaneity: 1,
  })
}

export function projectGroups(project: Project) {
  return project.floors.flatMap((floor) => floor.rooms.flatMap((room) => room.groups.map((group) => ({
    path: `${floor.name} / ${room.name} / ${group.name}`,
    group,
    load: groupLoad(group),
  }))))
}

export function phaseLoads(groups: ReturnType<typeof projectGroups>) {
  const apparentVA = { L1: 0, L2: 0, L3: 0 }
  let incomplete = 0
  for (const { group, load } of groups) {
    if (group.phase === 'unassigned' || load?.apparentVA === null || !load) {
      incomplete++
      continue
    }
    if (group.phase === 'three') {
      for (const phase of ['L1', 'L2', 'L3'] as const) apparentVA[phase] += load.apparentVA / 3
    } else {
      apparentVA[group.phase] += load.apparentVA
    }
  }
  const values = Object.values(apparentVA)
  const average = values.reduce((total, value) => total + value, 0) / 3
  const spreadPercent = !incomplete && average > 0
    ? 100 * (Math.max(...values) - Math.min(...values)) / average
    : null
  return { apparentVA, spreadPercent, incomplete }
}
