import { createHash } from 'node:crypto'

import { test } from '@japa/runner'

import { TokenDigest } from '#core/token-digest'

test.group('core > token-digest (unit)', () => {
  test('the same value gives the same sha256 in hex', ({ assert }) => {
    assert.equal(TokenDigest.of('abc'), TokenDigest.of('abc'))
    assert.equal(
      TokenDigest.of('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  test('a different value gives a different digest', ({ assert }) => {
    assert.notEqual(TokenDigest.of('abc'), TokenDigest.of('abd'))
  })

  test('matches the object-based digest, so stored hashes stay valid', ({
    assert,
  }) => {
    const value = 'token-çã-✓'

    assert.equal(
      TokenDigest.of(value),
      createHash('sha256').update(value).digest('hex'),
    )
    assert.lengthOf(TokenDigest.of(value), 64)
  })
})
