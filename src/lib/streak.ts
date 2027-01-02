/**
 * Lógica pura de rachas diarias. No toca la base: recibe fechas y devuelve números,
 * para poder probarla sin Postgres.
 *
 * El "día" se cuenta en la zona horaria de la app (APP_TIME_ZONE), no en la del
 * servidor: en un host serverless el reloj suele estar en UTC, y en Paraguay eso
 * cortaría el día a las 21:00.
 */

const DEFAULT_TIME_ZONE = 'America/Asuncion'

export function appTimeZone(): string {
  return process.env.APP_TIME_ZONE || DEFAULT_TIME_ZONE
}

/** Número de día calendario (días desde 1970-01-01) de `date` en la zona horaria dada. */
export function dayNumber(date: Date, timeZone: string = appTimeZone()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value)
  return Math.floor(Date.UTC(get('year'), get('month') - 1, get('day')) / 86_400_000)
}

/** Días calendario entre la última actividad y ahora (0 = hoy, 1 = ayer, null = nunca). */
export function daysSince(lastActivityAt: Date | null, now: Date, timeZone: string = appTimeZone()): number | null {
  if (!lastActivityAt) return null
  return dayNumber(now, timeZone) - dayNumber(lastActivityAt, timeZone)
}

/**
 * Racha resultante de registrar actividad ahora.
 * - Mismo día que la última actividad: no cambia.
 * - Día siguiente: suma uno.
 * - Primera actividad, o se saltó al menos un día: vuelve a empezar en 1.
 */
export function nextStreak(
  streakDays: number,
  lastActivityAt: Date | null,
  now: Date,
  timeZone: string = appTimeZone(),
): { streakDays: number; isNewDay: boolean } {
  const gap = daysSince(lastActivityAt, now, timeZone)
  if (gap !== null && gap <= 0) return { streakDays: Math.max(streakDays, 1), isNewDay: false }
  if (gap === 1) return { streakDays: streakDays + 1, isNewDay: true }
  return { streakDays: 1, isNewDay: true }
}

/**
 * Racha vigente para mostrar. La columna `streakDays` solo se actualiza cuando
 * hay actividad, así que si el usuario dejó pasar un día entero sin estudiar
 * la racha guardada ya está vencida y se muestra 0.
 */
export function currentStreak(
  streakDays: number,
  lastActivityAt: Date | null,
  now: Date = new Date(),
  timeZone: string = appTimeZone(),
): number {
  const gap = daysSince(lastActivityAt, now, timeZone)
  if (gap === null || gap > 1) return 0
  return streakDays
}
