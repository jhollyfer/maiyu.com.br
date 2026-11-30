import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AdministrationPermissionGroupUpdateUseCase from './update.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { SignUpGroupConfig } from '#database/data/permission-groups'
import PermissionGroupPolicy from '#policies/permission-group.policy'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { AdministrationPermissionGroupUpdateValidator } from '#validators/administration/permission-groups.validator'

@inject()
export default class AdministrationPermissionGroupUpdateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Editar grupo de permissão',
    description:
      'Troca o nome, a descrição e as permissões do grupo vivo; o `slug` não muda. As permissões ' +
      'novas valem para todas as contas do grupo na requisição seguinte, sem derrubar sessão.\n\n' +
      '**Teto de concessão:** a sessão não edita grupo que tem permissão que ela não tem, nem põe ' +
      'no grupo permissão que ela não tem (`403`). **Auto-bloqueio:** num grupo em que a própria ' +
      'sessão está, ela não tira `GROUPS_MANAGE` nem `USERS_MANAGE` se nenhum outro grupo dela ' +
      'concede a mesma permissão (`403`). **Grupo de cadastro:** o grupo em que nasce quem se ' +
      'cadastra pela rota pública não recebe `GROUPS_MANAGE` nem `USERS_MANAGE` (`403`), nem do ' +
      'dono da plataforma; o que o seed do projeto já deu a ele fica.',
    // The `can()` of the route group and the policy answer these; the generator reads neither.
    errors: {
      403: [
        'ACCESS_DENIED',
        'ADMINISTRATION_PERMISSION_GROUP_CEILING',
        'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
        'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP',
      ],
      404: ['ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND'],
    },
  })

  constructor(
    private readonly useCase: AdministrationPermissionGroupUpdateUseCase,
    private readonly groups: PermissionGroupRepository,
    private readonly signUp: SignUpGroupConfig,
  ) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AdministrationPermissionGroupUpdateValidator,
    )
    const group = await this.groups.findById(payload.params.id)
    const held = await this.groups.heldBy(context.actor.id)
    await context.bouncer.with(PermissionGroupPolicy).authorize(
      'update',
      group,
      {
        name: payload.name,
        description: payload.description ?? null,
        permissions: payload.permissions,
      },
      held,
      this.signUp.slug,
    )
    const result = await this.useCase.execute({
      ...payload,
      actor: context.actor,
    })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
