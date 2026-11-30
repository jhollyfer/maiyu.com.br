import type { QueryClient } from '@tanstack/react-query'
import { isRedirect } from '@tanstack/react-router'
import { fromPartial } from '@total-typescript/shoehorn'
import { expect, test, vi } from 'vitest'

import {
  HTTPError,
  HTTPErrorCode,
  HTTPStatus,
} from '#/integrations/tanstack-query/http'
import { KIT_PERMISSION, PLATFORM_ROLE, STAFF_USER_ROLES } from '@maiyu/shared'
import type { AccountProfileShowResponse } from '@maiyu/shared'

import type { AreaRule } from './area-capability'
import type { HomeBindingLoader } from './home-binding'
import { SessionGuard } from './session-guard'

// Os vínculos do projeto, que o teste liga e desliga: o kit entrega a lista vazia.
const bindings = vi.hoisted((): { list: Array<HomeBindingLoader> } => ({
  list: [],
}))

vi.mock('#/lib/home-bindings', () => ({
  get HOME_BINDINGS() {
    return bindings.list
  },
}))

vi.mock('#/lib/areas', () => ({
  homeOf: (account: { platformRole: string }) => {
    if ('courier' in account) return { to: '/courier' }

    return { to: `/home-${account.platformRole.toLowerCase()}` }
  },
}))

// The tenant roles are the project's (`shared/src/enums/user-role.ts`): the spec reads one, never names it.
const [staff] = STAFF_USER_ROLES
if (!staff) throw new Error('STAFF_USER_ROLES has no member')

const ACCOUNT: AccountProfileShowResponse = {
  id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a01',
  name: 'Ana',
  email: 'ana@mail.com',
  phone: null,
  platformRole: PLATFORM_ROLE.USER,
  avatar: null,
  tenant: null,
  capabilities: [],
  isPlatformOwner: false,
}

const LOCATION = { publicHref: '/pt-br/orders?page=2' }

function httpError(status: number, code: string): HTTPError {
  return new HTTPError({ message: 'falha', status, code })
}

/** Só o `query` que as guardas chamam: o resto do `QueryClient` não entra na conversa. */
function clientThat(query: () => Promise<unknown>): {
  readonly queryClient: QueryClient
  readonly query: ReturnType<typeof vi.fn>
} {
  const spy = vi.fn(query)

  return { queryClient: fromPartial<QueryClient>({ query: spy }), query: spy }
}

async function thrownBy(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run()
  } catch (error) {
    return error
  }
  return undefined
}

test('require devolve a conta para o contexto da rota, lida como estática', async () => {
  const { queryClient, query } = clientThat(() => Promise.resolve(ACCOUNT))

  const result = await SessionGuard.require({
    context: { queryClient },
    location: LOCATION,
  })

  expect(result).toEqual({ account: ACCOUNT })
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({ staleTime: 'static' }),
  )
})

test.each([HTTPStatus.UNAUTHORIZED, HTTPStatus.FORBIDDEN])(
  'require manda %i para a entrada com o destino atual em ?redirect=',
  async (status) => {
    const { queryClient } = clientThat(() =>
      Promise.reject(httpError(status, HTTPErrorCode.AUTHENTICATION_REQUIRED)),
    )

    const thrown = await thrownBy(() =>
      SessionGuard.require({ context: { queryClient }, location: LOCATION }),
    )

    expect(isRedirect(thrown)).toBe(true)
    if (isRedirect(thrown)) {
      expect(thrown.options.to).toBe('/sign-in')
      expect(thrown.options.search).toEqual({ redirect: LOCATION.publicHref })
    }
  },
)

test('require relança a queda do servidor: não é falta de sessão', async () => {
  const failure = httpError(HTTPStatus.BAD_GATEWAY, HTTPErrorCode.UNKNOWN_ERROR)
  const { queryClient } = clientThat(() => Promise.reject(failure))

  const thrown = await thrownBy(() =>
    SessionGuard.require({ context: { queryClient }, location: LOCATION }),
  )

  expect(thrown).toBe(failure)
})

