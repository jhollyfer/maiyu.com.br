/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'health_check': {
    methods: ["GET","HEAD"],
    pattern: '/health-check',
    tokens: [[0,"health-check"]],
    types: placeholder as Registry['health_check']['types'],
  },
  'public.instance.version': {
    methods: ["GET","HEAD"],
    pattern: '/version',
    tokens: [[0,"version"]],
    types: placeholder as Registry['public.instance.version']['types'],
  },
  'documentation.openapi.show': {
    methods: ["GET","HEAD"],
    pattern: '/openapi.json',
    tokens: [[0,"openapi.json"]],
    types: placeholder as Registry['documentation.openapi.show']['types'],
  },
  'documentation.reference.show': {
    methods: ["GET","HEAD"],
    pattern: '/documentation',
    tokens: [[0,"documentation"]],
    types: placeholder as Registry['documentation.reference.show']['types'],
  },
  'authentication.sessions.sign-in': {
    methods: ["POST"],
    pattern: '/authentication/sign-in',
    tokens: [[0,"authentication"],[0,"sign-in"]],
    types: placeholder as Registry['authentication.sessions.sign-in']['types'],
  },
  'authentication.sessions.sign-out': {
    methods: ["POST"],
    pattern: '/authentication/sign-out',
    tokens: [[0,"authentication"],[0,"sign-out"]],
    types: placeholder as Registry['authentication.sessions.sign-out']['types'],
  },
  'authentication.sessions.refresh': {
    methods: ["POST"],
    pattern: '/authentication/refresh',
    tokens: [[0,"authentication"],[0,"refresh"]],
    types: placeholder as Registry['authentication.sessions.refresh']['types'],
  },
  'account.profile.show': {
    methods: ["GET","HEAD"],
    pattern: '/account/profile',
    tokens: [[0,"account"],[0,"profile"]],
    types: placeholder as Registry['account.profile.show']['types'],
  },
  'account.profile.update': {
    methods: ["PUT"],
    pattern: '/account/profile',
    tokens: [[0,"account"],[0,"profile"]],
    types: placeholder as Registry['account.profile.update']['types'],
  },
  'account.email.confirm': {
    methods: ["POST"],
    pattern: '/account/email/confirm',
    tokens: [[0,"account"],[0,"email"],[0,"confirm"]],
    types: placeholder as Registry['account.email.confirm']['types'],
  },
  'authentication.tenants.list': {
    methods: ["GET","HEAD"],
    pattern: '/authentication/tenants',
    tokens: [[0,"authentication"],[0,"tenants"]],
    types: placeholder as Registry['authentication.tenants.list']['types'],
  },
  'authentication.tenants.select': {
    methods: ["PUT"],
    pattern: '/authentication/tenants/active',
    tokens: [[0,"authentication"],[0,"tenants"],[0,"active"]],
    types: placeholder as Registry['authentication.tenants.select']['types'],
  },
  'storefront.cities.list': {
    methods: ["GET","HEAD"],
    pattern: '/storefront/cities',
    tokens: [[0,"storefront"],[0,"cities"]],
    types: placeholder as Registry['storefront.cities.list']['types'],
  },
  'storefront.tenants.list': {
    methods: ["GET","HEAD"],
    pattern: '/storefront/cities/:city/tenants',
    tokens: [[0,"storefront"],[0,"cities"],[1,"city"],[0,"tenants"]],
    types: placeholder as Registry['storefront.tenants.list']['types'],
  },
  'platform.cities.create': {
    methods: ["POST"],
    pattern: '/platform/cities',
    tokens: [[0,"platform"],[0,"cities"]],
    types: placeholder as Registry['platform.cities.create']['types'],
  },
  'platform.cities.update': {
    methods: ["PUT"],
    pattern: '/platform/cities/:id',
    tokens: [[0,"platform"],[0,"cities"],[1,"id"]],
    types: placeholder as Registry['platform.cities.update']['types'],
  },
  'platform.cities.delete': {
    methods: ["DELETE"],
    pattern: '/platform/cities/:id',
    tokens: [[0,"platform"],[0,"cities"],[1,"id"]],
    types: placeholder as Registry['platform.cities.delete']['types'],
  },
  'platform.overview.show': {
    methods: ["GET","HEAD"],
    pattern: '/platform/overview',
    tokens: [[0,"platform"],[0,"overview"]],
    types: placeholder as Registry['platform.overview.show']['types'],
  },
  'platform.tenants.create': {
    methods: ["POST"],
    pattern: '/platform/tenants',
    tokens: [[0,"platform"],[0,"tenants"]],
    types: placeholder as Registry['platform.tenants.create']['types'],
  },
  'platform.tenants.update': {
    methods: ["PUT"],
    pattern: '/platform/tenants/:id',
    tokens: [[0,"platform"],[0,"tenants"],[1,"id"]],
    types: placeholder as Registry['platform.tenants.update']['types'],
  },
  'platform.members.save': {
    methods: ["PUT"],
    pattern: '/platform/tenants/:id/members',
    tokens: [[0,"platform"],[0,"tenants"],[1,"id"],[0,"members"]],
    types: placeholder as Registry['platform.members.save']['types'],
  },
  'platform.members.delete': {
    methods: ["DELETE"],
    pattern: '/platform/members/:id',
    tokens: [[0,"platform"],[0,"members"],[1,"id"]],
    types: placeholder as Registry['platform.members.delete']['types'],
  },
  'administration.users.paginate': {
    methods: ["GET","HEAD"],
    pattern: '/administration/users',
    tokens: [[0,"administration"],[0,"users"]],
    types: placeholder as Registry['administration.users.paginate']['types'],
  },
  'administration.users.create': {
    methods: ["POST"],
    pattern: '/administration/users',
    tokens: [[0,"administration"],[0,"users"]],
    types: placeholder as Registry['administration.users.create']['types'],
  },
  'administration.users.bulk-update': {
    methods: ["PATCH"],
    pattern: '/administration/users/bulk-update',
    tokens: [[0,"administration"],[0,"users"],[0,"bulk-update"]],
    types: placeholder as Registry['administration.users.bulk-update']['types'],
  },
  'administration.users.show': {
    methods: ["GET","HEAD"],
    pattern: '/administration/users/:id',
    tokens: [[0,"administration"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['administration.users.show']['types'],
  },
  'administration.users.update': {
    methods: ["PUT"],
    pattern: '/administration/users/:id',
    tokens: [[0,"administration"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['administration.users.update']['types'],
  },
  'administration.users.archive': {
    methods: ["PATCH"],
    pattern: '/administration/users/:id/archive',
    tokens: [[0,"administration"],[0,"users"],[1,"id"],[0,"archive"]],
    types: placeholder as Registry['administration.users.archive']['types'],
  },
  'administration.users.unarchive': {
    methods: ["PATCH"],
    pattern: '/administration/users/:id/unarchive',
    tokens: [[0,"administration"],[0,"users"],[1,"id"],[0,"unarchive"]],
    types: placeholder as Registry['administration.users.unarchive']['types'],
  },
  'administration.users.delete': {
    methods: ["DELETE"],
    pattern: '/administration/users/:id',
    tokens: [[0,"administration"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['administration.users.delete']['types'],
  },
  'administration.user-groups.list': {
    methods: ["GET","HEAD"],
    pattern: '/administration/users/:id/groups',
    tokens: [[0,"administration"],[0,"users"],[1,"id"],[0,"groups"]],
    types: placeholder as Registry['administration.user-groups.list']['types'],
  },
  'administration.user-groups.save': {
    methods: ["PUT"],
    pattern: '/administration/users/:id/groups',
    tokens: [[0,"administration"],[0,"users"],[1,"id"],[0,"groups"]],
    types: placeholder as Registry['administration.user-groups.save']['types'],
  },
  'administration.permission-groups.paginate': {
    methods: ["GET","HEAD"],
    pattern: '/administration/permission-groups',
    tokens: [[0,"administration"],[0,"permission-groups"]],
    types: placeholder as Registry['administration.permission-groups.paginate']['types'],
  },
  'administration.permission-groups.create': {
    methods: ["POST"],
    pattern: '/administration/permission-groups',
    tokens: [[0,"administration"],[0,"permission-groups"]],
    types: placeholder as Registry['administration.permission-groups.create']['types'],
  },
  'administration.permission-groups.bulk-archive': {
    methods: ["PATCH"],
    pattern: '/administration/permission-groups/bulk-archive',
    tokens: [[0,"administration"],[0,"permission-groups"],[0,"bulk-archive"]],
    types: placeholder as Registry['administration.permission-groups.bulk-archive']['types'],
  },
  'administration.permission-groups.show': {
    methods: ["GET","HEAD"],
    pattern: '/administration/permission-groups/:id',
    tokens: [[0,"administration"],[0,"permission-groups"],[1,"id"]],
    types: placeholder as Registry['administration.permission-groups.show']['types'],
  },
  'administration.permission-groups.update': {
    methods: ["PUT"],
    pattern: '/administration/permission-groups/:id',
    tokens: [[0,"administration"],[0,"permission-groups"],[1,"id"]],
    types: placeholder as Registry['administration.permission-groups.update']['types'],
  },
  'administration.permission-groups.archive': {
    methods: ["PATCH"],
    pattern: '/administration/permission-groups/:id/archive',
    tokens: [[0,"administration"],[0,"permission-groups"],[1,"id"],[0,"archive"]],
    types: placeholder as Registry['administration.permission-groups.archive']['types'],
  },
  'administration.permission-groups.unarchive': {
    methods: ["PATCH"],
    pattern: '/administration/permission-groups/:id/unarchive',
    tokens: [[0,"administration"],[0,"permission-groups"],[1,"id"],[0,"unarchive"]],
    types: placeholder as Registry['administration.permission-groups.unarchive']['types'],
  },
  'administration.permission-groups.delete': {
    methods: ["DELETE"],
    pattern: '/administration/permission-groups/:id',
    tokens: [[0,"administration"],[0,"permission-groups"],[1,"id"]],
    types: placeholder as Registry['administration.permission-groups.delete']['types'],
  },
  'administration.permissions.list': {
    methods: ["GET","HEAD"],
    pattern: '/administration/permissions',
    tokens: [[0,"administration"],[0,"permissions"]],
    types: placeholder as Registry['administration.permissions.list']['types'],
  },
  'lookup.users.paginate': {
    methods: ["GET","HEAD"],
    pattern: '/lookup/users',
    tokens: [[0,"lookup"],[0,"users"]],
    types: placeholder as Registry['lookup.users.paginate']['types'],
  },
  'lookup.permission-groups.paginate': {
    methods: ["GET","HEAD"],
    pattern: '/lookup/permission-groups',
    tokens: [[0,"lookup"],[0,"permission-groups"]],
    types: placeholder as Registry['lookup.permission-groups.paginate']['types'],
  },
  'storages.files.paginate': {
    methods: ["GET","HEAD"],
    pattern: '/storages',
    tokens: [[0,"storages"]],
    types: placeholder as Registry['storages.files.paginate']['types'],
  },
  'storages.files.create': {
    methods: ["POST"],
    pattern: '/storages',
    tokens: [[0,"storages"]],
    types: placeholder as Registry['storages.files.create']['types'],
  },
  'storages.files.create-for-tenant': {
    methods: ["POST"],
    pattern: '/storages/cities/:city/tenants/:tenant',
    tokens: [[0,"storages"],[0,"cities"],[1,"city"],[0,"tenants"],[1,"tenant"]],
    types: placeholder as Registry['storages.files.create-for-tenant']['types'],
  },
  'storages.files.complete': {
    methods: ["POST"],
    pattern: '/storages/:id/complete',
    tokens: [[0,"storages"],[1,"id"],[0,"complete"]],
    types: placeholder as Registry['storages.files.complete']['types'],
  },
  'storages.files.parts': {
    methods: ["GET","HEAD"],
    pattern: '/storages/:id/parts',
    tokens: [[0,"storages"],[1,"id"],[0,"parts"]],
    types: placeholder as Registry['storages.files.parts']['types'],
  },
  'storages.files.show': {
    methods: ["GET","HEAD"],
    pattern: '/storages/:id',
    tokens: [[0,"storages"],[1,"id"]],
    types: placeholder as Registry['storages.files.show']['types'],
  },
  'storages.files.delete': {
    methods: ["DELETE"],
    pattern: '/storages/:id',
    tokens: [[0,"storages"],[1,"id"]],
    types: placeholder as Registry['storages.files.delete']['types'],
  },
  'storages.files.download': {
    methods: ["GET","HEAD"],
    pattern: '/storages/:id/download',
    tokens: [[0,"storages"],[1,"id"],[0,"download"]],
    types: placeholder as Registry['storages.files.download']['types'],
  },
  'storefront.contacts.create': {
    methods: ["POST"],
    pattern: '/storefront/contacts',
    tokens: [[0,"storefront"],[0,"contacts"]],
    types: placeholder as Registry['storefront.contacts.create']['types'],
  },
  'administrator.contacts.paginate': {
    methods: ["GET","HEAD"],
    pattern: '/administrator/contacts',
    tokens: [[0,"administrator"],[0,"contacts"]],
    types: placeholder as Registry['administrator.contacts.paginate']['types'],
  },
  'administrator.contacts.show': {
    methods: ["GET","HEAD"],
    pattern: '/administrator/contacts/:id',
    tokens: [[0,"administrator"],[0,"contacts"],[1,"id"]],
    types: placeholder as Registry['administrator.contacts.show']['types'],
  },
  'administrator.contacts.answer': {
    methods: ["POST"],
    pattern: '/administrator/contacts/:id/answer',
    tokens: [[0,"administrator"],[0,"contacts"],[1,"id"],[0,"answer"]],
    types: placeholder as Registry['administrator.contacts.answer']['types'],
  },
  'administrator.contacts.delete': {
    methods: ["DELETE"],
    pattern: '/administrator/contacts/:id',
    tokens: [[0,"administrator"],[0,"contacts"],[1,"id"]],
    types: placeholder as Registry['administrator.contacts.delete']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
