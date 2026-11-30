import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import AccountProfileUpdateUseCase from './update.use-case.ts'

import { OpenApiDocs } from '#core/openapi/types'
import { SessionCookie } from '#features/_shared.session-cookie'
import { PasswordAttempts } from '#start/limiter.base'
import { AccountProfileUpdateValidator } from '#validators/account/profile.validator'

@inject()
export default class AccountProfileUpdateController {
  static docs = OpenApiDocs.defineDocs({
    summary: 'Trocar nome, celular, senha, foto ou pedir a troca do e-mail',
    description:
      'Troca o nome, o celular, a senha, a foto ou mais de um, e pede a troca do e-mail. O corpo precisa de ' +
      '`name`, `phone`, `password` (esta com `passwordConfirmation`, como em todo lugar que se escolhe ' +
      'senha), `email` ou `avatarId`, e trocar qualquer um exige `currentPassword`: o cookie prova a sessão, não a pessoa, e sem isso um ' +
      'cookie roubado trocaria a senha do dono. Senha atual errada responde `422` no campo ' +
      '`currentPassword`; senha nova igual à atual responde `422` `PASSWORD_SAME_AS_CURRENT` no ' +
      'campo `password`; celular que outra conta já usa responde `422` `PHONE_TAKEN` no campo `phone`.\n\n' +
      '`avatarId` é um arquivo que a própria conta enviou, já confirmado e do tenant da sessão (`POST /storages` e ' +
      '`complete`); outro responde `422` `AVATAR_INVALID` no campo `avatarId`, e a resposta traz a ' +
      'foto em `avatar`, com a URL assinada.\n\n' +
      '`email` **não troca o e-mail na hora**: com o bloco de e-mail ligado (e SMTP configurado), o ' +
      'servidor envia um código de uso único ao endereço novo, a resposta traz o endereço em ' +
      '`pendingEmail` e o e-mail só muda em `POST /account/email/confirm`. Sem o bloco ou sem SMTP, ' +
      'responde `422` `EMAIL_CHANGE_UNAVAILABLE` (só o administrador troca o e-mail, no CRUD de ' +
      'usuários); o mesmo e-mail da conta responde `422` `EMAIL_SAME_AS_CURRENT`, e o de outra conta ' +
      '`422` `EMAIL_TAKEN`.\n\n' +
      'Trocar a senha ou o celular **derruba todas as sessões da conta**, inclusive a que fez esta ' +
      'chamada, na mesma transação da gravação; a resposta `200` já limpa os cookies, e o dono entra ' +
      'de novo com a credencial nova. Trocar só o nome ou a foto, ou só pedir o e-mail, responde `200` e mantém as sessões e os cookies.\n\n' +
      'Cada `currentPassword` errada gasta o mesmo limite da conta que o login gasta (20 por hora, com ' +
      'bloqueio de 10 minutos): errar aqui ou no login esgota um contador só, e com ele esgotado a troca ' +
      'responde `429`. Senha certa não gasta. O papel não muda por aqui.',
  })

  constructor(
    private readonly useCase: AccountProfileUpdateUseCase,
    private readonly attempts: PasswordAttempts,
  ) {}

  async handle(context: HttpContext) {
    const payload = await context.request.validateUsing(
      AccountProfileUpdateValidator,
    )
    // Only a wrong current password spends the account's sign-in budget, and an edit without one
    // never meets it (DECISIONS.md #989).
    const [throttled, result] = await this.attempts.penalize(
      context.actor.id,
      payload.currentPassword,
      () => this.useCase.execute({ ...payload, actor: context.actor }),
      (outcome) =>
        outcome.isLeft() && outcome.value.code === 'CURRENT_PASSWORD_INVALID',
    )
    if (throttled) throw throttled
    if (result.isLeft()) throw result.value

    // The tokens are gone from the database; the cookies would only carry dead values.
    if (result.value.sessionsRevoked) SessionCookie.clear(context.response)

    return context.response.ok(result.value.profile)
  }
}
