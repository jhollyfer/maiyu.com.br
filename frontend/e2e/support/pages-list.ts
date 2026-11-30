import { readFileSync } from 'node:fs'

/** The panel pages one E2E account reaches: a `## panel: <account>` section of `pages.md`. */
export type PanelPages = {
  readonly account: string
  readonly routes: ReadonlyArray<string>
}

type Section = { readonly title: string; readonly routes: Array<string> }

/**
 * As rotas de uma seção de `support/pages.md`: os itens `- /rota` entre o título e o
 * próximo. A lista é do projeto (ponto de extensão de nome fixo, `KIT.md` §3.1): sob
 * `## 200`, uma rota por item (`- /about`), com slug do seeder do projeto; sob `## 404`, o
 * que precisa responder "não encontrado"; sob `## panel: <conta>`, as telas do painel que
 * aquela conta do E2E alcança (DECISIONS.md #1122). Lida pelo `pages.spec.ts`, pelo
 * `touch-targets.spec.ts` e pelo `panel-pages.spec.ts`, que assim não supõem tela nenhuma do projeto.
 */
export class PagesList {
  /**
   * A sessão vazia dos specs de página. Os projetos de viewport do `playwright.config.ts` entram
   * com a sessão do dono; com ela, rota de autenticação listada aqui redireciona ao painel e o spec
   * mede a página errada sem reprovar (achado no curupira). Página pública se mede como o visitante.
   */
  static readonly anonymous = { cookies: [], origins: [] }

  private static readonly PANEL = 'panel: '

  private static readonly source = readFileSync(
    new URL('./pages.md', import.meta.url),
    'utf8',
  )

  static section(title: '200' | '404'): ReadonlyArray<string> {
    const routes = PagesList.sections(PagesList.source)
      .filter((section) => section.title === title)
      .flatMap((section) => section.routes)

    // An empty `## 200` would make every page spec run zero tests and pass: stop instead.
    if (title === '200' && routes.length === 0)
      throw new Error(
        'e2e/support/pages.md has no route under "## 200": list the public pages (- /about) so the specs have something to open',
      )

    return routes
  }

  /** The panel pages of the project's `pages.md`, one entry per account. */
  static panel(): ReadonlyArray<PanelPages> {
    return PagesList.panelIn(PagesList.source)
  }

  /**
   * The `## panel: <account>` sections of a `pages.md`. The account is a name of the E2E accounts of
   * the project (`project-accounts.ts`), never a role fixed here. No section, a section with no
   * route and an account listed twice stop the run: each would leave `panel-pages.spec.ts` passing
   * without having opened what the list seems to say.
   */
  static panelIn(source: string): ReadonlyArray<PanelPages> {
    const panel = PagesList.sections(source)
      .filter((section) => section.title.startsWith(PagesList.PANEL))
      .map((section) => ({
        account: section.title.slice(PagesList.PANEL.length).trim(),
        routes: section.routes,
      }))

    if (panel.length === 0)
      throw new Error(
        'e2e/support/pages.md has no "## panel: <account>" section: list the panel pages each E2E account reaches (## panel: staff, then - /profile) so panel-pages.spec.ts has something to open',
      )
    for (const { account, routes } of panel) {
      if (routes.length === 0)
        throw new Error(
          `e2e/support/pages.md: "## panel: ${account}" lists no route`,
        )
      if (panel.filter((each) => each.account === account).length > 1)
        throw new Error(
          `e2e/support/pages.md: "## panel: ${account}" appears twice`,
        )
    }

    return panel
  }

  /** Every `## <title>` of the file with its `- /route` items, in the order of the file. */
  private static sections(source: string): ReadonlyArray<Section> {
    const sections: Array<Section> = []

    for (const line of source.split('\n')) {
      if (line.startsWith('## '))
        sections.push({ title: line.slice(3).trim(), routes: [] })
      else if (line.startsWith('- /'))
        sections.at(-1)?.routes.push(line.slice(2).trim())
    }

    return sections
  }
}

/** O endereço no idioma: todo idioma com prefixo, e a raiz sem a barra (`DECISIONS.md` #384). */
export class LocalizedPath {
  static of(prefix: string, path: string): string {
    if (path === '/') return prefix

    return `${prefix}${path}`
  }
}
