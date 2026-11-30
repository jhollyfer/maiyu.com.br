import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { PLATFORM_ROLE } from '@maiyu/shared'

import AdministrationUserCreateUseCase from './create.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import UserPolicy from '#policies/user.policy'
import { AdministrationUserCreateValidator } from '#validators/administration/users.validator'

@inject()
export default class AdministrationUserCreateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Cadastrar conta',
    description:
      'Devolve `201` com a conta criada, **sem a senha**. Exige o e-mail ou o celular, e a senha ' +
      'duas vezes (`passwordConfirmation`).\n\n' +
      '`platformRole` é um pedido: ausente vale `USER`, e o servidor responde `403` ao papel que a ' +
      'sessão não pode conceder (só um papel abaixo do próprio; o dono nunca é concedido pela API).\n\n' +
      'E-mail de uma conta **arquivada** traz aquela conta de volta com os dados novos, o mesmo ' +
      '`id`, e derruba as sessões que ela tinha. E-mail ou celular de outra conta responde `409` ' +
      'no campo.',
  })

  constructor(private readonly useCase: AdministrationUserCreateUseCase) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationUserCreateValidator,
    )
    const platformRole = payload.platformRole ?? PLATFORM_ROLE.USER
    await context.bouncer.with(UserPolicy).authorize('create', platformRole)
    const result = await this.useCase.execute({
      ...payload,
      platformRole,
      actor: context.actor,
    })
    if (result.isLeft()) throw result.value
    return context.response.created(result.value)
  }
}
