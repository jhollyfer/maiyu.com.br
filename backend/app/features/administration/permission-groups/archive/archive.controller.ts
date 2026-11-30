import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupArchiveUseCase from './archive.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'
import PermissionGroupPolicy from '#policies/permission-group.policy'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'

@inject()
export default class AdministrationPermissionGroupArchiveController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Arquivar grupo de permissão',
    description:
      'Manda o grupo para a lixeira: ele deixa de conceder permissão na requisição seguinte de cada ' +
      'conta, guarda os membros para quando voltar e libera o slug. Grupo já arquivado responde ' +
      '`409`.\n\n' +
      'Respondem `403`: grupo do sistema (do seed), que nunca é arquivado; grupo com permissão que ' +
      'a sessão não tem (teto de concessão); e o grupo que dá à própria sessão `GROUPS_MANAGE` ou ' +
      '`USERS_MANAGE`, quando nenhum outro grupo dela concede a mesma permissão (auto-bloqueio).',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: [
        'ACCESS_DENIED',
        'ADMINISTRATION_PERMISSION_GROUP_CEILING',
        'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
        'ADMINISTRATION_PERMISSION_GROUP_SYSTEM',
      ],
      404: ['ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND'],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupArchiveUseCase,
    private readonly groups: PermissionGroupRepository,
  ) {}

  async handle(context: HttpContext) {
    const { params } = await context.request.validateUsing(IdentifierValidator)
    const group = await this.groups.findWritable(params.id, TRASHED_MODE.WITH)
    const held = await this.groups.heldBy(context.actor.id)
    await context.bouncer
      .with(PermissionGroupPolicy)
      .authorize('archive', group, held)
    const result = await this.useCase.archiveBy(context.actor, params)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
