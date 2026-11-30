/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| Extension point (KIT.md §3.4): the kit routes below come in every project, and the
| project adds its groups after them.
|
*/

import router from '@adonisjs/core/services/router'

import {
  KIT_PERMISSION,
  PLATFORM_STAFF_ROLES,
  STAFF_USER_ROLES,
} from '@maiyu/shared'

import { controllers } from '#generated/controllers'
import { middleware } from '#start/kernel'
import { contactThrottle } from '#start/limiter'
import {
  refreshThrottle,
  signInAccountThrottle,
  signInThrottle,
  uploadThrottle,
} from '#start/limiter.base'
// --- optional: mail ---
import { accountThrottle } from '#start/limiter.base'
// --- end optional ---

/**
 * Routes are grouped by who may enter, and the group carries the middleware: a new route is
 * born protected by the group it was placed in. Controllers come from `#generated/controllers`,
 * so moving a file breaks the build here instead of a path string failing in production.
 */

/**
 * Liveness probe: no session, no query (`architecture.md` §7). `public()` is the mark of every
 * route that answers without a session: a route with no `auth()`, `silentAuth()` or `public()` on
 * its chain is 401 (`session-required.middleware.ts`, DECISIONS.md #1112).
 */
router.get('/health-check', [controllers.HealthCheck]).use(middleware.public())

/**
 * Which build is up (DECISIONS.md #963): commit, build time and environment, no session and no query.
 * The proof that a merge became the deploy (`tooling.md` §10.1).
 */
router
  .get('/version', [controllers.public.instance.version.Version])
  .as('public.instance.version')
  .use(middleware.public())

/** The document does not document itself: both routes stay outside every authenticated group. */
router
  .get('/openapi.json', [controllers.documentation.openapi.show.Show])
  .as('documentation.openapi.show')
  .use(middleware.documentation())

router
  .get('/documentation', [controllers.documentation.reference.show.Show])
  .as('documentation.reference.show')
  .use(middleware.documentation())

/**
 * The entry door: requiring a session here would make it unreachable. What changes state
 * travels in the `httpOnly` cookies.
 */
router
  .group(() => {
    router
      .post('sign-in', [controllers.authentication.sessions.signIn.SignIn])
      .as('authentication.sessions.sign-in')
      .use([middleware.public(), signInThrottle, signInAccountThrottle])
    // Signing out deletes *this* session's tokens, so it is the only one that needs it.
    router
      .post('sign-out', [controllers.authentication.sessions.signOut.SignOut])
      .as('authentication.sessions.sign-out')
      .use(middleware.auth())
    // Outside `auth()`: the expired access token is what brings the client here, and the
    // refresh cookie is what authorizes.
    router
      .post('refresh', [controllers.authentication.sessions.refresh.Refresh])
      .as('authentication.sessions.refresh')
      .use([middleware.public(), refreshThrottle])
  })
  .prefix('authentication')

/**
 * The owner's own account (DECISIONS.md #413): who is signed in reads and edits it, and no other.
 * The edit checks the current password, and each wrong one spends the sign-in budget of the account
 * in the controller (`PasswordAttempts`, DECISIONS.md #989): guessing here or at the sign-in drains
 * one counter, and a right password spends nothing.
 */
router
  .group(() => {
    router
      .get('/', [controllers.account.profile.show.Show])
      .as('account.profile.show')
    router
      .put('/', [controllers.account.profile.update.Update])
      .as('account.profile.update')
  })
  .prefix('account/profile')
  .use(middleware.auth())

// --- optional: mail ---
/**
 * The e-mail change of the owner's own account (DECISIONS.md #442): `PUT /account/profile` asks
 * for it and the token sent to the new address confirms it here. Part of the e-mail block.
 */
router
  .group(() => {
    router
      .post('confirm', [controllers.account.email.confirm.Confirm])
      .as('account.email.confirm')
      .use(accountThrottle)
  })
  .prefix('account/email')
  .use(middleware.auth())
// --- end optional ---

/**
 * The tenant the session works in (DECISIONS.md #390): the account's memberships and the pick
 * among them. The role inside a tenant is the membership's, read on every request.
 */
router
  .group(() => {
    router
      .get('/', [controllers.authentication.tenants.list.List])
      .as('authentication.tenants.list')
    router
      .put('active', [controllers.authentication.tenants.select.Select])
      .as('authentication.tenants.select')
  })
  .prefix('authentication/tenants')
  .use(middleware.auth())

/**
 * The public catalog of cities and of the clients of each one, the segments the frontend puts
 * after the language (`/pt-br/<city>/<tenant>`). The city segment resolves the tenant scope.
 */
router
  .group(() => {
    router
      .get('cities', [controllers.storefront.cities.list.List])
      .as('storefront.cities.list')
    router
      .get('cities/:city/tenants', [controllers.storefront.tenants.list.List])
      .as('storefront.tenants.list')
      .use(middleware.publicTenant())
  })
  .prefix('storefront')
  .use(middleware.public())

