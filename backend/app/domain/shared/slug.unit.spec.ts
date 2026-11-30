import { test } from '@japa/runner'

import { Rule } from '@maiyu/shared'

import { Slug } from '#domain/shared/slug.value-object'
import { leftOf, rightOf } from '#tests/either-fixtures'

test.group('domain > slug (unit)', () => {
  test('a typed slug is normalized by the shared rule, the one the screen previews', ({
    assert,
  }) => {
    const slug = rightOf(Slug.create('Cerâmica & Arte do Norte!'))

    assert.equal(slug.value, 'ceramica-and-arte-do-norte')
    assert.isTrue(Rule.SLUG.test(slug.value))
  })

  test('a typed slug with no letter or digit is refused as empty', ({
    assert,
  }) => {
    assert.deepEqual(leftOf(Slug.create('!!! \u0000')), { code: 'SLUG_EMPTY' })
  })

  test('a typed slug equal to a fixed frontend segment is refused as reserved', ({
    assert,
  }) => {
    assert.deepEqual(leftOf(Slug.create('Dashboard')), {
      code: 'SLUG_RESERVED',
    })
  })

  test('a typed slug never passes the validators ceiling', ({ assert }) => {
    const slug = rightOf(Slug.create('a'.repeat(Rule.SLUG_MAX_LENGTH * 2)))

    assert.equal(slug.value.length, Rule.SLUG_MAX_LENGTH)
  })

  test('the base leaves room for the suffix and no dangling hyphen', ({
    assert,
  }) => {
    const base = Slug.base(`${'a'.repeat(Rule.SLUG_MAX_LENGTH - 8)} bc`)

    assert.isAtMost(base.length, Rule.SLUG_MAX_LENGTH - 7)
    assert.isFalse(base.endsWith('-'))
  })

  test('a derived slug is the base while it is free', ({ assert }) => {
    const slug = Slug.firstFree('Padaria Central', ['padaria-central-velha'])

    assert.equal(rightOf(slug).value, 'padaria-central')
  })

  test('a derived slug takes the first free suffix among the occupied ones', ({
    assert,
  }) => {
    const slug = Slug.firstFree('Padaria Central', [
      'padaria-central',
      'padaria-central-2',
      'padaria-central-4',
    ])

    assert.equal(rightOf(slug).value, 'padaria-central-3')
  })

  test('a derived slug whose base is reserved gets a suffix instead of the fixed route', ({
    assert,
  }) => {
    const slug = Slug.firstFree('Dashboard', [])

    assert.equal(rightOf(slug).value, 'dashboard-2')
  })

  test('a name with no letter or digit derives no slug', ({ assert }) => {
    assert.deepEqual(leftOf(Slug.firstFree('***', [])), { code: 'SLUG_EMPTY' })
  })

  test('the error goes to the slug field only when the person typed one', ({
    assert,
  }) => {
    assert.equal(Slug.errorField('minha-loja', 'name'), 'slug')
    assert.equal(Slug.errorField('', 'name'), 'name')
    assert.equal(Slug.errorField(null, 'name'), 'name')
  })

  test('two slugs with the same text are equal', ({ assert }) => {
    const one = rightOf(Slug.create('loja'))
    const other = rightOf(Slug.create('Loja'))

    assert.isTrue(one.equals(other))
  })
})
