import { UserIcon } from '@phosphor-icons/react'
import { expect, test } from 'vitest'

import {
  KIT_PERMISSION,
  PERMISSIONS,
  PLATFORM_ROLE,
  PLATFORM_ROLES,
  STAFF_USER_ROLES,
} from '@maiyu/shared'
import type { Permission, PlatformRole } from '@maiyu/shared'

import { PanelMenu } from './panel-menu'
import type { PanelMenuGroup } from './panel-menu'

const [staff] = STAFF_USER_ROLES
if (!staff) throw new Error('STAFF_USER_ROLES has no member')
const [platform] = PLATFORM_ROLES
if (!platform) throw new Error('PLATFORM_ROLES has no member')

const item = (
  label: string,
  area?: PanelMenuGroup['items'][number]['area'],
) => ({
  to: '/profile' as const,
  label,
  icon: UserIcon,
  area,
})

const MENU: ReadonlyArray<PanelMenuGroup> = [
  {
    label: 'Operação',
    items: [item('Pedidos', { tenant: [staff] }), item('Perfil')],
  },
  { label: 'Plataforma', items: [item('Clientes', { platform: [platform] })] },
]

const account = (
  platformRole: PlatformRole,
  tenant: { role: typeof staff } | null,
) => ({ platformRole, tenant })

test('item sem área aparece para toda conta da sessão', () => {
  const visible = PanelMenu.visible(MENU, account(platform, null))

  expect(visible.flatMap((group) => group.items.map((i) => i.label))).toContain(
    'Perfil',
  )
})

test('o item some quando a conta não passa pela área, pela mesma tabela da guarda', () => {
  const labels = PanelMenu.visible(MENU, account(platform, null)).flatMap(
    (group) => group.items.map((i) => i.label),
  )

  expect(labels).not.toContain('Pedidos')
  expect(labels).toContain('Clientes')
})

test('o grupo que ficou sem item some', () => {
  const anyOther = PLATFORM_ROLES.find((role) => role !== platform)
  if (!anyOther) return

  const visible = PanelMenu.visible(MENU, account(anyOther, { role: staff }))

  expect(visible.map((group) => group.label)).toEqual(['Operação'])
})

// O menu por permissão (`frontend.md` §3.4, DECISIONS.md #1050): o item aponta a regra da área, e a
// conta de cada grupo vê só o que a permissão dela abre. Só permissão do kit na spec do kit.
const PERMISSION_MENU: ReadonlyArray<PanelMenuGroup> = [
  {
    label: 'Acesso',
    items: [
      item('Contas', { permission: KIT_PERMISSION.USERS_MANAGE }),
      item('Grupos', { permission: KIT_PERMISSION.GROUPS_MANAGE }),
    ],
  },
  {
    label: 'Registros',
    items: [item('Auditoria', { permission: KIT_PERMISSION.AUDIT_LOGS_READ })],
  },
  { label: 'Casa', items: [item('Instalação', { owner: true })] },
  { label: 'Conta', items: [item('Perfil')] },
]

const inGroups = (
  capabilities: ReadonlyArray<Permission>,
  isPlatformOwner = false,
) => ({
  platformRole: PLATFORM_ROLE.USER,
  tenant: null,
  capabilities,
  isPlatformOwner,
})

const labelsFor = (account: Parameters<typeof PanelMenu.visible>[1]) =>
  PanelMenu.visible(PERMISSION_MENU, account).flatMap((group) =>
    group.items.map((i) => i.label),
  )

test('o item aparece pela permissão da conta: cada grupo vê só o que a dele abre', () => {
  expect(labelsFor(inGroups([KIT_PERMISSION.USERS_MANAGE]))).toEqual([
    'Contas',
    'Perfil',
  ])
  expect(labelsFor(inGroups([KIT_PERMISSION.AUDIT_LOGS_READ]))).toEqual([
    'Auditoria',
    'Perfil',
  ])
  expect(
    labelsFor(
      inGroups([KIT_PERMISSION.USERS_MANAGE, KIT_PERMISSION.GROUPS_MANAGE]),
    ),
  ).toEqual(['Contas', 'Grupos', 'Perfil'])
})

test('a conta sem grupo vê só o item sem área, e o grupo de menu vazio some', () => {
  const visible = PanelMenu.visible(PERMISSION_MENU, inGroups([]))

  expect(visible.map((group) => group.label)).toEqual(['Conta'])
})

test('a dona da plataforma vê tudo; o catálogo inteiro por grupo não mostra o item só da dona', () => {
  expect(labelsFor(inGroups([], true))).toEqual([
    'Contas',
    'Grupos',
    'Auditoria',
    'Instalação',
    'Perfil',
  ])
  expect(labelsFor(inGroups(PERMISSIONS))).toEqual([
    'Contas',
    'Grupos',
    'Auditoria',
    'Perfil',
  ])
})

test('o papel não abre item de permissão: conta com papel e sem grupo não vê', () => {
  expect(labelsFor(account(platform, { role: staff }))).toEqual(['Perfil'])
})