/**
 * The platform owner's area: the city catalog, the tenants and their members, and the counts.
 * `owner()` and not a permission (`_standards/backend.md` §4.14, DECISIONS.md #1237): the
 * installation's own settings are what no group may grant.
 */
router
  .group(() => {
    router
      .post('cities', [controllers.platform.cities.create.Create])
      .as('platform.cities.create')
    router
      .put('cities/:id', [controllers.platform.cities.update.Update])
      .as('platform.cities.update')
    router
      .delete('cities/:id', [controllers.platform.cities.delete.Delete])
      .as('platform.cities.delete')
    router
      .get('overview', [controllers.platform.overview.show.Show])
      .as('platform.overview.show')
    // The tenants and who works in each (DECISIONS.md #397): the seeder is not the only door.
    router
      .post('tenants', [controllers.platform.tenants.create.Create])
      .as('platform.tenants.create')
    router
      .put('tenants/:id', [controllers.platform.tenants.update.Update])
      .as('platform.tenants.update')
    router
      .put('tenants/:id/members', [controllers.platform.members.save.Save])
      .as('platform.members.save')
    router
      .delete('members/:id', [controllers.platform.members.delete.Delete])
      .as('platform.members.delete')
  })
  .prefix('platform')
  .use([middleware.auth(), middleware.owner()])

/**
 * The platform's accounts (DECISIONS.md #953), managed by its staff: the owner and the platform's
 * administrator. Which account and which role each one reaches is `UserPolicy`, per record; `delete`
 * takes only an archived account. Static paths before `:id`.
 */
router
  .group(() => {
    router
      .get('/', [controllers.administration.users.paginate.Paginate])
      .as('administration.users.paginate')
    router
      .post('/', [controllers.administration.users.create.Create])
      .as('administration.users.create')
    router
      .patch('bulk-update', [
        controllers.administration.users.bulkUpdate.BulkUpdate,
      ])
      .as('administration.users.bulk-update')
    router
      .get(':id', [controllers.administration.users.show.Show])
      .as('administration.users.show')
    router
      .put(':id', [controllers.administration.users.update.Update])
      .as('administration.users.update')
    router
      .patch(':id/archive', [controllers.administration.users.archive.Archive])
      .as('administration.users.archive')
    router
      .patch(':id/unarchive', [
        controllers.administration.users.unarchive.Unarchive,
      ])
      .as('administration.users.unarchive')
    router
      .delete(':id', [controllers.administration.users.delete.Delete])
      .as('administration.users.delete')
  })
  .prefix('administration/users')
  .use([
    middleware.auth(),
    middleware.platform({ roles: PLATFORM_STAFF_ROLES }),
  ])

/**
 * The groups of one account (DECISIONS.md #1165), by who holds `USERS_MANAGE`: read them and replace
 * the set. Which group the session may give or take is the entity's (`PermissionGroup.assignableBy`:
 * the grant ceiling and the self-lock), asked by the use case. Apart from the group above because
 * the guard is the permission (`can()`), which the accounts' routes take in the batch that moves
 * every kit route to it.
 */
router
  .group(() => {
    router
      .get(':id/groups', [controllers.administration.userGroups.list.List])
      .as('administration.user-groups.list')
    router
      .put(':id/groups', [controllers.administration.userGroups.save.Save])
      .as('administration.user-groups.save')
  })
  .prefix('administration/users')
  .use([middleware.auth(), middleware.can(KIT_PERMISSION.USERS_MANAGE)])

/**
 * The permission groups (DECISIONS.md #1165), managed by who holds `GROUPS_MANAGE`. Which group and
 * which permission each session reaches is `PermissionGroupPolicy`, per record: nobody grants a
 * permission it does not hold nor takes the management from its own account, and a system group is
 * never archived. `delete` takes only an archived group. Static paths before `:id`.
 */
router
  .group(() => {
    router
      .get('/', [controllers.administration.permissionGroups.paginate.Paginate])
      .as('administration.permission-groups.paginate')
    router
      .post('/', [controllers.administration.permissionGroups.create.Create])
      .as('administration.permission-groups.create')
    router
      .patch('bulk-archive', [
        controllers.administration.permissionGroups.bulkArchive.BulkArchive,
      ])
      .as('administration.permission-groups.bulk-archive')
    router
      .get(':id', [controllers.administration.permissionGroups.show.Show])
      .as('administration.permission-groups.show')
    router
      .put(':id', [controllers.administration.permissionGroups.update.Update])
      .as('administration.permission-groups.update')
    router
      .patch(':id/archive', [
        controllers.administration.permissionGroups.archive.Archive,
      ])
      .as('administration.permission-groups.archive')
    router
      .patch(':id/unarchive', [
        controllers.administration.permissionGroups.unarchive.Unarchive,
      ])
      .as('administration.permission-groups.unarchive')
    router
      .delete(':id', [
        controllers.administration.permissionGroups.delete.Delete,
      ])
      .as('administration.permission-groups.delete')
  })
  .prefix('administration/permission-groups')
  .use([middleware.auth(), middleware.can(KIT_PERMISSION.GROUPS_MANAGE)])

