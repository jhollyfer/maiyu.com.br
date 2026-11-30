import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationPermissionGroupBulkArchiveUseCase from './bulk-archive.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { AdministrationPermissionGroupBulkArchiveValidator } from '#validators/administration/permission-groups.validator'

@inject()
export default class AdministrationPermissionGroupBulkArchiveController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Arquivar vários grupos de permissão',
    description:
      'Manda até 500 grupos para a lixeira de uma vez e devolve quantos foram (`modified`). Não ' +
      'recusa o lote: pula o grupo do sistema, o grupo com permissão que a sessão não tem, o grupo ' +
      'que dá à própria sessão `GROUPS_MANAGE` ou `USERS_MANAGE` sem outro que conceda o mesmo, o ' +
      'que já está arquivado e o id sem grupo vivo. Os grupos são julgados na ordem de `ids`; todos ' +
      'os que passam vão na mesma transação.',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: ['ACCESS_DENIED'],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupBulkArchiveUseCase,
  ) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationPermissionGroupBulkArchiveValidator,
    )
    const result = await this.useCase.execute({
      ...payload,
      actor: context.actor,
    })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
