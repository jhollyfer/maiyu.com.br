import { randomUUID } from 'node:crypto'

import { ACTIVE_STATUS, type ActiveStatus, type UserRole } from '@maiyu/shared'

import City from '#models/city'
import Tenant from '#models/tenant'
import TenantMembership from '#models/tenant-membership'
import type User from '#models/user'
import { TENANT_TYPE_FIXTURE } from '#tests/role-fixtures'

/**
 * The cities the kit's specs build on, whatever the project seeds (`database/data/cities.project.ts`,
 * DECISIONS.md #849): three towns of the Alto Solimões, so a project that changes its list breaks no
 * kit spec.
 */
export const FIXTURE_CITIES = [
  {
    name: 'Benjamin Constant',
    state: 'AM',
    slug: 'benjamin-constant',
    timeZone: 'America/Eirunepe',
    latitude: -4.3831,
    longitude: -70.0311,
    south: -4.4,
    west: -70.06,
    north: -4.36,
    east: -70.0,
  },
  {
    name: 'Atalaia do Norte',
    state: 'AM',
    slug: 'atalaia-do-norte',
    timeZone: 'America/Eirunepe',
    latitude: -4.3717,
    longitude: -70.1917,
    south: -4.39,
    west: -70.21,
    north: -4.35,
    east: -70.17,
  },
  {
    name: 'Tabatinga',
    state: 'AM',
    slug: 'tabatinga',
    timeZone: 'America/Eirunepe',
    latitude: -4.2525,
    longitude: -69.9383,
    south: -4.28,
    west: -69.97,
    north: -4.21,
    east: -69.9,
  },
] as const

/** The tenant every spec signs in to unless it asks for another (DECISIONS.md #390). */
export const DEFAULT_TENANT_SLUG = 'cliente-de-teste'

/**
 * The tenant fixtures. A class with only `static`, like `LucidMapping`: the specs build tenants
 * straight in the database, as the factory builds accounts.
 */
export class Tenants {
  /** A fixture city; `firstOrCreate`, so the one the project seeded is reused and the rest is created. */
  static async city(slug: string = 'benjamin-constant'): Promise<City> {
    const seed = FIXTURE_CITIES.find((each) => each.slug === slug)
    if (!seed) throw new Error(`no fixture city ${slug}`)

    return City.firstOrCreate({ slug }, seed)
  }

  /** The default tenant: the one `signInWithFactory` and `storageRow` share. */
  static async fallback(): Promise<Tenant> {
    const city = await Tenants.city()

    return Tenant.firstOrCreate(
      { cityId: city.id, slug: DEFAULT_TENANT_SLUG },
      {
        name: 'Cliente de teste',
        type: TENANT_TYPE_FIXTURE,
        status: ACTIVE_STATUS.ACTIVE,
      },
    )
  }

  /**
   * The tenant of an E2E run (DECISIONS.md #711): in the single-client mode the one `TenantConfig.singleSlug`
   * names, because that is where the public anonymous writes land and the staff of the run must
   * see them; otherwise the default one. An existing tenant of that slug is reused as it is.
   */
  static async forE2e(singleSlug: string | null): Promise<Tenant> {
    if (singleSlug === null) return Tenants.fallback()

    const existing = await Tenant.query().where('slug', singleSlug).first()
    if (existing) return existing

    const city = await Tenants.city()

    return Tenant.create({
      name: 'Cliente único',
      slug: singleSlug,
      type: TENANT_TYPE_FIXTURE,
      cityId: city.id,
      status: ACTIVE_STATUS.ACTIVE,
    })
  }

  /** Another tenant, optionally under a parent. */
  static async create(
    attributes: {
      parentId?: string | null
      citySlug?: string
      slug?: string
      status?: ActiveStatus
    } = {},
  ): Promise<Tenant> {
    const city = await Tenants.city(attributes.citySlug)
    const suffix = randomUUID().slice(0, 8)

    return Tenant.create({
      name: `Cliente ${suffix}`,
      slug: attributes.slug ?? `cliente-${suffix}`,
      type: TENANT_TYPE_FIXTURE,
      cityId: city.id,
      parentId: attributes.parentId ?? null,
      status: attributes.status ?? ACTIVE_STATUS.ACTIVE,
    })
  }

  /** The account's membership in `tenant`; a spec that asks for one that is not there is wrong. */
  static async membershipOf(
    user: User,
    tenant: Tenant,
  ): Promise<TenantMembership> {
    return TenantMembership.query()
      .where('userId', user.id)
      .where('tenantId', tenant.id)
      .firstOrFail()
  }

  static async addMember(
    user: User,
    tenant: Tenant,
    role: UserRole,
  ): Promise<TenantMembership> {
    return TenantMembership.create({
      userId: user.id,
      tenantId: tenant.id,
      role,
    })
  }
}
