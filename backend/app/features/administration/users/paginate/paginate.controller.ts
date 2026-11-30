import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationUserPaginateUseCase from './paginate.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { AdministrationUserPaginateValidator } from '#validators/administration/users.validator'

@inject()
export default class AdministrationUserPaginateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Listar contas',
    description:
      'A equipe da plataforma (dono e administrador) lista todas as contas, sem a senha. `?search` ' +
      'procura no nome, no e-mail e no celular; `?trashed=only` abre a lixeira e `?trashed=with` ' +
      'mostra as duas; `?platformRole` e `?status` filtram. Por nome, a menos que `?sort` diga outra coisa.',
  })

  constructor(private readonly useCase: AdministrationUserPaginateUseCase) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationUserPaginateValidator,
      { data: context.request.qs() },
    )
    const result = await this.useCase.execute(payload)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
