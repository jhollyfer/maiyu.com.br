import type { QueryClient } from '@tanstack/react-query'
import { fromPartial } from '@total-typescript/shoehorn'
import { expect, test } from 'vitest'

import { HTTPError, HTTPStatus } from '#/integrations/tanstack-query/http'
import { PLATFORM_ROLE } from '@maiyu/shared'

import type { AreaAccount } from './area-capability'
import { HomeBinding } from './home-binding'
import type { HomeBindingLoader } from './home-binding'

const ACCOUNT: AreaAccount = { platformRole: PLATFORM_ROLE.USER, tenant: null }
const QUERY_CLIENT = fromPartial<QueryClient>({})

function loaderThat(load: () => Promise<unknown>): HomeBindingLoader {
  return { key: 'courier', load }
}

function failure(status: number): HTTPError {
  return new HTTPError({ message: 'falha', status, code: 'X' })
}

test('sem loader (o padrão do kit) a conta volta como é', async () => {
  const account = await HomeBinding.resolve(QUERY_CLIENT, ACCOUNT, [])

  expect(account).toEqual(ACCOUNT)
})

test('com vínculo, a conta ganha o campo da chave do loader', async () => {
  const account = await HomeBinding.resolve(QUERY_CLIENT, ACCOUNT, [
    loaderThat(() => Promise.resolve({ id: 'c1' })),
  ])

  expect(account).toEqual({ ...ACCOUNT, courier: { id: 'c1' } })
})

test.each([HTTPStatus.FORBIDDEN, HTTPStatus.NOT_FOUND])(
  'um %i do recurso é "sem vínculo": a conta volta como é',
  async (status) => {
    const account = await HomeBinding.resolve(QUERY_CLIENT, ACCOUNT, [
      loaderThat(() => Promise.reject(failure(status))),
    ])

    expect(account).toEqual(ACCOUNT)
    expect('courier' in account).toBe(false)
  },
)

test('queda do servidor sobe: não é "sem vínculo"', async () => {
  await expect(
    HomeBinding.resolve(QUERY_CLIENT, ACCOUNT, [
      loaderThat(() => Promise.reject(failure(HTTPStatus.BAD_GATEWAY))),
    ]),
  ).rejects.toBeInstanceOf(HTTPError)
})

test('um loader nunca troca o que a conta já tem', () => {
  const account = HomeBinding.compose(ACCOUNT, [
    { key: 'platformRole', value: 'FAKE' },
    { key: 'courier', value: undefined },
  ])

  expect(account).toEqual(ACCOUNT)
})
