import { describe, expect, it } from 'vitest'
import { calculateCable, DEFAULT_CABLE_INPUT, evaluateSection } from './index'
import { applyCatalogueCable, resolveCatalogueEntries, simpleCableInput } from './catalogue'
import type { CableInput } from './types'

function catalogueLine(id: string, changes: Partial<CableInput> = {}): CableInput {
  return {
    ...applyCatalogueCable({ ...DEFAULT_CABLE_INPUT, loadMode: 'current' }, id),
    catalogueConditionsConfirmed: true,
    ...changes,
  }
}

describe('Каталог 0.1.1 и область его применения', () => {
  it('подбирает разные минимумы по нагреву для стены, трубы и теплоизоляции', () => {
    const input = { ...DEFAULT_CABLE_INPUT, lengthM: 10, loadMode: 'current' as const, currentA: 24 }
    expect(['C', 'B2', 'A2'].map(route => calculateCable(simpleCableInput(input, route)).thermalSection)).toEqual([2.5, 4, 4])
    expect(calculateCable(simpleCableInput(input, '')).profileCandidateSection).toBeNull()
    expect(calculateCable(simpleCableInput({ ...input, voltageV: 900 }, 'C')).thermalSection).toBeNull()
  })

  it('применяет минимум розеточной линии только к медному сценарию', () => {
    const input = { ...DEFAULT_CABLE_INPUT, residentialCircuit: 'socket' as const }
    expect(calculateCable(simpleCableInput(input, 'C')).normativeSection).toBe(2.5)
    expect(calculateCable(simpleCableInput({ ...input, material: 'aluminium' }, 'C')).thermalSection).toBeNull()
  })

  it('не подставляет конкретное исполнение DC без выбора марки и подтверждения трассы', () => {
    const line = { ...DEFAULT_CABLE_INPUT, supply: 'dc' as const, voltageV: 48, loadMode: 'current' as const, currentA: 10 }
    const result = calculateCable(simpleCableInput(line, 'C'))
    expect(result).toMatchObject({ status: 'partial', thermalSection: null, recommendedSection: null, profileSource: null })
  })

  it('проверяет перегрузку по сечению, показанному в результатах, даже если нет кандидата', () => {
    const line = catalogueLine('kkz-vvg-p-lsltx-ac1', {
      currentA: 20, lengthM: 1000, trialSectionMm2: 1.5,
      protection: { nominalA: 20, operatingCurrentA: 29, source: 'Синтетические данные' },
    })
    const result = calculateCable(line)
    expect(result).toMatchObject({ profileCandidateSection: null, candidateSection: 1.5, breaker: null })
    expect(result.checks.find(check => check.id === 'overload')?.status).toBe('failed')
  })
  it('применяет обе поправки до сравнения на пороге для однофазной медной линии', () => {
    const line = catalogueLine('kkz-vvg-p-lsltx-ac1', {
      currentA: 20, ambientTempC: 40, groupCount: 2, residentialCircuit: 'socket',
    })
    expect(evaluateSection(line, 2.5)?.ampacityA).toBeCloseTo(19.9665, 6)
    const result = calculateCable(line)
    expect(result).toMatchObject({
      status: 'partial',
      thermalSection: 4, voltageSection: null, estimatedVoltageSection: 4,
      normativeSection: 2.5, profileCandidateSection: 4, recommendedSection: null,
    })
    expect(result.metrics?.ampacityA).toBeCloseTo(26.622, 6)
    expect(result.metrics?.voltageDropV).toBeCloseTo(5.625, 6)
    expect(result.minimumSource).toContain('табл. 15.3')
  })

  it('применяет разных производителей и схемы только при совпадении условий', () => {
    const line = catalogueLine('kkz-vvg-p-lsltx-ac1')
    const incompatible: Partial<CableInput>[] = [
      { catalogueConditionsConfirmed: false }, { groupCount: 10 }, { ambientTempC: 37 },
      { installation: 'ground' }, { supply: 'dc' }, { cableType: 'Другое исполнение' },
      { material: 'aluminium' }, { loadedCores: 3 }, { voltageV: 400 },
    ]
    for (const fields of incompatible) {
      expect(resolveCatalogueEntries({ ...line, ...fields }).entries).toBeNull()
      expect(calculateCable({ ...line, ...fields }).thermalSection).toBeNull()
    }
  })

  it('использует разные токовые строки для трёхфазных меди и алюминия', () => {
    const copper = calculateCable(catalogueLine('kkz-vvg-lsltx-ac3', { currentA: 25 }))
    const aluminium = calculateCable(catalogueLine('kkz-avvg-ls-ac3', { currentA: 55 }))
    expect(copper).toMatchObject({ thermalSection: 4, normativeSection: 1.5, recommendedSection: null })
    expect(copper.metrics?.ampacityA).toBe(32)
    expect(aluminium).toMatchObject({ thermalSection: 16, normativeSection: null, recommendedSection: null })
    expect(aluminium.metrics?.ampacityA).toBe(59)
    expect(aluminium.checks.find(check => check.id === 'minimum')?.status).toBe('pending')
  })

  it('использует поправленные строки только для доступных сечений', () => {
    const line = catalogueLine('kkz-vvg-p-lsltx-ac1', { currentA: 47 })
    expect(calculateCable(line)).toMatchObject({ status: 'no-fit', profileCandidateSection: null })
    expect(evaluateSection(line, 10)?.ampacityA).toBeNull()
    expect(evaluateSection({ ...line, ambientTempC: 55 }, 6)?.ampacityA).toBeNull()
  })

  it('различает базовый минимум и отдельную линию однофазной плиты', () => {
    const line = catalogueLine('kkz-vvg-p-lsltx-ac1', { currentA: 1, residentialCircuit: 'cooker' })
    expect(calculateCable(line)).toMatchObject({
      normativeSection: 6, estimatedVoltageSection: 1.5, profileCandidateSection: 6, recommendedSection: null,
    })
  })

  it('подбирает DC-сечение по R20 и длине, оставляя проверку КЗ открытой', () => {
    const line = catalogueLine('kkz-vvg-p-dc', { voltageV: 48, lengthM: 10, currentA: 10 })
    const result = calculateCable(line)
    expect(result).toMatchObject({ status: 'preliminary', voltageSection: 4, recommendedSection: 4, estimatedVoltageSection: null })
    expect(result.metrics?.voltageDropV).toBeCloseTo(1.103173, 6)
    expect(result.checks.find(check => check.id === 'short-circuit')?.status).toBe('pending')
    expect(resolveCatalogueEntries({ ...line, groupCount: 2 }).entries).toBeNull()
  })

  it('не применяет ток PV при 120 °C для непрерывной работы при 90 °C', () => {
    const line = catalogueLine('prysmian-tecsun-pv-pair', { voltageV: 200, lengthM: 10, currentA: 10 })
    const result = calculateCable(line)
    expect(result).toMatchObject({
      status: 'partial', thermalSection: null, voltageSection: 4,
      normativeSection: null, recommendedSection: null, profileCandidateSection: null,
    })
    expect(result.metrics?.voltageDropV).toBeCloseTo(1.2980518, 6)
    expect(result.metrics?.ampacityA).toBeNull()
    expect(result.checks.find(check => check.id === 'thermal')?.status).toBe('pending')
  })
})
