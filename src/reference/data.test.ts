import { describe, expect, it } from 'vitest'
import { cableReferences, searchCableReferences } from './data'

describe('Справочник кабелей', () => {
  it('показывает все 11 запрошенных семейств', () => {
    expect(searchCableReferences('').map(({ label }) => label)).toEqual([
      'ВВГ', 'ВВГнг', 'ВВГнг-LS', 'NYM', 'ПВС', 'ШВВП', 'КГ', 'СИП', 'АВВГ', 'ВБШв', 'ПуГВ',
    ])
    expect(new Set(cableReferences.map(({ id }) => id)).size).toBe(cableReferences.length)
  })

  it('распознаёт варианты регистра, написания и номера стандартов', () => {
    expect(searchCableReferences('  ввГнг–lS ').map(({ id }) => id)).toEqual(['vvgng-ls'])
    expect(searchCableReferences('ГОСТ 7399').map(({ id }) => id)).toEqual(['pvs', 'shvvp'])
    expect(searchCableReferences('НУМ').map(({ id }) => id)).toEqual(['nym'])
    expect(searchCableReferences('несуществующая марка')).toEqual([])
  })
})
