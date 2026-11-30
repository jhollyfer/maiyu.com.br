import { test } from '@japa/runner'

import { CitiesListResponse, CityResponse } from '@maiyu/shared'

import {
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'

const CITY = {
  name: 'São Paulo de Olivença',
  state: 'AM',
  slug: 'sao-paulo-de-olivenca',
  timeZone: 'America/Eirunepe',
  latitude: -3.38,
  longitude: -68.87,
  south: -3.4,
  west: -68.9,
  north: -3.36,
  east: -68.85,
}

test.group('platform/cities > update', (group) => {
  group.each.setup(() => resetDatabase())

  test('the owner makes a city the default, and only that one holds the flag', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const created = await client
      .post('/platform/cities')
      .cookies(session)
      .json({ ...CITY, isDefault: true })
    const other = await client
      .post('/platform/cities')
      .cookies(session)
      .json({ ...CITY, slug: 'outra-cidade' })
    const otherId = body(other, CityResponse).id

    const update = await client
      .put(`/platform/cities/${otherId}`)
      .cookies(session)
      .json({ ...CITY, slug: 'outra-cidade', isDefault: true })
    const list = await client.get('/storefront/cities')

    created.assertStatus(201)
    update.assertStatus(200)
    assert.isTrue(body(update, CityResponse).isDefault)
    assert.deepEqual(
      body(list, CitiesListResponse)
        .filter((city) => city.isDefault)
        .map((city) => city.slug),
      ['outra-cidade'],
    )
  })

  test('saving a city without the flag takes it off', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const created = await client
      .post('/platform/cities')
      .cookies(session)
      .json({ ...CITY, isDefault: true })
    const id = body(created, CityResponse).id

    const update = await client
      .put(`/platform/cities/${id}`)
      .cookies(session)
      .json(CITY)

    update.assertStatus(200)
    assert.isFalse(body(update, CityResponse).isDefault)
  })
})
