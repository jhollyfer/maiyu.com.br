import { expect, test } from 'vitest'

import { PLATFORM_ROLE, STAFF_USER_ROLES } from '@maiyu/shared'

import type { AreaAccount } from './area-capability'
import { ShellChoice } from './shell-choice'
import type { ShellMatch } from './shell-choice'

const [staff] = STAFF_USER_ROLES
if (!staff) throw new Error('STAFF_USER_ROLES has no member')

const BUYER: AreaAccount = { platformRole: PLATFORM_ROLE.USER, tenant: null }
const OPERATOR: AreaAccount = {
  platformRole: PLATFORM_ROLE.USER,
  tenant: { role: staff },
}

test('a rota que declara consumer monta a casca do consumidor para qualquer conta', () => {
  const matches = [
    { staticData: {} },
    { staticData: { shell: 'consumer' } },
  ] satisfies ReadonlyArray<ShellMatch>

  expect(ShellChoice.isConsumer(matches, BUYER)).toBe(true)
  expect(ShellChoice.isConsumer(matches, OPERATOR)).toBe(true)
})

test('a rota de toda conta (account) segue quem a conta é', () => {
  const matches = [
    { staticData: { shell: 'account' } },
  ] satisfies ReadonlyArray<ShellMatch>

  expect(ShellChoice.isConsumer(matches, BUYER)).toBe(true)
  expect(ShellChoice.isConsumer(matches, OPERATOR)).toBe(false)
})

test('sem declaração a casca é o painel', () => {
  expect(ShellChoice.isConsumer([{ staticData: {} }, {}], BUYER)).toBe(false)
  expect(ShellChoice.isConsumer([], BUYER)).toBe(false)
})
