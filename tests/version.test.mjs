import test from 'node:test'
import assert from 'node:assert/strict'
import { nextVersion } from '../scripts/version.ts'

test('从初始版本开始逐次递增，在 100 进位', () => {
  assert.equal(nextVersion('0.1.0'), '0.1.1')
  assert.equal(nextVersion('0.1.98'), '0.1.99')
  assert.equal(nextVersion('0.1.99'), '0.2.0')
  assert.equal(nextVersion('0.99.99'), '1.0.0')
  assert.equal(nextVersion('1.0.0'), '1.0.1')
  assert.equal(nextVersion('9.99.99'), '10.0.0')
})

test('拒绝低于起始版本、未进位及格式不规范的版本', () => {
  for (const value of ['0.0.99', '0.1.100', '1.100.0', '0.01.2', 'v0.1.0', '1.2']) {
    assert.throws(() => nextVersion(value))
  }
})
