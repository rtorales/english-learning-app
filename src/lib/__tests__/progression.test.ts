import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isModuleUnlocked } from '../progression'

describe('isModuleUnlocked', () => {
  it('habilita el nivel propio, los anteriores y uno por encima', () => {
    assert.equal(isModuleUnlocked('A1', 'B1'), true)
    assert.equal(isModuleUnlocked('B1', 'B1'), true)
    assert.equal(isModuleUnlocked('B2', 'B1'), true)
  })

  it('bloquea dos niveles o más por encima', () => {
    assert.equal(isModuleUnlocked('C1', 'B1'), false)
    assert.equal(isModuleUnlocked('C2', 'A1'), false)
  })

  it('bloquea todo si el usuario todavía no hizo el test de nivelación', () => {
    assert.equal(isModuleUnlocked('A1', null), false)
    assert.equal(isModuleUnlocked('A1', undefined), false)
  })
})
