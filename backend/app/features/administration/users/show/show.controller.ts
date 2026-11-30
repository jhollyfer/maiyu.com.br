import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationUserShowUseCase from './show.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'

@inject()
export default class AdministrationUserShowController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Ver conta',
    description:
      'A conta, viva ou na lixeira (`deletedAt`), sem a senha. Conta que não existe responde `404`.',
  })

  constructor(private readonly useCase: AdministrationUserShowUseCase) {}

  async handle(context: HttpContext) {
    const { params } = await context.request.validateUsing(IdentifierValidator)
    const result = await this.useCase.execute(params)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
