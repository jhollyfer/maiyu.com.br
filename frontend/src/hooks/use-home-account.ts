import { queryOptions, useQueries } from '@tanstack/react-query'

import type { HomeAccount } from '#/lib/home-binding'
import { HomeBinding } from '#/lib/home-binding'
import { HOME_BINDINGS } from '#/lib/home-bindings'
import type { AccountProfileShowResponse } from '@maiyu/shared'

/**
 * A conta com os vínculos que decidem a casa (`HomeBinding`, DECISIONS.md #855), para a marca da
 * sidebar e do cabeçalho do cliente levarem à casa certa. Enquanto um vínculo carrega a casa é a da
 * conta sem ele; sem loader no projeto não há query e é a própria conta. O vínculo vale 60 s: o
 * projeto que aprova o vínculo na própria sessão invalida `['home-binding', key]` na mutation de
 * aprovação para a casa mudar na hora (DECISIONS.md #855).
 */
export function useHomeAccount(
  account: AccountProfileShowResponse,
): HomeAccount {
  const results = useQueries({
    queries: HOME_BINDINGS.map((loader) =>
      queryOptions({
        queryKey: ['home-binding', loader.key, account.id],
        // `client` do contexto da query: a chave já diz tudo o que a função lê.
        queryFn: ({ client }) => HomeBinding.load(client, loader),
        staleTime: 60_000,
      }),
    ),
  })

  return HomeBinding.compose(
    account,
    HOME_BINDINGS.map((loader, index) => ({
      key: loader.key,
      value: results[index]?.data,
    })),
  )
}
