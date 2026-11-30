import { PLATFORM_ROLE } from '@maiyu/shared'
import type { Permission, PlatformRole, UserRole } from '@maiyu/shared'

/**
 * Quem entra numa área (`_standards/frontend.md` §3.4, DECISIONS.md #1050, #1201). A regra é
 * **permissão**: o projeto escreve a área pela permissão do catálogo do `shared/`
 * (`AREAS.groups = { permission: PERMISSION.GROUPS_MANAGE }`), nunca por papel. Entra quem passa em
 * qualquer uma das chaves declaradas.
 */
export type AreaRule = {
  /** A permissão do catálogo que abre a área; a dona da plataforma passa sem ela. */
  readonly permission?: Permission
  /** Área só da dona da plataforma: ter o catálogo inteiro por grupo não basta. */
  readonly owner?: true
  /** Qualquer conta da sessão (a área de quem só compra, o perfil). */
  readonly authenticated?: true
  /**
   * As três chaves por papel, de antes da permissão por grupo (DECISIONS.md #394, #397, #404, #839):
   * papéis acima dos tenants, papéis no tenant ativo e a área de quem compra (`customer`, o mesmo que
   * `authenticated`). Seguem valendo enquanto as rotas do kit se guardam por papel, e saem com o lote
   * que tira o tenant; área nova não as usa.
   */
  readonly platform?: ReadonlyArray<PlatformRole>
  readonly tenant?: ReadonlyArray<UserRole>
  readonly customer?: boolean
}

/**
 * O que a guarda lê da conta da sessão: o `AccountProfileShowResponse` (`GET /account/profile`,
 * DECISIONS.md #491) serve. `capabilities` são as permissões da conta, a união dos grupos dela, já
 * resolvida pelo backend, e `isPlatformOwner` é o único bypass: o cliente só lê os dois, nunca
 * recalcula. Opcionais aqui (no perfil são obrigatórios) para a conta montada sem eles seguir no
 * tipo: sem `capabilities` não há permissão nenhuma. É lista de texto, como o perfil a entrega: o
 * slug que este build não conhece (o catálogo cresceu no backend antes) nunca é perguntado, porque
 * `can` só recebe `Permission`, e fica ignorado em vez de reprovar a resposta (DECISIONS.md #1202). `platformRole` e `tenant` (o vínculo ativo,
 * `null` quando a conta não tem nenhum ou tem vários e não escolheu) saem com o tenant.
 */
export type AreaAccount = {
  readonly platformRole: PlatformRole
  readonly tenant: { readonly role: UserRole } | null
  readonly capabilities?: ReadonlyArray<string>
  readonly isPlatformOwner?: boolean
}

/**
 * A regra de área do painel (`_standards/frontend.md` §3.4): quem entra em cada área e o que a conta
 * pode fazer.
 *
 * `allows` é a tabela lida pela guarda de área (`SessionGuard.requireArea`, `lib/session-guard.ts`) e
 * pelo menu (`PanelMenu.visible`): o link nunca leva a uma tela que devolveria quem clicou. `can` é a
 * permissão sozinha, a mesma conta do `middleware.can()` do backend (`_standards/backend.md` §4.14); o
 * `usePermission` (`hooks/use-permission.ts`) a lê dentro da tela.
 *
 * Não é fronteira de autorização: a guarda de rota só tira da frente a tela que a conta não abre, e
 * quem decide se o dado sai é a API, em toda requisição
 * (_doc-lib/tanstack-router.md#guide/authenticated-routes,
 * https://tanstack.com/router/latest/docs/framework/react/guide/authenticated-routes).
 *
 * Puro de propósito: não importa nada de `#/lib/areas`. O `homeOf` do projeto pode decidir a casa
 * com `AreaCapability.allows`, e um import de volta daqui fecharia um ciclo em runtime
 * (`area-capability.test.ts` cobra). O redirect de quem não entra mora em `SessionGuard.requireArea`,
 * que já dependia de `homeOf`.
 *
 * Base: `simple-hub/frontend/src/lib/area-capability.ts`; a leitura de `capabilities` com o bypass
 * só da dona vem do `usePlaneAccess` do lowcodejs (`frontend/src/hooks/use-plane-access.ts`).
 */
export class AreaCapability {
  /**
   * A conta tem a permissão: está em `capabilities`, ou a conta é a dona da plataforma. O bypass é
   * exatamente o do servidor, só a dona; um atalho mais largo aqui mostraria o botão que a API recusa.
   */
  static can(account: AreaAccount, permission: Permission): boolean {
    if (account.isPlatformOwner === true) return true

    return account.capabilities?.includes(permission) === true
  }

  static allows(account: AreaAccount, rule: AreaRule): boolean {
    if (rule.authenticated || rule.customer) return true
    if (rule.owner && account.isPlatformOwner === true) return true
    if (rule.permission && AreaCapability.can(account, rule.permission))
      return true
    if (rule.platform?.includes(account.platformRole)) return true

    return Boolean(account.tenant && rule.tenant?.includes(account.tenant.role))
  }

  /**
   * Quem só compra: a conta comum, sem vínculo com tenant e sem permissão de grupo nenhum. Decide a
   * casa (`homeOf` leva o comprador à vitrine) e a casca do `/profile` (`ShellChoice`), e nunca o
   * acesso à área do cliente (`allows` com `authenticated` aceita qualquer conta).
   */
  static isCustomer(account: AreaAccount): boolean {
    if (account.isPlatformOwner === true) return false
    if (account.capabilities !== undefined && account.capabilities.length > 0)
      return false

    return (
      account.platformRole === PLATFORM_ROLE.USER && account.tenant === null
    )
  }
}
