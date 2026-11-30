import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import PublicInstanceVersionUseCase from './version.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'

@inject()
export default class PublicInstanceVersionController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Versão em execução',
    description:
      'O commit, a hora do build e o ambiente do processo no ar: a prova de que o merge virou o deploy ' +
      '(conferência em produção). Público e sem sessão: o SHA de um repositório não amplia superfície ' +
      'nenhuma, e sem ele uma atualização não tem como ser conferida. `null` onde a imagem foi construída ' +
      'sem o valor. `no-store`, para nenhum proxy responder pela versão anterior.',
  })

  constructor(private readonly useCase: PublicInstanceVersionUseCase) {}

  async handle(context: HttpContext) {
    const result = await this.useCase.execute()
    if (result.isLeft()) throw result.value
    return context.response.header('cache-control', 'no-store').ok(result.value)
  }
}
