import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { State } from 'ts-fsrs'
import type { SRSItem } from '@/generated/prisma/client'
import { cardToStateString, getDueSRSItems, isDue, prismaItemToCard, scheduleReview } from '../srs-engine'

// Fila de SRSItem con los mismos defaults que el schema de Prisma.
function item(overrides: Partial<SRSItem> = {}): SRSItem {
  const now = new Date('2026-12-19T12:00:00Z')
  return {
    id: 'srs-1',
    userId: 'user-1',
    moduleId: null,
    front: 'latency',
    back: 'Delay between request and response',
    context: null,
    sector: null,
    deckName: null,
    state: 'New',
    difficulty: 5.0,
    stability: 0.0,
    retrievability: 1.0,
    due: now,
    lastReviewAt: null,
    nextReviewAt: null,
    reps: 0,
    lapses: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

describe('prismaItemToCard', () => {
  it('una tarjeta nueva llega a FSRS sin memoria, aunque la fila tenga difficulty 5', () => {
    const card = prismaItemToCard(item())
    assert.equal(card.state, State.New)
    assert.equal(card.difficulty, 0)
    assert.equal(card.stability, 0)
  })

  it('una tarjeta en repaso conserva su dificultad y estabilidad', () => {
    const card = prismaItemToCard(item({
      state: 'Review',
      difficulty: 6.2,
      stability: 12.5,
      reps: 4,
      lastReviewAt: new Date('2026-12-10T12:00:00Z'),
      nextReviewAt: new Date('2026-12-19T12:00:00Z'),
    }))
    assert.equal(card.state, State.Review)
    assert.equal(card.difficulty, 6.2)
    assert.equal(card.stability, 12.5)
    assert.equal(card.scheduled_days, 9)
  })
})

describe('scheduleReview', () => {
  const now = new Date('2026-12-19T12:00:00Z')

  // Regresión: antes el primer repaso de toda tarjeta nueva lanzaba "Invalid memory state".
  for (const rating of [1, 2, 3, 4] as const) {
    it(`el primer repaso de una tarjeta nueva funciona con la calificación ${rating}`, () => {
      const { card } = scheduleReview(prismaItemToCard(item()), rating, now)
      assert.notEqual(card.state, State.New)
      assert.ok(card.stability > 0)
      assert.ok(card.due.getTime() >= now.getTime())
    })
  }

  it('una respuesta fácil programa el próximo repaso más lejos que una difícil', () => {
    const base = prismaItemToCard(item())
    const hard = scheduleReview(base, 2, now).card.due.getTime()
    const easy = scheduleReview(base, 4, now).card.due.getTime()
    assert.ok(easy > hard)
  })

  it('el estado resultante se traduce al enum de Prisma', () => {
    const { card } = scheduleReview(prismaItemToCard(item()), 3, now)
    assert.ok(['Learning', 'Review', 'Relearning'].includes(cardToStateString(card)))
  })
})

describe('isDue / getDueSRSItems', () => {
  const now = new Date('2026-12-19T12:00:00Z')
  const past = item({ id: 'a', due: new Date('2026-12-18T12:00:00Z') })
  const older = item({ id: 'b', due: new Date('2026-12-10T12:00:00Z') })
  const future = item({ id: 'c', due: new Date('2026-12-25T12:00:00Z') })

  it('una tarjeta vence cuando su fecha ya pasó', () => {
    assert.equal(isDue(past, now), true)
    assert.equal(isDue(future, now), false)
  })

  it('devuelve solo las vencidas, la más atrasada primero', () => {
    assert.deepEqual(getDueSRSItems([past, future, older], now).map(i => i.id), ['b', 'a'])
  })
})
