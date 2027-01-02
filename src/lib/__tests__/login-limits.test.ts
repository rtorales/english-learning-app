import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_FAILED_PER_EMAIL, MAX_FAILED_PER_IP, isOverLimit, normalizeEmail } from '../login-limits'

describe('límite de intentos de login', () => {
  it('deja intentar mientras no se llega a ningún tope', () => {
    assert.equal(isOverLimit(MAX_FAILED_PER_EMAIL - 1, MAX_FAILED_PER_IP - 1), false)
  })

  it('bloquea al llegar al tope por email', () => {
    assert.equal(isOverLimit(MAX_FAILED_PER_EMAIL, 0), true)
  })

  it('bloquea al llegar al tope por IP, aunque cada email tenga pocos fallos', () => {
    assert.equal(isOverLimit(1, MAX_FAILED_PER_IP), true)
  })

  it('cuenta el mismo email sin importar mayúsculas ni espacios', () => {
    assert.equal(normalizeEmail('  Test@Test.com '), 'test@test.com')
  })
})
