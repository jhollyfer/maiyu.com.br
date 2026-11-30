import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import {
  AccountProfileShowResponse,
  KIT_PERMISSION,
  PERMISSIONS,
  PLATFORM_ROLE,
  PLATFORM_ROLES,
  STAFF_USER_ROLES,
} from '@maiyu/shared'
import type { Permission, PlatformRole } from '@maiyu/shared'

import { AreaCapability } from './area-capability'
import type { AreaAccount } from './area-capability'

// The tenant roles are the project's (`shared/src/enums/user-role.ts`): the spec reads one, never names it.
const [staff] = STAFF_USER_ROLES
if (!staff) throw new Error('STAFF_USER_ROLES has no member')
const [platform] = PLATFORM_ROLES
if (!platform) throw new Error('PLATFORM_ROLES has no member')

const member = (platformRole: PlatformRole): AreaAccount => ({
  platformRole,
  tenant: { role: staff },
})
const customer = (platformRole: PlatformRole): AreaAccount => ({
  platformRole,
  tenant: null,
})

test('allows lê a tabela da área: papel no tenant ou papel de plataforma', () => {
  expect(AreaCapability.allows(member(platform), { tenant: [staff] })).toBe(
    true,
  )
  expect(
    AreaCapability.allows(customer(platform), { platform: [platform] }),
  ).toBe(true)
  expect(AreaCapability.allows(customer(platform), { tenant: [staff] })).toBe(
    false,
  )
  expect(AreaCapability.allows(member(platform), { tenant: [] })).toBe(false)
  expect(AreaCapability.allows(member(platform), {})).toBe(false)
})

test('customer: qualquer conta autenticada entra, com ou sem vínculo e em qualquer papel de plataforma', () => {
  const rule = { customer: true }

  for (const platformRole of Object.values(PLATFORM_ROLE)) {
    expect(AreaCapability.allows(customer(platformRole), rule)).toBe(true)
    expect(AreaCapability.allows(member(platformRole), rule)).toBe(true)
  }
  expect(
    AreaCapability.allows(customer(PLATFORM_ROLE.USER), { tenant: [staff] }),
  ).toBe(false)
})

test('isCustomer decide a casa e o menu padrão: só a conta comum sem vínculo', () => {
  expect(AreaCapability.isCustomer(customer(PLATFORM_ROLE.USER))).toBe(true)
  expect(AreaCapability.isCustomer(member(PLATFORM_ROLE.USER))).toBe(false)
  expect(AreaCapability.isCustomer(customer(PLATFORM_ROLE.OWNER))).toBe(false)
  expect(AreaCapability.isCustomer(customer(PLATFORM_ROLE.ADMINISTRATOR))).toBe(
    false,
  )
})

// As contas por grupo, como o perfil as devolve (`GET /account/profile`): o servidor já resolveu a
// união dos grupos em `capabilities`, e a regra só a lê. Só permissão do kit: a spec do kit não cita
// membro do catálogo do projeto (`backend.md` §4.14).
const inGroups = (
  capabilities: ReadonlyArray<Permission>,
  isPlatformOwner = false,
): AreaAccount => ({
  platformRole: PLATFORM_ROLE.USER,
  tenant: null,
  capabilities,
  isPlatformOwner,
})

const NO_GROUP = inGroups([])
const USER_MANAGER = inGroups([KIT_PERMISSION.USERS_MANAGE])
const AUDITOR = inGroups([KIT_PERMISSION.AUDIT_LOGS_READ])
const EVERY_PERMISSION = inGroups(PERMISSIONS)
const OWNER: AreaAccount = {
  platformRole: PLATFORM_ROLE.OWNER,
  tenant: null,
  capabilities: [],
  isPlatformOwner: true,
}

test('can lê capabilities: só a conta cujo grupo dá a permissão', () => {
  expect(AreaCapability.can(USER_MANAGER, KIT_PERMISSION.USERS_MANAGE)).toBe(
    true,
  )
  expect(AreaCapability.can(AUDITOR, KIT_PERMISSION.USERS_MANAGE)).toBe(false)
  expect(AreaCapability.can(NO_GROUP, KIT_PERMISSION.USERS_MANAGE)).toBe(false)
})

test('can tem o bypass do servidor: só a dona da plataforma passa sem a permissão', () => {
  for (const permission of PERMISSIONS)
    expect(AreaCapability.can(OWNER, permission)).toBe(true)

  // O papel de plataforma sozinho não é o bypass: quem diz é o `isPlatformOwner` do perfil.
  expect(
    AreaCapability.can(
      { platformRole: PLATFORM_ROLE.OWNER, tenant: null },
      KIT_PERMISSION.USERS_MANAGE,
    ),
  ).toBe(false)
})

test('can nega a conta sem capabilities (o Actor montado fora do perfil)', () => {
  expect(
    AreaCapability.can(
      customer(PLATFORM_ROLE.USER),
      KIT_PERMISSION.USERS_MANAGE,
    ),
  ).toBe(false)
})

