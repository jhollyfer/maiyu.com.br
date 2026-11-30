import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import LookupPermissionGroupPaginateUseCase from './paginate.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { LookupPermissionGroupPaginateValidator } from '#validators/lookup/permission-groups.validator'

@inject()
export default class LookupPermissionGroupPaginateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Escolher grupo',
    description:
      'O seletor de grupos da tela de contas: os grupos vivos por nome, para quem tem ' +
      '`USERS_MANAGE` e atribui grupos sem gerir grupos. Cada item traz `assignable`: se a sessão ' +
      'pode dar ou tirar o grupo de uma conta, que é ter toda permissão que ele concede (teto de ' +
      'concessão). `?search` lê o nome e o slug. O que o grupo concede não vem aqui.',
    // The `can()` of the route group answers this; the generator does not read it.
    errors: {
      403: ['ACCESS_DENIED'],
    },
  })

  constructor(private readonly useCase: LookupPermissionGroupPaginateUseCase) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      LookupPermissionGroupPaginateValidator,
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
