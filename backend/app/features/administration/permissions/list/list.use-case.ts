import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  PermissionCatalog,
  left,
  right,
  type Actor,
  type AdministrationPermissionsResponse,
  type Either,
} from '@maiyu/shared'

import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import HTTPException from '#exceptions/http.exception'

type Payload = { readonly actor: Actor }
type Response = Either<HTTPException, AdministrationPermissionsResponse>

/**
 * The catalog for the groups form (DECISIONS.md #1165): the areas in the screen's order
 * (`PermissionCatalog.areas`, the code's catalog, with "other" for the slug no area lists) and, for
 * each permission, whether the session may grant it. `grantable` is the grant ceiling answered by
 * the entity (`PermissionGroup.creatableBy`), so the screen disables what the API would refuse and
 * never works the rule out by itself. No query: the catalog is the code, and the session's
 * permissions are the ones `auth()` already read for this request.
 */
@inject()
export default class AdministrationPermissionListUseCase {
  constructor(private readonly i18n: I18n) {}

  execute({ actor }: Payload): Promise<Response> {
    try {
      return Promise.resolve(
        right({
          areas: PermissionCatalog.areas().map((area) => ({
            id: area.id,
            permissions: area.slugs.map((slug) => ({
              slug,
              grantable: PermissionGroup.creatableBy(actor, [slug]).isRight(),
            })),
          })),
        }),
      )
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/permissions > list][error]',
      )

      return Promise.resolve(
        left(
          HTTPException.InternalServerError(
            this.i18n.t('errors.internal'),
            'ADMINISTRATION_PERMISSION_LIST_ERROR',
          ),
        ),
      )
    }
  }
}
