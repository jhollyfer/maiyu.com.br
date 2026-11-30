import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationUserGroupListUseCase from './list.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'

@inject()
export default class AdministrationUserGroupListController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Listar os grupos de uma conta',
    description:
      'Os grupos vivos em que a conta está, por nome: a capacidade dela é a união das permissões ' +
      'deles. Grupo arquivado não concede nada e não aparece. Conta que não existe responde `404`.',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: ['ACCESS_DENIED'],
    },
  })

  constructor(private readonly useCase: AdministrationUserGroupListUseCase) {}

  async handle(context: HttpContext) {
    const { params } = await context.request.validateUsing(IdentifierValidator)
    const result = await this.useCase.execute(params)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
