import { test } from '@japa/runner'

import EnvBlocks from '#core/env-blocks'

// The secrets of the catalog in good shape, so each test here only says something about the blocks
// (the secrets have their own spec, `env-secrets.unit.spec.ts`).
const OFF = {
  NODE_ENV: 'test',
  APP_KEY: 'k'.repeat(32),
  REDIS_URL: '',
  SMTP_HOST: '',
  SMTP_FROM: '',
  SMTP_PORT: undefined,
  ASAAS_API_KEY: undefined,
  ASAAS_ENVIRONMENT: undefined,
  ASAAS_WEBHOOK_TOKEN: undefined,
  ASAAS_PLATFORM_WALLET_ID: undefined,
} as const

test.group('core > env blocks', () => {
  test('when every block is empty, nothing is required and the boot goes on', ({
    assert,
  }) => {
    assert.deepEqual(
      EnvBlocks.problems((key) => OFF[key]),
      [],
    )
  })

  test('when the trigger key has a value, the rest of its block is required', ({
    assert,
  }) => {
    const values = { ...OFF, SMTP_HOST: 'smtp.example.com' }

    assert.deepEqual(
      EnvBlocks.problems((key) => values[key]),
      [
        'mail: SMTP_HOST is set, so SMTP_FROM is required',
        'mail: SMTP_HOST is set, so SMTP_PORT is required',
      ],
    )
  })

  test('when the whole block has values, it is complete', ({ assert }) => {
    const values = {
      ...OFF,
      SMTP_HOST: 'smtp.example.com',
      SMTP_FROM: 'no-reply@example.com',
      SMTP_PORT: 587,
    }

    assert.deepEqual(
      EnvBlocks.problems((key) => values[key]),
      [],
    )
  })

  test('a blank value counts as empty', ({ assert }) => {
    const values = { ...OFF, SMTP_HOST: 'smtp.example.com', SMTP_FROM: '   ' }

    assert.deepEqual(
      EnvBlocks.problems((key) => values[key]),
      [
        'mail: SMTP_HOST is set, so SMTP_FROM is required',
        'mail: SMTP_HOST is set, so SMTP_PORT is required',
      ],
    )
  })

  test('a trigger of only spaces is off, the same as `config/mail.ts` reads it', ({
    assert,
  }) => {
    const values = { ...OFF, SMTP_HOST: '   ' }

    assert.deepEqual(
      EnvBlocks.problems((key) => values[key]),
      [],
    )
  })

  test('assert stops the boot naming every empty key', ({ assert }) => {
    const values = { ...OFF, SMTP_HOST: 'smtp.example.com' }

    assert.throws(
      () => EnvBlocks.assert((key) => values[key]),
      /Incomplete environment blocks.*SMTP_FROM.*SMTP_PORT/s,
    )
  })

  test('assert lists the weak secrets with the incomplete blocks, in one error', ({
    assert,
  }) => {
    const values = {
      ...OFF,
      NODE_ENV: 'production',
      SMTP_HOST: 'smtp.example.com',
      APP_KEY: 'short',
    }

    assert.throws(
      () => EnvBlocks.assert((key) => values[key]),
      /Incomplete environment blocks.*SMTP_FROM.*Weak environment secrets.*APP_KEY/s,
    )
  })

  test('a key without trigger set never fails the boot', ({ assert }) => {
    const values = { ...OFF, SMTP_FROM: 'no-reply@example.com' }

    assert.doesNotThrow(() => EnvBlocks.assert((key) => values[key]))
  })

  // DECISIONS.md #921: the gateway's key switches on its block.
  test('with the Asaas key, the environment, the webhook token and the wallet are required', ({
    assert,
  }) => {
    const values = { ...OFF, ASAAS_API_KEY: 'key' }

    assert.deepEqual(
      EnvBlocks.problems((key) => values[key]),
      [
        'asaas: ASAAS_API_KEY is set, so ASAAS_ENVIRONMENT is required',
        'asaas: ASAAS_API_KEY is set, so ASAAS_WEBHOOK_TOKEN is required',
        'asaas: ASAAS_API_KEY is set, so ASAAS_PLATFORM_WALLET_ID is required',
      ],
    )
  })
})
