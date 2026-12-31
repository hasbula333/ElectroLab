import { describe, expect, it } from 'vitest'
import { cableProfileContextKey, DEFAULT_CABLE_INPUT, type CableInput } from '../engineering'
import { asCsv } from '../reports'
import { newDevice, newFloor, newGroup, newProject, newRoom, type Group, type ProjectKind } from './model'
import { boardLayout, exportProjectReport, projectData } from './report'
import { createTemplateProject } from './templates'

function projectWith(groups: Group[]) {
  return { ...newProject(), floors: [{ ...newFloor(), rooms: [{ ...newRoom(), groups }] }] }
}

function exampleGroup(cores: number, lengthM: string, cablePrice: string, breakerPrice: string): Group {
  const input: CableInput = {
    ...DEFAULT_CABLE_INPUT,
    cores,
    protection: { nominalA: 10, operatingCurrentA: 14.5, source: 'Контрольный пример' },
  }
  input.verifiedProfile = {
    source: 'Синтетический ряд',
    conditions: 'Контрольная прокладка',
    contextKey: cableProfileContextKey(input),
    minimumSectionMm2: 1.5,
    entries: [{ sectionMm2: 2.5, ampacityA: 25, resistance20OhmKm: 7.41, acResistanceFactor: 1 }],
  }
  return {
    ...newGroup(),
    powerFactor: '1',
    devices: [{ ...newDevice(), powerW: '1150' }],
    lengthM,
    cablePrice,
    breakerPrice,
    cableSettings: { id: 'test', label: 'Пример', input },
  }
}

describe('шаблоны и предварительная спецификация объекта', () => {
  it.each<ProjectKind>(['apartment', 'house', 'garage', 'workshop', 'industrial'])(
    'создаёт шаблон %s с пустыми инженерными параметрами',
    (kind) => {
      const project = createTemplateProject(kind)
      const report = projectData(project)
      expect(project.voltage1V).toBe('')
      expect(project.voltage3V).toBe('')
      expect(project.kind).toBe(kind)
      expect(report.rows.length).toBeGreaterThan(0)
      expect(report.rows.every((line) => line.phase === 'unassigned'
        && line.currentA === null && line.cable === null && line.breakerA === null)).toBe(true)
      expect(report.balance.incomplete).toBe(report.rows.length)
      expect(report.totalCost).toBeNull()
    },
  )

  it('объединяет только одинаковые кабели и оставляет неизвестную стоимость открытой', () => {
    const project = projectWith([
      exampleGroup(3, '10', '35', '100'),
      exampleGroup(3, '20', '35', ''),
      exampleGroup(4, '15', '0', '200'),
      { ...exampleGroup(4, '12', '35', '100'), phase: 'unassigned' },
    ])
    const data = projectData(project)
    expect(data.cableTotals).toEqual([
      [`${DEFAULT_CABLE_INPUT.cableType} 3 × 2,5 мм², медь, ПВХ`, 30],
      [`${DEFAULT_CABLE_INPUT.cableType} 4 × 2,5 мм², медь, ПВХ`, 15],
    ])
    expect(data.breakers).toEqual([[10, 3]])
    expect(data.suppliedLengthM).toBe(57)
    expect(data.totalCost).toBe(1350)
    expect(data.unpricedItems).toBe(3)
    expect(data.rows[2]?.cableCost).toBe(0)
    expect(data.rows[3]?.cable).toBeNull()
  })

  it('читает сохранённый проект без полей 0.1.1', () => {
    const legacy = projectWith([exampleGroup(3, '10', '35', '100')])
    delete legacy.kind
    const data = projectData(legacy)
    expect(data.rows[0]?.currentA).toBeCloseTo(5)
    expect(boardLayout(legacy, data.rows).configured).toBe(false)
    expect(asCsv(exportProjectReport(legacy, data))).toContain('Другой объект')
  })

  it('размещает ширину аппарата целиком на одной рейке и экспортирует позиции', () => {
    const project = {
      ...projectWith([
        { ...newGroup(), name: 'Розетки', dinModules: '4' },
        { ...newGroup(), name: 'Свет', dinModules: '3' },
        { ...newGroup(), name: 'Резервная группа', dinModules: '4' },
      ]),
      board: { rails: '2', modulesPerRail: '6', inletModules: '3' },
    }
    const data = projectData(project)
    const layout = boardLayout(project, data.rows)
    expect(layout.configured).toBe(true)
    expect(layout.occupied).toBe(10)
    expect(layout.placements.map(({ rail, first, last }) => [rail, first, last])).toEqual([[1, 1, 3], [2, 1, 4], [1, 4, 6]])
    expect(layout.unplaced.map(({ modules }) => modules)).toEqual([4])
    const csv = asCsv(exportProjectReport(project, data))
    expect(csv).toContain('рейка 2, места 1–4')
    expect(csv).toContain('Не помещается при текущей компоновке')
    expect(csv).toContain('Для монтажа требуется независимая инженерная проверка')
  })
})
