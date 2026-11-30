import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationPermissionGroupShowUseCase from './show.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'

@inject()
export default class AdministrationPermissionGroupShowController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Ver grupo de permissão',
    description:
      'O grupo, vivo ou na lixeira (`deletedAt`), com as permissões que concede. Grupo que não existe responde `404`.',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: ['ACCESS_DENIED'],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupShowUseCase,
  ) {}

  async handle(context: HttpContext) {
    const { params } = await context.request.validateUsing(IdentifierValidator)
    const result = await this.useCase.execute(params)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
