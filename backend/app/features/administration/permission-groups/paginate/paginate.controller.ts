import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationPermissionGroupPaginateUseCase from './paginate.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { AdministrationPermissionGroupPaginateValidator } from '#validators/administration/permission-groups.validator'

@inject()
export default class AdministrationPermissionGroupPaginateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Listar grupos de permissão',
    description:
      'Quem tem `GROUPS_MANAGE` lista todos os grupos, com as permissões de cada um. `?search` ' +
      'procura no nome e no slug; `?trashed=only` abre a lixeira e `?trashed=with` mostra as duas. ' +
      'Por nome, a menos que `?sort` diga outra coisa.',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: ['ACCESS_DENIED'],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupPaginateUseCase,
  ) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationPermissionGroupPaginateValidator,
      { data: context.request.qs() },
    )
    const result = await this.useCase.execute(payload)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
