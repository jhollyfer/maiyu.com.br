import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationPermissionListUseCase from './list.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'

@inject()
export default class AdministrationPermissionListController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Listar o catálogo de permissões',
    description:
      'O catálogo do código, agrupado nas áreas da tela de grupos e na ordem delas (a área `other` ' +
      'junta o slug que nenhuma área lista). Cada permissão traz `grantable`: se a sessão pode ' +
      'concedê-la, que é ter a permissão (teto de concessão). A tela desabilita as outras; o rótulo ' +
      'de cada slug é tradução do frontend.',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: ['ACCESS_DENIED'],
    },
  })

  constructor(private readonly useCase: AdministrationPermissionListUseCase) {}

  async handle(context: HttpContext) {
    const result = await this.useCase.execute({ actor: context.actor })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
