/**
 * O `staticData` que as rotas do painel declaram, do kit (bloco `painel`). `.d.ts` porque a fusão
 * de declaração exige `interface`, que o lint só aceita nesta forma (`register.d.ts`).
 */
import '@tanstack/react-router'

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /**
     * O rótulo da rota na trilha do painel (`lib/breadcrumbs.ts`): um getter de mensagem
     * (`() => m.<chave>()`, `Breadcrumbs.edit`) ou, na rota do segmento dinâmico,
     * `Breadcrumbs.record<Registro>((registro) => registro.name)`, que lê o nome do que o `loader`
     * devolveu. Assinatura de método de propósito: o `staticData` não conhece o tipo do `loader` da
     * rota, e é a rota que o declara no `Breadcrumbs.record`; em método o TypeScript aceita o parâmetro
     * mais estreito (_doc-lib/typescript.md#tsconfig,
     * https://www.typescriptlang.org/tsconfig/#strictFunctionTypes: "does not apply to method
     * syntax"). `this: void` diz que ele não depende de quem o chama, e a trilha o lê solto do match.
     */
    crumb?(this: void, loaderData: unknown): string
    /**
     * A casca de quem compra (`ConsumerShell`, DECISIONS.md #839): a rota ou o layout da área do cliente
     * declara `'consumer'`; `'account'` é a rota de toda conta (o perfil) que segue a conta: consumidor
     * para quem compra, painel para o resto (`lib/shell-choice.ts`). Sem ele, painel.
     */
    readonly shell?: 'consumer' | 'account'
    /**
     * O modo focado do painel (DECISIONS.md #897): a tela que precisa da largura toda (PDV, KDS, quadro
     * por status) declara `true` e abre com a sidebar recolhida, sem mexer na preferência de quem usa
     * (`hooks/use-panel-sidebar-open.ts`).
     */
    readonly focus?: true
  }
}
