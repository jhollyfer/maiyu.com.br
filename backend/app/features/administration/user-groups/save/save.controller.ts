import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationUserGroupSaveUseCase from './save.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { AdministrationUserGroupSaveValidator } from '#validators/administration/user-groups.validator'

@inject()
export default class AdministrationUserGroupSaveController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Definir os grupos de uma conta',
    description:
      'Troca o conjunto de grupos vivos da conta pelo que vem em `groupIds` e devolve os grupos ' +
      'com que ela ficou; lista vazia tira a conta de todos. Vale na requisição seguinte da conta, ' +
      'sem derrubar sessão. Id que não é de grupo vivo responde `404` e nada muda.\n\n' +
      '**Teto de concessão:** a sessão só dá ou tira grupo cujas permissões ela mesma tem; grupo ' +
      'que fica onde está não é conferido (`403`). **Auto-bloqueio:** na própria conta, a sessão ' +
      'não fica sem `GROUPS_MANAGE` nem `USERS_MANAGE` (`403`).',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: [
        'ACCESS_DENIED',
        'ADMINISTRATION_PERMISSION_GROUP_CEILING',
        'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
      ],
    },
  })

  constructor(private readonly useCase: AdministrationUserGroupSaveUseCase) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationUserGroupSaveValidator,
    )
    const result = await this.useCase.execute({
      ...payload,
      actor: context.actor,
    })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
