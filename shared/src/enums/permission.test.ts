import { describe, expect, it } from 'vitest'

import {
  KIT_PERMISSION,
  PERMISSION,
  PERMISSIONS,
  PermissionCatalog,
  PROJECT_PERMISSION,
} from './permission.js'

// The project's permissions are an extension point: the test reads whatever the project defines
// and never quotes a member of `PROJECT_PERMISSION` (DECISIONS.md #416).
describe('PERMISSION', () => {
  it('has no slug that both the kit and the project declare', () => {
    expect(
      PermissionCatalog.duplicates(KIT_PERMISSION, PROJECT_PERMISSION),
    ).toEqual([])
  })

  it('keeps every slug of the kit and of the project', () => {
    const expected = [
      ...Object.values(KIT_PERMISSION),
      ...Object.values(PROJECT_PERMISSION),
    ]

    expect([...PERMISSIONS].toSorted()).toEqual(expected.toSorted())
  })

  it('follows the slug convention, the value equal to the key', () => {
    expect(PermissionCatalog.malformed(PERMISSION)).toEqual([])
  })

  it('puts every slug in exactly one area of the groups screen', () => {
    const listed = PermissionCatalog.areas().flatMap((area) => area.slugs)

    expect(listed.toSorted()).toEqual([...PERMISSIONS].toSorted())
  })
})

describe('PermissionCatalog.duplicates', () => {
  it('when two catalogs declare the same slug, reports it', () => {
    const kit = { USERS_MANAGE: 'USERS_MANAGE', GROUPS_MANAGE: 'GROUPS_MANAGE' }
    const project = {
      USERS_MANAGE: 'USERS_MANAGE',
      NOTES_MANAGE: 'NOTES_MANAGE',
    }

    expect(PermissionCatalog.duplicates(kit, project)).toEqual(['USERS_MANAGE'])
  })

  it('when the project reuses a kit value under another key, reports the value', () => {
    const kit = { USERS_MANAGE: 'USERS_MANAGE' }
    const project = { PEOPLE_MANAGE: 'USERS_MANAGE' }

    expect(PermissionCatalog.duplicates(kit, project)).toEqual(['USERS_MANAGE'])
  })

  it('when the catalogs are disjoint, reports nothing', () => {
    const kit = { USERS_MANAGE: 'USERS_MANAGE' }
    const project = { NOTES_MANAGE: 'NOTES_MANAGE' }

    expect(PermissionCatalog.duplicates(kit, project)).toEqual([])
  })
})

describe('PermissionCatalog.malformed', () => {
  it('reports a value different from the key and a slug out of the convention', () => {
    const catalog = {
      NOTES_MANAGE: 'NOTES_MANAGE',
      NOTES_DELETE: 'NOTES_REMOVE',
      manage_notes: 'manage_notes',
      NOTES: 'NOTES',
    }

    expect(PermissionCatalog.malformed(catalog)).toEqual([
      'NOTES',
      'NOTES_DELETE',
      'manage_notes',
    ])
  })
})

describe('PermissionCatalog.isPermission', () => {
  it('accepts a slug of the catalog and refuses any other text', () => {
    expect(PermissionCatalog.isPermission(KIT_PERMISSION.GROUPS_MANAGE)).toBe(
      true,
    )
    expect(PermissionCatalog.isPermission('__not_a_permission__')).toBe(false)
    expect(PermissionCatalog.isPermission('groups_manage')).toBe(false)
  })
})
