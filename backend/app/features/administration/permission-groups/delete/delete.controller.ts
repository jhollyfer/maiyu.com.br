import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupDeleteUseCase from './delete.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'
import PermissionGroupPolicy from '#policies/permission-group.policy'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'

@inject()
export default class AdministrationPermissionGroupDeleteController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Apagar grupo de permissão',
    description:
      '**Irreversível**, e só grupo arquivado: grupo vivo responde `409`. Leva junto as concessões e ' +
      'os vínculos com as contas. Grupo do sistema nunca chega aqui, porque não é arquivado. A ' +
      'sessão não apaga grupo com permissão que ela não tem (`403`).',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: ['ACCESS_DENIED', 'ADMINISTRATION_PERMISSION_GROUP_CEILING'],
      404: ['ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND'],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupDeleteUseCase,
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
    return context.response.noContent()
  }
}
