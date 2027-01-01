import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { currentStreak, dayNumber, daysSince, nextStreak } from '../streak'

const TZ = 'America/Asuncion'
const at = (iso: string) => new Date(iso)
const NOW = at('2026-12-19T15:00:00-03:00')

describe('dayNumber / daysSince', () => {
  it('cuenta el día en la zona horaria de la app, no en UTC', () => {
    // 22:00 en Asunción ya es el día siguiente en UTC, pero sigue siendo el mismo día local.
    assert.equal(
      dayNumber(at('2026-12-19T22:00:00-03:00'), TZ),
      dayNumber(at('2026-12-19T08:00:00-03:00'), TZ),
    )
  })

  it('pasar la medianoche local es un día más', () => {
    assert.equal(
      dayNumber(at('2026-12-20T00:30:00-03:00'), TZ) - dayNumber(at('2026-12-19T23:30:00-03:00'), TZ),
      1,
    )
  })

  it('devuelve null si nunca hubo actividad', () => {
    assert.equal(daysSince(null, NOW, TZ), null)
  })
})

describe('nextStreak', () => {
  it('la primera actividad arranca la racha en 1', () => {
    assert.deepEqual(nextStreak(0, null, NOW, TZ), { streakDays: 1, isNewDay: true })
  })

  it('otra actividad el mismo día no cambia la racha', () => {
    assert.deepEqual(nextStreak(4, at('2026-12-19T08:00:00-03:00'), NOW, TZ), { streakDays: 4, isNewDay: false })
  })

  it('estudiar el día siguiente suma uno', () => {
    assert.deepEqual(nextStreak(4, at('2026-12-18T23:30:00-03:00'), NOW, TZ), { streakDays: 5, isNewDay: true })
  })

  it('saltarse un día reinicia la racha en 1', () => {
    assert.deepEqual(nextStreak(4, at('2026-12-17T10:00:00-03:00'), NOW, TZ), { streakDays: 1, isNewDay: true })
  })

  it('una racha guardada en 0 con actividad de hoy se corrige a 1', () => {
    assert.deepEqual(nextStreak(0, at('2026-12-19T08:00:00-03:00'), NOW, TZ), { streakDays: 1, isNewDay: false })
  })
})

describe('currentStreak', () => {
  it('muestra la racha si la última actividad fue hoy o ayer', () => {
    assert.equal(currentStreak(4, at('2026-12-19T08:00:00-03:00'), NOW, TZ), 4)
    assert.equal(currentStreak(4, at('2026-12-18T10:00:00-03:00'), NOW, TZ), 4)
  })

  it('muestra 0 si la racha ya venció', () => {
    assert.equal(currentStreak(4, at('2026-12-16T10:00:00-03:00'), NOW, TZ), 0)
  })

  it('muestra 0 si nunca hubo actividad', () => {
    assert.equal(currentStreak(0, null, NOW, TZ), 0)
  })
})
