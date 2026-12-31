import type { Report } from '../reports'
import { format } from '../ui'
import { decimal, groupCable, phaseLabels, phaseLoads, projectGroups, projectKindLabels, type Project } from './model'

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' })
const materials = { copper: 'медь', aluminium: 'алюминий' }
const insulations = { pvc: 'ПВХ', xlpe: 'СПЭ', rubber: 'резина', other: 'другая изоляция' }
export const projectReviewNote = 'Данные предварительные. Для монтажа требуется независимая инженерная проверка, включая защиту от короткого замыкания и автоматическое отключение питания.'
export const boardNote = 'Схема показывает состав линий и распределение по фазам. Размеры берутся из паспортов устройств, введённых пользователем. Для утверждения щита отдельно проверяются ввод, заземление, УЗО, отключающая способность, соединения и монтажные зазоры.'

function moduleCount(value: string | undefined, min: number) {
  const count = decimal(value ?? '')
  return count !== null && Number.isSafeInteger(count) && count >= min ? count : null
}

function groupData(project: Project, { group, path, load }: ReturnType<typeof projectGroups>[number]) {
  const input = group.cableSettings?.input
  const calculation = groupCable(group, project, load)
  const rawLength = decimal(group.lengthM)
  const lengthM = rawLength !== null && rawLength > 0 ? rawLength : null
  const section = calculation?.recommendedSection ?? null
  const breakerA = calculation?.breaker?.nominalA ?? null
  const cable = input && section !== null
    ? `${input.cableType.trim()} ${input.cores} × ${format(section)} мм², ${materials[input.material]}, ${insulations[input.insulation]}`
    : null
  const cablePrice = decimal(group.cablePrice)
  const breakerPrice = decimal(group.breakerPrice)
  const cableCost = lengthM !== null && cable && cablePrice !== null && cablePrice >= 0 ? lengthM * cablePrice : null
  const breakerCost = breakerA !== null && breakerPrice !== null && breakerPrice >= 0 ? breakerPrice : null
  const apparentVA = load?.apparentVA ?? null
  const voltage = decimal(group.phase === 'three' ? project.voltage3V : project.voltage1V)
  const currentA = group.phase !== 'unassigned' && apparentVA !== null && voltage !== null && voltage > 0
    ? apparentVA / voltage / (group.phase === 'three' ? Math.sqrt(3) : 1)
    : null
  return {
    id: group.id,
    path,
    phase: group.phase,
    phaseLabel: phaseLabels[group.phase],
    currentA: Number.isFinite(currentA) ? currentA : null,
    demandW: load?.powerW ?? null,
    lengthM,
    cable,
    breakerA,
    cableCost: Number.isFinite(cableCost) ? cableCost : null,
    breakerCost,
    dinModules: moduleCount(group.dinModules, 1),
    diagnostics: calculation?.errors.length ? calculation.errors : calculation?.warnings ?? [],
  }
}

export function projectData(project: Project) {
  const groups = projectGroups(project)
  const rows = groups.map((group) => groupData(project, group))
  const balance = phaseLoads(groups)
  const cableTotals = new Map<string, number>()
  const breakers = new Map<number, number>()
  let totalCost = 0
  let pricedItems = 0
  let suppliedLengthM = 0
  let missingLengths = 0
  for (const { lengthM, cable, breakerA, cableCost, breakerCost } of rows) {
    if (lengthM === null) {
      missingLengths += 1
    } else {
      suppliedLengthM += lengthM
      if (cable) cableTotals.set(cable, (cableTotals.get(cable) ?? 0) + lengthM)
    }
    if (breakerA !== null) breakers.set(breakerA, (breakers.get(breakerA) ?? 0) + 1)
    for (const cost of [cableCost, breakerCost]) {
      if (cost === null) continue
      pricedItems += 1
      totalCost += cost
    }
  }
  return {
    rows,
    balance,
    cableTotals: [...cableTotals],
    breakers: [...breakers].sort(([a], [b]) => a - b),
    demandW: rows.reduce((total, { demandW }) => total + (demandW ?? 0), 0),
    incompleteLoads: rows.filter(({ demandW }) => demandW === null).length,
    suppliedLengthM,
    missingLengths,
    totalCost: pricedItems > 0 ? totalCost : null,
    unpricedItems: 2 * rows.length - pricedItems,
  }
}

export type ProjectData = ReturnType<typeof projectData>
export type ProjectLine = ProjectData['rows'][number]
type BoardItem = { id: string; label: string; modules: number }
type OccupiedSlots = BoardItem & { rail: number; first: number; last: number }

