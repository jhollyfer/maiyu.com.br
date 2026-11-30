import { describe, expect, it } from 'vitest'

import { KIT_PERMISSION, PERMISSIONS } from '../../enums/permission.js'
import { PLATFORM_ROLE } from '../../enums/platform-role.js'
import { PlainObject } from '../../plain-object.js'
import { AccountProfileShowResponse } from './profile.response.js'

const PROFILE = {
  id: '0194f1a2-0000-7000-8000-000000000001',
  name: 'Ana',
  email: 'ana@exemplo.com',
  phone: null,
  platformRole: PLATFORM_ROLE.USER,
  avatar: null,
  tenant: null,
  capabilities: [KIT_PERMISSION.USERS_MANAGE],
  isPlatformOwner: false,
}

describe('AccountProfileShowResponse', () => {
  it('carries the capabilities the server resolved and the owner flag', () => {
    const parsed = AccountProfileShowResponse.parse(PROFILE)

    expect(parsed.capabilities).toEqual([KIT_PERMISSION.USERS_MANAGE])
    expect(parsed.isPlatformOwner).toBe(false)
  })

  it('accepts the whole catalog, which is what the platform owner receives', () => {
    const result = AccountProfileShowResponse.safeParse({
      ...PROFILE,
      platformRole: PLATFORM_ROLE.OWNER,
      capabilities: PERMISSIONS,
      isPlatformOwner: true,
    })

    expect(result.success).toBe(true)
  })

  it('keeps parsing when the backend knows a slug this build does not: the catalog grew there first', () => {
    const parsed = AccountProfileShowResponse.parse({
      ...PROFILE,
      capabilities: [KIT_PERMISSION.USERS_MANAGE, 'ADDED_AFTER_THIS_BUILD'],
    })

    expect(parsed.capabilities).toContain(KIT_PERMISSION.USERS_MANAGE)
  })

  it('refuses capabilities that are not a list of texts', () => {
    expect(
      AccountProfileShowResponse.safeParse({ ...PROFILE, capabilities: [1] })
        .success,
    ).toBe(false)
    expect(
      AccountProfileShowResponse.safeParse({
        ...PROFILE,
        capabilities: KIT_PERMISSION.USERS_MANAGE,
      }).success,
    ).toBe(false)
  })

  it('parses the answer of a backend from before the contract: no permission, not the owner', () => {
    const fromOldBackend = PlainObject.omit(PROFILE, [
      'capabilities',
      'isPlatformOwner',
    ])

    const parsed = AccountProfileShowResponse.parse(fromOldBackend)

    expect(parsed.capabilities).toEqual([])
    expect(parsed.isPlatformOwner).toBe(false)
    expect(parsed.platformRole).toBe(PLATFORM_ROLE.USER)
  })

  it('keeps the active membership beside them until the tenant leaves the kit', () => {
    expect(AccountProfileShowResponse.parse(PROFILE).tenant).toBeNull()
  })
})
