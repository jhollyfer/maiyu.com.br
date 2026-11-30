import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import LookupUserPaginateUseCase from './paginate.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { LookupUserPaginateValidator } from '#validators/lookup/users.validator'

@inject()
export default class LookupUserPaginateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Escolher conta',
    description:
      'O seletor de contas dos formulários: só `id` e `name` das contas vivas e ativas do cliente em ' +
      'que a sessão trabalha, por nome. Pede sessão, não permissão de gestão. `?search` lê só o ' +
      'nome. Sessão sem cliente recebe a página vazia.',
  })

  constructor(private readonly useCase: LookupUserPaginateUseCase) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      LookupUserPaginateValidator,
      { data: context.request.qs() },
    )
    const result = await this.useCase.execute({
      ...payload,
      actor: context.actor,
    })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
