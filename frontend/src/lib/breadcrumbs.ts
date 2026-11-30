import { m } from '#/paraglide/messages'

/** Um degrau da trilha do painel: o rótulo e, nos pais da tela, o caminho que o link leva. */
export type Crumb = {
  readonly label: string
  readonly to?: string
}

/**
 * O que `useMatches()` e o `head({ matches })` dão e a trilha lê: o caminho, o `staticData.crumb`
 * declarado na rota (`lib/static-data.d.ts`) e o que o `loader` dela devolveu.
 */
type CrumbMatch = {
  readonly pathname: string
  readonly loaderData?: unknown
  readonly staticData?:
    { crumb?(this: void, loaderData: unknown): string } | undefined
}

/**
 * A trilha do painel, lida das rotas e não escrita por tela (`frontend.md` §1.2). Cada rota que
 * faz parte do caminho declara `staticData: { crumb: () => m.<chave>() }` (o rótulo é um getter de
 * mensagem, lido no render, na língua da URL); a rota sem `crumb` não aparece. Os pais viram link; a
 * última, a tela, é texto. O título da aba é o rótulo da última: um `head` por rota, repetido em
 * todas, é o que isto substitui.
 *
 * Os rótulos que quase toda rota usa (início, novo, editar, detalhe) estão aqui como getters:
 * `staticData: { crumb: Breadcrumbs.edit }`. A rota do segmento dinâmico (`$id`, `$slug`) mostra o nome
 * do registro, nunca o id nem um "Detalhe" igual para todos: `Breadcrumbs.record` (`frontend.md` §1.2,
 * DECISIONS.md #1095).
 */
export class Breadcrumbs {
  static readonly home = (): string => m.kit_panel_crumb_home()
  static readonly new = (): string => m.kit_panel_crumb_new()
  static readonly edit = (): string => m.kit_panel_crumb_edit()
  static readonly detail = (): string => m.kit_panel_crumb_detail()

  /**
   * O rótulo do segmento dinâmico: o nome do registro que o `loader` da rota devolveu.
   *
   * ```ts
   * staticData: {
   *   crumb: Breadcrumbs.record<AdministratorPostShowResponse>((post) => post.title),
   * },
   * ```
   *
   * O `staticData` é síncrono e não conhece o `loader` (_doc-lib/tanstack-router.md#guide/static-route-data,
   * https://raw.githubusercontent.com/tanstack/router/main/docs/router/guide/static-route-data.md:
   * "synchronously available when you create your route", lido depois em `match.staticData`), então o
   * tipo do registro entra aqui, uma vez, na rota que declara o `loader`. Enquanto o `loader` não
   * devolveu (rota pendente, 404, erro) o match não tem `loaderData` e o rótulo é o de detalhe: a casca
   * continua de pé com a trilha desenhada.
   *
   * O compilador não confere `TRecord` contra o que o `loader` devolve: `staticData` e `loader` são
   * opções irmãs da rota, e uma não entra no tipo da outra. Por isso o nome ausente (campo nulo,
   * vazio, ou um `loader` que passou a devolver outra forma) também cai no rótulo de detalhe, e a
   * trilha e o título da aba nunca mostram vazio nem `undefined`.
   */
  static record<TRecord>(
    label: (record: TRecord) => string | null | undefined,
  ): (loaderData: TRecord | undefined) => string {
    return (loaderData) => {
      if (loaderData === undefined) return Breadcrumbs.detail()

      return label(loaderData) || Breadcrumbs.detail()
    }
  }

  static of(matches: ReadonlyArray<CrumbMatch>): ReadonlyArray<Crumb> {
    const labelled = matches.flatMap((match) => {
      const crumb = match.staticData?.crumb
      if (!crumb) return []

      return [{ label: crumb(match.loaderData), to: match.pathname }]
    })

    return labelled.map((crumb, index) => {
      if (index === labelled.length - 1) return { label: crumb.label }

      return crumb
    })
  }

  /** O nome da tela, para o `<title>`: vazio quando nenhuma rota declarou `crumb`. */
  static title(crumbs: ReadonlyArray<Crumb>): string {
    return crumbs.at(-1)?.label ?? ''
  }
}
