// @vitest-environment jsdom

import {
  noop,
  QueryClient,
  QueryClientProvider,
  queryOptions,
} from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { expect, test, vi } from 'vitest'

import {
  HTTPError,
  HTTPErrorCode,
  HTTPStatus,
} from '#/integrations/tanstack-query/http'
import { accountKeys } from '#/integrations/tanstack-query/queries/account'
import { AccountStore } from '#/lib/account-store'

import { useSessionExpiryRedirect } from './-use-session-expiry-redirect'

vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({
    // Getter: o router é lido na hora do erro, não na montagem do hook.
    state: {
      get status() {
        return status
      },
      location: { publicHref: '/pt-br/orders' },
    },
  }),
}))

let status: 'idle' | 'pending' = 'idle'

const failing = (status: number, key: string) =>
  queryOptions({
    queryKey: [key, status],
    queryFn: () =>
      Promise.reject(
        new HTTPError({
          message: 'falha',
          status,
          code: HTTPErrorCode.AUTHENTICATION_REQUIRED,
        }),
      ),
    retry: false,
  })

// A falha se dispara por `queryClient.query(...).catch(noop)`, o prefetch da doc
// (_doc-lib/tanstack-query.md#guides/prefetching, tanstack-query#22): `prefetchQuery` está deprecated.
function setup() {
  status = 'idle'
  const client = new QueryClient()
  const signIn = vi.fn(() => Promise.resolve())
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
  renderHook(() => useSessionExpiryRedirect({ signIn }), { wrapper })

  return { client, signIn }
}

test('um 401 que chega no meio do uso leva à entrada com a tela de agora, como o navegador a vê', async () => {
  const { client, signIn } = setup()

  await client.query(failing(HTTPStatus.UNAUTHORIZED, 'a')).catch(noop)

  await waitFor(() => expect(signIn).toHaveBeenCalledWith('/pt-br/orders'))
})

test('vários 401 juntos viram um redirecionamento só', async () => {
  const { client, signIn } = setup()

  await Promise.all([
    client.query(failing(HTTPStatus.UNAUTHORIZED, 'a')).catch(noop),
    client.query(failing(HTTPStatus.UNAUTHORIZED, 'b')).catch(noop),
  ])

  await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1))
})

test('a conta sai do cache antes do redirecionamento, senão a guarda inversa da entrada a leria e voltaria ao painel', async () => {
  const { client, signIn } = setup()
  client.setQueryData(accountKeys.profile(), { name: 'Ana' })

  await client.query(failing(HTTPStatus.UNAUTHORIZED, 'a')).catch(noop)

  await waitFor(() => expect(signIn).toHaveBeenCalled())
  expect(client.getQueryData(accountKeys.profile())).toBeUndefined()
})

test('a sessão que vence leva do navegador o que era da conta: quem entrar depois não o encontra', async () => {
  const draft = AccountStore.key('draft', '42')
  window.localStorage.setItem(draft, 'rascunho da conta')
  window.localStorage.setItem('theme', 'dark')
  window.sessionStorage.setItem('list-search:/orders', '?status=PENDING')
  const { client, signIn } = setup()

  await client.query(failing(HTTPStatus.UNAUTHORIZED, 'orders')).catch(noop)
  await waitFor(() => expect(signIn).toHaveBeenCalled())

  expect(window.localStorage.getItem(draft)).toBeNull()
  expect(window.sessionStorage.getItem('list-search:/orders')).toBeNull()
  expect(window.localStorage.getItem('theme')).toBe('dark')
  window.localStorage.clear()
})

test('403 não é sessão vencida e não apaga o que é da conta', async () => {
  const draft = AccountStore.key('draft', '42')
  window.localStorage.setItem(draft, 'rascunho da conta')
  const { client, signIn } = setup()

  await client.query(failing(HTTPStatus.FORBIDDEN, 'reports')).catch(noop)

  expect(signIn).not.toHaveBeenCalled()
  expect(window.localStorage.getItem(draft)).toBe('rascunho da conta')
  window.localStorage.clear()
})

test('403 é falta de permissão para aquela ação, não sessão vencida: fica com a tela', async () => {
  const { client, signIn } = setup()

  await client.query(failing(HTTPStatus.FORBIDDEN, 'a')).catch(noop)

  expect(signIn).not.toHaveBeenCalled()
})

test('com uma navegação em curso o 401 fica com a guarda da rota: sair não manda a entrada para ela mesma', async () => {
  const { client, signIn } = setup()
  status = 'pending'

  await client.query(failing(HTTPStatus.UNAUTHORIZED, 'a')).catch(noop)

  expect(signIn).not.toHaveBeenCalled()
})
