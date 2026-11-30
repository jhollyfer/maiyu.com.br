import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import {
  CityTenantsResponse,
  ErrorEnvelope,
  StorefrontContactCreateResponse,
} from '@maiyu/shared'

import { TenantConfig } from '#config/tenant'
import { body, resetDatabase } from '#tests/http-fixtures'
import { Stored } from '#tests/stored-fixtures'

const VALID = {
  name: 'Ana Souza',
  email: 'ana@exemplo.com',
  phone: '+51 965 123 456',
  projectType: 'mvp',
  stage: 'idea',
  budget: 'from_15k_to_40k',
  message: 'Quero conversar sobre um projeto.',
  locale: 'pt-BR',
} as const

/** The tenant of `TENANT_PROJECT.singleSlug` (`config/tenant.project.ts`), seeded with the owner as its administrator. */
const SINGLE_SLUG = 'maiyu'

/**
 * The public contact form. It has no session, so what is asserted is what it stores, what it
 * refuses without storing and the two barriers a robot meets: the honeypot and the limit by
 * IP. Every refusal is followed by "saved nothing" (`_standards/backend.md` §7).
 */
test.group('storefront/contacts > create', (group) => {
  group.each.setup(() => resetDatabase())
  // The kit's `resetDatabase` runs in the multi-tenant mode; the form is a single-client route
  // (DECISIONS.md #399), so the spec swaps the configured tenant back in.
  group.each.setup(() => {
    app.container.swap(TenantConfig, () => new TenantConfig(SINGLE_SLUG))

    return () => app.container.restore(TenantConfig)
  })

  test('a valid message is saved pending', async ({ client, assert }) => {
    const response = await client.post('/storefront/contacts').json(VALID)

    response.assertStatus(201)
    const receipt = body(response, StorefrontContactCreateResponse)

    const [saved, ...others] = await Stored.contacts()
    assert.lengthOf(others, 0)
    assert.equal(saved?.id, receipt.id)
    assert.deepInclude(saved?.serialize(), {
      name: 'Ana Souza',
      email: 'ana@exemplo.com',
      phone: '+51 965 123 456',
      projectType: 'mvp',
      stage: 'idea',
      budget: 'from_15k_to_40k',
      message: 'Quero conversar sobre um projeto.',
      locale: 'pt-BR',
      answeredAt: null,
    })
  })

  test('a message without a phone is saved with the phone empty', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post('/storefront/contacts')
      .json({ ...VALID, phone: null })

    response.assertStatus(201)
    const [saved] = await Stored.contacts()
    assert.isNull(saved?.phone)
  })

  test('the message is stored in the single-client tenant, owned by nobody', async ({
    client,
    assert,
  }) => {
    const tenants = await client.get('/storefront/cities/any/tenants')
    const [tenant, ...others] = body(tenants, CityTenantsResponse)
    assert.lengthOf(others, 0)

    const response = await client.post('/storefront/contacts').json(VALID)

    response.assertStatus(201)
    const [saved] = await Stored.contacts()
    assert.equal(saved?.tenantId, tenant?.id)
    assert.isNull(saved?.customerId)
  })

  test('answers 404 and saves nothing when the configured tenant does not exist', async ({
    client,
    assert,
  }) => {
    app.container.swap(TenantConfig, () => new TenantConfig('ghost'))

    const response = await client.post('/storefront/contacts').json(VALID)

    response.assertStatus(404)
    assert.lengthOf(await Stored.contacts(), 0)
  })

  test('an invalid field answers 422 and saves nothing', async ({
    client,
    assert,
  }) => {
    // Five requests, the ceiling of the hourly limit: a sixth would answer 429 and measure the
    // limiter instead of the validator. So the four per-field refusals of the first cases share
    // one request, and the freed ones hold the backend's own bounds (`contacts.validator.ts`,
    // a different schema from the shared Zod one): a loose `minLength`/`maxLength` there would
    // stay green on every other check.
    const longEmail = `ana@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.${'e'.repeat(55)}.com`
    assert.lengthOf(longEmail, 255)

    const invalid = [
      {
        payload: {},
        fields: [
          'budget',
          'email',
          'locale',
          'message',
          'name',
          'projectType',
          'stage',
        ],
      },
      {
        payload: {
          ...VALID,
          name: 'a'.repeat(121),
          email: 'ana',
          phone: 'ligue 9798431',
          projectType: 'website',
          stage: 'later',
          budget: '1000',
          message: '         ',
          locale: 'fr',
        },
        fields: [
          'budget',
          'email',
          'locale',
          'message',
          'name',
          'phone',
          'projectType',
          'stage',
        ],
      },
      { payload: { ...VALID, message: 'a'.repeat(9) }, fields: ['message'] },
      { payload: { ...VALID, message: 'a'.repeat(5001) }, fields: ['message'] },
      { payload: { ...VALID, email: longEmail }, fields: ['email'] },
    ]

    for (const { payload, fields } of invalid) {
      const response = await client
        .post('/storefront/contacts')
        .unsafeJson(payload)

      response.assertStatus(422)
      assert.deepEqual(
        Object.keys(body(response, ErrorEnvelope).errors ?? {}).sort(),
        fields,
      )
    }

    assert.lengthOf(await Stored.contacts(), 0)
  })

  test('a filled honeypot answers 201 and saves nothing', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post('/storefront/contacts')
      .json({ ...VALID, website: 'http://spam.example' })

    response.assertStatus(201)
    // The same receipt shape as a person gets, so the robot learns nothing.
    assert.sameMembers(
      Object.keys(body(response, StorefrontContactCreateResponse)),
      ['id', 'createdAt'],
    )
    assert.lengthOf(await Stored.contacts(), 0)
  })

  test('the sixth message from the same address in an hour answers 429', async ({
    client,
    assert,
  }) => {
    for (let sent = 1; sent <= 5; sent += 1) {
      const accepted = await client.post('/storefront/contacts').json(VALID)

      accepted.assertStatus(201)
    }

    const response = await client.post('/storefront/contacts').json(VALID)

    response.assertStatus(429)
    assert.equal(body(response, ErrorEnvelope).code, 'TOO_MANY_REQUESTS')
    assert.lengthOf(await Stored.contacts(), 5)
  })

  test('a write from another origin answers 403 and saves nothing', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post('/storefront/contacts')
      .header('origin', 'http://intruder.example')
      .json(VALID)

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, 'ORIGIN_NOT_ALLOWED')
    assert.lengthOf(await Stored.contacts(), 0)
  })
})