test('allows com permission: a área é a permissão do catálogo, não o papel', () => {
  const rule = { permission: KIT_PERMISSION.USERS_MANAGE }

  expect(AreaCapability.allows(USER_MANAGER, rule)).toBe(true)
  expect(AreaCapability.allows(EVERY_PERMISSION, rule)).toBe(true)
  expect(AreaCapability.allows(OWNER, rule)).toBe(true)
  expect(AreaCapability.allows(AUDITOR, rule)).toBe(false)
  expect(AreaCapability.allows(NO_GROUP, rule)).toBe(false)
  // O papel no tenant não abre área de permissão.
  expect(AreaCapability.allows(member(PLATFORM_ROLE.ADMINISTRATOR), rule)).toBe(
    false,
  )
})

test('allows com owner: só a dona da plataforma, nem quem tem o catálogo inteiro por grupo', () => {
  const rule = { owner: true } as const

  expect(AreaCapability.allows(OWNER, rule)).toBe(true)
  expect(AreaCapability.allows(EVERY_PERMISSION, rule)).toBe(false)
  expect(AreaCapability.allows(NO_GROUP, rule)).toBe(false)
})

test('allows com authenticated: qualquer conta da sessão, com ou sem grupo', () => {
  const rule = { authenticated: true } as const

  for (const account of [NO_GROUP, USER_MANAGER, OWNER, member(platform)])
    expect(AreaCapability.allows(account, rule)).toBe(true)
})

test('a regra por papel segue valendo ao lado da permissão, até as rotas trocarem', () => {
  expect(
    AreaCapability.allows(member(platform), {
      tenant: [staff],
      permission: KIT_PERMISSION.USERS_MANAGE,
    }),
  ).toBe(true)
  expect(
    AreaCapability.allows(USER_MANAGER, {
      tenant: [staff],
      permission: KIT_PERMISSION.USERS_MANAGE,
    }),
  ).toBe(true)
  expect(AreaCapability.allows(NO_GROUP, { tenant: [staff] })).toBe(false)
})

test('isCustomer: quem está em grupo com permissão opera, não é só comprador', () => {
  expect(AreaCapability.isCustomer(NO_GROUP)).toBe(true)
  expect(AreaCapability.isCustomer(USER_MANAGER)).toBe(false)
  expect(AreaCapability.isCustomer(OWNER)).toBe(false)
})

test('slug que este build não conhece é ignorado: a dona segue entrando com o catálogo maior', () => {
  // Backend novo contra frontend antigo: o catálogo cresceu lá, e a dona recebe o catálogo inteiro.
  const fromNewerBackend = AccountProfileShowResponse.parse({
    id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a01',
    name: 'Ana',
    email: 'ana@mail.com',
    phone: null,
    platformRole: PLATFORM_ROLE.OWNER,
    avatar: null,
    tenant: null,
    capabilities: [...PERMISSIONS, 'ADDED_AFTER_THIS_BUILD'],
    isPlatformOwner: true,
  })
  const manager = { ...fromNewerBackend, isPlatformOwner: false }

  for (const permission of PERMISSIONS) {
    expect(AreaCapability.can(fromNewerBackend, permission)).toBe(true)
    expect(AreaCapability.can(manager, permission)).toBe(true)
  }
  expect(AreaCapability.allows(fromNewerBackend, { owner: true })).toBe(true)
  expect(AreaCapability.isCustomer(manager)).toBe(false)
})

test('perfil de backend de antes do contrato: o painel por papel segue abrindo', () => {
  // Frontend novo contra backend antigo, no meio de um deploy: a resposta vem sem `capabilities` e
  // sem `isPlatformOwner`, passa no schema pelo default e as áreas por papel leem o que sempre leram.
  const fromOldBackend = AccountProfileShowResponse.parse({
    id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a01',
    name: 'Ana',
    email: 'ana@mail.com',
    phone: null,
    platformRole: platform,
    avatar: null,
    tenant: { id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a02', role: staff },
  })

  expect(AreaCapability.allows(fromOldBackend, { tenant: [staff] })).toBe(true)
  expect(AreaCapability.allows(fromOldBackend, { platform: [platform] })).toBe(
    true,
  )
  expect(AreaCapability.allows(fromOldBackend, { customer: true })).toBe(true)
  expect(
    AreaCapability.allows(fromOldBackend, {
      permission: KIT_PERMISSION.USERS_MANAGE,
    }),
  ).toBe(false)
})

test('não importa nada de #/lib/areas: o homeOf do projeto usa AreaCapability sem ciclo', () => {
  // O `homeOf` do projeto pode decidir a casa com `AreaCapability.allows`; um import de volta,
  // mesmo de tipo, convida o ciclo em runtime que a régua proíbe (DECISIONS.md #764).
  const source = readFileSync(
    join(import.meta.dirname, 'area-capability.ts'),
    'utf8',
  )

  expect(source).not.toMatch(/from\s+['"](?:#\/lib\/areas|\.\/areas)['"]/)
})
