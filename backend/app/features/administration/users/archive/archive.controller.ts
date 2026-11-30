import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationUserArchiveUseCase from './archive.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { IdentifierValidator } from '#core/validator'
import UserPolicy from '#policies/user.policy'
import { UserRepository } from '#repositories/user/user.repository'

@inject()
export default class AdministrationUserArchiveController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Arquivar conta',
    description:
      'Manda a conta para a lixeira e derruba todas as sessões dela. Conta já arquivada responde `409`. A sessão não arquiva a própria conta nem uma conta cujo papel ela não supera (`403`).',
  })

  constructor(
    private readonly useCase: AdministrationUserArchiveUseCase,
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
