import { describe, expect, it } from 'vitest'
import { calculateCable, DEFAULT_CABLE_INPUT, evaluateSection } from './index'
import { applyCatalogueCable, resolveCatalogueEntries } from './catalogue'
import type { CableInput } from './types'

function catalogueLine(id: string, changes: Partial<CableInput> = {}): CableInput {
  return {
    ...applyCatalogueCable({ ...DEFAULT_CABLE_INPUT, loadMode: 'current' }, id),
    catalogueConditionsConfirmed: true,
    ...changes,
  }
}

describe('Каталог 0.1.1 и область его применения', () => {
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

  it('соблюдает область нормативного профиля при прямом расчёте сохранённых данных', () => {
    const incompatible: [string, Partial<CableInput>][] = [
      ['norm-C-dc-copper', { voltageV: 36 }],
      ['norm-B2-ac1-copper', { voltageV: 24 }],
      ['norm-A2-ac3-aluminium', { residentialCircuit: 'socket' }],
      ['norm-C-ac3-copper', { residentialCircuit: 'lighting' }],
    ]
    for (const [id, fields] of incompatible) {
      const line = catalogueLine(id, fields)
      expect(resolveCatalogueEntries(line).entries).toBeNull()
      expect(calculateCable(line)).toMatchObject({ thermalSection: null, recommendedSection: null, profileCandidateSection: null })
    }
    expect(resolveCatalogueEntries(catalogueLine('kkz-vvg-p-dc', { voltageV: 36 })).entries).not.toBeNull()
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

  it('применяет графу B2 для точных исполнений в одиночной трубе на стене', () => {
    // ГОСТ Р 50571.5.52-2011, В.52.2 и В.52.4, графа 5, печ. стр. 29, 31–32.
    const fixtures = [
      ['kkz-vvg-p-lsltx-ac1-b2', [16.5, 23, 30, 38]],
      ['kkz-vvg-lsltx-ac3-b2', [15, 20, 27, 34]],
      ['kkz-avvg-ls-ac3-b2', [36, 48, 62, 77]],
    ] as const
    for (const [id, currents] of fixtures) {
      const line = catalogueLine(id)
      expect(line.installation).toBe('pipe')
      expect(line.cableType).toBe(catalogueLine(id.replace(/-b2$/, '')).cableType)
      expect(resolveCatalogueEntries(line).entries?.map(entry => entry.ampacityA)).toEqual(currents)
      for (const conditions of [
        { installation: 'open' }, { installation: 'conduit' }, { installation: 'ground' },
        { groupCount: 2 }, { ambientTempC: 37 }, { maxConductorTempC: 90 }, { catalogueConditionsConfirmed: false },
      ] satisfies Partial<CableInput>[]) {
        expect(resolveCatalogueEntries({ ...line, ...conditions }).entries).toBeNull()
      }
    }
  })

  it('сравнивает ток с поправленным значением B2 и сохраняет незавершённые проверки', () => {
    // В.52.2: 23 А для 2,5 мм² и 30 А для 4 мм². В.52.14: kT = 0,87.
    const line = catalogueLine('kkz-vvg-p-lsltx-ac1-b2', { lengthM: 10, currentA: 20.02, ambientTempC: 40 })
    expect(evaluateSection(line, 2.5)?.ampacityA).toBeCloseTo(20.01, 6)
    const result = calculateCable(line)
    expect(result).toMatchObject({
      status: 'partial',
      thermalSection: 4, normativeSection: 1.5, voltageSection: null, recommendedSection: null,
    })
    expect(result.metrics?.ampacityA).toBeCloseTo(26.1, 6)
    expect(result.profileSource).toContain('В.52.2, графа 5')
    expect(result.checks.find(check => check.id === 'short-circuit')?.status).toBe('pending')

    const aluminium = calculateCable(catalogueLine('kkz-avvg-ls-ac3-b2', { currentA: 40, lengthM: 10 }))
    expect(aluminium).toMatchObject({ thermalSection: 16, normativeSection: null, recommendedSection: null })
    expect(aluminium.metrics?.ampacityA).toBe(48)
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
