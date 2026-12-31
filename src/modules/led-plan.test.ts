import { describe, expect, it } from 'vitest'
import { calculateLedBranch, calculateLedMains, calculateLedSupply, type LedBranch, type LedFeed } from './led-plan'

const feed: LedFeed = { distanceM: 2, material: 'copper', installation: 'open', confirmed: true, dropLimitPct: 3 }
const strip: LedBranch = { lengthM: 5, wattsPerMetre: 14.4, feed }

describe('Питание светодиодных лент', () => {
  it('проверяет 12 В и 24 В по ручным примерам', () => {
    // 12 В: I=72/12=6 А, Rпетли=2×0,002×12,1×1,1965=0,0579106 Ом.
    const a = calculateLedSupply(12, [strip], 25)
    expect(a.segments[0]?.currentA).toBe(6)
    expect(a.segments[0]?.cable.section).toBe(1.5)
    expect(a.segments[0]?.cable.metrics?.voltageDropV).toBeCloseTo(0.3474636, 6)
    expect(a.segments[0]?.cable.metrics?.endVoltageV).toBeCloseTo(11.6525364, 6)
    expect(a.segments[0]?.cable.metrics?.powerLossW).toBeCloseTo(2.0847816, 6)
    expect(a.requiredW).toBeCloseTo(92.605977, 6)
    // 24 В: 144 Вт, 6 А, провод 4 м даёт вдвое больше потерь при том же токе.
    const b = calculateLedSupply(24, [{ ...strip, lengthM: 10, feed: { ...feed, distanceM: 4 } }], 25)
    expect(b.segments[0]?.cable.section).toBe(1.5)
    expect(b.segments[0]?.cable.metrics?.endVoltageV).toBeCloseTo(23.3050728, 6)
    expect(b.requiredW).toBeCloseTo(185.211954, 6)
  })

  it('складывает нагрузки отдельных ветвей только внутри одного блока', () => {
    const b = { ...strip, lengthM: 2.5 }
    const combined = calculateLedSupply(12, [strip, b], 25)
    expect(combined.powerW).toBe(108)
    expect(combined.segments.map(item => item?.currentA)).toEqual([6, 3])
    expect(combined.requiredW).toBeCloseTo(138.25747125, 6)
    expect(calculateLedSupply(24, [b], 0).powerW).toBe(36)
  })

  it('не подставляет сечение при чрезмерной длине, без профиля и без подтверждения', () => {
    for (const testFeed of [{ ...feed, distanceM: 100 }, { ...feed, installation: 'pipe' as const },
      { ...feed, material: 'aluminium' as const }, { ...feed, confirmed: false }]) {
      const result = calculateLedSupply(12, [{ ...strip, feed: testFeed }], 25)
      expect(result.segments[0]?.cable.section).toBeNull()
      expect(result.segments[0]?.cable.metrics).toBeNull()
      expect(result.requiredW).toBe(90)
      expect(result.lossesComplete).toBe(false)
    }
    expect(calculateLedBranch(12, { ...strip, lengthM: 0 })).toBeNull()
    expect(calculateLedSupply(12, [strip, { ...strip, wattsPerMetre: null }], 25).requiredW).toBeNull()
  })

  it('рассчитывает вход 230 В отдельно от выхода и не подбирает входной кабель по неполному бюджету', () => {
    const mains = { efficiencyPct: 80, powerFactor: 0.5, sinusoidalLagging: true, feed }
    // 92 Вт / 0,8 = 115 Вт; 115 / (230 × 0,5) = 1 А.
    expect(calculateLedMains(92, mains, true)).toMatchObject({ activeW: 115, currentA: 1, cable: { section: 1.5 } })
    expect(calculateLedMains(92, mains, false)).toMatchObject({ currentA: 1, cable: null })
    expect(calculateLedMains(92, { ...mains, sinusoidalLagging: false }, true)?.cable).toBeNull()
    expect(calculateLedMains(92, { ...mains, efficiencyPct: 110 }, true)).toBeNull()
  })
})
