import { AreaCapability } from '#/lib/area-capability'
import type { AreaAccount } from '#/lib/area-capability'

/**
 * O que `useMatches()` dá e a escolha lê: o `staticData.shell` declarado na rota
 * (`lib/static-data.d.ts`).
 */
export type ShellMatch = {
  readonly staticData?: { readonly shell?: 'consumer' | 'account' } | undefined
}

/**
 * Qual casca o `_private/layout.tsx` monta (DECISIONS.md #835, #839): a do consumidor (`ConsumerShell`)
 * ou a do painel (`PanelShell`). É por rota e não por papel, porque a mesma conta compra na área do
 * cliente e opera na do entregador: a área do cliente declara `staticData: { shell: 'consumer' }` no
 * `layout.tsx` dela, e o perfil, que é de toda conta, declara `'account'` e acompanha quem a conta é.
 *
 * Classe e não função solta: a casa da regra fica no nome (`typescript.md` §6).
 */
export class ShellChoice {
  static isConsumer(
    matches: ReadonlyArray<ShellMatch>,
    account: AreaAccount,
  ): boolean {
    return matches.some((match) => {
      const shell = match.staticData?.shell
      if (shell === 'consumer') return true

      return shell === 'account' && AreaCapability.isCustomer(account)
    })
  }
}
