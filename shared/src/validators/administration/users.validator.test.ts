import { describe, expect, it } from 'vitest'

import { PLATFORM_ROLE, PLATFORM_ROLE_RANK } from '../../enums/platform-role.js'
import { ValidationFixture } from '../../validation-fixtures.js'
import { Rule } from '../../validator.js'
import {
  AdministrationUserBulkUpdateValidator,
  AdministrationUserCreateValidator,
  AdministrationUserUpdateValidator,
} from './users.validator.js'

const CREATE = {
  name: 'Ana',
  email: 'Ana@Mail.com',
  password: 'Senha@123',
  passwordConfirmation: 'Senha@123',
}

describe('AdministrationUserCreateValidator', () => {
  it('when the body has the e-mail and the password twice, it passes with the e-mail in lowercase', () => {
    const result = AdministrationUserCreateValidator.safeParse(CREATE)

    expect(result.success).toBe(true)
    expect(result.data?.email).toBe('ana@mail.com')
    expect(result.data?.platformRole).toBeUndefined()
  })

  it('when the body has neither the e-mail nor the phone, it asks for both', () => {
    const result = AdministrationUserCreateValidator.safeParse({
      ...CREATE,
      email: '',
    })

    expect(ValidationFixture.fields(result)).toEqual(['email', 'phone'])
  })

  it('when the confirmation differs, it refuses at the confirmation', () => {
    const result = AdministrationUserCreateValidator.safeParse({
      ...CREATE,
      passwordConfirmation: 'Outra@123',
    })

    expect(ValidationFixture.fields(result)).toEqual(['passwordConfirmation'])
  })
})

describe('AdministrationUserUpdateValidator', () => {
  it('when the body carries no field, it asks for one', () => {
    const result = AdministrationUserUpdateValidator.safeParse({})

    expect(ValidationFixture.fields(result)).toEqual([
      'email',
      'name',
      'phone',
      'platformRole',
      'status',
    ])
  })

  it('has no password: the field is dropped, never forwarded', () => {
    const result = AdministrationUserUpdateValidator.safeParse({
      name: 'Ana',
      password: 'Senha@123',
    })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ name: 'Ana' })
  })
})

describe('AdministrationUserBulkUpdateValidator', () => {
  it('when the list is empty or over the ceiling, it refuses at `ids`', () => {
    const over = Array.from(
      { length: Rule.BULK_IDS_MAX + 1 },
      (_, index) =>
        `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    )

    for (const ids of [[], over]) {
      const result = AdministrationUserBulkUpdateValidator.safeParse({
        ids,
        status: 'INACTIVE',
      })
      expect(ValidationFixture.fields(result)).toEqual(['ids'])
    }
  })
})

describe('PLATFORM_ROLE_RANK', () => {
  it('puts the owner above the staff and the staff above everyone else', () => {
    expect(PLATFORM_ROLE_RANK[PLATFORM_ROLE.OWNER]).toBeGreaterThan(
      PLATFORM_ROLE_RANK[PLATFORM_ROLE.ADMINISTRATOR],
    )
    expect(PLATFORM_ROLE_RANK[PLATFORM_ROLE.ADMINISTRATOR]).toBeGreaterThan(
      PLATFORM_ROLE_RANK[PLATFORM_ROLE.USER],
    )
  })
})
