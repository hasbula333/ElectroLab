import type { Supply } from './types'

export function temperatureAdjustedResistance(
  resistance20Ohm: number,
  alphaPerC: number,
  temperatureC: number,
): number | null {
  if (
    !Number.isFinite(resistance20Ohm) || resistance20Ohm < 0 ||
    !Number.isFinite(alphaPerC) || alphaPerC < 0 ||
    !Number.isFinite(temperatureC) || temperatureC < -273.15
  ) return null

  const factor = 1 + alphaPerC * (temperatureC - 20)
  const resistance = resistance20Ohm * factor
  return factor > 0 && Number.isFinite(resistance) ? resistance : null
}

interface LineInput {
  supply: Supply
  currentA: number
  resistanceOhm: number
  reactanceOhm: number | null
  powerFactor: number
  powerFactorKind: 'lagging' | 'leading'
}

export function lineMetrics(input: LineInput): { voltageDropV: number | null; powerLossW: number } | null {
  const { supply, currentA, resistanceOhm, reactanceOhm, powerFactor, powerFactorKind } = input
  if (
    !Number.isFinite(currentA) || currentA < 0 ||
    !Number.isFinite(resistanceOhm) || resistanceOhm < 0 ||
    (supply !== 'dc' && (
      !Number.isFinite(powerFactor) || powerFactor <= 0 || powerFactor > 1 ||
      (reactanceOhm !== null && (!Number.isFinite(reactanceOhm) || reactanceOhm < 0))
    ))
  ) return null

  const powerLossW = (supply === 'ac3' ? 3 : 2) * currentA ** 2 * resistanceOhm
  if (!Number.isFinite(powerLossW)) return null
  if (supply === 'dc') {
    const voltageDropV = 2 * currentA * resistanceOhm
    return { voltageDropV: Number.isFinite(voltageDropV) ? voltageDropV : null, powerLossW }
  }
  if (currentA === 0) return { voltageDropV: 0, powerLossW }

  const sinPhi = Math.sqrt((1 - powerFactor) * (1 + powerFactor))
  if (reactanceOhm === null && sinPhi > 0) return { voltageDropV: null, powerLossW }

  const direction = powerFactorKind === 'leading' ? -1 : 1
  const projectedImpedance = resistanceOhm * powerFactor + direction * (reactanceOhm ?? 0) * sinPhi
  const voltageDropV = (supply === 'ac3' ? Math.sqrt(3) : 2) * currentA * projectedImpedance
  return { voltageDropV: Number.isFinite(voltageDropV) ? voltageDropV : null, powerLossW }
}
