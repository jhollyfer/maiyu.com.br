import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationUserUpdateUseCase from './update.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import UserPolicy from '#policies/user.policy'
import { UserRepository } from '#repositories/user/user.repository'
import { AdministrationUserUpdateValidator } from '#validators/administration/users.validator'

@inject()
export default class AdministrationUserUpdateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Editar conta',
    description:
      'Muda o nome, o e-mail, o celular, o papel ou o status; campo ausente fica como está. Não há ' +
      'senha: ninguém troca a senha de outra conta.\n\n' +
      'A sessão só edita a conta cujo papel ela supera e só concede papel abaixo do próprio; na ' +
      'própria conta não muda o papel nem o status (`403`). E-mail, celular, papel ou status novo ' +
      'derruba todas as sessões da conta. E-mail ou celular de outra conta responde `409` no campo.',
  })

  constructor(
    private readonly useCase: AdministrationUserUpdateUseCase,
    private readonly users: UserRepository,
  ) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationUserUpdateValidator,
    )
    const { params, ...patch } = payload
    const user = await this.users.findById(params.id)
    await context.bouncer.with(UserPolicy).authorize('update', user, patch)
    const result = await this.useCase.execute({
      ...payload,
      actor: context.actor,
    })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
