import { UserIcon } from '@phosphor-icons/react'
import { expect, test } from 'vitest'

import { KIT_PERMISSION, PLATFORM_ROLE, STAFF_USER_ROLES } from '@maiyu/shared'
import type { Permission } from '@maiyu/shared'

import { ConsumerMenu } from './consumer-menu'
import type { PanelMenuItem } from './panel-menu'

const [staff] = STAFF_USER_ROLES
if (!staff) throw new Error('STAFF_USER_ROLES has no member')

const item = (label: string, area?: PanelMenuItem['area']): PanelMenuItem => ({
  to: '/profile',
  label,
  icon: UserIcon,
  area,
})
const ITEMS = [
  item('Pedidos', { customer: true }),
  item('Perfil'),
  item('Equipe', { tenant: [staff] }),
]

test('o comprador vê os itens da área dele e os sem área', () => {
  const buyer = { platformRole: PLATFORM_ROLE.USER, tenant: null }

  expect(ConsumerMenu.visible(ITEMS, buyer).map((i) => i.label)).toEqual([
    'Pedidos',
    'Perfil',
  ])
})

test('quem tem vínculo também vê o item da área do cliente: quem vende também compra', () => {
  const operator = { platformRole: PLATFORM_ROLE.USER, tenant: { role: staff } }

  expect(ConsumerMenu.visible(ITEMS, operator).map((i) => i.label)).toEqual([
    'Pedidos',
    'Perfil',
    'Equipe',
  ])
})

test('a equipe da plataforma vê o item da área do cliente, sem o da equipe do tenant', () => {
  const owner = { platformRole: PLATFORM_ROLE.OWNER, tenant: null }

  expect(ConsumerMenu.visible(ITEMS, owner).map((i) => i.label)).toEqual([
    'Pedidos',
    'Perfil',
  ])
})

test('o item por permissão aparece para a conta do grupo que a dá e para a dona da plataforma', () => {
  const items = [
    item('Pedidos', { authenticated: true }),
    item('Conferir', { permission: KIT_PERMISSION.AUDIT_LOGS_READ }),
  ]
  const account = { platformRole: PLATFORM_ROLE.USER, tenant: null }
  const labels = (
    capabilities: ReadonlyArray<Permission>,
    isPlatformOwner = false,
  ) =>
    ConsumerMenu.visible(items, {
      ...account,
      capabilities,
      isPlatformOwner,
    }).map((i) => i.label)

  expect(labels([])).toEqual(['Pedidos'])
  expect(labels([KIT_PERMISSION.AUDIT_LOGS_READ])).toEqual([
    'Pedidos',
    'Conferir',
  ])
  expect(labels([], true)).toEqual(['Pedidos', 'Conferir'])
})
