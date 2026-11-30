import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationUserDeleteUseCase from './delete.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'
import UserPolicy from '#policies/user.policy'
import { UserRepository } from '#repositories/user/user.repository'

@inject()
export default class AdministrationUserDeleteController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Apagar conta',
    description:
      '**Irreversível**, e só conta arquivada: conta viva responde `409`. Leva junto as sessões e os vínculos com clientes. A sessão só apaga conta cujo papel ela supera (`403`).',
  })

  constructor(
    private readonly useCase: AdministrationUserDeleteUseCase,
    private readonly users: UserRepository,
  ) {}

  async handle(context: HttpContext) {
    const { params } = await context.request.validateUsing(IdentifierValidator)
    const user = await this.users.findWritable(params.id, TRASHED_MODE.WITH)
    await context.bouncer.with(UserPolicy).authorize('trash', user)
    const result = await this.useCase.execute(params)
    if (result.isLeft()) throw result.value
    return context.response.noContent()
  }
}
