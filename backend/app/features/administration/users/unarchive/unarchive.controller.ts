import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationUserUnarchiveUseCase from './unarchive.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'
import UserPolicy from '#policies/user.policy'
import { UserRepository } from '#repositories/user/user.repository'

@inject()
export default class AdministrationUserUnarchiveController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Desarquivar conta',
    description:
      'Tira a conta da lixeira; ela volta a entrar com a senha que tinha. Conta viva responde `409`. A sessão só desarquiva conta cujo papel ela supera (`403`).',
  })

  constructor(
    private readonly useCase: AdministrationUserUnarchiveUseCase,
    private readonly users: UserRepository,
  ) {}

  async handle(context: HttpContext) {
    const { params } = await context.request.validateUsing(IdentifierValidator)
    const user = await this.users.findWritable(params.id, TRASHED_MODE.WITH)
    await context.bouncer.with(UserPolicy).authorize('trash', user)
    const result = await this.useCase.execute(params)
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
