import { test } from '@japa/runner'

import { BIGINT_NUMBER_COLUMN, LucidExtras } from '#core/column'

test.group('core > column (unit)', () => {
  test('a bigint column reads the driver string or BigInt as a number', ({
    assert,
  }) => {
    assert.strictEqual(BIGINT_NUMBER_COLUMN.consume('5368709120'), 5368709120)
    assert.strictEqual(BIGINT_NUMBER_COLUMN.consume(BigInt(42)), 42)
  })

  test('an aggregate is a number, and absent or null is undefined', ({
    assert,
  }) => {
    assert.strictEqual(LucidExtras.aggregate({ total: '3' }, 'total'), 3)
    assert.isUndefined(LucidExtras.aggregate({}, 'total'))
    assert.isUndefined(LucidExtras.aggregate({ total: null }, 'total'))
  })

  test('a pivot column tells "not through the relation" from "empty"', ({
    assert,
  }) => {
    const extras = { pivot_share: '10', pivot_role: 'owner', pivot_note: null }

    assert.strictEqual(LucidExtras.pivotNumber(extras, 'share'), 10)
    assert.isNull(LucidExtras.pivotNumber(extras, 'note'))
    assert.isUndefined(LucidExtras.pivotNumber(extras, 'missing'))
    assert.strictEqual(LucidExtras.pivotText(extras, 'role'), 'owner')
    assert.isNull(LucidExtras.pivotText(extras, 'note'))
    assert.isUndefined(LucidExtras.pivotText(extras, 'missing'))
  })

  test('the rows of a raw query keep only records', ({ assert }) => {
    assert.deepEqual(LucidExtras.rows([{ id: 1 }, null, 'x', [1], { id: 2 }]), [
      { id: 1 },
      { id: 2 },
    ])
  })

  test('the first number of a raw query, or 0 with no row or no value', ({
    assert,
  }) => {
    assert.strictEqual(LucidExtras.firstNumber([{ total: '7' }], 'total'), 7)
    assert.strictEqual(LucidExtras.firstNumber([], 'total'), 0)
    assert.strictEqual(LucidExtras.firstNumber([{ total: null }], 'total'), 0)
  })
})
