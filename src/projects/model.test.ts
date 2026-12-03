import { describe, expect, it } from 'vitest'
import { DEFAULT_CABLE_INPUT } from '../engineering'
import { decimal, groupCable, groupLoad, newDevice, newFloor, newGroup, newProject, newRoom, phaseLoads, projectGroups } from './model'
import type { Phase } from './model'

function loadedGroup(phase: Phase, powerW: string, powerFactor: string) {
  return { ...newGroup(), phase, powerFactor, devices: [{ ...newDevice(), powerW }] }
}

describe('нагрузки объекта', () => {
  it('различает десятичную запятую, пустое значение и ноль', () => {
    expect(decimal(' 1,25 ')).toBe(1.25)
    expect(decimal('')).toBeNull()
    expect(decimal('0')).toBe(0)
    expect(decimal('12 Вт')).toBeNull()
  })

  it('сначала учитывает количество и одновременность, затем коэффициент мощности', () => {
    const group = {
      ...newGroup(),
      powerFactor: '0,8',
      diversity: '0,6',
      devices: [{ ...newDevice(), powerW: '200', count: '2' }, { ...newDevice(), powerW: '600' }],
    }

    expect(groupLoad(group)).toEqual({ installedW: 1000, powerW: 600, apparentVA: 750 })
  })

  it('пропускает неизвестный cos φ в расчёте полной мощности', () => {
    expect(groupLoad(loadedGroup('L1', '1200', ''))).toEqual({ installedW: 1200, powerW: 1200, apparentVA: null })
    expect(groupLoad(loadedGroup('L1', ' -10 ', '1'))).toBeNull()
    expect(groupLoad(newGroup())).toBeNull()
  })

  it('распределяет симметричную нагрузку поровну и добавляет однофазную к выбранной фазе', () => {
    const groups = [loadedGroup('three', '2400', '0.8'), loadedGroup('L2', '600', '1')]
    const project = { ...newProject(), floors: [{ ...newFloor(), rooms: [{ ...newRoom(), groups }] }] }
    const allGroups = projectGroups(project)
    expect(allGroups).toHaveLength(2)
    expect(phaseLoads(allGroups)).toEqual({
      apparentVA: { L1: 1000, L2: 1600, L3: 1000 },
      spreadPercent: 50,
      incomplete: 0,
    })
  })

  it('подставляет нагрузку объекта без повторного применения КПД и одновременности', () => {
    const group = {
      ...loadedGroup('L1', '1000', '0,8'),
      lengthM: '12',
      diversity: '0,5',
      cableSettings: {
        id: 'test',
        label: 'Пример',
        input: { ...DEFAULT_CABLE_INPUT, powerKind: 'output' as const, efficiency: 0.7, simultaneity: 0.9 },
      },
    }

    const result = groupCable(group, newProject(), groupLoad(group))
    expect(result?.designCurrentA).toBeCloseTo(2.717391, 5)
    expect(result?.recommendedSection).toBeNull()
    expect(result?.breaker).toBeNull()
  })

  it('не выводит процент разброса при неизвестной нагрузке хотя бы одной группы', () => {
    const group = loadedGroup('L3', '1200', '')
    expect(phaseLoads([{ path: 'Этаж / Комната / Группа', group, load: groupLoad(group) }])).toEqual({
      apparentVA: { L1: 0, L2: 0, L3: 0 },
      spreadPercent: null,
      incomplete: 1,
    })
  })
})