test('require trata a rede fora como erro, não como sessão vencida', async () => {
  const { queryClient } = clientThat(() => Promise.reject(new TypeError('x')))

  const thrown = await thrownBy(() =>
    SessionGuard.require({ context: { queryClient }, location: LOCATION }),
  )

  expect(isRedirect(thrown)).toBe(false)
  expect(thrown).toBeInstanceOf(HTTPError)
})

test('leaveIfSignedIn deixa passar quem não tem sessão, qualquer que seja o erro', async () => {
  const { queryClient } = clientThat(() =>
    Promise.reject(httpError(HTTPStatus.INTERNAL_SERVER_ERROR, 'X')),
  )

  await expect(
    SessionGuard.leaveIfSignedIn({ context: { queryClient }, search: {} }),
  ).resolves.toBeUndefined()
})

test('leaveIfSignedIn leva quem já entrou ao ?redirect= validado', async () => {
  const { queryClient } = clientThat(() => Promise.resolve(ACCOUNT))

  const thrown = await thrownBy(() =>
    SessionGuard.leaveIfSignedIn({
      context: { queryClient },
      search: { redirect: '/pt-br/orders' },
    }),
  )

  expect(isRedirect(thrown)).toBe(true)
  if (isRedirect(thrown)) expect(thrown.options.href).toBe('/pt-br/orders')
})

test('leaveIfSignedIn sem destino leva à casa da conta', async () => {
  const { queryClient } = clientThat(() => Promise.resolve(ACCOUNT))

  const thrown = await thrownBy(() =>
    SessionGuard.leaveIfSignedIn({ context: { queryClient }, search: {} }),
  )

  expect(isRedirect(thrown)).toBe(true)
  if (isRedirect(thrown))
    expect(thrown.options.to).toBe(
      `/home-${ACCOUNT.platformRole.toLowerCase()}`,
    )
})

