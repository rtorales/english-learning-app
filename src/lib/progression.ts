import { CEFR_ORDER, type CEFRLevel } from '@/types'

/**
 * Regla de desbloqueo del mapa: un módulo se habilita cuando está, a lo sumo,
 * un nivel CEFR por encima del nivel actual del usuario. Es la misma regla que
 * dibuja `LearningMap`; acá vive para poder aplicarla también en el servidor.
 */
export function isModuleUnlocked(moduleLevel: CEFRLevel, userLevel: CEFRLevel | null | undefined): boolean {
  if (!userLevel) return false
  return CEFR_ORDER[moduleLevel] <= CEFR_ORDER[userLevel] + 1
}
