import { describe, expect, it } from 'vitest'
import { CATALOGUE_CABLES } from '../engineering/catalogue'
import { cableReferences, searchCableReferences } from './data'

describe('Справочник кабелей', () => {
  it('сохраняет прежние семейства и показывает фотоэлектрический кабель', () => {
    expect(searchCableReferences('').map(({ label }) => label)).toEqual([
      'ВВГ', 'ВВГнг', 'ВВГнг-LS', 'NYM', 'ПВС', 'ШВВП', 'КГ', 'СИП', 'АВВГ', 'ВБШв', 'ПуГВ', 'H1Z2Z2-K',
    ])
    expect(new Set(cableReferences.map(({ id }) => id)).size).toBe(cableReferences.length)
  })

  it('распознаёт варианты регистра, написания и номера стандартов', () => {
    expect(searchCableReferences('  ввГнг–lS ').map(({ id }) => id)).toEqual(['vvgng-ls'])
    expect(searchCableReferences('ГОСТ 7399').map(({ id }) => id)).toEqual(['pvs', 'shvvp'])
    expect(searchCableReferences('НУМ').map(({ id }) => id)).toEqual(['nym'])
    expect(searchCableReferences('АВВГ 1х16').map(({ id }) => id)).toEqual(['avvg'])
    expect(searchCableReferences('HELUKABEL 39057').map(({ id }) => id)).toEqual(['nym'])
    expect(searchCableReferences('несуществующая марка')).toEqual([])
  })

  it('показывает технические значения только вместе со сведениями об исполнении и первоисточнике', () => {
    for (const cable of cableReferences) {
      expect(cable.profiles.length).toBeGreaterThan(0)
      for (const profile of cable.profiles) {
        expect(profile).toMatchObject({
          manufacturer: expect.stringMatching(/\S/),
          label: expect.stringMatching(/\S/),
          edition: expect.stringMatching(/\S/),
          locator: expect.stringMatching(/\S/),
          url: expect.stringMatching(/^https:\/\/.+#page=\d+$/),
        })
      }
    }

    const alu = searchCableReferences('АВВГ 1x16')[0]?.profiles.find(profile => profile.label === 'АВВГ 1×16')
    expect(alu?.properties.dcResistance).toBe('Не более 1,91 Ом/км')
    expect(alu?.calculationProfiles).toBeUndefined()
    const [solar] = searchCableReferences('Prysmian TECSUN')[0]?.profiles ?? []
    expect(solar?.calculationProfiles).toEqual([{ id: 'prysmian-tecsun-pv-pair' }])
    expect(solar?.properties.currentRating).toContain('жила 120 °C')
    expect(solar?.supplementarySource?.url).toMatch(/#page=20$/)
  })

  it('связывает калькулятор только с соответствующими исполнениями', () => {
    const links = cableReferences.flatMap(cable => cable.profiles)
      .flatMap(profile => profile.calculationProfiles?.map(({ id }) => [id, profile.manufacturer, profile.label]) ?? [])
    expect(links).toEqual([
      ['kkz-vvg-p-dc', 'Калужский кабельный завод', 'ВВГ-П, 3 жилы, DC'],
      ['kkz-vvg-p-lsltx-ac1', 'Калужский кабельный завод', 'ВВГ-Пнг(А)-LSLTx, 3 жилы'],
      ['kkz-vvg-p-lsltx-ac1-b2', 'Калужский кабельный завод', 'ВВГ-Пнг(А)-LSLTx, 3 жилы'],
      ['kkz-vvg-lsltx-ac3', 'Калужский кабельный завод', 'ВВГнг(А)-LSLTx, 5 жил'],
      ['kkz-vvg-lsltx-ac3-b2', 'Калужский кабельный завод', 'ВВГнг(А)-LSLTx, 5 жил'],
      ['kkz-avvg-ls-ac3', 'Калужский кабельный завод', 'АВВГнг(А)-LS, 4 жилы'],
      ['kkz-avvg-ls-ac3-b2', 'Калужский кабельный завод', 'АВВГнг(А)-LS, 4 жилы'],
      ['prysmian-tecsun-pv-pair', 'Prysmian', 'TECSUN (PV) H1Z2Z2-K 1×4 и 1×6'],
    ])
    expect(links.map(([id]) => id).sort()).toEqual(CATALOGUE_CABLES.map(cable => cable.id).sort())
  })
})