export function boardLayout(project: Project, lines: ProjectLine[]) {
  const rails = moduleCount(project.board?.rails, 1)
  const modulesPerRail = moduleCount(project.board?.modulesPerRail, 1)
  const inletModules = moduleCount(project.board?.inletModules, 0)
  const slots = rails !== null && modulesPerRail !== null ? rails * modulesPerRail : null
  const capacity = Number.isSafeInteger(slots) ? slots : null
  const entries = lines.flatMap(({ id, path, dinModules }) =>
    dinModules === null ? [] : [{ id, label: path, modules: dinModules }])
  const items = inletModules ? [{ id: 'inlet', label: 'Ввод и общие аппараты', modules: inletModules }, ...entries] : entries
  const placements: OccupiedSlots[] = []
  const unplaced: BoardItem[] = []
  const configured = capacity !== null && inletModules !== null && entries.length === lines.length

  if (configured && rails !== null && modulesPerRail !== null) {
    const used: number[] = []
    for (const item of items) {
      let railIndex = used.findIndex((length) => item.modules <= modulesPerRail - length)
      if (railIndex < 0 && used.length < rails && item.modules <= modulesPerRail) {
        railIndex = used.length
        used.push(0)
      }
      const occupied = used[railIndex]
      if (occupied === undefined) {
        unplaced.push(item)
        continue
      }
      const last = occupied + item.modules
      placements.push({ ...item, rail: railIndex + 1, first: occupied + 1, last })
      used[railIndex] = last
    }
  }
  return {
    configured,
    placements,
    unplaced,
    missingWidths: lines.length - entries.length,
    capacity,
    occupied: placements.reduce((sum, item) => sum + item.modules, 0),
  }
}

export function boardPosition(item: OccupiedSlots) {
  const slots = item.first === item.last ? `место ${item.first}` : `места ${item.first}–${item.last}`
  return `рейка ${item.rail}, ${slots}`
}

export function exportProjectReport(project: Project, data: ProjectData): Report {
  const { rows, balance, cableTotals, breakers, totalCost, unpricedItems } = data
  const layout = boardLayout(project, rows)
  return {
    title: `Мой объект — ${project.name.trim() || 'Без названия'}`,
    groups: [
      {
        title: 'Нагрузка и исходные данные',
        rows: [
          { label: 'Тип объекта', value: projectKindLabels[project.kind ?? 'other'] },
          { label: 'Фазное напряжение', value: format(decimal(project.voltage1V), 'В') },
          { label: 'Линейное напряжение', value: format(decimal(project.voltage3V), 'В') },
          { label: 'Активная нагрузка заполненных групп', value: data.incompleteLoads < rows.length ? format(data.demandW, 'Вт') : '—' },
          ...(['L1', 'L2', 'L3'] as const).map((phase) => ({ label: `${phase} · сумма полных мощностей`, value: format(balance.apparentVA[phase], 'ВА') })),
          { label: 'Группы без фазы или полной мощности', value: balance.incomplete },
        ],
      },
      ...rows.map((line) => ({
        title: line.path,
        rows: [
          { label: 'Фаза', value: line.phaseLabel },
          { label: 'Ток нагрузки', value: format(line.currentA, 'А') },
          { label: 'Трасса', value: format(line.lengthM, 'м') },
          { label: 'Кабель', value: line.cable ?? 'Требуются данные' },
          { label: 'Автомат', value: line.breakerA === null ? 'Требуются данные' : format(line.breakerA, 'А') },
          { label: 'Кабель · стоимость', value: line.cableCost === null ? '—' : money.format(line.cableCost) },
          { label: 'Автомат · стоимость', value: line.breakerCost === null ? '—' : money.format(line.breakerCost) },
          ...line.diagnostics.map((diagnostic) => ({ label: 'Проверка', value: diagnostic })),
        ],
      })),
      {
        title: 'Спецификация и смета',
        rows: [
          ...cableTotals.map(([label, length]) => ({ label, value: format(length, 'м') })),
          ...breakers.map(([ratingA, count]) => ({ label: `Автомат ${format(ratingA, 'А')}`, value: `${count} шт.` })),
          { label: 'Позиций без подбора или цены', value: unpricedItems },
          { label: unpricedItems ? 'Частичная смета' : 'Предварительная смета', value: totalCost === null ? '—' : money.format(totalCost) },
        ],
      },
      {
        title: 'Предварительная компоновка щита',
        rows: [
          { label: 'Вместимость', value: format(layout.capacity, 'мод.') },
          ...layout.placements.map((item) => ({ label: item.label, value: boardPosition(item) })),
          ...layout.unplaced.map((item) => ({ label: item.label, value: 'Не помещается при текущей компоновке' })),
          ...(!layout.configured ? [{ label: 'Размещение', value: 'Требуется вместимость и ширина всех аппаратов' }] : []),
        ],
      },
    ],
    notes: [boardNote, projectReviewNote],
  }
}