/**
 * The catalog of permissions for the groups form (DECISIONS.md #1165): the areas in the screen's
 * order and whether the session may grant each permission.
 */
router
  .group(() => {
    router
      .get('/', [controllers.administration.permissions.list.List])
      .as('administration.permissions.list')
  })
  .prefix('administration/permissions')
  .use([middleware.auth(), middleware.can(KIT_PERMISSION.GROUPS_MANAGE)])

/**
 * The account picker of the forms (DECISIONS.md #954): a session and no management permission; the
 * use case reads only the members of the session's tenant.
 */
router
  .group(() => {
    router
      .get('users', [controllers.lookup.users.paginate.Paginate])
      .as('lookup.users.paginate')
  })
  .prefix('lookup')
  .use(middleware.auth())

/**
 * The group picker of the accounts screen (DECISIONS.md #1225), by who holds `USERS_MANAGE`: the
 * groups listing asks for `GROUPS_MANAGE`, and who only hands groups to accounts reads the names
 * here, each with whether the session may assign it.
 */
router
  .group(() => {
    router
      .get('permission-groups', [
        controllers.lookup.permissionGroups.paginate.Paginate,
      ])
      .as('lookup.permission-groups.paginate')
  })
  .prefix('lookup')
  .use([middleware.auth(), middleware.can(KIT_PERMISSION.USERS_MANAGE)])

/**
 * Attachments, for every signed-in role. The binary never passes through the API: `POST`
 * returns signed part URLs, the browser uploads to the bucket and `complete` confirms.
 */
router
  .group(() => {
    router
      .get('/', [controllers.storages.files.paginate.Paginate])
      .as('storages.files.paginate')
    router
      .post('/', [controllers.storages.files.create.Create])
      .as('storages.files.create')
      .use(uploadThrottle)
    // The end customer's upload (a payment proof, DECISIONS.md #397): the file goes to the store
    // the URL names, owned by the customer; the rest of the flow is the routes below, by id.
    router
      .post('cities/:city/tenants/:tenant', [
        controllers.storages.files.create.Create,
      ])
      .as('storages.files.create-for-tenant')
      .use([middleware.publicTenant({ access: 'customer' }), uploadThrottle])
    router
      .post(':id/complete', [controllers.storages.files.complete.Complete])
      .as('storages.files.complete')
      .use(uploadThrottle)
    // Before `:id`: the two-segment path must not be swallowed by the generic one.
    router
      .get(':id/parts', [controllers.storages.files.parts.Parts])
      .as('storages.files.parts')
      .use(uploadThrottle)
    router
      .get(':id', [controllers.storages.files.show.Show])
      .as('storages.files.show')
    router
      .delete(':id', [controllers.storages.files.delete.Delete])
      .as('storages.files.delete')
    // Behind the session: outside it, it would mint signed URLs for any uuid.
    router
      .get(':id/download', [controllers.storages.files.download.Download])
      .as('storages.files.download')
  })
  .prefix('storages')
  .use(middleware.auth())

/**
 * The public area: no session, so every write here is declared in
 * `core/openapi/public-routes.ts` and carries its own limiter.
 */
router
  .group(() => {
    router
      .group(() => {
        router
          .post('/', [controllers.storefront.contacts.create.Create])
          .as('storefront.contacts.create')
          .use([middleware.publicTenant({ access: 'insert' }), contactThrottle])
      })
      .prefix('contacts')
  })
  .prefix('storefront')
  .use(middleware.public())

/**
 * The panel: the group carries `auth` and `role`, so a route added here is born protected.
 * Whoever has a session but no staff role answers 403 before reaching any controller.
 */
router
  .group(() => {
    router
      .group(() => {
        router
          .get('/', [controllers.administrator.contacts.paginate.Paginate])
          .as('administrator.contacts.paginate')
        router
          .get(':id', [controllers.administrator.contacts.show.Show])
          .as('administrator.contacts.show')
        router
          .post(':id/answer', [
            controllers.administrator.contacts.answer.Answer,
          ])
          .as('administrator.contacts.answer')
        router
          .delete(':id', [controllers.administrator.contacts.delete.Delete])
          .as('administrator.contacts.delete')
      })
      .prefix('contacts')
  })
  .prefix('administrator')
  .use([middleware.auth(), middleware.role(STAFF_USER_ROLES)])
