// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import type * as Http from '#/integrations/tanstack-query/http'
import { accountQueryOptions } from '#/integrations/tanstack-query/queries/account'
import { KIT_PERMISSION, PERMISSIONS, PLATFORM_ROLE } from '@maiyu/shared'
import type { AccountProfileShowResponse, Permission } from '@maiyu/shared'

import { usePermission } from './use-permission'

const request = vi.fn<() => Promise<AccountProfileShowResponse>>()

vi.mock('#/integrations/tanstack-query/http', async (importOriginal) => ({
  ...(await importOriginal<typeof Http>()),
  request: () => request(),
}))

// As contas por grupo, como o perfil as devolve: o servidor já resolveu a união dos grupos em
// `capabilities`. Só permissão do kit: a spec do kit não cita membro do catálogo do projeto.
const inGroups = (
  capabilities: ReadonlyArray<Permission>,
): AccountProfileShowResponse => ({
  id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a01',
  name: 'Ana',
  email: 'ana@mail.com',
  phone: null,
  platformRole: PLATFORM_ROLE.USER,
  avatar: null,
  tenant: null,
  capabilities: [...capabilities],
  isPlatformOwner: false,
})

const NO_GROUP = inGroups([])
const USER_MANAGER = inGroups([KIT_PERMISSION.USERS_MANAGE])
const AUDITOR = inGroups([KIT_PERMISSION.AUDIT_LOGS_READ])
const MANAGER_AND_AUDITOR = inGroups([
  KIT_PERMISSION.USERS_MANAGE,
  KIT_PERMISSION.AUDIT_LOGS_READ,
])
const OWNER: AccountProfileShowResponse = {
  ...NO_GROUP,
  platformRole: PLATFORM_ROLE.OWNER,
  capabilities: [...PERMISSIONS],
  isPlatformOwner: true,
}

type WrapperProps = { readonly children: React.ReactNode }

/** O painel com a conta que o portão do `_private` deixou no cache (`SessionGuard.require`). */
function signedInAs(account: AccountProfileShowResponse | null): {
  readonly queryClient: QueryClient
  readonly wrapper: (props: WrapperProps) => React.JSX.Element
} {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  if (account) queryClient.setQueryData(accountQueryOptions().queryKey, account)

  function Wrapper({ children }: WrapperProps): React.JSX.Element {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  }

  return { queryClient, wrapper: Wrapper }
}

function can(
  account: AccountProfileShowResponse | null,
  permission: Permission,
): boolean {
  const { wrapper } = signedInAs(account)

  return renderHook(() => usePermission(permission), { wrapper }).result.current
}

describe('usePermission', () => {
  it('a conta do grupo que dá a permissão pode; a de outro grupo e a sem grupo, não', () => {
    expect(can(USER_MANAGER, KIT_PERMISSION.USERS_MANAGE)).toBe(true)
    expect(can(AUDITOR, KIT_PERMISSION.USERS_MANAGE)).toBe(false)
    expect(can(NO_GROUP, KIT_PERMISSION.USERS_MANAGE)).toBe(false)
  })

  it('a conta em dois grupos tem a união deles', () => {
    expect(can(MANAGER_AND_AUDITOR, KIT_PERMISSION.USERS_MANAGE)).toBe(true)
    expect(can(MANAGER_AND_AUDITOR, KIT_PERMISSION.AUDIT_LOGS_READ)).toBe(true)
    expect(can(MANAGER_AND_AUDITOR, KIT_PERMISSION.GROUPS_MANAGE)).toBe(false)
  })

  it('a dona da plataforma pode tudo, o mesmo bypass do servidor', () => {
    for (const permission of PERMISSIONS)
      expect(can(OWNER, permission)).toBe(true)
  })

  it('a dona passa pela marca do perfil, mesmo com capabilities vazio', () => {
    expect(
      can({ ...OWNER, capabilities: [] }, KIT_PERMISSION.GROUPS_MANAGE),
    ).toBe(true)
  })

  it('o papel de plataforma sozinho não é permissão: quem decide é o perfil', () => {
    expect(
      can(
        { ...NO_GROUP, platformRole: PLATFORM_ROLE.ADMINISTRATOR },
        KIT_PERMISSION.USERS_MANAGE,
      ),
    ).toBe(false)
  })

  it('sem a conta no cache nega, até o perfil chegar', () => {
    request.mockReturnValue(new Promise(() => {}))

    expect(can(null, KIT_PERMISSION.USERS_MANAGE)).toBe(false)
  })

  it('lê o mesmo cache do portão: o grupo que muda vale assim que o perfil é relido', () => {
    const { queryClient, wrapper } = signedInAs(AUDITOR)
    const { result, rerender } = renderHook(
      () => usePermission(KIT_PERMISSION.USERS_MANAGE),
      { wrapper },
    )
    expect(result.current).toBe(false)

    queryClient.setQueryData(accountQueryOptions().queryKey, USER_MANAGER)
    rerender()

    expect(result.current).toBe(true)
  })
})
