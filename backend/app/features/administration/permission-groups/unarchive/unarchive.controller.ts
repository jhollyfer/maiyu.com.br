import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupUnarchiveUseCase from './unarchive.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'
import PermissionGroupPolicy from '#policies/permission-group.policy'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'

@inject()
export default class AdministrationPermissionGroupUnarchiveController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Restaurar grupo de permissão',
    description:
      'Tira o grupo da lixeira: ele volta a conceder as permissões aos membros que guardou, na ' +
      'requisição seguinte de cada um. Grupo que não está arquivado responde `409`, e também ' +
      'quando outro grupo vivo ocupou o slug enquanto ele estava na lixeira. A sessão não restaura ' +
      'grupo com permissão que ela não tem (`403`).',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: ['ACCESS_DENIED', 'ADMINISTRATION_PERMISSION_GROUP_CEILING'],
      404: ['ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND'],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupUnarchiveUseCase,
    private readonly groups: PermissionGroupRepository,
  ) {}

  async handle(context: HttpContext) {
    const { params } = await context.request.validateUsing(IdentifierValidator)
    const group = await this.groups.findWritable(params.id, TRASHED_MODE.WITH)
    await context.bouncer
      .with(PermissionGroupPolicy)
      .authorize('restore', group)
    const result = await this.useCase.execute(params)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
