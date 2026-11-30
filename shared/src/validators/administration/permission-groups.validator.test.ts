import { describe, expect, it } from 'vitest'

import { KIT_PERMISSION, PERMISSIONS } from '../../enums/permission.js'
import { ValidationFixture } from '../../validation-fixtures.js'
import { Rule } from '../../validator.js'
import {
  AdministrationPermissionGroupBulkArchiveValidator,
  AdministrationPermissionGroupCreateValidator,
  AdministrationPermissionGroupUpdateValidator,
} from './permission-groups.validator.js'
import {
  AdministrationUserGroupSaveValidator,
  USER_GROUPS_MAX,
} from './user-groups.validator.js'

const CREATE = {
  name: ' Editores ',
  slug: 'editors',
  permissions: [KIT_PERMISSION.USERS_MANAGE],
}

const ID = '0b1f6f0e-6f0a-4c59-9d0c-1e7f5a2b3c4d'

describe('AdministrationPermissionGroupCreateValidator', () => {
  it('when the body has the name, the slug and the permissions, it passes with the name trimmed and no description', () => {
    const result =
      AdministrationPermissionGroupCreateValidator.safeParse(CREATE)

    expect(result.success).toBe(true)
    expect(result.data?.name).toBe('Editores')
    expect(result.data?.description ?? null).toBeNull()
  })

  it('when the slug is a reserved URL segment, it still passes: the group slug is not a segment', () => {
    const result = AdministrationPermissionGroupCreateValidator.safeParse({
      ...CREATE,
      slug: 'administrator',
    })

    expect(result.success).toBe(true)
  })

  it('when the slug has a capital or a space, it refuses at the slug', () => {
    const result = AdministrationPermissionGroupCreateValidator.safeParse({
      ...CREATE,
      slug: 'Meus Editores',
    })

    expect(ValidationFixture.fields(result)).toEqual(['slug'])
  })

  it('when a permission is not a slug of the catalog, it refuses at that item', () => {
    const result = AdministrationPermissionGroupCreateValidator.safeParse({
      ...CREATE,
      permissions: [KIT_PERMISSION.USERS_MANAGE, 'EVERYTHING_MANAGE'],
    })

    expect(ValidationFixture.fields(result)).toEqual(['permissions.1'])
  })

  it('when the list is longer than the catalog, it refuses at the list', () => {
    const result = AdministrationPermissionGroupCreateValidator.safeParse({
      ...CREATE,
      permissions: [...PERMISSIONS, KIT_PERMISSION.USERS_MANAGE],
    })

    expect(ValidationFixture.fields(result)).toEqual(['permissions'])
  })

  it('an empty list of permissions passes: a group may grant nothing', () => {
    const result = AdministrationPermissionGroupCreateValidator.safeParse({
      ...CREATE,
      permissions: [],
    })

    expect(result.success).toBe(true)
  })
})

describe('AdministrationPermissionGroupUpdateValidator', () => {
  it('has no slug: the field is dropped, never forwarded', () => {
    const result = AdministrationPermissionGroupUpdateValidator.safeParse({
      ...CREATE,
      description: 'Quem publica',
    })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({
      name: 'Editores',
      description: 'Quem publica',
      permissions: [KIT_PERMISSION.USERS_MANAGE],
    })
  })

  it('when the name and the permissions are missing, it asks for both', () => {
    const result = AdministrationPermissionGroupUpdateValidator.safeParse({})

    expect(ValidationFixture.fields(result)).toEqual(['name', 'permissions'])
  })
})

describe('AdministrationPermissionGroupBulkArchiveValidator', () => {
  it('when there is no id, it refuses at the list', () => {
    const result = AdministrationPermissionGroupBulkArchiveValidator.safeParse({
      ids: [],
    })

    expect(ValidationFixture.fields(result)).toEqual(['ids'])
  })

  it(`when there are more than ${Rule.BULK_IDS_MAX} ids, it refuses at the list`, () => {
    const result = AdministrationPermissionGroupBulkArchiveValidator.safeParse({
      ids: Array.from({ length: Rule.BULK_IDS_MAX + 1 }, () => ID),
    })

    expect(ValidationFixture.fields(result)).toEqual(['ids'])
  })
})

describe('AdministrationUserGroupSaveValidator', () => {
  it('an empty list passes: it takes the account out of every group', () => {
    const result = AdministrationUserGroupSaveValidator.safeParse({
      groupIds: [],
    })

    expect(result.success).toBe(true)
  })

  it('when an id is not a uuid, it refuses at that item', () => {
    const result = AdministrationUserGroupSaveValidator.safeParse({
      groupIds: [ID, 'editors'],
    })

    expect(ValidationFixture.fields(result)).toEqual(['groupIds.1'])
  })

  it(`when there are more than ${USER_GROUPS_MAX} groups, it refuses at the list`, () => {
    const result = AdministrationUserGroupSaveValidator.safeParse({
      groupIds: Array.from({ length: USER_GROUPS_MAX + 1 }, () => ID),
    })

    expect(ValidationFixture.fields(result)).toEqual(['groupIds'])
  })
})
