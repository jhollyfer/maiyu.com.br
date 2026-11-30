import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationUserBulkUpdateUseCase from './bulk-update.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { AdministrationUserBulkUpdateValidator } from '#validators/administration/users.validator'

@inject()
export default class AdministrationUserBulkUpdateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Mudar o status de várias contas',
    description:
      'Ativa ou desativa até 500 contas de uma vez e devolve quantas mudaram (`modified`). Não ' +
      'recusa o lote: pula a própria conta da sessão, as contas cujo papel ela não supera, as que já ' +
      'estão no status e os ids sem conta viva. Desativar derruba as sessões de cada conta, na mesma ' +
      'transação.',
  })

  constructor(private readonly useCase: AdministrationUserBulkUpdateUseCase) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationUserBulkUpdateValidator,
    )
    const result = await this.useCase.execute({
      ...payload,
      actor: context.actor,
    })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