const MEMBER: AccountProfileShowResponse = {
  ...ACCOUNT,
  tenant: { id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a02', role: staff },
}

/** A guarda de área com o contexto que o `beforeLoad` entrega: o `queryClient` e a conta. */
function requireAreaOf(account: AccountProfileShowResponse, rule: AreaRule) {
  const { queryClient } = clientThat(() => Promise.resolve(account))

  return SessionGuard.requireArea({ context: { queryClient, account } }, rule)
}

test('requireArea deixa passar o papel no tenant da área', async () => {
  await expect(
    requireAreaOf(MEMBER, { tenant: [staff] }),
  ).resolves.toBeUndefined()
})

test('requireArea deixa passar o papel de plataforma da área, sem vínculo', async () => {
  await expect(
    requireAreaOf(ACCOUNT, { platform: [ACCOUNT.platformRole] }),
  ).resolves.toBeUndefined()
})

test('requireArea da área do cliente deixa passar conta com vínculo e sem vínculo: quem vende também compra', async () => {
  await expect(
    requireAreaOf(MEMBER, { customer: true }),
  ).resolves.toBeUndefined()
  await expect(
    requireAreaOf(ACCOUNT, { customer: true }),
  ).resolves.toBeUndefined()
})

test.each([
  ['papel de fora', MEMBER, { tenant: [] }],
  ['cliente final sem vínculo em área de tenant', ACCOUNT, { tenant: [staff] }],
])(
  'requireArea manda %s para a casa da própria conta',
  async (_, account, rule) => {
    const thrown = await thrownBy(() => requireAreaOf(account, rule))

    // Um `redirect` do router, e não um erro qualquer: é o que o `beforeLoad` transforma em
    // navegação antes de a rota carregar.
    expect(isRedirect(thrown)).toBe(true)
    if (isRedirect(thrown))
      expect(thrown.options.to).toBe(
        `/home-${account.platformRole.toLowerCase()}`,
      )
  },
)

// As contas por grupo, como o perfil as devolve: `capabilities` já é a união dos grupos da conta.
const USER_MANAGER: AccountProfileShowResponse = {
  ...ACCOUNT,
  capabilities: [KIT_PERMISSION.USERS_MANAGE],
}
const AUDITOR: AccountProfileShowResponse = {
  ...ACCOUNT,
  capabilities: [KIT_PERMISSION.AUDIT_LOGS_READ],
}
const OWNER: AccountProfileShowResponse = {
  ...ACCOUNT,
  platformRole: PLATFORM_ROLE.OWNER,
  isPlatformOwner: true,
}
const USERS_AREA = { permission: KIT_PERMISSION.USERS_MANAGE }

test('requireArea por permissão deixa passar a conta do grupo que a dá, sem ler papel', async () => {
  await expect(requireAreaOf(USER_MANAGER, USERS_AREA)).resolves.toBeUndefined()
})

test('requireArea por permissão deixa passar a dona da plataforma, o bypass do servidor', async () => {
  await expect(requireAreaOf(OWNER, USERS_AREA)).resolves.toBeUndefined()
  await expect(requireAreaOf(OWNER, { owner: true })).resolves.toBeUndefined()
})

test('requireArea com authenticated deixa passar qualquer conta da sessão', async () => {
  await expect(
    requireAreaOf(ACCOUNT, { authenticated: true }),
  ).resolves.toBeUndefined()
})

test.each([
  ['a conta de outro grupo', AUDITOR, USERS_AREA],
  ['a conta sem grupo', ACCOUNT, USERS_AREA],
  ['a conta com papel no tenant e sem grupo', MEMBER, USERS_AREA],
  ['quem não é a dona, em área só da dona', USER_MANAGER, { owner: true }],
] as const)(
  'requireArea por permissão manda %s para a casa da própria conta',
  async (_, account, rule) => {
    const thrown = await thrownBy(() => requireAreaOf(account, rule))

    expect(isRedirect(thrown)).toBe(true)
    if (isRedirect(thrown))
      expect(thrown.options.to).toBe(
        `/home-${account.platformRole.toLowerCase()}`,
      )
  },
)

const COURIER_LOADER = {
  key: 'courier',
  load: () => Promise.resolve({ id: 'c1' }),
}

test('requireArea sem vínculo no projeto leva à casa da conta, como antes', async () => {
  bindings.list = []

  const thrown = await thrownBy(() =>
    requireAreaOf(ACCOUNT, { tenant: [staff] }),
  )

  expect(isRedirect(thrown)).toBe(true)
  if (isRedirect(thrown)) expect(thrown.options.to).toBe('/home-user')
})

test('requireArea com vínculo leva à casa do vínculo (o entregador aprovado cai em /courier)', async () => {
  bindings.list = [COURIER_LOADER]

  const thrown = await thrownBy(() =>
    requireAreaOf(ACCOUNT, { tenant: [staff] }),
  )
  bindings.list = []

  expect(isRedirect(thrown)).toBe(true)
  if (isRedirect(thrown)) expect(thrown.options.to).toBe('/courier')
})

test('leaveIfSignedIn com vínculo leva à casa do vínculo; sem vínculo (404), à da conta', async () => {
  const { queryClient } = clientThat(() => Promise.resolve(ACCOUNT))

  bindings.list = [COURIER_LOADER]
  const withBinding = await thrownBy(() =>
    SessionGuard.leaveIfSignedIn({ context: { queryClient }, search: {} }),
  )

  bindings.list = [
    {
      key: 'courier',
      load: () => Promise.reject(httpError(HTTPStatus.NOT_FOUND, 'X')),
    },
  ]
  const without = await thrownBy(() =>
    SessionGuard.leaveIfSignedIn({ context: { queryClient }, search: {} }),
  )
  bindings.list = []

  expect(isRedirect(withBinding) && withBinding.options.to).toBe('/courier')
  expect(isRedirect(without) && without.options.to).toBe('/home-user')
})
