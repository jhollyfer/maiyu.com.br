import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationPermissionGroupCreateUseCase from './create.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { SignUpGroupConfig } from '#database/data/permission-groups'
import PermissionGroupPolicy from '#policies/permission-group.policy'
import { AdministrationPermissionGroupCreateValidator } from '#validators/administration/permission-groups.validator'

@inject()
export default class AdministrationPermissionGroupCreateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Criar grupo de permissão',
    description:
      'Devolve `201` com o grupo criado. O `slug` é o identificador fixo do grupo: único entre os ' +
      'grupos vivos e nunca editado depois; slug de outro grupo vivo responde `409` no campo.\n\n' +
      '**Teto de concessão:** a sessão só põe no grupo permissão que ela mesma tem; uma permissão ' +
      'a mais responde `403`. `GET /administration/permissions` diz quais são (`grantable`).\n\n' +
      '**Grupo de cadastro:** grupo com o slug do cadastro público não nasce com `GROUPS_MANAGE` ' +
      'nem `USERS_MANAGE` (`403`), nem para o dono da plataforma.',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: [
        'ACCESS_DENIED',
        'ADMINISTRATION_PERMISSION_GROUP_CEILING',
        'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP',
      ],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupCreateUseCase,
    private readonly signUp: SignUpGroupConfig,
  ) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationPermissionGroupCreateValidator,
    )
    await context.bouncer
      .with(PermissionGroupPolicy)
      .authorize(
        'create',
        { slug: payload.slug, permissions: payload.permissions },
        this.signUp.slug,
      )
    const result = await this.useCase.execute(payload)
    if (result.isLeft()) throw result.value
    return context.response.created(result.value)
  }
}
