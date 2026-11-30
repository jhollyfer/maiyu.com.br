import { useQuery } from '@tanstack/react-query'

import { accountQueryOptions } from '#/integrations/tanstack-query/queries/account'
import { AreaCapability } from '#/lib/area-capability'
import type { Permission } from '@maiyu/shared'

/**
 * A conta da sessão tem a permissão (`_standards/frontend.md` §3.4, DECISIONS.md #1050, #1201): o
 * que decide **o que renderizar dentro** de uma rota já carregada, esconder o botão ou desabilitar a
 * célula que a API recusaria. É o hook no lugar do `if` de papel espalhado pela tela e do
 * `use<Recurso>Permission` de cada projeto.
 *
 * ```tsx
 * const canManageUsers = usePermission(PERMISSION.USERS_MANAGE)
 * ```
 *
 * Só lê: `capabilities` e `isPlatformOwner` vêm resolvidos do perfil (`GET /account/profile`), e a
 * conta é a de `AreaCapability.can`, a mesma da guarda de área e do menu, com o bypass só da dona da
 * plataforma, igual ao `middleware.can()` do backend. Recalcular aqui a partir dos grupos foi o que
 * tirou botões do membro no lowcodejs (`frontend/src/hooks/use-plane-access.ts`, de onde vem a forma).
 *
 * A mesma `queryOptions` do portão do `_private` (`SessionGuard.require`): dentro do painel a conta
 * já está no cache e não há requisição nova; o perfil relido (grupo que mudou) vale no render
 * seguinte (_doc-lib/tanstack-query.md#guides/query-options,
 * https://tanstack.com/query/latest/docs/framework/react/guides/query-options). Sem a conta no cache
 * nega: a UI esconde até saber, e nunca mostra o que a API recusaria.
 *
 * Regra que depende do registro (dono, recurso dono) não é daqui: vem do backend na resposta.
 */
export function usePermission(permission: Permission): boolean {
  const { data: account } = useQuery(accountQueryOptions())

  return account !== undefined && AreaCapability.can(account, permission)
}
