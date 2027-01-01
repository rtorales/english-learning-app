import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCATResult,
  createCATSession,
  estimateCEFRLevel,
  selectNextDifficulty,
  shouldTerminate,
  type CATAnswer,
  type CATSession,
} from '../cat-engine'
import { SAMPLE_QUESTIONS } from '@/components/placement/sample-questions'
import { CEFR_LEVELS } from '@/types'

function answer(correct: boolean, difficulty: number, i = 0): CATAnswer {
  return { questionId: `q${i}`, selectedIndex: 0, correct, timeMs: 1000, difficulty }
}

function session(answers: CATAnswer[], currentDifficulty = 5): CATSession {
  return { questions: [], answers, currentDifficulty, startedAt: new Date() }
}

describe('selectNextDifficulty', () => {
  it('arranca en dificultad media', () => {
    assert.equal(selectNextDifficulty(createCATSession()), 5)
  })

  it('sube tras un acierto y baja tras un error', () => {
    assert.ok(selectNextDifficulty(session([answer(true, 5)], 5)) > 5)
    assert.ok(selectNextDifficulty(session([answer(false, 5)], 5)) < 5)
  })

  it('se mantiene entre 1 y 10', () => {
    assert.ok(selectNextDifficulty(session([answer(true, 10)], 10)) <= 10)
    assert.ok(selectNextDifficulty(session([answer(false, 1)], 1)) >= 1)
  })
})

describe('estimateCEFRLevel', () => {
  it('sin respuestas devuelve A1', () => {
    assert.equal(estimateCEFRLevel(createCATSession()), 'A1')
  })

  it('todo bien en preguntas difíciles da el nivel más alto', () => {
    const answers = Array.from({ length: 10 }, (_, i) => answer(true, 10, i))
    assert.equal(estimateCEFRLevel(session(answers)), 'C2')
  })

  it('todo mal en preguntas fáciles da el nivel más bajo', () => {
    const answers = Array.from({ length: 10 }, (_, i) => answer(false, 1, i))
    assert.equal(estimateCEFRLevel(session(answers)), 'A1')
  })

  it('más aciertos nunca bajan el nivel', () => {
    const order = (l: string) => CEFR_LEVELS.indexOf(l as (typeof CEFR_LEVELS)[number])
    const half = Array.from({ length: 10 }, (_, i) => answer(i % 2 === 0, 6, i))
    const most = Array.from({ length: 10 }, (_, i) => answer(i % 5 !== 0, 6, i))
    assert.ok(order(estimateCEFRLevel(session(most))) >= order(estimateCEFRLevel(session(half))))
  })
})

describe('shouldTerminate / buildCATResult', () => {
  it('no corta antes del máximo de preguntas', () => {
    const answers = Array.from({ length: 19 }, (_, i) => answer(true, 5, i))
    assert.equal(shouldTerminate(session(answers)), false)
    assert.equal(shouldTerminate(session([...answers, answer(true, 5, 19)])), true)
  })

  it('el resultado cuenta aciertos y preguntas', () => {
    const answers = [answer(true, 5, 1), answer(false, 5, 2), answer(true, 5, 3)]
    const result = buildCATResult(session(answers), 'tech')
    assert.equal(result.correctAnswers, 2)
    assert.equal(result.totalQuestions, 3)
    assert.equal(result.sector, 'tech')
  })
})

describe('banco de preguntas del test', () => {
  it('tiene ids únicos', () => {
    const ids = SAMPLE_QUESTIONS.map(q => q.id)
    assert.equal(new Set(ids).size, ids.length)
  })

  it('cada pregunta tiene una respuesta correcta válida y dificultad entre 1 y 10', () => {
    for (const q of SAMPLE_QUESTIONS) {
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `${q.id}: correctIndex fuera de rango`)
      assert.ok(q.difficulty >= 1 && q.difficulty <= 10, `${q.id}: dificultad fuera de rango`)
      assert.ok(CEFR_LEVELS.includes(q.cefrLevel), `${q.id}: nivel CEFR inválido`)
    }
  })

  it('alcanza para el máximo de preguntas del test', () => {
    const answers = SAMPLE_QUESTIONS.map((q, i) => answer(true, q.difficulty, i))
    assert.equal(shouldTerminate(session(answers)), true)
  })
})
