import { cableModules, motorCable } from './cables'
import { equipmentModules } from './equipment'
import { generalModules } from './general'
import { lowVoltageModules } from './low-voltage'
import { protectionModules } from './protection'

export const modules = [
  ...cableModules, ...protectionModules, ...equipmentModules, motorCable, ...lowVoltageModules, ...generalModules,
].sort((a, b) => a.number - b.number)
