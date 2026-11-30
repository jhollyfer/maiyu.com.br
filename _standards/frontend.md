# Padrão de frontend

Base comum para todo frontend React 19 + TanStack Start/Router/Query/Table + React Hook Form +
Zod + shadcn (Base UI) + Tailwind v4. Entidades de exemplo são sempre `User`, `Team`, `Post`,
nunca um domínio real.

Autoridade igual à do backend: `_doc-lib/<lib>.md` (a entrada e a página oficial do link,
`DECISIONS.md` #114) > tipo instalado > este documento > código existente. Quando nem a doc nem o
tipo cobrem o ponto, declare "não coberto" e decida pelo critério daqui. Regra que depende de
página oficial que não foi aberta sai marcada **(página oficial não conferida)**.

Este arquivo diz **como** cada pasta trabalha. **Onde** cada pasta e cada arquivo moram está na
árvore fechada de `architecture.md` §4; o que vem de `@<projeto>/shared` (validators, mensagens,
enums, value objects, tipos de request e response) está em `architecture.md` §9 e §10. Idioma de
código e de texto: `typescript.md` §12. Texto que o usuário vê sai sempre de chave de mensagem
(`m.*()`, `i18n.md`), inclusive nos exemplos daqui.

---

## 1. Rotas e pastas

### 1.1 O que cada pasta guarda

| Pasta | Regra |
|---|---|
| `routes/_public/` | vitrine: SSR completo, indexável (§9.2, §9.7) |
| `routes/_authentication/` | login, cadastro, recuperação; `layout.tsx` é o guard inverso (sessão válida sai para o painel) e `noindex`. No bloco `painel` o `layout.tsx` e o `sign-in/` (URL `/sign-in`, a mesma em todo projeto) são do kit; cadastro e recuperação são do projeto, montados em `AuthShell` (`DECISIONS.md` #491). O caminho para o cadastro ("Ainda não tem conta? Crie") é o `sign-in/-sign-in-footer.tsx`, esqueleto do projeto que o sync cria vazio e nunca reescreve (#763); a coluna da marca ao lado do formulário, do `lg` para cima, é o `-auth-aside.tsx`, esqueleto do mesmo jeito (#906) |
| `routes/_private/layout.tsx` | portão único de sessão (§1.3); declara `ssr` (§9.2) e `noindex`. Esqueleto do projeto que chama `SessionGuard.require` e monta `PanelShell` com o `PANEL_MENU` de `lib/panel.ts`; menu, sidebar, cabeçalho e confirmação de saída **não** moram em `-components/` (`DECISIONS.md` #491) |
| `routes/_private/profile/` | o perfil da própria conta, `/profile`, do kit (`AccountProfileForm`). O que o projeto mostra abaixo do formulário (o link para a área de quem não tem papel, §3.4) é o `-profile-extra.tsx`, esqueleto do projeto que o sync cria vazio e nunca reescreve (#774) |
| `routes/_private/<área>/layout.tsx` | guard de capacidade da área (§3.4) |
| `routes/_private/<área>/<recurso>/` | molde de recurso (§1.2); `<recurso>/layout.tsx` só quando não há área e o papel muda por recurso (lowcodejs, `DECISIONS.md` #356) |
| `routes/_setup/` | grupo de instalação (lowcodejs), opcional |
| `routes/**/-components/` | a tela e as peças dela; ignorada pelo gerador (prefixo `-`) |
| `routes/**/-<nome>.ts` | módulo privado da rota, testável sem a árvore gerada: `-search.ts`, `-redirect.ts`, `-use-<nome>.ts` (hook de uma rota só) |
| `components/ui/` | shadcn (Base UI), editável só como diz §6 |
| `components/common/<peça>/` | kit de negócio (§8), uma pasta por peça, compound (§6.1) |
| `hooks/` | `use-<nome>.ts`, hook usado por 2+ rotas; nunca `.tsx` |
| `hooks/tanstack-query/_query-keys.ts` | a fábrica única de chaves (§2.1) |
| `integrations/tanstack-query/` | cliente HTTP, `queryOptions` e hooks de mutation por módulo, invalidação (§2, §3) |
| `integrations/react-hook-form/app-field.tsx` | binding único de campo (§4) |
| `lib/<tema>.ts` | lógica pura sem casa de domínio, sempre com `<tema>.test.ts` ao lado |

Fora da árvore (desvio): `src/validators/`, `lib/validator.ts`, `lib/entity.ts`,
`lib/interfaces.ts`, `lib/utils.ts`, `lib/utils/`, `lib/constants/`, `stores/`, `locales/`,
componente de negócio dentro de `ui/`, hook fora de `hooks/` ou da rota. Validator, enum e tipo de
resposta vêm de `@<projeto>/shared`; o frontend nunca importa `@vinejs/vine` (nem em projeto
Adonis) e só importa `zod` nos schemas locais que o `shared/` não cobre, nunca para redeclarar
validator (`architecture.md` §6; `tooling.md` §0.1).

`-components/` é ignorado pelo gerador de rotas pelo prefixo `-`; arquivo posto direto em
`routes/<área>/` sem esse prefixo vira rota fantasma. _doc-lib/tanstack-router.md#routing/routing-concepts.

Peça de rota que passa de ~5 arquivos ganha pasta `-components/<peça>/`, sem `index.ts`: quem usa
importa o arquivo da parte direto (§6.1). Import lateral entre rotas (`-components/` de uma rota importado por
outra) é desvio: a peça sobe para `common/` *(opinião da casa)*.

**O que sobe para `components/common/` é decidido por rota alcançada, não por arquivo que
importa** *(opinião da casa)*: a peça sobe quando serve duas ou mais **rotas** com a **mesma
intenção**. Duas telas da mesma rota que importam o mesmo arquivo não é reuso; dois botões
parecidos com propósito diferente ficam separados.

- **`components/common/` só guarda peça do kit, em pasta**: nenhum arquivo solto, nenhum barril. Peça
  reaproveitada só no projeto mora em `components/<domínio>/` (sync acusa a sobra em `common/`; `pattern:check`).
- **Detalhe público sem filho pode ser arquivo plano** (`$slug.tsx` + `$slug.lazy.tsx`); com rota filha é pasta.
- **Sem Storybook**: peça do kit tem teste unitário e aparece num spec `components-*` numa rota real.

### 1.2 Molde de recurso do painel

```
<recurso>/
├── index.tsx  index.lazy.tsx         # lista
├── new.tsx  new.lazy.tsx             # new.tsx só quando há loader; ver abaixo
├── $id/index.tsx  $id/index.lazy.tsx # detalhe
├── $id/edit.tsx   $id/edit.lazy.tsx  # edição
├── -search.ts
└── -components/{table,columns,filters,row-actions,bulk-actions,detail,
                 form-fields,form-create,form-edit}.tsx
```

**Título do painel vem do breadcrumb** do `_private/layout.tsx`, não de `head` por rota; `head` por
rota fica em `_public/` e `_authentication/`, que precisam do título no HTML do servidor (§9.7). Por
isso `new.tsx` só existe quando a tela tem loader (`DECISIONS.md` #356, revisa a #257): o
`createLazyFileRoute` só aceita `component`, `errorComponent`, `pendingComponent` e
`notFoundComponent` (_doc-lib/tanstack-router.md#guide/code-splitting,
https://raw.githubusercontent.com/tanstack/router/main/docs/router/guide/code-splitting.md, aberta em
2026-10-31), e o que não é componente fica no arquivo crítico; a regra do §1.3 (configuração no
`index.tsx`, UI no `.lazy.tsx`) vale igual.

Detalhe e edição são URLs separadas (`$id` e `$id/edit`), nunca a mesma rota com `?mode=edit`:
cada uma tem `head`, guard e `pendingComponent` próprios (`DECISIONS.md` #113, C8).
_doc-lib/tanstack-router.md#routing/route-trees.

### 1.3 Rota é só rota

`index.tsx` declara a configuração: `validateSearch` (importado de `-search.ts`), `loaderDeps`,
`loader`, `pendingComponent`, `notFoundComponent`, `head`. `index.lazy.tsx` só exporta
`component`, um stub que renderiza a tela de `-components/`. A tela lê a rota por
`getRouteApi('<id>')` no escopo do módulo, nunca importando `Route` do arquivo da rota e nunca
por prop drilling.

**Por quê** (reescrito): com `autoCodeSplitting` ligado o plugin já separa componente e loader em
chunks, e a divisão manual "quase sempre é desnecessária"
(_doc-lib/tanstack-router.md#guide/automatic-code-splitting, #guide/code-splitting). O par
`index.tsx`/`index.lazy.tsx` deixa de ser o mecanismo do chunk e fica como **convenção de forma**
*(opinião da casa)*: o arquivo de configuração cabe numa tela, e a UI desce para `-components/`.
O `getRouteApi()` continua obrigatório por outro motivo: importar `Route` cria aresta estática
entre chunks, e ciclo de chunk derruba o SSR em runtime com o build verde (§9.10).

`_private/layout.tsx` é o único portão: o `beforeLoad` roda o guard (`SessionGuard.require`, do kit) e enche o cache da sessão com
`context.queryClient.query()` (`ensureQueryData` está deprecated desde o TanStack Query 5.102,
_doc-lib/tanstack-query.md#guides/query-options). Toda rota nascida ali herda a proteção por
estar no lugar, não por lembrar de repetir o guard. Desloga e redireciona para o login **só no 401 de
sessão** (`isSessionRefusal`), com `?redirect=` validado (§3.5); o 403 sobe ao `errorComponent`/`AccessDenied`
(teste do `SessionGuard`: 403 relança); o guard de área redireciona o papel errado ao painel do papel, e a tela
de permissão (`AccessDenied`) fica só para o 403 da API dentro de uma tela (§5, `DECISIONS.md` #333); 5xx sobe ao `defaultErrorComponent`, nunca vira "deslogado".
_doc-lib/tanstack-router.md#guide/authenticated-routes.

- **Toda área do painel tem `$.tsx`** que lança `notFound()` e desenha a `NotFoundPage` dentro da casca:
  `createFileRoute('/_private/<área>/$')(panelNotFoundRoute)`, de
  `components/common/panel-shell/panel-shell-not-found.tsx`; sem ele o endereço inexistente da área cai no
  `_public/$.tsx` e responde com a vitrine. O `_private/layout.tsx` declara `notFoundComponent: PanelShellNotFound`
  para o registro que o `loadOrNotFound` não achou (`DECISIONS.md` #1215; a cobrança por `pattern:check`, área sem
  `$.tsx`, é do lote U2). O `/profile`, a área que o kit traz, já vem com o dele (`routes/_private/profile/$.tsx`,
  #1220). O guard de área por capacidade nomeada é
  permissão do catálogo (§3.4, `DECISIONS.md` #1050, #1201; peça do kit: `AreaRule.permission` em `lib/area-capability.ts`, lida por `SessionGuard.requireArea`).
- **A casca pública é o `SiteShell` do kit** (bloco `site`, `--com=site`): `routes/_public/layout.tsx` monta
  `SiteShell`, `SiteShellHeader`, `SiteShellContent` e `SiteShellFooter` com o `SITE_MENU` de `lib/site.ts`, sem
  `beforeLoad`. Cabeçalho, rodapé e menu da tela pequena escritos à mão em `_public/-components/` são desvio: o
  que é do projeto entra por `children` (ações do cabeçalho, colunas do rodapé) e pelo tema. `_public/$.tsx` lança
  `notFound()` e desenha a `NotFoundPage` dentro da casca, com o `head` passando os `matches` ao `pageHead`
  (`DECISIONS.md` #1216).
- **O que muda por rota na casca é `staticData` da rota**, nunca lista de regex de path no layout
  (`ROUTES_WITHOUT_SEARCH_INPUT`); lint reprova regex de path e `location.pathname` em `routes/**/layout.tsx`.
- **O segmento dinâmico do breadcrumb mostra o nome**, lido do `loaderData` (`staticData.crumb`), nunca o id:
  `staticData: { crumb: Breadcrumbs.record<Registro>((registro) => registro.name) }` de `lib/breadcrumbs.ts`,
  que cai no rótulo de detalhe enquanto o `loader` não devolveu (`DECISIONS.md` #1095).

### 1.4 Router e navegação

```ts
// src/router.tsx
export function getRouter() {
  const { queryClient } = getContext()   // integrations/tanstack-query/query-context.ts, um por chamada
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    defaultPendingMs: 100,                     // esqueleto após 100 ms, sem os 1000 ms do padrão; 0 desmonta a listagem (§5, #814)
    defaultPendingMinMs: 200,                  // sem o quadro que pisca; o padrão de 500 ms seguraria tela pronta
    defaultPendingComponent: RoutePending,     // só o fallback raiz; a rota com `loader` declara o esqueleto
    scrollRestoration: true,
  })
}
```

- `QueryClient` nasce **dentro** de `getRouter()`, pelo `getContext()` de `query-context.ts`, um por
  requisição (§3.1). O `declare module` do `Register` do router fica em `router.tsx`, o do Query em
  `http.ts` (`DECISIONS.md` #356).
- Gerador de rotas com `routeToken: 'layout'` e `routeFileIgnorePattern` no plugin
  (_doc-lib/tanstack-router.md#routing/file-naming-conventions).
- `defaultPreload: 'intent'` e `defaultPreloadStaleTime: 0`: o router antecipa, o Query decide o
  que está fresco. Prefetch manual em `onMouseEnter` não existe em `<Link>`.
  _doc-lib/tanstack-router.md#guide/preloading, #guide/scroll-restoration.
- Menu e navegação por `linkOptions()`; link interno sempre pelo `Link` tipado, nunca `href`
  literal nem template string em `to` (rota inexistente quebra no typecheck).
  _doc-lib/tanstack-router.md#guide/link-options.
- Tipo de rota sai da árvore registrada: `RouteIds<RegisteredRouter['routeTree']>`,
  `useNavigate({ from })`, wrapper de `Link` por `createLink`.
  _doc-lib/tanstack-router.md#guide/type-utilities, #guide/custom-link.
- Breadcrumb e título de tela saem do segmento de path casado contra um lookup object
  (`{ <segmento>: () => m.<chave>() }`), nunca de `if/else-if` por rota (`typescript.md` §3).
- **Rota de detalhe com estado local remonta a cada param** (`DECISIONS.md` #426). O router
  reaproveita o componente quando só o param muda, e com ele `useState`, `useMutation`, formulário
  e cronômetro: na navegação de um item para o seguinte (aula → próxima aula, registro → próximo),
  a tela mostrava o estado do item anterior. A rota declara `remountDeps: ({ params }) => params`
  (https://tanstack.com/router/latest/docs/framework/react/api/router/RouteOptionsType, aberta:
  "By default, a route component will not be remounted if it stays active after a navigation").
  Rota sem estado local, que só lê o `loader`, não precisa. O E2E cobre navegando pelo `Link`, e não
  por `page.goto`, que remonta sempre e esconde o defeito.

---

## 2. Onde cada dado mora

| Origem | Mora em | Nunca em |
|---|---|---|
| Veio do servidor (lista, detalhe, sessão) | TanStack Query (cache) | `useState` + `useEffect` manual, store |
| Filtro, paginação, aba, painel aberto | search params da URL (`validateSearch`) | `useState` local |
| Estado de formulário | React Hook Form | `useState` por campo |
| Valor derivável de props/estado | expressão no render | `useState` + `useEffect` que recalcula |
| Estado efêmero de UI (aberto/fechado) | `useState` local | Query cache, store global |
| Estado cliente que cruza telas (ambiente ativo, tema) | cookie, ou `lib/local-store.ts` + `useSyncExternalStore` | espelho manual de um endpoint |
| Listener global (online, resize, media query) | um `useSyncExternalStore` num `hooks/use-<nome>.ts` | `addEventListener` por componente |

**Por quê**: um `useAuthStore` espelhando `GET /profile` foi a origem de dois bugs reais:
identidade de um visitante vazando para o render de outro no SSR, e perfil cacheado sobrevivendo
ao logout. O cache do Query já é a fonte única; duplicá-lo cria duas verdades que um `invalidate`
só acerta uma. _doc-lib/tanstack-query.md#guides/queries, #guides/does-this-replace-client-state.

Filtro na URL é o que faz back/forward e link copiado reproduzirem a mesma tela.
_doc-lib/tanstack-router.md#guide/search-params. Leitura com seletor
(`Route.useSearch({ select })`) para a tela não re-renderizar por parâmetro que não usa
(_doc-lib/tanstack-router.md#guide/render-optimizations).

`lib/local-store.ts` é a casa única de `localStorage`: chave versionada `<app>:<tema>:v1`, leitura
em `try/catch`, valor `unknown` convertido pelo schema de `@<projeto>/shared` e default quando o
parse falha (`typescript.md` §2). Nunca `localStorage` direto num componente *(opinião da casa)*.

**O que é da conta sai com ela.** Chave que guarda dado de quem está logado (rascunho, histórico, filtro por
registro) nasce de `AccountStore.key('<família>', sufixo?)` de `lib/account-store.ts`. Toda troca de conta chama
`AccountStore.clear()`, que apaga o prefixo inteiro, a retomada de upload e a busca lembrada das listagens
(`sessionStorage`): o sign-out, a sessão que vence no meio do uso e o sign-in, que também esvazia o cache de
queries antes de a conta nova ser lida. Tema, painel aberto e colunas de tabela são do aparelho e ficam
(`DECISIONS.md` #1211, #1219) *(opinião da casa)*.

**Efeitos** *(opinião da casa sobre o React, página oficial não conferida)*:

- Reação a interação do usuário fica no handler, não num efeito que observa estado.
- Efeito que assina evento, timer ou observer devolve a limpeza.
- Dependência de efeito é primitiva (`user.id`, não `user`); resultado de `useEffectEvent` nunca
  entra nas deps.
- **"Reset de estado no render" não é espelho de estado**: um rascunho local que se resincroniza
  comparando uma chave "vista" contra a atual, no corpo do componente (nunca em `useEffect`), é a
  técnica do React para resetar estado quando o input muda. Usada em filtro com rascunho antes de
  aplicar; não confundir com o anti-padrão da tabela.

- **Onde mora cada estado**: URL (filtro, página, aba), Query (dado do servidor), cookie (sessão, tema,
  idioma), `localStorage` (só preferência, por `lib/local-store.ts` e depois da hidratação) ou estado local.
  Contexto React só para provider do kit. `localStorage` fora de `local-store.ts` reprova no lint
  (`STORAGE_PROPERTIES` e `no-restricted-globals` do `eslint.config.js` do kit, `DECISIONS.md` #1092).

### 2.1 Chaves, `queryOptions` e busca

**Uma** fábrica central, `hooks/tanstack-query/_query-keys.ts`, com seção por módulo e a mesma
forma em todo recurso *(opinião da casa; a doc mostra a fábrica, não o lugar)*:

```ts
export const queryKeys = {
  administrator: {
    posts: {
      all: ['administrator', 'posts'] as const,
      lists: () => [...queryKeys.administrator.posts.all, 'list'] as const,
      list: (search: AdministratorPostListSearch) =>
        [...queryKeys.administrator.posts.lists(), search] as const,
      details: () => [...queryKeys.administrator.posts.all, 'detail'] as const,
      detail: (id: string) => [...queryKeys.administrator.posts.details(), id] as const,
    },
  },
} as const
```

Arquivo central porque invalidação cruza módulos; `all` como prefixo é o que invalida a família
inteira (lista, infinite, detalhe) de uma vez; detalhe nunca mora sob o prefixo da lista. Array
literal de chave escrito fora da fábrica é desvio. _doc-lib/tanstack-query.md#guides/query-keys.
A forma acima sai de `resourceKeys<TParams>()` do kit (`integrations/tanstack-query/query-key-factory.ts`),
nunca escrita à mão recurso a recurso, e o mapa de invalidação é um `KeyFamilies` no mesmo
`_query-keys.ts` (ponto de extensão): a família de cada recurso pelo nome que a tela pede e quem
depende de quem, em `Record` sobre todas as famílias, para que família nova sem a linha de dependentes
não compile; a mutation invalida pelo nome do recurso, `useInvalidate()('<recurso>')`, e o mapa resolve
a família e os dependentes (`DECISIONS.md` #864, #1090).

`queryOptions` mora **por módulo** em `integrations/tanstack-query/queries/<módulo>.ts`,
espelhando `features/<módulo>/` (`DECISIONS.md` #113, C3): plural para a lista
(`postsQueryOptions(search)`, com `placeholderData: keepPreviousData`), singular para o detalhe
(`postQueryOptions(id)`), `signal` repassado ao `request()`. Toda leitura usa `queryOptions()`,
nunca `queryKey`/`queryFn` soltos no componente: é o que faz `loader`, `beforeLoad` e
`useSuspenseQuery` lerem o mesmo cache. Cobrança por `@tanstack/eslint-plugin-query`
(`prefer-query-options`, `exhaustive-deps`; `tooling.md` §4).
_doc-lib/tanstack-query.md#guides/query-options, #eslint/prefer-query-options.

**Todo loader e todo guard** leem por
`context.queryClient.query({ ...postQueryOptions(id), staleTime: 'static' })`. O `loaderDeps` leva
só o que o loader usa (`DECISIONS.md` #347).

**Lista paginada lê com `useQuery` e `placeholderData: keepPreviousData`**, exceção ao
`useSuspenseQuery` de §2.2: o `useSuspenseQuery` ignora o placeholder e suspende a cada troca de
página, e a tabela pisca (`DECISIONS.md` #347).

**`validateSearch` nunca inline no `createFileRoute`** (C2). Uma rota lê: `-search.ts` ao lado.
Duas ou mais rotas leem: `lib/<tema>-search.ts`. Lista do painel usa a fábrica de
`lib/list-search.ts`: `listValidateSearch(schema)` e `LIST_SEARCH_DEFAULTS`, que lê os tetos
(`page ≥ 1`, `perPage ≤ 100`) do validator de `@<projeto>/shared` em vez de redigitá-los, e
`stripSearchParams` tira o default da URL; `withExtra` sai. A fábrica devolve um Standard Schema que expõe `z.input` e `z.output`, e não uma função solta: o router lê o tipo de entrada do validator, e uma função faz entrada igual a saída (o `.default()` viraria obrigatório no link e `ListRoute` recusaria a rota; _doc-lib/tanstack-router.md#guide/search-params, seção Zod). O `-search.ts` exporta `validateSearch`
e `to<Recurso>Params`, que converte a busca da URL nos parâmetros da API (`DECISIONS.md` #347). O tipo da busca do recurso mora nesse `-search.ts`, como `z.output` do validator de `@<projeto>/shared`, com o filtro no enum do domínio e nunca `string`; `lib/list-search.ts` guarda só os genéricos (`ListSearch`, `StorefrontSearch`) e o `compactQuery`, que tira o filtro em branco antes do `query` do cliente. _doc-lib/tanstack-router.md#how-to/validate-search-params, #guide/search-params.

**A tabela navega relativa à rota da listagem.** `Table` recebe `to: ListRoute` (`lib/list-search.ts`): só
entra rota cuja busca é atribuível a `ListSearch` (`sort` em lista fechada passa, `sort: number` não) e
não exige chave que a tabela não envia (um `?q` obrigatório reprova; `.default()` passa); rota
incompatível é erro de tipo em `<Table to>`. Cada peça navega com `from: to`, `to: '.'` e
`search: (prev) => ({ ...prev, ... })`, então filtro que só a rota conhece sobrevive e a rota não declara
`direction` nem `trashed` que não usa. O tipo confere a rota, não o objeto que cada reducer devolve
(`DECISIONS.md` #445; `_doc-lib/tanstack-router.md#guide/navigation`).

**Detalhes da tabela que o tipo não mostra** (`DECISIONS.md` #481). `to` sai de `routesByPath`, então a rota de
índice leva a barra final (`/painel/membros/`), ao contrário do `Link`, que aceita sem ela; sem a barra é
erro de tipo em `<Table to>`. O nome do `columnheader` e o `aria-label` do botão de mover vêm de
`columnDef.meta.label` (`columnLabel`, `table-column-label.ts`; _doc-lib/tanstack-table.md#guide/table-and-column-meta,
https://tanstack.com/table/latest/docs/guide/table-and-column-meta), com o id só de reserva: toda coluna de
dado declara `meta.label`. `TableEmpty` trata como filtro qualquer chave da busca que não seja
`page`, `perPage`, `sort`, `direction` e `trashed`, com valor preenchido (`hasActiveFilter`), e o botão de limpar
zera todas elas (`withoutFilters`). Os cartões do celular são lista (`ul`/`li`); com `rowLink` o título é o
`Link` esticado sobre o cartão e com `onRowClick` é `Button`, nunca `div` clicável (§8, §10.2).

**Filtros da listagem: rascunho, URL e painel** *(opinião da casa, `DECISIONS.md` #811)*. O filtro
aplicado mora na URL (§2); o que a pessoa edita antes de aplicar mora no **rascunho** do `ListShell`
(`<ListShell filterKeys={[...]}>` + `useFilterDraft`, `hooks/use-filter-draft.ts`), acima da coluna e
da `Sheet` para os dois mostrarem a mesma edição. O controle lê `useListShellFilters().values` e edita
com `set`; `ListShellFilterActions` (rodapé de `ListShellFilters`) aplica ou limpa. `apply` e `clear`
empurram uma entrada de histórico e voltam à página 1; `commit` (chip removido, toggle) escreve a
chave na hora com `replace`, porque desfazer um estreitamento não é passo de volta. **A URL vence**: se
a busca muda de fora (voltar, "limpar filtros", link), o rascunho volta a ela no render, sem
`useEffect` (§2, "reset de estado no render"); voltar/avançar com rascunho sujo descarta a edição, por
desenho, e o `commit` de uma chave preserva a edição suja das outras. Id que está na URL e que nenhuma página carregou
continua no rascunho e sai de volta no `apply`; o rótulo é do `AsyncCombobox` (§2.1), nunca motivo para
largar o valor. Valor de filtro é texto ou lista de texto (`FilterDraftValue`); a rota converte pelo
`validateSearch`. **Painel**: coluna lateral a partir de `xl`, `Sheet` abaixo (a coluna ao lado da
grade a espremia a uma faixa em tablet); os dois são CSS (`max-xl:hidden`/`xl:flex`), sem hook de
largura, e a `Sheet` fecha ao aplicar ou limpar. **Celular**: abaixo de `sm` a grade vira cartões e
`TableMobileSort` ("Ordenar por", um `Select`) ordena pelas colunas que declaram `meta.sortKey`, a
mesma declaração do menu do cabeçalho (`meta.sortKey` vence; a prop `sortKey` do `TableColumnHeader` é
só compatibilidade e sai num próximo ciclo, e coluna que só a declara por prop não aparece no
"Ordenar por"); escreve `?sort`/`?direction` na URL como ele. **Colunas
visíveis** (`ListShellColumnToggle`) ficam no layout da tabela (`localStorage` por `persistKey`), não
na URL: é preferência de quem vê, não parte do resultado que o link compartilhado reproduz, e é estado
cliente que cruza telas (§2). Os cartões leem as mesmas colunas visíveis. _doc-lib/tanstack-router.md#guide/navigation
(`replace`, `search`: https://tanstack.com/router/latest/docs/guide/navigation),
#guide/search-params; _doc-lib/tanstack-table.md#framework/react/guide/column-visibility
(estado de preferência do usuário, https://tanstack.com/table/latest/docs/framework/react/guide/column-visibility),
#framework/react/guide/sorting (ordem do servidor, `manualSorting`); _doc-lib/base-ui.md#react/components/dialog
(a `Sheet` é `Dialog`, https://base-ui.com/react/components/dialog.md).

**Tabela pesada: virtualização, grade por teclado e colunas ao quadro** *(opinião da casa, `DECISIONS.md`
#813)*. Três peças opcionais do `TableGrid` (`components/common/table/`) que a tela liga e a `Table`
raiz não conhece; nenhuma é flag (§6.1): cada uma é uma parte que se compõe, presente liga, ausente não muda nada. O estado de layout continua um só, o `tableLayoutStore`
(largura, ordem, visibilidade e fixação, `localStorage` por `persistKey`, vazio no servidor, §2): não
há segundo store de tabela.

- **Virtualização** (`body={TableVirtualRows}` e `cards={TableVirtualCards}`, sempre as duas): para
  lista inteira no cliente (planilha, log). Lista de servidor pagina e fica no `TableRows` (§9.9); sem
  `cards` o celular desenha cada linha como cartão. O `useVirtualizer` mora **no filho**, para a
  rolagem rerenderizar só ele e não o cabeçalho nem o dnd; o índice é `table.getRowModel().rows`; a
  altura é medida (`measureElement` + `data-index`, o `estimateSize` é só o chute); `useFlushSync: false`
  (o padrão dá o aviso do `flushSync` no React 19); o layout nativo da tabela fica, com duas linhas-espaço
  para o que saiu do DOM; `aria-rowcount` e `aria-rowindex` valem para a lista inteira. No servidor o `initialRect` (uma tela de 800 px) já desenha as
  primeiras linhas, que hidratam iguais; o que vem depois só aparece com o quadro medido. A regra
  `react-hooks/incompatible-library` (o compilador pula esses componentes, o recuo documentado) fica
  desligada só nesses dois arquivos, **na config do ESLint**, nunca com comentário no código.
  _doc-lib/tanstack-virtual.md#framework/react/react-virtual
  (https://tanstack.com/virtual/latest/docs/framework/react/react-virtual),
  _doc-lib/tanstack-table.md#framework/react/guide/virtualization
  (https://tanstack.com/table/latest/docs/framework/react/guide/virtualization, "Performance Tips" e
  "Common Pitfalls").
- **Grade por teclado** (`<TableKeyboardNavigation />` entre os filhos do `TableGrid`): presente, a tabela vira `role="grid"` e **uma**
  célula é o tab stop (`tabindex` 0, as outras -1; o foco visível é o `focus-ring` do tema por dentro da
  célula). Setas, `Home`/`End`, `Ctrl+Home`/`Ctrl+End` e `PageUp`/`PageDown` (10 linhas) movem o cursor
  sem dar volta; `Enter` entra no controle da célula ou, sem controle, abre o registro; `Espaço` marca a
  linha; `Esc` devolve o foco do controle à célula. O cursor mora **no `TableGrid`** (a parte só se registra nele), nunca na tela: na tela
  ele rerenderizaria a cada seta, e uma tela com `actions` inline refaz as colunas a cada render e
  remontaria o menu sob o foco. Na lista virtual, o cursor que sai da janela rola até a linha, que monta
  já focada. Limites: o cabeçalho não entra nas setas; o controle dentro da célula (caixa de seleção,
  menu) continua na ordem de Tab, em vez de sair dela como o APG sugere; e a tabela só vira grade depois
  do mount (o servidor desenha a tabela comum). Rolar com a roda do mouse até a linha focada sair da
  janela a desmonta e o foco cai no `body`; o tab stop continua no grid (a primeira linha da janela
  assume), então `Tab` volta a ele.
  https://www.w3.org/WAI/ARIA/apg/patterns/grid/ (o w3.org não abriu da sessão; lido no fonte da
  página em `w3c/aria-practices`, `content/patterns/grid/grid-pattern.html`).
- **Colunas ao quadro** (`<TableFitColumns table persistKey>` entre os filhos do `TableGrid`): na
  **primeira visita** só ficam as colunas que cabem na largura do quadro (as fixadas entram primeiro, a
  primeira de dado nunca sai); o resto fica no menu de colunas. Escolha de colunas já salva, a da pessoa
  ou este ajuste, vence e o ajuste não roda de novo; escreve pelo mesmo `setColumnVisibility`. Abaixo
  de `sm` o quadro está oculto e mede zero, então não ajusta nada.

**Retry só para erro de servidor ou rede.** `defaultOptions.queries.retry` é uma função nomeada e
testada (`shouldRetryQuery`, em `query-context.ts`) que repete 5xx/rede, devolve `false` para todo
4xx e devolve `false` no servidor: retry no SSR segura a resposta da página (`DECISIONS.md` #352).
_doc-lib/tanstack-query.md#guides/query-retries.

**Busca de entidade em campo ou filtro: `AsyncCombobox` do kit, sempre** *(opinião da casa,
`DECISIONS.md` #810)*. Todo campo de formulário e todo filtro de listagem que escolhe um registro
por busca no servidor usa `components/common/async-combobox/`, pelos wrappers `FieldAsyncCombobox`
(`field/`) e `FilterAsyncCombobox` (`filters/`); a receita não se copia por entidade, e
`useInfiniteQuery` nunca fica solto no componente. O projeto só declara, em `queries/<entidade>.ts`
e num objeto `AsyncComboboxQuery`: a `infiniteQueryOptions` da busca, a `queryOptions` de um
registro por id (`fetchOne`) e `toOption` (`{ value: id, label }`). O que o kit resolve, e a
tela não refaz:

- **Debounce de 300 ms** no valor que entra na chave, não na `queryFn`; `placeholderData:
  keepPreviousData` (a lista antiga fica enquanto a nova chega); a `queryFn` da lista **não
  consome o `signal`**, para o "carregar mais" em voo terminar e ficar no cache em vez de ser
  abortado e pedido de novo. _doc-lib/tanstack-query.md#guides/query-cancellation.
- **Carregar mais** por `IntersectionObserver`, **uma vez por página** (desconecta no primeiro
  acerto; `fetchNextPage` repetido cancela a página em voo), com botão de fallback e `role="status"`
  no "carregando mais". _doc-lib/tanstack-query.md#guides/infinite-queries.
- **Rótulo de id já escolhido** (id da URL, valor salvo no formulário de edição): cache das páginas
  vistas preenchido **no render**, depois `useItemsById` (um `fetchOne` por id que falta), depois o
  próprio id. O valor é a fonte da verdade e nunca perde um id; chip de id ainda sem rótulo é
  esqueleto. _doc-lib/base-ui.md#react/components/combobox ("Async search": `items` são os
  registros conhecidos, `filteredItems` a janela do resultado).
- **Seleção única e múltipla** (chips com "+N" por `visibleChips`, remover por botão nomeado),
  busca limpa depois de escolher, Enter não envia o formulário, `aria-live` no "carregando mais".
- **Carregando é esqueleto de linhas**, nunca spinner (§10.1); vazio com texto; erro com texto.
- **Abaixo de `md` a lista abre num `Sheet`** com a busca no topo (`useIsBelow`), sem overflow em 375 px.
- **Filtro na URL**: `FilterAsyncCombobox` recebe os ids e devolve os novos por prop; a tela liga isso
  ao rascunho do `ListShell` (`set`/`commit`, §2.1 "Filtros da listagem") ou, fora do `ListShell`, à
  rota (`navigate` com `replace`).

A lista do `AsyncCombobox` segue paginada pelo "carregar mais", sem virtualizar, mesmo com o
`@tanstack/react-virtual` já no `kit.deps.json`: a lista do Base UI virtualizada não está coberta
pela `_doc-lib/base-ui.md` ("não coberto"), e a página de cada vez já mantém o DOM pequeno.

**Job assíncrono por WebSocket** (importação, migração): hook genérico
`useJobSocket<TProgress, TCompleted, TError>` que conecta, entra na sala, ouve
`progress`/`completed`/`error` e limpa ao desmontar; cada job declara namespace e tipos num hook
fino. Polling de status é o fallback (`socket ?? status`) quando o socket cai. Namespace e sala vêm
dos nomes do backend (`backend.md` §3) *(opinião da casa)*.
_doc-lib/socket-io.md; _doc-lib/tanstack-query.md#guides/polling.

**SSE** (Transmit no Adonis): `hooks/use-channel.ts` genérico e um hook fino por canal, com a
mesma regra de limpar ao desmontar (`DECISIONS.md` #351).
O estado inicial se relê **depois** que a assinatura (ou a reassinatura) completa, com o
`subscription.create()` resolvido, nunca antes nem no evento `connected` do cliente, que dispara antes
do `forceCreate()` da reconexão: mensagem publicada na janela entre a leitura e a assinatura se perde,
porque o Transmit não reenvia a quem assina depois. Mensagem que chega antes da releitura fica em buffer
e é aplicada depois dela. Assinatura recusada religa o polling. Toda espera por `onSubscription` ou
`onSubscribeFailed` tem teto nomeado: o `transmit-client` 1.1.0 engole a queda de rede no POST de
reassinatura (`catch {}`) sem chamar nenhum dos dois (achado do academy, live-session, 2026-11-09).

- **`loaderDeps` da listagem sai de `ListDeps.of(<Validator>, search)`** (`lib/list-deps.ts`), e a tela lê
  `route.useLoaderDeps()`, nunca `useSearch()` cru: `loaderDeps: ({ search }) => search` refaz o loader a cada
  chave que não é da lista (teste do kit e lint `DATA_LAYER` do `eslint.config.js`, `DECISIONS.md` #1092).
- **`perPage` padrão vem do validator do `shared/`**; default por instalação só como bloco opcional, aplicado
  no `beforeLoad` por redirect.
- **Modos de visualização**: o que muda o que a entidade é (kanban, calendário) vem do servidor; o que muda
  como a pessoa olha é preferência em `local-store`. A troca é lookup `Record<Modo, { view: lazy, skeleton }>`,
  nunca `if`/`switch` sobre `*_VIEW` (lint). Modo sem paginação pede o teto ao servidor; trocar de modo limpa
  a seleção.
- **CSV do painel sai do servidor** (`GET /export`, `backend.md` §4.5); o navegador só gera CSV com o dado
  inteiro já em mão.
- **Painel inicial lê um endpoint agregado**; sem série e sem gráfico enquanto o produto não pedir.
- `infiniteQueryOptions` não repassa `signal`, e o `getNextPageParam` é o `InfinitePage.nextOrUndefined` do kit,
  com `initialPageParam: InfinitePage.FIRST` (`integrations/tanstack-query/infinite-page.ts`, `DECISIONS.md`
  #1092).

### 2.2 Leitura sem cascata

O `loader` dispara em paralelo tudo que a tela precisa; o componente lê com `useSuspenseQuery` (a lista paginada é a exceção de §2.1).
Nunca o pai busca, renderiza e só então o filho busca.
_doc-lib/tanstack-router.md#guide/external-data-loading; _doc-lib/tanstack-query.md#guides/request-waterfalls.

```ts
loader: async ({ context, params }) => {
  await Promise.all([
    context.queryClient.query({ ...teamQueryOptions(params.id), staleTime: 'static' }),
    context.queryClient.query({ ...teamMembersQueryOptions(params.id), staleTime: 'static' }),
  ])
},
```

- Várias leituras suspensas no mesmo componente usam `useSuspenseQueries`; `useSuspenseQuery` em
  sequência roda em série. _doc-lib/tanstack-query.md#guides/suspense.
- O que entra no `head()` e no primeiro quadro acima da dobra é aguardado no `loader`; o lento
  abaixo da dobra fica fora dele, num `<Suspense>` próprio (§9.3).
- **Vitrine resistente à queda da API**: o `loader` da rota pública usa `Promise.allSettled`, cada
  seção lê o próprio `useQuery` com erro/vazio/lista, e a seção sem dado some em vez de derrubar a
  página *(opinião da casa)*. _doc-lib/tanstack-query.md#guides/ssr.

### 2.3 Mutação e invalidação

Hook de mutation é fino: em `integrations/tanstack-query/mutations/<módulo>.ts`, só `mutationFn` e
`...options` (`MutationProps<TData, TPayload>`). Toast, `navigate` e invalidação ficam com quem
chama (`useResourceForm`, §4) *(opinião da casa)*. _doc-lib/tanstack-query.md#guides/mutations.

- **Um veículo de invalidação**: `useInvalidate()` e `ResourceInvalidation.run` em
  `integrations/tanstack-query/invalidate.ts`, que leem o mapa `keyFamilies` do `_query-keys.ts` (recurso →
  a família dele e as que dependem dele). Mutation que não invalida o que mudou é defeito.
- O `onSuccess` **devolve a promessa** da invalidação: o `isPending` cobre o refetch e o botão não
  libera com a lista velha. _doc-lib/tanstack-query.md#guides/invalidations-from-mutations.
- Escrita por `mutate(vars, { onSuccess })`. `mutateAsync` só com `await` dentro de `try/catch`;
  nunca `.then/.catch`, nunca `void mutateAsync(...)`: sem `await` a rejeição fica sem dono.
- **Otimista** só em ação de baixo risco (marcar, curtir); pagamento e exclusão esperam o servidor.
  Receita: `cancelQueries` → snapshot → `setQueryData` imutável → rollback no `onError` →
  invalidação no `onSettled`. Sem `!` no `old` (narrowing). `setQueryData` com a resposta só quando
  ela é o registro completo; senão invalida.
  _doc-lib/tanstack-query.md#guides/optimistic-updates, #guides/updates-from-mutation-responses.

- **Mutação invalida por recurso nomeado**: `invalidate: '<módulo>.<recurso>'` no `useResourceForm`, no
  `useMutationForm` e no `writeFeedback`, `resource` no `useArchiveActions` e no `BulkArchive`, `useInvalidate()` e
  `ResourceInvalidation.run(client, recurso)` fora deles; o nome é uma família do `keyFamilies` do
  `_query-keys.ts` do projeto (`KeyFamilies`), que resolve os dependentes. `invalidateQueries` com chave crua fora
  de `integrations/tanstack-query/invalidate.ts` reprova no lint (`INVALIDATION_PROPERTIES`; a lista otimista
  `list-cache.ts` e `mutations/account.ts` são as outras duas casas). `DECISIONS.md` #1090.
- **CRUD de recurso sai da fábrica** `ResourceMutations.crud(recurso, { create, update })` e
  `ResourceMutations.trash(recurso, { archive, unarchive, remove })` de
  `integrations/tanstack-query/resource-mutations.ts`, com o schema de resposta por ação; hook à mão só para ação
  fora do CRUD (`DECISIONS.md` #1091).

### 2.4 Retorno da ação: envio único, aviso, confirmação forte e foco *(`DECISIONS.md` #816)*

O que o usuário vê depois de apertar um botão que escreve é uma coisa só em todo projeto. Cada
ponto abaixo tem **uma** casa no kit; o que já existia (`applyMutationError`, `notifyError`,
`ConfirmDialog`, `RowActions`) é estendido, não repetido.

- **Um envio por vez.** `handleSubmit` valida de forma assíncrona antes do `mutate`: o segundo clique
  de um duplo clique começa antes de o `isPending` renderizar, e a guarda sobre o valor renderizado
  deixava passar o segundo POST. `useSingleFlightSubmit` (`hooks/`) fecha o portão por `ref`, na hora,
  e solta quando o envio termina; `useMutationForm` já o usa no `onSubmit`, então formulário não escreve
  guarda nenhuma. "Termina" é a **mutação** terminar, não a validação: o `onValid` espera o
  `mutateAsync` (o erro já foi para o formulário no `onError`), porque com `mutate` o portão abria
  logo depois de validar e o duplo clique enviava duas adesões iguais (`DECISIONS.md` #851). Fora de formulário, `useSingleFlight` (`use-open-on-request.ts`) faz o mesmo para
  um botão. Mutação não tem retry por padrão porque repetir escrita pode duplicar o registro
  (_doc-lib/tanstack-query.md#guides/mutations).
- **Aviso de escrita fora de formulário**: `writeFeedback({ invalidate, success, errorId, retry?, onDone? })`
  (`lib/mutation-feedback.ts`) devolve as `MutationProps` do hook do recurso. Invalida com `await`
  (o `isPending` cobre o refetch, _doc-lib/tanstack-query.md#guides/invalidations-from-mutations),
  avisa o sucesso e entrega o erro a `notifyError`, o **único** lugar que redige erro da API
  (`lib/form-errors.ts`); formulário passa por `applyMutationError`, que cai no mesmo `notifyError`.
  O texto é `m.kit_*` ou do projeto, nunca montado por substantivo concatenado (`i18n.md` §2).
- **Foco depois de remover**: o alerta devolve o foco ao gatilho, mas o gatilho morava na linha que
  saiu, e o foco caía no `<body>`. `neighbourRowActions(gatilho)`, lido **antes** da ação, e
  `focusAfterRemoval(alvo)` (`lib/focus-after-removal.ts`) mandam o foco à linha vizinha, ou à lista
  (`[data-slot="table"]`) se não sobrou nenhuma. O gatilho do `RowActions` carrega `data-row-actions`,
  porque o `aria-label` muda com o idioma (WCAG 2.4.3).
- **Confirmação forte é parte, não prop.** `ConfirmDialogWarning` (aviso vermelho com a contagem) e
  `ConfirmDialogChallenge` (a conta a responder) entre o cabeçalho e o rodapé do `ConfirmDialog`: com a
  parte presente, o `ConfirmDialogConfirm` espera a resposta; sem ela, é o alerta comum (§6.1). A pergunta
  renova a cada abertura, e a aleatoriedade entra pela prop `random` (padrão `Math.random`), então o teste
  fixa a sequência. A conta é trivial de propósito: impede o clique distraído, não é antirrobô.
  `RowActionsActionDialog` aceita as partes em `children`. O diálogo de ação genérico e a lixeira
  (arquivar, restaurar, excluir, alternar a lixeira) já são `RowActionsActionDialog`, `RowActions*` e o
  alternador do `TableToolbar`; não há segundo.
- **Motivo do botão desabilitado**: `DisabledReason` (`components/common/disabled-reason/`) faz do
  próprio botão o gatilho: `aria-disabled` (não `disabled`, que o tira da tabulação), `aria-describedby`
  para o motivo em texto `sr-only` e clique sem efeito; nenhum `role` extra em volta. O tooltip é só a
  cópia visual para quem usa mouse ou teclado: a página do Base UI diz que ele não alcança toque nem
  leitor de tela e não substitui a descrição (_doc-lib/base-ui.md#react/components/tooltip). Sem `reason`,
  o controle sai como veio.

Toast é do `sonner`, que a `_doc-lib` não cobre: não coberto, decidido pelo critério desta régua.

---

## 3. Sessão, ambiente e cliente HTTP

### 3.1 Estado por requisição

No SSR, módulo do Nitro é memória do processo, compartilhada entre visitantes. Nada de estado de
requisição em variável de módulo: `QueryClient` nasce em `getRouter()` (§1.4), e o escopo de cada
requisição (dedup de refresh de sessão) abre num request middleware de `start.ts` com
`AsyncLocalStorage`. _doc-lib/tanstack-query.md#guides/ssr (regra 1);
_doc-lib/tanstack-start.md#guide/middleware.

`src/start.ts` é obrigatório e registra, nesta ordem,
`requestMiddleware: [createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === 'serverFn' }), requestScope]`
(_doc-lib/tanstack-start.md, "Middleware e CSRF"; `DECISIONS.md` #336).

- **`createServerFn` só para leitura do servidor que não é dado de API** (cookie, ENV, settings do `head`) e
  para biblioteca só de servidor. Dado de API vai pelo `request()`.
- **`getContext()` é isomórfico**: um `QueryClient` por chamada no servidor, um memorizado no navegador
  (`integrations/tanstack-query/query-context.ts`, com `query-context.test.ts` no ramo do servidor e
  `query-context.browser.test.ts` no do navegador); `retry` desligado no servidor (`shouldRetryQuery`, no mesmo
  arquivo). O `vitest.setup.ts` do kit mocka `createIsomorphicFn` pelo ambiente do arquivo de teste, e o teste do
  ramo servidor roda sem jsdom (`DECISIONS.md` #1097).
- **Toda resposta HTML sai com `Cache-Control: private, no-store`**: `applyDefaultCacheControl` de
  `lib/cache-control.ts`, chamado no `server.ts` para toda resposta sem cabeçalho próprio (unitário em
  `cache-control.test.ts`, `DECISIONS.md` #897).

### 3.2 Sessão e ambiente sem store

Sessão é dado do servidor: mora no cache do Query, lida pela **mesma** `queryOptions` que o
`beforeLoad` usa. Ambiente/tenant ativo é uma string em **cookie**, nunca `localStorage`: é o único
canal que o navegador manda junto do documento no SSR. Tema claro/escuro também vem de cookie
(§6). _doc-lib/tanstack-start.md#guide/server-functions.

Render do SSR não lê nada que só existe no cliente (`localStorage`, fuso do navegador,
`Date.now()`, aleatório). `suppressHydrationWarning` só no nó que diverge por natureza.
_doc-lib/tanstack-start.md#guide/hydration-errors.

**Sessão vencida no meio do uso**: o layout privado assina o `QueryCache` e o `MutationCache` e
redireciona ao login em 401, com `?redirect=` da tela atual *(opinião da casa)*. O hook é o
`useSessionExpiryRedirect` do kit (`routes/_private/-use-session-expiry-redirect.ts`), já ligado no
esqueleto do `_private/layout.tsx`, e limpa o prefixo `accountKeys.all` de `queries/account.ts`. Essa
chave é do kit: a fábrica `_query-keys.ts` do projeto a reexporta (`queryKeys.account = accountKeys`),
sem reescrever o array (`DECISIONS.md` #491).

**A conta sai do cache, não é invalidada.** O portão lê a sessão com `staleTime: 'static'`, e
`'static'` vence a invalidação (`isStaleByTime` do `query-core`): `invalidateQueries` marcaria a conta
como velha e o `beforeLoad` a serviria do mesmo jeito. Entrar, sair, trocar de vínculo e salvar o
perfil fazem `removeQueries({ queryKey: accountKeys.all })` e `router.invalidate()`, que roda de novo o
`beforeLoad`. Trocar senha ou celular derruba as sessões, e essa releitura devolve o 401 que leva à
entrada.

### 3.3 Ambiente e cliente HTTP

- **Segredo nunca vai para o frontend.** Toda `VITE_*` é pública por definição: entra no bundle e
  qualquer pessoa lê pelo navegador. Chave de API de terceiro (IA, pagamento, e-mail, mapa com
  cota) fica no ENV do backend, e a chamada passa por um service de `services/` exposto por uma ação
  (`architecture.md` §3). `VITE_*` só guarda endereço público e identificador que o fornecedor
  declara público. Cobrado pelo `pattern:check` (nome de variável `VITE_*` com `KEY`, `SECRET`,
  `TOKEN` ou `PASSWORD` reprova).
- **Cabeçalhos de segurança no servidor do frontend** *(opinião da casa; página do Nitro não
  conferida)*: o Nitro não manda nenhum por padrão. `routeRules` com `headers` em `'/**'`
  (`_doc-lib/nitro.md#config`) ou middleware em `src/server.ts` enviam `Content-Security-Policy` com
  `frame-ancestors 'none'` e `connect-src`/`img-src`/`media-src` só para a API e, com upload pré-assinado
  (`backend.md` §5.4), a origem pública do storage (`STORAGE_PUBLIC_URL`, lida por requisição em
  `src/server.ts`, nunca fixada no build pelo `vite.config.ts`), e o `img-src` também as origens de
  imagem de terceiros que o projeto lista em `lib/csp-project.ts` (`PROJECT_IMAGE_ORIGINS`, ponto de
  extensão vazio por padrão; ex. tile de mapa, `DECISIONS.md` #773), nada além (vídeo e áudio do bucket pelo `media-src`, `DECISIONS.md` #793), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (microfone, sensores,
  pagamento e USB fechados; `camera=(self)` e `geolocation=(self)`, que só o próprio site pode pedir) e HSTS com
  `includeSubDomains` e sem `preload` (`DECISIONS.md` #805). O CSP leva nonce em `script-src`, sem
  `unsafe-eval`; `style-src` mantém `'unsafe-inline'` porque o Start inlina o CSS de rota em produção
  (`lib/security-headers.ts`). Sem `frame-ancestors`, a tela de login pode ser embutida em `iframe` por
  outro site (clickjacking).
- **Redirect do servidor sai com `Location` relativo.** Atrás do proxy TLS (Traefik, Cloudflare) o Nitro
  vê `http://`, e o 307 do Paraglide sairia `http://<host>/pt-br`. `src/server.ts` passa toda resposta por
  `RelativeRedirect` (`lib/relative-redirect.ts`): `Location` da mesma origem vira caminho (menos o que começa com `//`, protocolo-relativo, que fica absoluto), sem confiar em
  `X-Forwarded-Proto`; de outra origem fica como veio (_doc-lib/paraglide.md#/middleware,
  https://paraglidejs.com/middleware: `onRedirect` só observa e `effectiveRequestUrl` exigiria cabeçalho
  confiável). Arquivo na raiz (`/cv.pdf`, `/favicon.ico`) e `/assets/**` ficam fora do redirect de idioma por
  `routeStrategies` (`paraglide.config.ts`); caminho mais fundo, com ponto ou não, é página e mantém o redirect: o que existe em `public/` o Nitro serve antes do servidor, o
  que não existe responde 404; a guarda `$city` recusa segmento com ponto sem chamar a API.
- **`/.well-known/security.txt` só existe com `SECURITY_CONTACT`.** O RFC 9116 exige `Contact` e
  `Expires` (https://www.rfc-editor.org/rfc/rfc9116#section-2.5); sem contato não há arquivo válido, e a
  rota responde 404 em vez de publicar um vazio. Todo projeto em produção preenche a chave (a chave é do
  catálogo, `DECISIONS.md` #417); o `Expires` é um ano à frente de cada requisição. O valor é o
  contato único da casa, `mailto:contato@maiyu.com.br`, nos projetos da Maiyu; projeto de cliente usa o
  contato do cliente (ver "Contato único", §8, `DECISIONS.md` #830 e #852).
- **Endereço da API sem default de rede.** `src/env.ts` lê `VITE_API_URL` uma vez e o build falha
  sem ela; `http://localhost:3333` como fallback publica um site que manda senha para a máquina de
  quem visita. Em produção ela vem do `frontend/.env.production` versionado, que o build da imagem
  lê e confere (`tooling.md` §8.2); na rodada antes do PR, do `.env.e2e`, com o endereço local.
- **Dado pessoal não fica em `localStorage`**: sem validade, fica para o próximo usuário do
  computador. Guarde o id e busque o resto na API, ou expire.
- **Nome das chaves**: `VITE_API_URL`, `VITE_SITE_URL`, `VITE_UPLOAD_MAX_SIZE`, `SERVER_API_URL`,
  `SITE_ENV`, `STORAGE_PUBLIC_URL` e as `E2E_*`, com regra de nome e significado, estão no catálogo de `backend.md` §6.2; chave nova ou
  sinônimo (`VITE_API_BASE_URL`) não nasce aqui.
- `src/env.ts` lê só `VITE_*`, uma vez, de forma síncrona, validado com Zod (o módulo roda antes do
  router montar), sem default de rede em nenhum ramo, nem no de desenvolvimento (`DECISIONS.md` #335). `SERVER_API_URL` é lida por requisição só no ramo `.server()`.
  _doc-lib/vitejs.md#env-and-mode; _doc-lib/tanstack-start.md#guide/environment-variables.
- Código que diverge entre cliente e servidor (base de URL, leitura de cookie, dedup de refresh)
  usa `createIsomorphicFn()`, nunca `typeof window` no meio da função.
  _doc-lib/tanstack-start.md#guide/environment-functions.
- **Um `request()` só**, em `integrations/tanstack-query/http.ts` (`http.server.ts` para o ramo
  de servidor). Nos projetos Adonis, o `request()` usa o cliente Tuyau como transporte e mantém a
  validação pelo schema; `TuyauError` vira `HTTPError` ali e não sai do arquivo. O lowcodejs
  (Fastify) usa `fetch` (`DECISIONS.md` #324; _doc-lib/tuyau.md). `MutationProps` mora no mesmo
  arquivo (`DECISIONS.md` #356). Ele:
  - lança `HTTPError`, espelho do `ErrorEnvelope` de `@<projeto>/shared`, registrado como
    `Register['defaultError']` (_doc-lib/tanstack-query.md#typescript); a UI compara `code`, nunca
    `message` (`typescript.md` §5). A doc pede `unknown` quando o call site estreita; a casa
    registra `HTTPError` porque todo erro passa por `HTTPError.from` aqui, e o conflito está em
    `DECISIONS.md` #352;
  - converte o corpo `unknown` pelo schema `…Response` de `@<projeto>/shared`
    (`architecture.md` §10). É o **único** ponto onde o corpo vira tipo; `as` espalhado e
    `json()` tratado como `T` são desvio (`typescript.md` §2, §2.1);
  - confere o corpo de erro campo a campo antes de montar o `HTTPError`: `message` e `code` só se
    forem string, `status` só se for número, `errors` só se for objeto de `campo → string`; o que
    não passa fica de fora e cai no padrão (`UNKNOWN_ERROR`, o status da resposta). Corpo de erro
    é dado de fora como qualquer outro: proxy, CDN e pacote do backend respondem no formato deles,
    e um `errors` em lista renderizado como mensagem vira "[object Object]" na tela
    (`DECISIONS.md` #293);
  - deduplica o refresh em 401 por requisição (§3.1);
  - repassa o `signal` de quem chama e aplica um teto de tempo, 15 s por padrão e `{ timeout }` por chamada
    *(opinião da casa)*: sem o teto, API que não responde prende a tela ou o SSR. Um relógio só, o do
    transporte: no Adonis é a opção `timeout` do Ky, que o Tuyau repassa (_doc-lib/tuyau.md,
    https://github.com/sindresorhus/ky#timeout); no Fastify, onde o transporte é o `fetch`, é
    `AbortSignal.any([signal, AbortSignal.timeout(ms)])` (_doc-lib/nodejs.md#api/globals#class-abortsignal,
    https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/globals.md). Os dois juntos na mesma chamada
    são desvio (`DECISIONS.md` #1210);
  - manda `Accept-Language` com o idioma atual (`i18n.md` §2).

- **No Fastify o `request()` também recebe o schema primeiro**; `request<T>` sem schema é desvio (lint no type
  argument de `request<`; peça de kit prevista: lote M2b).
- **Parâmetro de caminho entra por `apiPath` ou `params` do Tuyau**; id concatenado na URL (template, `+` ou
  `concat` no primeiro argumento de `api.get/post/put/patch/delete`) reprova no lint (`DATA_LAYER` do
  `eslint.config.js` do kit, `DECISIONS.md` #1092).
- **O prazo vencido e o cancelamento têm código próprio**: `REQUEST_TIMEOUT` e `REQUEST_ABORTED`, os dois com
  status `0` como o `NETWORK_ERROR`, então o `retry` e o "tentar de novo" não mudam. O prazo é o da lista acima
  (`{ timeout }` no `request()` e no `send()`), e `LONG_TIMEOUT` (5 min) é o de exportação, importação e
  relatório (`integrations/tanstack-query/http.ts`, `DECISIONS.md` #1210).
- **`Idempotency-Key` nasce no cliente uma vez por intenção** e se reaproveita no retry:
  `request(…, { idempotencyKey })` e `useIdempotencyKey()` (`DECISIONS.md` #1026; a chave natural do domínio
  continua vencendo, `backend.md` §4.11).
- **Todo socket ou `EventSource` da aba se registra num registro único do kit**; sign-out e troca de conta
  fecham todos antes de chamar a API (`io(`/`new EventSource(` fora do registro reprova; peça de kit
  prevista: lote AB).

### 3.4 Guard de área e capacidade *(permissão por grupo: `DECISIONS.md` #1050)*

O guard de capacidade de uma área mora no `layout.tsx` da área (`_private/<área>/layout.tsx`),
nunca num middleware central nem repetido em cada rota *(opinião da casa)*: a área que exige a
capacidade é a que declara o guard. O `_private/layout.tsx` cobre a sessão; o da área, a permissão.

O guard é `SessionGuard.requireArea({ context }, AREAS.<área>)` (assíncrono: o `beforeLoad` aceita a Promise) (`lib/session-guard.ts`, do kit;
`requireAreaCapability`, a função solta do simple-hub, e `AreaCapability.require` não existem mais,
`DECISIONS.md` #764). A regra pura mora em `lib/area-capability.ts` (`AreaCapability.allows`), que não
importa nada de `lib/areas.ts`: o `homeOf` do projeto pode usar `AreaCapability.allows` sem ciclo, e o
redirect fica com quem já dependia de `homeOf`. `context.account` é
o `AccountProfileShowResponse` que o portão pôs ali, e `AREAS`/`homeOf` são do projeto (`lib/areas.ts`). O
menu lê a mesma tabela: `PanelMenu.visible` filtra os itens por `AreaCapability.allows`, e o link nunca
leva a uma tela que devolveria quem clicou.

**A regra da área é permissão** *(`DECISIONS.md` #1050; peças do lote 4 na #1200 e na #1201)*. O perfil
(`GET /account/profile`) devolve `capabilities` (as permissões da conta, a união dos grupos dela, já
resolvida pelo backend) e `isPlatformOwner`; o cliente **nunca recalcula** a capacidade, só a lê. A
regra é `AreaRule = { permission?: Permission; owner?: true; authenticated?: true }`
(`lib/area-capability.ts`), e `AreaCapability.allows(account, rule)` tem o mesmo bypass do servidor:
só o `OWNER` da plataforma passa sem a permissão (`backend.md` §4.14). O projeto escreve a área pela
permissão do catálogo do `shared/` (`AREAS.groups = { permission: PERMISSION.GROUPS_MANAGE }`), nunca
por papel. A área de quem só compra é `{ authenticated: true }`. `AreaCapability.can(account, permission)`
é a permissão sozinha, que o `usePermission` lê; o menu (`PanelMenu.visible`, `ConsumerMenu.visible`)
mostra o item pela mesma regra, então item por permissão é `area: AREAS.<área>` com `permission`. As
chaves por papel do `AreaRule` (`platform`, `tenant`, `customer`) seguem valendo ao lado das novas
enquanto as rotas de contas e de auditoria do kit se guardam por papel (as de plataforma já são `owner()`, que é o mesmo teste de `platform: [OWNER]`; `backend.md` §4.14, #1237), e o modelo de `lib/areas.ts` muda com elas
(#1201); área nova não as usa. O que este trecho e os seguintes dizem de `platformRole`, do vínculo
ativo `tenant` (#491) e de `AreaCapability.isCustomer` (que já não vale para quem está em grupo com
permissão) descreve o que sai com o tenant, no lote 7; a troca de vínculo e o `tenant-switcher` saem
no lote 9. A tela de grupos do
kit (bloco `groups`, `routes/_private/administrator/groups/`; o kit ainda em `administration/` até o lote U2, `DECISIONS.md` #1021, #1226) marca as permissões por área com
`PermissionChecklist` (`components/common/permission-checklist/`, #1227), lendo o catálogo de
`GET /administration/permissions` (as áreas de `PermissionCatalog.areas()`, com `grantable`):
o slug sem área cai em "Outras" e nunca some, e o item que a sessão não tem aparece desabilitado com o
motivo, espelho do teto de concessão do backend. O rótulo de cada permissão é i18n, por
`PermissionLabels` (`lib/permission-labels.ts`; os do produto em `lib/permission-labels.project.ts`).
O campo de grupos da tela de contas é `UserGroupsForm` (`components/common/user-groups-form/`, #1228),
que lê o seletor `GET /lookup/permission-groups` (#1225), a rota de quem só tem `USERS_MANAGE`. As
recusas do backend (teto, auto-bloqueio, grupo de sistema, grupo de cadastro) aparecem no formulário
com o texto que ele escreveu, e o grupo de sistema não mostra "Arquivar".

**Área de quem não tem papel** (o entregador, o vendedor aprovado: uma conta comum com uma linha
de domínio, nem `PlatformRole` nem `UserRole`) fica fora de `AREAS` (`DECISIONS.md` #765; o
`PANEL_MENU` passa a ter o item dela pela #836, abaixo). O layout da área carrega o recurso que prova o vínculo
(`context.queryClient.query(<recurso>MeQueryOptions)`, ex. `GET /courier/me`) e, no 403/404, manda a
conta para `homeOf`. O backend continua sendo quem autoriza, por policy sobre a mesma linha. O link
para a área mora no perfil, em `routes/_private/profile/-profile-extra.tsx` (bloco `painel`): esqueleto
do projeto que o sync cria vazio e nunca reescreve, renderizado pelo `/profile` do kit logo abaixo do
`AccountProfileForm`, com a conta da sessão em `account`. Ele carrega o recurso do vínculo e só mostra o
link quando o vínculo existe (`DECISIONS.md` #774). O fluxo de cadastro do ator, que é do projeto, também
pode levar à área. O `AccountProfileShowResponse` do kit não ganha campo de domínio.

**Papel com tela de trabalho própria cai nela, não na vitrine** *(decisão do dono, `DECISIONS.md`
#836, que revê o "fora do menu" da #765)*: a conta cujo vínculo dá uma tela de trabalho (o
entregador e as corridas, o vendedor e os pedidos) tem o `homeOf` apontando para essa tela, e a tela
é item do menu (`PANEL_MENU`) da própria área. Quem tem o vínculo nunca aterrissa na vitrine pública
depois de entrar. O mecanismo é o do kit (`DECISIONS.md` #855), sem campo de domínio no perfil e sem `if` de
papel na tela: o projeto lista os vínculos em `lib/home-bindings.ts` (`HOME_BINDINGS`, vazio no kit; cada
item é `{ key, load }`, com `load` a query do recurso que prova o vínculo, `GET /courier/me`), o
`HomeBinding` (`lib/home-binding.ts`) os lê (403 e 404 são "sem vínculo", outra falha sobe) e entrega ao
`homeOf` a conta com um campo por vínculo achado (`'courier' in account` → `{ to: '/courier' }`). O
`SessionGuard` (`leaveIfSignedIn`, `requireArea`), a sidebar e o cabeçalho do cliente passam por ele
(`useHomeAccount` nas peças). **Pendente: o item de menu** (`PanelMenu`) pelo vínculo.

**Área do cliente** (quem compra, não quem opera) *(decisão do dono, `DECISIONS.md` #835, peça do kit
na #839)*: usa layout de consumidor, sem o painel de operação com sidebar. Pedidos, endereços e perfil
do comprador moram nele. A peça é o `ConsumerShell` (`components/common/consumer-shell/`, bloco
`painel`): cabeçalho com a marca (que leva ao `homeOf` da conta), a navegação do cliente numa segunda
linha que rola na horizontal, idioma, tema e o menu de conta (o mesmo `AccountMenu` do painel); o
conteúdo numa coluna legível de `max-w-3xl` dentro de `QueryBoundary`; rodapé com o `footer` do projeto
e o crédito; e o `OfflineNotice` (#829). Não há sidebar, e o projeto não monta layout próprio.

Como o projeto liga, em quatro passos, todos no que já é dele:

1. `lib/areas.ts`: `AREAS.customer = { customer: true }` (qualquer conta autenticada entra: quem
   vende, entrega ou opera a plataforma também compra, #843) e, no `homeOf`, antes do lookup,
   `if (AreaCapability.isCustomer(account)) return { to: '/' }`: a marca do `ConsumerShell` leva o
   morador, que só compra, à vitrine, e quem tem trabalho próprio ao trabalho do papel (o entregador a
   `/courier`, #836). `isCustomer` (conta comum sem vínculo) só decide esta casa e o menu padrão, nunca
   o acesso; `/orders` é item do `CONSUMER_MENU`, não o home.
2. `lib/consumer.ts` (esqueleto do kit, vazio): o `CONSUMER_MENU` com os itens do comprador
   (`{ to: '/orders', label, icon }`, o mesmo `PanelMenuItem` do `PANEL_MENU`).
3. `routes/_private/<área>/layout.tsx` da área (`_private/orders/`): `staticData: { shell: 'consumer' }`
   e `beforeLoad: ({ context }) => SessionGuard.requireArea({ context }, AREAS.customer)`. A URL
   segue `/orders` e `/orders/{n}`; a sessão e o `noindex` são os do `_private`.
4. O `routes/_private/layout.tsx` (esqueleto do kit) já escolhe a casca pela rota (`ShellChoice`,
   `lib/shell-choice.ts`): `staticData.shell: 'consumer'` abre o `ConsumerShell`, e o `/profile` do kit
   declara `'account'` e acompanha a conta (consumidor para quem compra, painel para o resto). Os links
   legais do rodapé entram na prop `footer` desse layout.

Estados (`craft-states`): sem sessão, o `_private` manda à entrada com o `?redirect=` padrão
(`SessionGuard.require`); a área do cliente não barra conta autenticada, com ou sem vínculo (`requireArea` com `customer`); carregando é
o esqueleto da rota, dentro do `<main>`; erro de query cai no `QueryBoundary` com "Tentar de novo",
nunca como vazio; sem rede, a faixa do `OfflineNotice`. Conta com papel de trabalho própria (entregador,
vendedor, equipe da plataforma) que também compra entra na área do cliente e vê o `ConsumerShell` nela,
e o painel na área dela; só o `/profile` e o `homeOf` seguem `isCustomer`. O `middleware.customer()` do
backend passa a mesma conta, qualquer autenticada, no escopo só da própria (#846, que revê a #797).

O que decide **o que renderizar dentro** de uma rota já carregada (esconder botão, desabilitar
célula) é hook de permissão, nunca `if` de papel espalhado pela tela: `usePermission(PERMISSION.X)` do
kit (`hooks/use-permission.ts`, `DECISIONS.md` #1050, #1201), sobre o `capabilities` do perfil, com o
mesmo bypass do `OWNER`; a regra que depende do registro (dono, recurso dono) vem do backend na
resposta, não do hook. O hook lê a conta do cache do portão (`accountQueryOptions`) e nega enquanto
ela não chegou. O `use<Recurso>Permission` do projeto passa a ser `usePermission` quando a rota do
recurso se guarda por `middleware.can()`: até lá o papel ainda é o que a API confere, e o hook do
projeto fica.

- **Permissão no frontend** (matriz resolvida pelo servidor e lida do perfil, a UI esconder exatamente o que
  o servidor recusa): `usePermission(PERMISSION.X)` do kit, descrito no parágrafo acima e no começo deste
  §3.4 (`DECISIONS.md` #1050, #1201; peça do kit: `hooks/use-permission.ts`, sobre `AreaCapability.can`).

### 3.5 Redirect e datas

- **`?redirect=` só aceita caminho interno.** `validateRedirectSearch` em `lib/redirect-search.ts`
  recusa o que não começa com `/` e tudo que começa com `//` ou `/\` (open redirect), caindo na
  home *(opinião da casa; mecanismo em _doc-lib/tanstack-router.md#guide/authenticated-routes)*.
- **Data exibida tem o fuso da cidade**: `DateTime` do Luxon (`tooling.md` §0.1) com `setZone`
  explícito e `setLocale` do idioma atual, num formatador de `lib/i18n.ts`. O fuso é o
  `timeZone` da cidade da página (`useCity()`, `DECISIONS.md` #390), passado ao formatador; nunca
  constante no código, porque cada cidade tem o seu relógio, e nunca o do navegador, que faz SSR e
  hidratação renderizarem strings diferentes *(opinião da casa)*.
- **A cidade é o segmento depois do idioma** (`/pt-br/<cidade>/...`, `DECISIONS.md` #390). O
  `rewrite` do `router.tsx` tira o idioma, então para a árvore de rotas a cidade é o primeiro
  segmento: a rota do projeto é `routes/$city/...`, o `loader` dela resolve a cidade (e o cliente,
  pelo segundo segmento ou pela sessão) e envolve a subárvore no `TenantProvider`
  (`integrations/tenant/tenant-context.tsx`). `CityPath` (`lib/city-path.ts`) lê e troca o
  segmento; `CitySwitcher` e `PlatformOverview` são peças do kit comum e recebem os dados por prop.
  Sem DNS curinga nem certificado por cliente. O slug da cidade nunca colide com prefixo de idioma:
  o backend o recusa no cadastro, e a lista de segmentos fixos (`Rule.RESERVED_SLUGS`, `DECISIONS.md`
  #399) vale também para o slug do cliente. Projeto de **cliente único** (`TENANT_PROJECT.singleSlug` no
  backend, `backend.md` §4.14) não monta a rota `$city` nem usa `CityPath`/`CitySwitcher`: a URL é
  `/pt-br/agenda`, sem segmento de cidade.
  Produto de **item por cidade, sem tenant** (bloco `city`, `DECISIONS.md` #795) usa o mesmo
  segmento: `routes/$city/layout.tsx` é do kit (sem `pendingComponent`, §5, #827), o `loader` chama `CityGuard.require` (`lib/city-guard.ts`,
  `notFound()` se nenhuma cidade tem o slug, mensagem `kit_city_not_found`) e a subárvore lê
  `useCity()` sob o `TenantProvider`. As chaves de cache são `cityKeys` (`queries/cities.ts`:
  `all`, `list`, `bySlug`, `scoped(slug)`); o que o projeto lê de uma cidade nasce de `scoped(slug)`.
  Param de rota: _doc-lib/tanstack-router.md#guide/path-params; loader:
  _doc-lib/tanstack-router.md#guide/data-loading.
  - **O visitante nunca precisa escolher a cidade para entrar** (`DECISIONS.md` #845). O `beforeLoad` da
    rota `/` do projeto (a LP, `routes/index.tsx`, do projeto) chama `CityEntry.enter({ context })`
    (`lib/city-entry.ts`), que lança o `redirect()` para `/<idioma>/<cidade>` (`replace: true`,
    `localizeHref`) pela primeira regra que responde: (1) **uma só cidade** no catálogo; (2) a **última
    cidade escolhida**, no cookie `city` (`CityCookie`, só o slug, sem dado pessoal, validado contra o
    catálogo: cidade que saiu dele não vale); (3) a **cidade padrão** (`cities.is_default`, uma no máximo,
    marcada pelo dono no CRUD de cidades, `backend.md` §4.14); (4) a **lista**, o único caso com escolha:
    `enter` volta sem redirecionar e a página do projeto mostra as cidades. O cookie é lido no servidor
    pelo `getCookie` do request e no navegador pelo `document.cookie`, ambos por `createIsomorphicFn`
    (como o tema), e o redirect é resposta HTTP no SSR, então servidor e navegador decidem igual e não há
    hidratação trocada. Todo item do catálogo é cidade ativa: o dono tira do catálogo a que não abre.
  - **`CitySwitcher`** (`components/common/city-switcher/`) por partes, dados por prop: `CitySwitcherSelect`
    (a troca), `CitySwitcherLocate` ("usar minha localização") e `CitySwitcherNotice` (a nota discreta,
    `role="status"`). Sem `CitySwitcherLocate` não há geolocalização (§6.1: sem prop booleana). **Trocar de
    cidade grava o cookie `city`** (a próxima entrada em `/` abre nela). Escolher por localização é opt-in
    como no `CityFilter`: o pedido de permissão só roda no clique (`useLocateCity`), nunca ao abrir a
    página; vai para a cidade ativa de centro mais próximo (`NearestCity`, o centro de cada cidade do
    seed) e, sem permissão ou com erro, mantém a atual e mostra a nota. A posição não é guardada.
  Páginas: _doc-lib/tanstack-router.md#guide/authenticated-routes (`throw redirect()` do `beforeLoad`,
  mesmas opções do `navigate`, `replace`), https://tanstack.com/router/latest/docs/guide/authenticated-routes;
  _doc-lib/tanstack-start.md#guide/environment-functions (`createIsomorphicFn`),
  https://tanstack.com/start/latest/docs/framework/react/guide/environment-functions;
  _doc-lib/tanstack-start.md#guide/authentication-server-primitives (`getCookie`).

- **Vitrine global** (bloco `vitrine`, `DECISIONS.md` #823): produto de tenant por cliente cuja vitrine
  junta todas as cidades (Toru, Simple Hub) não monta `$city`; a cidade é um filtro opcional da URL,
  `?city=<slug>` (backend em `backend.md` §4.14, "Vitrine global"). O bloco `city` e este não convivem no
  frontend (os dois dão rota ao primeiro segmento): projeto que migra troca de bloco.
  - **O filtro na URL.** A rota declara `validateSearch: VitrineCity.validate` (`lib/vitrine-search.ts`, à
    mão e só `import type`, como o `list-search.ts`: slug inválido vira `{ city: undefined }`, nunca erro) e
    `loaderDeps` com `search.city`; `VitrineCity.pick(slug)` escreve por `navigate({ search })`, preserva o
    resto e zera `page`. Trocar a cidade é `cause === 'stay'` (§5, #814): a lista não vira esqueleto. O
    filtro por outra dimensão do projeto (povo, categoria) entra pelos filtros da listagem (§2.1, #811),
    não por peça do kit.
  - **`CityFilter`** (`components/common/city-filter/`) por partes, dados por prop (o catálogo de
    `citiesQueryOptions()`): `CityFilterSelect` ("Todas as cidades" primeiro), `CityFilterLocate` e
    `CityFilterNotice`. Sem `CityFilterLocate` não há geolocalização (§6.1: sem prop booleana). A 375 px o
    `Select` toma a linha.
  - **Geolocalização só por opt-in** (`useGeolocation`, `useLocateCity`, `Geolocate` e `NearestCity` são do
    núcleo desde a #845: o `CitySwitcher` do bloco `city` as usa também). O pedido de permissão do navegador é de `getCurrentPosition`, que só
    roda quando o visitante clica em "usar minha localização" (`useGeolocation().locate`,
    `Geolocate.current`); **nunca no carregamento**. Escolhe a cidade de centro mais próximo
    (`NearestCity`, `cities.latitude` e `longitude`); recusa, erro, tempo esgotado ou navegador sem
    geolocalização deixam o filtro como estava e mostram a nota discreta (`role="status"`). A posição não
    é guardada nem enviada. `Permissions-Policy` já traz `geolocation=(self)` (#805).
  - **Links antigos.** `routes/$city.index.tsx` e `routes/$city.$.tsx` (`LegacyCityRedirect.enter`)
    mandam `/<idioma>/<cidade>/...` para `/<idioma>/...?city=<cidade>`; cidade que não existe é o 404 comum.
    Rota estática ganha de `$city`, e o splat não casa a cidade sozinha, daí o índice à parte.
  Páginas: _doc-lib/tanstack-router.md#guide/search-params, #how-to/validate-search-params,
  #guide/authenticated-routes (`throw redirect()` do `beforeLoad`); Geolocation API: não coberto na
  `_doc-lib` (MDN, Using the Geolocation API, lida pelo fonte; ver a #823).

### 3.6 Perfil incompleto: o aviso e a página que completa *(`DECISIONS.md` #799)*

O cadastro público pede só o mínimo e o resto se completa depois do login (`backend.md` §4.16), então
o frontend tem duas peças, ambas do kit:

- **A página que completa** é `routes/_private/profile/` (§1.1), em qualquer nível de acesso. O que
  o projeto pede de mais (documento, Pix, endereço) entra em `-profile-extra.tsx`, o ponto de extensão
  que o `/profile` renderiza abaixo do formulário; o kit não o reescreve.
- **O aviso** é `ProfileIncompleteNotice` (`components/common/profile-incomplete-notice/`, o `Alert` do
  shadcn, _doc-lib/shadcn.md#alert): "Complete o seu perfil", o que falta e o link para `/profile`.
  O `PanelShell` o põe no topo do conteúdo quando recebe `profilePending` (a lista de campos) e
  `profileFieldLabels` (rótulo por campo, opcional). O dado entra por prop: o `layout.tsx` do projeto
  lê a pendência do recurso que a exige (`<recurso>MeQueryOptions`, como o `ProfileExtra`, #765) e a
  passa; nunca campo novo no `AccountProfileShowResponse`. Sem pendência, nada aparece, e o painel
  inteiro segue usável: só a função que depende do dado fica travada.
- **A recusa da API** é `409` com `code: 'PROFILE_INCOMPLETE'` e os campos que faltam nas chaves de
  `errors` (`backend.md` §4.16). O cliente a reconhece (`HTTPError.isProfileIncomplete`,
  `missingProfileFields`, `HTTPErrorCode.PROFILE_INCOMPLETE`), e `httpErrorMessage` diz o que falta
  ("Complete o seu perfil para continuar. Falta informar: ..."), com o rótulo de `FIELD_LABELS` do
  `shared/` (`ProfilePending.describe`). Não é erro de campo do formulário que a disparou, então vai
  para o rodapé dele, e não oferece "Tentar de novo": a mesma requisição é recusada até o perfil ser
  completado.

Textos por i18n, chaves `kit_profile_incomplete_*` nos três idiomas do kit; interface só com peças do
`components/ui/` (§6).

**Aceite dos termos no cadastro público** *(`DECISIONS.md` #838)*: o cadastro que pede o aceite usa
`FieldTermsAcceptance` (`components/common/field/`), nunca um checkbox montado na tela. As rotas dos
Termos e da Privacidade (`terms`, `privacy`) e a versão aceita (`version`) entram por prop; os dois links
aparecem uma vez, dentro do rótulo, que é o nome acessível do checkbox, e a marca de obrigatório fica na
mesma linha. O formulário liga o campo a `accepted`; `TermsAcceptance` (`lib/terms-acceptance.ts`) soma o
aceite ao validator da API (`TermsAcceptance.validator`) e prepara o corpo: `payload` tira `accepted` quando
a API não guarda a prova, `versioned(values, version)` troca `accepted` por `termsVersion` quando guarda.
Mensagens `kit_terms_acceptance_*` nos três idiomas.

---

## 4. Formulários

```ts
const form = useForm<AdministratorPostCreatePayload>({
  resolver: zodResolver(AdministratorPostCreateValidator),
  mode: 'onTouched',
})
```

- **Schema e tipo vêm de `@<projeto>/shared`**: `resolver: zodResolver(<Validator>)`
  (`@hookform/resolvers/zod`) e tipo `z.infer<typeof <Validator>>`
  (`<Módulo><Recurso><Ação>Payload`). Nunca schema declarado no componente, nunca `vine.*` no
  frontend. No projeto Fastify é o **mesmo arquivo** que o backend usa; no projeto Adonis o
  backend valida com o par VineJS (mesmo caminho e nome, `app/validators/`) e o spec de paridade
  confere campo, tipo e teto dos dois (`architecture.md` §9, §10): o formulário não aceita o que a
  API rejeita. _doc-lib/zod.md#basics, _doc-lib/react-hook-form.md#docs/useform.
- Mensagem de validação sai do locale do Zod e do mapa por idioma de `shared/src/validator.ts`,
  nunca string no campo (`i18n.md` §2). _doc-lib/zod.md#error-customization.
- `mode: 'onTouched'` (valida ao sair do campo, não a cada tecla). Campo liga por `AppField`
  (`Controller`), inclusive o campo com máscara (abaixo). `shouldFocusError` fica no padrão (ligado).
  _doc-lib/react-hook-form.md#docs/usecontroller/controller.
- **A validação do `onTouched` espera o ponteiro soltar** (`DECISIONS.md` #851). Apertar o próximo controle
  tira o foco do campo no `mousedown`; o erro que aparece empurra o controle antes do `mouseup`, o
  navegador não dispara `click` e o aceite dos termos (ou o botão de enviar) não responde. O `onBlur`
  que o `useFieldValidation` entrega passa por `PressedPointer.afterRelease` (`lib/pressed-pointer.ts`):
  com um ponteiro pressionado, valida logo depois do `pointerup` (e do `click`); no teclado, na hora.
  Nenhum formulário escreve isso, e nenhum campo ganha `onBlur` próprio.
- Valor observado num filho por `useWatch({ control, name })`; `form.watch` só na raiz que
  precisa. _doc-lib/react-hook-form.md#docs/usewatch.
- **Erro da API no formulário** por uma função central, `applyHTTPErrorToForm` em
  `lib/form-errors.ts`: cada entrada de `error.errors` vai para o campo quando o campo está em
  `X_FIELDS`; o resto vai para `setError('root')` ou para um toast com `id` fixo. Nunca
  `try/catch` por tela. _doc-lib/react-hook-form.md#docs/useform/seterror.
- **O erro de `root` aparece sem a tela lembrar de ler** (`DECISIONS.md` #851). `errors.root` guarda 403,
  429, 5xx e rede, e antes nenhuma peça o desenhava: o botão voltava ao normal e o usuário não via
  retorno nenhum. `FormRootError` (`common/form-root-error/`) o desenha e o rola até a vista;
  `FormShellContent` o monta sozinho (`useResourceForm` entrega `shell.rootError` junto de `formId`,
  `backTo` e `isPending`), e o formulário fora do shell (`PlainForm`: entrada, perfil, cadastro) o põe acima do botão de envio com
  `<FormRootError message={form.formState.errors.root?.message} />`. O texto sai de `httpErrorMessage`:
  403 `ACCESS_DENIED` e 429 são do kit (o 429 com os minutos do `Retry-After`, que o `HTTPError` guarda em
  `retryAfter`), 5xx e rede, o genérico; o 4xx do backend passa como veio.
- **"Tentar de novo"** é oferecido em 409, 5xx e falha de rede, mantendo o digitado; nunca em
  401/403/404/422, que reenviar não resolve. Mesmo critério de `shouldRetryQuery` (§2.1)
  (`DECISIONS.md` #113, C16; revisa a #46).
- Máscara (telefone, CPF, moeda) é `FieldMask` (`components/common/field/field-mask.tsx`) sob
  `AppField`, com `useMaskInput({ mask, register: control.ref })` (`control.ref` é o `field.ref` do `Controller`, que o `AppField` repassa): o `ref` do RHF chega ao input
  pela opção `register` da lib, o ponto de integração que ela documenta para lib de formulário, e
  rótulo e erro ficam no `AppField` (_doc-lib/use-mask-input.md#api-reference, `DECISIONS.md` #325,
  que revoga a parte de máscara da #320). Os aliases moram em `lib/mask.ts`. Lê o valor **sem
  máscara** pelas funções dela (`unmaskedValue()` do ref, `getUnmaskedValue` ou `unformatWithMask`) antes de
  submeter, nunca regex tirando caractere. _doc-lib/use-mask-input.md#api-reference.
- **CPF, CNPJ e CEP** se validam por `Rule.cpf()`, `Rule.cnpj()` (value objects `Cpf` e `Cnpj`, CNPJ
  alfanumérico incluso, `DECISIONS.md` #910) e `Rule.cep()` (`DECISIONS.md` #900) do `shared/`, com o par
  VineJS de mesmo nome no backend; a máscara sai no schema (_doc-lib/react-hook-form.md#advanced-usage#TransformandParse).
  Regra de documento escrita no projeto é desvio.
- **Máscara sem molde à mostra** (`DECISIONS.md` #428). Toda máscara recebe uma constante de módulo
  com `jitMasking: true`, `placeholder: ''`, `showMaskOnFocus: false` e `showMaskOnHover: false` (as
  `Options` são as do Inputmask, _doc-lib/use-mask-input.md#api-reference,
  https://robinherbots.github.io/Inputmask/): a pontuação só entra quando o dígito seguinte chega, e
  o campo nunca mostra `33_.___.___-__`. O wrapper do campo mascarado aplica a constante por padrão.
  Data usa máscara por dígitos (`99/99/9999`), e não o alias `date-br`, que impõe o molde
  `dd/mm/yyyy` mesmo com `placeholder` vazio; quem valida a data é o parser do campo, não a máscara.
  Conferido em Chromium digitando campo a campo *(opinião da casa)*.
- **Formulário dinâmico** (campos definidos em runtime): o resolver recebe o schema montado pelo
  construtor de `@<projeto>/shared` a partir da definição dos campos (`architecture.md` §10);
  `rules` por campo e `resolver` nunca convivem no mesmo form (o RHF ignora `rules` quando há
  `resolver`). _doc-lib/react-hook-form.md#get-started#Applyvalidation.
- **Todo `FormShellContent` tem `method="post"`**: antes da hidratação, o envio nativo não põe o
  digitado (senha, documento) na query string *(opinião da casa, `DECISIONS.md` #356)*.
- **`FormShellActions` no celular é barra `fixed` no pé, e o espaço dela é de quem rola** *(opinião da
  casa, `DECISIONS.md` #825 e #842)*. `fixed` sai do fluxo (_doc-lib/tailwindcss.md#position,
  https://tailwindcss.com/docs/position), então nada reserva o lugar que ela ocupa: no painel, que rola
  dentro de si (`h-svh`), a reserva é do `FormShellContent` abaixo do último campo; na página que rola o
  documento (loja, checkout, qualquer rota pública), é do fim do `<body>`, depois do rodapé do projeto,
  que o `FormShellActions` pede enquanto está montado (`useBodyClass`, `has-*` fora do `panel-shell`,
  _doc-lib/tailwindcss.md#hover-focus-and-other-states). Sem isso o rodapé (links legais e crédito)
  rola para baixo da barra. O projeto não reserva espaço nem mexe no `z-index` da barra.
- **Alteração não salva**: `useBlocker` quando `formState.isDirty`.
  _doc-lib/tanstack-router.md#guide/navigation-blocking.

**`useResourceForm` sobre `useMutationForm`** *(opinião da casa)*: `useMutationForm` é a base
(form + mutation + `applyHTTPErrorToForm` + retry) para diálogo, login e cadastro em linha;
`useResourceForm` acrescenta `formId`, `validator`, `defaults`/`values`, `fields`, `mutation`,
`invalidate`, `backTo`, `success`, `retry` e `payload`, e é o padrão de todo formulário de criação
e edição de recurso. Os dois moram em `hooks/`. O `onSubmit` devolve a promise (`mutateAsync`): sem
isso `isSubmitting` nunca vale `true`. Limpar o formulário depois do sucesso é a opção
`resetOnSuccess` do `useMutationForm`.

**Arquivos do formulário de recurso** *(opinião da casa)*:

- `-components/form-fields.tsx` exporta `PostFormFields({ form, idPrefix })` (só os campos, sem
  envio), `POST_FIELDS` (`as const`, os campos que a API pode acusar), `POST_FORM_DEFAULTS` e
  `postToValues(post)`. A conversão entre formulário e API mora aqui, com teste.
- `form-create.tsx` e `form-edit.tsx` são cascas que chamam `useResourceForm` e renderizam o
  mesmo `form-fields.tsx`, com `idPrefix` diferente (ids não colidem). Recurso com um modo só tem
  só a casca dele.
- **Edição valida com o validator de criação**: o de `Update`, todo opcional, aprovaria campo
  obrigatório apagado. Exceção: campo "em branco = não trocar" (senha), que sai do payload quando
  vazio; `passwordConfirmation` é declarado no validator.

**Upload em voo trava o submit** *(opinião da casa)*: campo que sobe o arquivo na escolha
registra uma chave em `components/common/uploading-context/uploading-context.tsx` (`Set<string>`, não contador) e
a remove ao terminar ou falhar; o salvar fica desabilitado enquanto o `Set` não estiver vazio.

**Upload multipart** pelo `hooks/use-multipart-upload.ts` do kit: `upload`, `cancel` (aborta e manda
`DELETE`), `cancelAll` e aborto no unmount; os `headers` de cada parte vêm do servidor e o hook só
os repete (`backend.md` §5.4, `DECISIONS.md` #349). Abortar o `signal` que o chamador passou ao `upload`
vale como `cancel`, então a fila (`use-upload-queue`) e o campo de imagem avisam o servidor sem código
próprio. O `DELETE /storages/:id` só sai enquanto as partes sobem: antes ainda não há id (o próprio envio
desfaz o registro quando o `POST /storages` responde) e depois a confirmação está em voo e apagar
disputaria com o `complete` (`DECISIONS.md` #1107).

**Formulário dentro de Dialog/Sheet** é um componente interno montado só quando aberto. O `reset`
nunca vai dentro do `onSubmit`: o `handleSubmit` atualiza o estado de envio depois do handler, e o
reset ali limpa os valores mas não o estado. Ele roda num `useEffect` quando
`formState.isSubmitSuccessful` vira `true`, com o `defaultValues` inteiro, e é ali que o Dialog fecha
(_doc-lib/react-hook-form.md#docs/useform/reset, `DECISIONS.md` #320).

Acessibilidade do formulário (rótulo, `aria-invalid`, `aria-describedby`, atributos de entrada):
§10.3.

---

**Envio duplo é conforto, não proteção**: o botão de enviar fica desabilitado durante o envio
(`formState.isSubmitting`, que fica `true` só enquanto a promise do envio está pendente;
`_doc-lib/react-hook-form.md#docs/useform`, página `useform/formstate`), e a regra que impede o efeito duplicado mora no backend (`backend.md`
§4.11, recurso limitado e `Idempotency-Key`). Preço, desconto, permissão e limite de plano mostrados
na tela são cópia do que o servidor calculou; o frontend nunca manda valor para o servidor confiar
(`backend.md` §5.7, item 3).

- **Peças de upload**: cancelar ou desmontar um envio em voo aborta o XHR e chama `DELETE /storages/:id`
  quando já há `uploadId` (`useMultipartUpload` e `MultipartUpload.giveUp`, `DECISIONS.md` #1107); o campo
  de imagem mostra a pré-visualização local desde a escolha (`createObjectURL`, revogada ao trocar, ao
  remover, na falha e ao desmontar) e o progresso que o envio informa (`ImageField` e a parte
  `ImageFieldProgress`; o `upload` do campo recebe `onProgress` como terceiro argumento, `DECISIONS.md`
  #1109). Download é `<a href>` para `/storages/:id/download` (`StorageDownload.href(id)`), nunca `fetch`
  + `blob:` (lint `STORAGE_DOWNLOAD`, `DECISIONS.md` #1108).
- **`useMutationForm` aceita `z.ZodType<TOutput, TValues>`** e devolve `UseFormReturn<TValues, unknown, TOutput>`,
  para `transform`/`coerce`/`Rule.nullable`; o retry usa `mutateAsync` (`hooks/use-mutation-form.ts`, com
  `use-mutation-form.output.test.ts`; `DECISIONS.md` #1096).
- **O `onSuccess` faz `form.reset(valoresSalvos)` antes de navegar**: sem ele o "sair sem salvar" abre depois de
  salvar. O `useMutationForm` do kit faz o reset num `useEffect` sobre `isSubmitSuccessful` e o sucesso da mutação
  (nunca dentro do envio, #320); a navegação do `onSuccess` da tela passa porque a mutação ainda está pendente ali, e
  o teste cobre os dois momentos e o envio que falha (`DECISIONS.md` #1096).
- **Formulário de edição usa `defaults`**, não `values`: `values` regrava o que a pessoa está digitando a cada
  refetch.
- **Formulário longo em etapas é uma rota por etapa**, salva no servidor; etapa em `useState` só para
  assistente curto em diálogo.
- **Auto-save usa o `SaveRunner` do kit**: um save por vez, o último nunca se perde, cache invalidado na saída
  (peça de kit prevista: lote AB).

## 5. Erros, carregamento e não encontrado

`QueryErrorResetBoundary` com `react-error-boundary` em volta do `Outlet` é o que permite "tentar
de novo" sem recarregar a página: um `try/catch` por componente não limpa o estado de erro que a
boundary guardou. Rota declara `errorComponent` próprio só quando o erro pede tela diferente.
_doc-lib/tanstack-query.md#guides/important-defaults; _doc-lib/tanstack-start.md#guide/error-boundaries.

- **Carregamento: esqueleto é a regra, spinner é a exceção** *(opinião da casa, `DECISIONS.md` #808, revê
  a #87)*. Onde há conteúdo a carregar (rota, seção, lista, card, sheet ou dialog que busca dado,
  paginação, troca de filtro) a tela mostra o **esqueleto no formato do conteúdo final**, e já na
  navegação. Cada caso tem a peça:

  | Onde | Esqueleto |
  |---|---|
  | rota com `loader` (declara `pendingComponent` no arquivo crítico, nunca no `.lazy.tsx`) | listagem: `TableSkeleton` com os mesmos `headers` da tabela; detalhe: `DetailSkeleton` (campos) ou `DetailRowsSkeleton` (leitura); criar/editar: `FormShellSkeleton` com o nº de campos; painel de métricas: `MetricCardSkeleton`, `ChartSkeleton`, `ActivitySkeleton`; outra forma: `routes/**/-components/<nome>-skeleton.tsx`, componente `<Nome>Skeleton` |
  | layout que só repassa (`component: Outlet`, sem provider nem casca) | `pendingComponent: Outlet`: o esqueleto do filho aparece no lugar do spinner; o layout já carregado fica e só o filho mostra o esqueleto |
  | layout que monta provider, contexto ou casca (`$city`, `_private`), com SSR ou sem | **sem** `pendingComponent`. O pending é desenhado fora do `component` do layout (fallback do `Suspense` do match e o que o match mostra enquanto carrega): `Outlet` mandaria o filho sem o provider, `useCity()` lançaria no servidor e a hidratação trocaria o DOM (React #418; no `data-only`, foco perdido e tela que pula). Vale o fallback raiz no primeiro quadro; a casca fica e o esqueleto é do filho, que declara o próprio `pendingComponent` (`DECISIONS.md` #814, #827) |
  | seção que carrega sozinha (`useQuery`) | esqueleto por `isPending`; com `useSuspenseQuery`, `<Suspense fallback={<…Skeleton />}>` próprio |
  | lista paginada, troca de filtro | `keepPreviousData` (§2.1) mantém a lista; sem dado anterior, esqueleto das linhas. O `loader` da listagem abre com `if (cause === 'stay') return undefined` (só a busca, o filtro ou a página mudaram): a rota não pende e a tela, com o campo de busca, não é trocada pelo esqueleto |
  | Sheet ou Dialog que busca dado | esqueleto do conteúdo dentro do painel, com `aria-busy`; o `lazy` do painel em si (`SheetOnDemand`) fica sem fallback, porque antes do gesto não há o que desenhar (§9.4) |
  | peça pesada `lazy` (§9.4) | `<Suspense>` com esqueleto da mesma altura (`RichEditorSkeleton` no campo de texto rico) |

  **No celular primeiro.** Muito acesso é por telefone: o esqueleto tem a forma do layout que o
  aparelho vai receber (a listagem vira cards abaixo de `sm`, como o `TableGrid`), com largura e
  quantidade de linhas responsivas, e nunca passa de 375px (`min-w-0`, `max-w-full`, nada de largura
  fixa maior que a tela). Todo esqueleto leva `data-slot`, `aria-busy="true"` e um
  `role="status"` com `m.kit_loading()`, desenha o que é decorativo com `aria-hidden`, tem as mesmas
  medidas do conteúdo (a tela não pula na chegada) e para de pulsar com `motion-reduce` (o `Skeleton`
  de `ui/` leva o patch `// casa:` de `scripts/ui-patches.json`).

  **Spinner só onde não há o que desenhar**: ação curta (botão enviando, upload em progresso) e o
  fallback raiz do router (`defaultPendingComponent: RoutePending`), e mesmo aí o esqueleto vence se
  houver forma. Nunca `<Loading />` genérico nem tela em branco onde há conteúdo.
  O lint do kit reprova rota (`src/routes/**`, fora do `.lazy.tsx`) com `loader:` que busca dado (chama algo além de `notFound()` e `redirect()`) sem `pendingComponent:`
  e `pendingComponent: RoutePending`, em referência ou dentro de função, fora do `__root` (`eslint.config.js`, `ROUTE_PENDING`).
  O mesmo lint reprova `pendingComponent: Outlet` em rota cujo `component` não é o próprio `Outlet`, e isenta
  do pedido de `pendingComponent` só o `loader` cujo corpo inteiro é `CityGuard.require(...)` (expressão, ou um
  único `return`/`return await`); com mais uma chamada depois, o pending volta a ser exigido (leitura do catálogo em cache,
  `$city`; `DECISIONS.md` #827).

  **Quando o esqueleto aparece**: `defaultPendingMs: 100` e `defaultPendingMinMs: 200` (§1.4). A doc
  mostra o `pendingComponent` só depois de 1000 ms e o segura 500 ms depois de mostrado
  (`pendingMs`, `pendingMinMs`); o padrão deixaria a tela anterior parada por um segundo, que no toque
  parece travamento. **Não 0** (`DECISIONS.md` #814, revê a #808): `pendingMs` é um timer, e com 0 até
  o loader que devolve na hora mostra o esqueleto pelo piso de 200 ms; na listagem isso trocava a tela
  inteira, campo de busca incluso, a cada termo digitado. Com 100 a tela anterior fica um instante e o
  loader que responde antes não desenha nada. **Custo do piso**: o esqueleto que aparece fica no mínimo
  200 ms, mesmo que o dado chegue em 30. 100 e 200 são escolha da casa, medidos só na listagem do painel.
  **Listagem**: o `loader` pré-carrega só na entrada (`cause !== 'stay'`); busca, filtro e página caem
  em `stay`, e a tela lê por `useQuery` com `placeholderData: keepPreviousData` (§2.1), com o esqueleto
  só nas linhas. **O guard é só de listagem, nunca de detalhe**: rota cujo `loader` usa `params` (`$id`)
  cai em `stay` quando o `$id` muda, e devolver `undefined` deixaria o dado do id anterior. Detalhe com
  lista paginada dentro (inscritos de um evento): o `loader` do detalhe carrega só o registro (sem o
  `search` em `loaderDeps`) e a sub-lista lê por `useQuery` com `keepPreviousData`, com o esqueleto nas
  linhas; se o loader precisar da sub-lista, guarde só quando o param não mudou
  (`cause === 'stay' && params.id === <id anterior>`, guardado pela tela), e na dúvida prefira o
  `useQuery`. Listagem por `$city` (ou outro param de escopo) também lê `params`, então o lint não a cobra:
  o guard de `stay` ali só vale se a tela ler por `useQuery` com a chave inteira (cidade + busca); isso
  fica para a revisão humana. O `ROUTE_PENDING` reprova rota com `validateSearch`, `loaderDeps` e `loader` que
  busca sem olhar `cause` e sem usar `params`, e `pendingComponent: Outlet` em layout `ssr: 'data-only'` ou `false`
  (`eslint.config.js`). _doc-lib/tanstack-router.md#guide/data-loading
  (https://raw.githubusercontent.com/tanstack/router/main/docs/router/guide/data-loading.md,
  "Showing a pending component", "Avoiding Pending Component Flash", `cause` nos parâmetros do `loader`);
  `RouterOptionsType` (`defaultPendingMs`, `defaultPendingMinMs`); demais páginas na #808 e #814.

```tsx
// routes/_private/posts/index.tsx
export const Route = createFileRoute('/_private/posts/')({
  loader: ({ context }) =>
    context.queryClient.query({ ...postsQueryOptions(), staleTime: 'static' }),
  pendingComponent: () => (
    <TableSkeleton headers={[m.posts_title(), m.posts_status(), m.posts_created()]} widths={['w-56', 'w-20', 'w-28']} />
  ),
})
```

- `useSuspenseQuery` só abaixo de uma boundary. A rota inteira é o `pendingComponent`; dentro da
  tela, seção que carrega sozinha tem `<Suspense>` próprio com esqueleto.
  _doc-lib/tanstack-query.md#guides/suspense
  (https://raw.githubusercontent.com/tanstack/query/main/docs/framework/react/guides/suspense.md,
  aberta em 2026-11-20: "wrap your updates that change the QueryKey into startTransition" evita o
  fallback voltar sobre conteúdo já na tela).
- **Não encontrado**: o loader de detalhe passa por `loadOrNotFound` (`lib/load-or-not-found.ts`):
  404 da API vira `throw notFound()`, todo o resto relança. A rota declara `notFoundComponent`.
  5xx nunca vira 404, e "não encontrado" nunca responde 200 (soft 404).
  _doc-lib/tanstack-router.md#guide/not-found-errors.
  **Rota coringa** (`$.tsx`, a do "qualquer outro endereço") casa a URL, então para o roteador não
  há nada "não encontrado": com a tela no `component`, o SSR desenha "Página não encontrada" com
  status 200. O `loader` dela lança `notFound()` e a tela mora no `notFoundComponent` da mesma rota
  (`DECISIONS.md` #306; https://tanstack.com/router/latest/docs/guide/not-found-errors, "Throwing
  your own notFound errors", aberta: a doc recomenda lançar no loader e não no componente). O status
  404 do SSR com isso foi conferido pelo E2E do academy (§11.2); a página do Start sobre o status:
  não conferida.
  **Layout sem página própria** também casa a URL exata (`/administrator`, `/owner`) e desenha o painel
  vazio com 200. Todo layout tem `index.tsx`: ou uma página real, ou o índice que leva à primeira aba
  (permitido pela #383, `backend.md` §2), ou um `loader` que lança `notFound()`, como o `$.tsx`. Nunca o
  layout sem índice (achado do aporta, conferido com `matchRoutes` sobre o `routeTree` gerado).
- **Mapa de status para a tela** *(opinião da casa)*: 401 de sessão → login; 403 do guard de
  área → redirect (§1.3); 403 do portão ou da API dentro de uma tela → `AccessDenied` (`DECISIONS.md` #333);
  404 → não encontrado, 422 → campo (§4), 429 → aguarde, 5xx e rede → genérico com "tentar de
  novo". Erro de um bloco não derruba a tela inteira.

Os quatro estados de toda tela que lê dado (carregando, vazio, erro, preenchido): §10.1.

- **`QueryBoundary` do kit em volta do `Outlet` do layout privado**; `DataErrorBoundary` no layout é desvio. O
  `PanelShellContent` já o monta em volta da tela, com a página de erro do painel por `fallback`
  (`components/common/route-status/query-boundary.tsx`, `DECISIONS.md` #1098).
- **404 sem canonical**: o `head` da rota pública passa os `matches` ao `pageHead({ ..., matches })` de
  `lib/page-head.ts`; no "não encontrado" (`isNotFoundHead(matches)`) ele tira canonical, `hreflang`, `og:url` e
  JSON-LD, põe `noindex` e troca o título pelo da tela de 404 (`DECISIONS.md` #1214).

---

## 6. Design system e estilo

### Toda interface é shadcn sobre Base UI *(regra universal, decisão do dono, `DECISIONS.md` #366)*

Toda rota, página, sub-rota, layout, interface, componente, formulário e campo, pública ou privada,
monta a tela com os componentes do shadcn (Base UI) de `components/ui/`, ou com peça do kit
(`components/common/`) que já é composta por eles. Não há tela fora disso.

- Elemento que tem par no registry nunca se escreve à mão: `<button>`, `<input>`, `<textarea>`,
  `<select>`, `<label>`, `<table>`, `<dialog>`, `<form>` de campo solto, checkbox, radio, switch, tabs,
  menu, popover, tooltip, toast, badge, card, separator, skeleton, avatar, breadcrumb, pagination,
  sheet, drawer, accordion e o resto do registry. O elemento HTML nativo só aparece dentro de
  `components/ui/` (o próprio shadcn) e como estrutura sem comportamento (`div`, `section`, `main`,
  `header`, `footer`, `nav`, `ul`, `li`, `h1`..`h6`, `p`, `span`, `img` por `Picture`).
- Link é o `Link` do TanStack Router, com o estilo do `Button` (`buttonVariants`) quando parece botão.
- Campo de formulário é o `Field` do shadcn sob `AppField` (§4); ícone é Phosphor.
- Peça que o registry não tem: procure no registry inteiro (`shadcn add --all` já instalado, #299)
  e nos blocos; não achou, a peça nasce no kit do upstream, composta por `ui/`, nunca no projeto.
- Cobrança: o registry inteiro instalado (`scripts/check-ui-components.mjs`) e o ESLint do kit sobre
  todo `src/**/*.tsx` fora de `components/ui/` (`no-restricted-syntax`, §6.5, `DECISIONS.md` #806);
  o `pattern:check` lista o resto. Exceção só a que o §6.5 nomeia.


### `components/ui/` é arquivo do projeto, editável com marca

O shadcn copia o componente para o repositório: "um arquivo seu, versionado, editável"
(_doc-lib/shadcn.md#docs). A régua antiga ("não se edita") contradizia a doc e todo projeto já
editava; vale a doc (`DECISIONS.md` #113, C10):

- **Pode**: variante nova no `cva` do próprio arquivo e rótulo traduzido (`m.*()`), cada linha
  alterada marcada com `// casa:` e o motivo em inglês (`// casa: success variant for status
  badges`). A marca é o que permite reaplicar a mudança quando o componente vem de novo do
  registry.
- **Texto em inglês do registry e `sonner` são patch do `ui-patches.json`, não retoque à mão**
  (`DECISIONS.md` #818). O registry traz frases em inglês (`sr-only` "Close" do `Dialog` e do `Sheet`,
  `aria-label` do `Breadcrumb`, da `Pagination`, do `Spinner`, do `Toast`, do `Carousel`, da
  `Sidebar`, do `CodeBlock` e do `MessageScroller`, o título do `Command`) e o `sonner` importa
  `useTheme` de `next-themes`, que a casa não instala (tema por cookie, §6 "Tokens e tema"). O kit os
  troca por entradas `from` + `to` do `scripts/ui-patches.json` (terceira forma do mecanismo, ao lado
  da classe e do atributo): o `to` usa `m.kit_ui_*()` (as chaves moram em `messages/kit/`, nos três
  idiomas) com a marca `// casa:` (ou `{/* casa: */}` em JSX), e o `import { m }` entra por entrada
  própria. No `sonner` o patch tira o `next-themes` e deixa `theme` entrar como prop de
  `ToasterProps`; quem passa é `common/theme/theme-provider-toaster.tsx`. O `check-ui-components --fix`
  e o `check-ui-patches --fix` os reaplicam sozinhos (o segundo `--fix` não escreve) e o `test:unit`
  reprova a falta; trecho do registry que mudou de forma vira erro, não silêncio. Chave nova do
  kit entra em `messages/kit/{pt-BR,en,es}.json`; o `date-fns` do `calendar` é transitivo do
  `react-day-picker` e o código da casa não o importa (`tooling.md` §0.1).
- **Não pode**: hook do app, regra de negócio, fetch, componente que não veio do registry (vai
  para `common/`).
- **Patch exigido é cobrado, não só escrito** (`DECISIONS.md` #772). A lista dos patches
  obrigatórios (arquivo, classe âncora, classes que faltam e motivo) mora num lugar só, como dado:
  `frontend/scripts/ui-patches.json` do kit. `scripts/check-ui-patches.test.ts` roda no `test:unit`
  (portanto no `check` e no `pre-commit`) e reprova o `ui/` do projeto sem o patch: arquivo, linha,
  classe que falta e esta seção. `node scripts/check-ui-patches.mjs --fix` aplica o que falta logo
  depois da classe âncora, com a linha `// casa:`, e formata com o Prettier; rodar de novo não muda
  nada. Arquivo que o projeto não tem é pulado; âncora que não casa com nada reprova (o registry mudou
  de forma e o patch precisa ser revisto). Patch obrigatório novo entra no JSON, e a régua aponta
  para ele em vez de repetir a lista.
- **Nome acessível de `Radio`, `Checkbox` e `Switch` no HTML do servidor** (`DECISIONS.md` #800). O Base
  UI renderiza `<span role="radio|checkbox|switch">` e liga o `aria-labelledby` só depois da hidratação
  (_doc-lib/base-ui.md#react/components/radio-group), então o HTML do servidor saía sem nome (axe
  `aria-toggle-field-name`). O `ui-patches.json` tem um segundo tipo de entrada, `element` +
  `attribute` + `value`, que exige o atributo JSX antes do `{...props}`, com `// casa:`, e o `--fix`
  aplica; os arquivos e os valores moram lá, não aqui. Quem usa `<Label htmlFor={id}>` com o controle
  de `id={id}` já sai nomeado no servidor, sem passar nada; `aria-label` ou `aria-labelledby` próprios
  vencem. `scripts/ui-accessible-name.test.ts` prova com `renderToString`.
- **O registry inteiro fica instalado** (`DECISIONS.md` #299, revoga "componente sem consumidor
  sai" da #146) e **cobrado** (#806). A lista do que o registry traz (os itens `registry:ui` do estilo
  `base-nova` com arquivo, mais os hooks e a lib que ele instala junto) mora num lugar só, como dado:
  `frontend/scripts/ui-components.json` do kit. `scripts/check-ui-components.test.ts` roda no `test:unit`
  (portanto no `check` e no `pre-commit`) e reprova o projeto sem algum `components/ui/<nome>.tsx`,
  nomeando o arquivo. `node scripts/check-ui-components.mjs --fix` roda `shadcn add <nomes que faltam>
  --yes --overwrite` (_doc-lib/shadcn.md#docs/cli, https://ui.shadcn.com/docs/cli, aberta: `-a, --all`,
  `-y`, `-o`) e repõe, byte a byte, todo arquivo de `ui/`, `hooks/` e `lib/` que o projeto já tinha: a CLI
  pergunta "already exists, overwrite?" por dependência de registry mesmo com `--yes` e para se ninguém
  responde, então `-o` é a única via sem pergunta e o snapshot guarda as linhas `// casa:`. O que entrou
  volta para a casa (import de `cn`, `import * as React` sem uso, fora do `package.json` toda dependência
  que a CLI acrescentou e o `kit.deps.json` não tem (`cn`, `date-fns`, `next-themes`), versão exata do
  `kit.deps.json`, Prettier, patches da lista exigida), mesmo quando a CLI sai com erro no meio; pacote
  que um componente importa e ninguém declara é reportado e entra no `kit.deps.json`; depois, `pnpm install`. O manual
  `shadcn add --all` continua valendo, com `--dry-run` antes. `--registry` compara a lista com o
  registry vivo (rede; é do upstream, não do `check`). Item vazio do registry (`form`) não entra
  (`excluded`). Depois do `add`, o arquivo marcado que o
  registry mudou se compara com `shadcn add <nome> --diff` e se reaplica à mão
  (_doc-lib/shadcn.md#docs/cli, https://ui.shadcn.com/docs/cli, aberta). Componente instalado
  e sem uso não pesa no bundle, porque só entra o que alguém importa; o ganho é a tela nova achar a
  peça pronta em vez de alguém escrever uma do zero (_doc-lib/shadcn.md#docs/components).
- **Cada componente do registry é avaliado** e registrado na seção "Componentes do shadcn" do
  `docs/DESIGN.md` do projeto, numa tabela de três colunas: componente, decisão (**já usado**,
  **aplicado** nesta revisão, **não se aplica**) e onde se usa ou por que não. Componente que o
  registry traz depois entra na tabela no mesmo PR que atualiza `ui/` *(opinião da casa; a doc lista
  os componentes, mas não manda avaliar)*.
- **Reinstalar o registry** (`DECISIONS.md` #451). O registry atual (estilos `base-*`) traz
  `import { cn } from "cn"` dentro de cada `ui/*.tsx` e declara `cn` como dependência. Não é erro do
  alias: `aliases.utils` do `components.json` só diz à CLI onde pôr o arquivo de utilitários, e
  nenhum valor dele muda esse import (conferido no `shadcn@4.23.0`, `add button --dry-run` com
  `#/lib/cn` e com `#/lib/utils`: `Dependencies + cn` nos dois). O pacote `cn` é o oficial do shadcn
  (`shadcn-ui/cn`, `shadcn migrate cn`), mas a casa não o usa: o `cn` dela é `lib/cn.ts`, com a escala
  do tema em `extendTailwindMerge`, e o `cn` do pacote não a conhece. `components.json` fica com
  `"utils": "#/lib/cn"`. Depois de cada `shadcn add`:
  1. `sed -i -E "s#from ['\"]cn['\"]#from '\#/lib/cn'#" src/components/ui/*.tsx` e `pnpm remove cn`;
  2. reverter o que a CLI trouxe contra a régua: `date-fns` (transitivo do `react-day-picker`, nunca
     direto), `next-themes` (patch `// casa:` do `sonner`, acima), `recharts` de volta à versão do
     `kit.deps.json`, e aspas simples e sem ponto e vírgula (`pnpm format`);
  3. `shadcn add <nome> --diff` e reaplicar à mão os arquivos com `// casa:`; os da lista exigida
     voltam com `node scripts/check-ui-patches.mjs --fix` (acima).
  `sync-to-project.mjs --check` reprova o que sobrar: `cn-import:` (import de `cn` em `ui/`) e
  `cn-pacote:` (`cn` no `package.json`).
  _doc-lib/shadcn.md#docs/components-json, https://ui.shadcn.com/docs/components-json, e
  #docs/cli (`migrate cn`), https://ui.shadcn.com/docs/cli, abertas.

_doc-lib/shadcn.md#docs/theming, #docs/components-json.

### Tokens e tema

- Componente consome **token semântico** (`primary`, `destructive`, `muted-foreground`,
  `success`, `warning`), nunca paleta fixa. Modo escuro redefine só o semântico. O selo de estado
  usa o par `bg-badge-neutral text-badge-neutral-foreground` e `bg-badge-info
  text-badge-info-foreground` (fundo pálido e tinta escura do mesmo tom, calibrados para texto
  pequeno); o esqueleto do kit traz os quatro tokens neutros e o projeto ajusta o valor, nunca o nome (#861).
  _doc-lib/shadcn.md#docs/theming; _doc-lib/tailwindcss.md#dark-mode.
- **Nomes de cor que o kit fecha, além dos do shadcn** (`DECISIONS.md` #915): `success`, `warning` e
  `info`, cada um com o tom sólido (`bg-info/10`, borda) e o `-foreground`, que aqui é a **tinta** do
  mesmo tom para texto sobre fundo pálido ou neutro (não o texto sobre o sólido, como no shadcn); `link`
  (texto de link fora de botão, 4,5:1 sobre `background`, `card` e `muted`); `surface-raised`,
  `surface-sunken` e `surface-invert` (superfície por papel; texto sobre a invertida é
  `text-background`); e `font-heading`, que os títulos do registry base-nova (`card`, `dialog`,
  `sheet`, `alert-dialog`, `empty`) leem. As variantes `success`, `warning` e `info` do `Badge` e do
  `Alert` são patch do `ui-patches.json` (#916). `lib/theme-contract.test.ts` reprova o `styles.css`
  que perde um desses nomes ou a variante `dark` abaixo, porque classe de token ausente some sem erro.
- **Toast de status com `richColors`** lê os tons do próprio Sonner, abaixo de 4,5:1 no claro; o
  esqueleto escurece `--success-text`, `--info-text`, `--warning-text` e `--error-text` no
  `[data-sonner-toaster][data-sonner-theme='light'].toaster` (#915).
- Tailwind v4 pelo plugin do Vite, sem `tailwind.config.js`; tema em `@theme` dentro de
  `styles.css`. _doc-lib/tailwindcss.md#installation/using-vite, #theme.
- `styles.css` (tema do projeto) abre com `@import "tailwindcss" source("./")`, `@import
  "tw-animate-css"` e `@import "shadcn/tailwind.css"`. O `source("./")` prende a varredura de classes
  a `src/`: na imagem do Coolify não há `.git` nem `.gitignore`, o Tailwind varria `.output/` e o
  build do cliente e o do SSR geravam CSS com hash diferente, e o HTML pedia um `styles-<hash>.css`
  que não existe (página sem estilo em produção; relato do jhollyfer.com.br;
  _doc-lib/tailwindcss.md#detecting-classes-in-source-files). O `shadcn/tailwind.css` traz as custom variants (`data-horizontal`, `data-vertical`...)
  que os componentes de `ui/` do registry base-nova usam; sem ele Tabs e afins quebram sem erro
  (relato do jhollyfer.com.br). `shadcn`, `tw-animate-css` e `class-variance-authority` estão no
  `kit.deps.json`. O tema define também os tokens que as peças do kit leem (`font-display`,
  `text-caption`, `text-error-code`, `min-h-page-state`, `min-h-stage-sm`, `max-w-popup-inset`, a
  escala `z-*` de `lib/cn.ts`); a lista fechada é o esqueleto `_templates/code/frontend/src/styles.css`
  (ponto de extensão: nasce se faltar, valores de exemplo, nunca sobrescrito; a marca e os ícones do app, que o
  `pageHead` lê de `public/`, estão em "A marca"). `lib/theme-tokens.test.ts` compila cada classe que o
  código escreve contra o `styles.css` (`@tailwindcss/node`) e reprova a que não gera CSS, porque classe de
  token ausente some sem erro. `prose` vem de `@plugin '@tailwindcss/typography'`. _doc-lib/shadcn.md#docs/theming.
- **Todo valor de design é token no `@theme`**, pelo namespace dele (`--color-*`, `--text-*`,
  `--font-*`, `--leading-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--breakpoint-*`,
  `--ease-*`, `--animate-*`). Valor arbitrário em classe (`text-[13px]`, `z-[9999]`,
  `-[var(--x)]` repetido) é desvio; valor repetido vira token ou `@utility`.
  _doc-lib/tailwindcss.md#theme, #adding-custom-styles.
- **Tipografia fluida** *(opinião da casa, `DECISIONS.md` #265)*: a escala `--text-*` do `@theme` guarda
  o tamanho de desktop como **teto** de um `clamp(mínimo, base + inclinação·vw, teto)`, para o título
  não quebrar em 320 px nem crescer além do desenho. Corpo e apoio (`body`, `supporting`, `caption`) não
  encolhem; valor novo mantém o teto e escolhe o mínimo pelo que cabe em 320 px. A doc só diz que
  `--text-*` gera os utilitários de tamanho e que o valor é qualquer CSS válido; o `clamp()` é escolha
  da casa. _doc-lib/tailwindcss.md#theme (https://tailwindcss.com/docs/theme, aberta).
- Nome de token diz papel, não valor (`--text-heading`, nunca `--font-size-16`). z-index é escala
  nomeada em token (`sticky < overlay < modal < dropdown < toast < tooltip`) *(opinião da casa,
  `DECISIONS.md` #257)*: o `dropdown` (popup de select, menu, popover e combobox do Base UI) fica
  **acima** do `modal`, porque abre de dentro de dialog e sheet, e popup abaixo do modal que o
  abriu é inalcançável. A doc não fixa a ordem; só pede o `isolation: isolate` do app
  (_doc-lib/base-ui.md#react/overview/quick-start). z-index local (`z-10`) fica fora da escala.
- Tema claro/escuro decidido no servidor (cookie lido no `loader` da raiz), sem flash: escolha
  explícita põe `light` ou `dark` no `<html>`; `system` não põe classe, e a variante `dark` do
  `styles.css` (`@custom-variant` com duas regras: a classe `dark`, ou `prefers-color-scheme: dark`
  com `:root:not(.light)`) resolve o tema do sistema no CSS, antes de qualquer script, e acompanha a
  troca do sistema com a página aberta. Regra própria do tema escreve `@variant dark { ... }`, nunca
  `.dark .x` (com `system` a classe não existe); código que precisa do tema na tela chama
  `resolvedTheme()` de `lib/theme.ts`, nunca `classList.contains('dark')`. Os tokens escuros ficam num bloco só, `:root { @variant dark
  { ... } }`, com `color-scheme` claro e escuro para os controles nativos. Sem script antes da pintura
  não há nonce a mais na CSP (`DECISIONS.md` #915). _doc-lib/shadcn.md#docs/dark-mode/tanstack-start;
  _doc-lib/tailwindcss.md#dark-mode, #adding-custom-styles.
- Popup do Base UI anima entrada e saída por `data-starting-style`/`data-ending-style` com
  `transition`. _doc-lib/base-ui.md#react/handbook/animation.
- Identidade visual (cor, família, raio, direção) é do projeto e mora em `docs/DESIGN.md` e no
  tema (`documentation.md`); esta régua só diz onde e como.

**Contraste provado**: todo par texto/fundo do tema tem razão mínima nos dois temas (4,5:1 texto; 3:1 anel e
borda de campo), cobrada por `lib/theme-contrast.test.ts` no `pre-commit`, que lê os tokens do `styles.css` pelo
`ThemePalette` e mede os pares pelo `ThemeContrast` (`lib/theme-palette.ts`). O teste de contraste, a regra de
cor só em `oklch()` e o lint de slop estão no primeiro ciclo de sync: no projeto são aviso, no kit são erro
(`tooling.md` §11.5, #1251). Token translúcido é medido como pintado, e o par da marca só entra no
tema que declara `--brand`. A borda de campo é `--input`, e o teste a cobra em 3:1 contra a superfície em que
o campo aparece (`background`, `card`, `popover`) e contra o fundo do próprio campo (transparente no claro,
`--input` a 30% no escuro, o `dark:bg-input/30` do registry), com o texto e o placeholder ainda em 4,5:1 sobre
esse fundo e a borda de foco (`--ring`) e de erro (`--destructive`) em 3:1; `--border` é divisória e não entra
(palavra do dono, `DECISIONS.md` #1195). **Cor do tema é `oklch()`**: token de cor (todo `--color-*` e o que ele lê por `var()`) só vale `oklch()`,
`var()`, `transparent` ou `currentColor`, e hex, `rgb()` e `hsl()` reprovam em qualquer propriedade `--*` do
`styles.css`, no `theme-contract.test.ts` (`ThemePalette.foreign`; #1250). Onde
a plataforma só aceita hex, ele é derivado do token por código, nunca escrito no tema: o `theme-color`
(`ThemePalette.hex`, gravado em `lib/theme-color.ts`) e os ícones do app (o `generate-icons.mjs` resolve o
token no Chromium) (palavra do dono, #1199). `<meta name="theme-color">` vai em dois, com `media` claro/escuro
e o valor de `--background`: `themeColorMeta()` de `lib/page-head.ts` lê `lib/theme-color.ts`, que o
`scripts/generate-icons.mjs` escreve junto dos ícones e o projeto versiona (`theme-color.test.ts` reprova o
arquivo atrás do tema; #1196).

**Cor de estado tem um sentido só no produto**: `success` concluído/ativo, `warning` pendente, `info`
agendado, `destructive` falha, neutro para inativo, rascunho e arquivado (teste de `labels.ts`). Cor da paleta
do Tailwind (`bg-red-500`…) não entra em `className`: categoria vira `--chart-N` ou token de papel.

**Superfície do painel é plana, com borda**; sombra só no que flutua (popup, overlay, barra fixa, item
arrastado, toast). O tema não tem sombra de cartão (`--shadow-card*` saiu, #1193). **Tamanho de texto só pela escala de papel** (`caption` … `display*`):
`text-(xs|sm|base|lg|xl|Nxl)` reprova fora de `components/ui/`. **Largura de conteúdo é token**
(`max-w-form` de 42 rem, `max-w-page` de 72 rem e `max-w-column` de 48 rem, a coluna única da casca do
consumidor e da página legal; `DECISIONS.md` #1035, #1191); prosa usa o `max-w-prose` do Tailwind (65ch), que
é utilitário estático e não lê token; tela não escreve `max-w-Nxl`. **Densidade pela casca**: painel compacto (corpo em `text-supporting`, `size` padrão, a marca como
acento), site público confortável (`text-body`, prosa em `max-w-prose`).

### A marca *(DECISIONS.md #817)*

A marca é a peça `BrandMark` do kit (`components/common/brand-mark/`), igual em todo projeto: um disco
`bg-brand` com um ícone Phosphor `weight="fill"` em `text-brand-foreground` (os dois caem em `--primary` e
`--primary-foreground` enquanto o tema não declara `--brand`) e o nome ao lado, que herda
a cor da raiz (`text-foreground`; a cor que o projeto põe no `BrandMark` troca a do nome, #824). Não é link; quem a usa decide para onde ela leva. É composta por partes
(`BrandMarkSymbol`, `BrandMarkName`), o tamanho é a variante `size` (`sm`, `md`, `lg`) e o símbolo
sozinho leva `label` (nome acessível; ao lado do nome ele é decorativo). Cor só por token do tema. O `fill` do símbolo é da marca, não ícone de interface: não fere o "um peso
por tela" (`_doc-lib/phosphor.md#react#props`, https://github.com/phosphor-icons/react#props).

- **O símbolo é escolha do projeto**, em `src/lib/brand.ts` (ponto de extensão, o sync cria o esqueleto e
  nunca reescreve): `BRAND.icon`, um ícone Phosphor. O nome é `brand_name` de `messages/<l>.json`, que o
  projeto já tem, sem repetir em `brand.ts`.
- **Logo próprio substitui o símbolo** quando o dono fornecer o arquivo: `BRAND.logo`, um import de
  `assets/brand/`. Sem ele, vale o símbolo.
- **Os ícones do app saem da mesma marca**: `node scripts/generate-icons.mjs` (kit) escreve em `public/`
  `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png` e `og-image.png`, a partir do símbolo e de `--brand`/`--brand-foreground`
  (ou `--primary`/`--primary-foreground`) do `styles.css`, pelo Chromium do E2E (sem dependência de imagem). Com logo próprio:
  `--logo=src/assets/brand/<arquivo>.svg`. O manifesto (`name`, `lang`, `scope`) é do projeto e aponta
  para esses arquivos; o `<head>` do `__root.tsx` liga o favicon e o `apple-touch-icon`, e o
  `pageHead` usa `/og-image.png` e `/icon-512.png`.
- **O sync não gera `public/*`.** Depois do sync, rode `node scripts/generate-icons.mjs` (precisa de
  Chromium: o do Playwright ou `E2E_CHROMIUM_PATH`) e versione os arquivos gerados; sem eles a OG e o
  JSON-LD dão 404 em `/og-image.png` e `/icon-512.png`.
- Marca desenhada à mão numa rota, ou SVG de logo copiado para dentro de um componente, é desvio.

- Quando a cor da marca não serve de ação, entra como `--brand` (acento), com `--brand-foreground`, e
  `--primary` fica neutro; `BrandMark` e ícones caem em `--primary` sem ele (`--color-brand` do `styles.css`).
  `BRAND.logo` aceita um arquivo, `{ light, dark }` (um por tema, trocado pelo CSS) ou `{ mask }`, um SVG
  monocromático por `mask-image` com `bg-current`, que herda a cor de quem o põe (`lib/brand-logo.ts`, #1194).

### Classe e variante

- `cn()` mora em `lib/cn.ts`, sozinho (convenção shadcn; `components.json` aponta o alias), com
  `extendTailwindMerge` quando o tema tem escala custom; a exceção nomeada está em
  `typescript.md` §6 (`DECISIONS.md` #113, C19). *(opinião da casa: `tailwind-merge` não é lib
  oficial do Tailwind; _doc-lib/tailwindcss.md#styling-with-utility-classes não contradiz.)*
- Classe condicional por `cn('base', { 'is-active': isActive })` ou lookup; nunca ternário nem
  concatenação de string em `className`/`style`.
- Variante visual mora no `cva` do componente e é tipada por `VariantProps<typeof xVariants>`;
  nunca `if` de classe na tela nem union de string redigitada (`DECISIONS.md` #95).

**Lint de slop** (`frontend/eslint/slop.js`, um plugin local com uma regra `slop/<nome>` por desvio, ligado no
fim do `eslint.config.js`; fora de `components/ui/`, da saída do registry e dos testes; `DECISIONS.md` #1190):
reprova paleta crua (`slop/palette`), escala `text-*` crua (`slop/text-scale`), `shadow-(md|lg|xl|2xl)` e
`hover:shadow-*` (`slop/shadow`), `max-w-Nxl` (`slop/container`), peso `duotone`, `light` ou `thin` em ícone do
Phosphor (`slop/icon-weight`), `import *` de `@phosphor-icons/react` (`slop/phosphor-namespace`), aviso do
`sonner` fora das casas (`slop/sonner`), gradiente (`slop/gradient`), `uppercase` com `tracking-*` aberto
(`slop/eyebrow`; caixa alta com `tracking-tight` ou `tracking-normal` passa), `hover:scale-*`
(`slop/hover-scale`), `animate-(bounce|ping|pulse)` (`slop/animate`; o do `Skeleton` mora em `ui/`),
`text-justify`, `bg-clip-text` (`slop/clip-text`) e `backdrop-blur` (`slop/backdrop-blur`). A regra lê toda
string do arquivo (`className`, variante de `cva`, argumento de `cn()`, tabela de lookup), classe a classe, já
sem as variantes. O que a régua permite a regra reconhece pela forma, sem comentário no código: o véu sobre a
foto é o gradiente com `absolute inset-0` na mesma string; o vidro fosco passa com `sticky` ou `fixed`; a
sombra passa na barra `sticky` ou `fixed` (o skip-link é `focus:fixed`), no item com `cursor-grabbing` ou na
classe aplicada só enquanto arrasta (`isDragging && '...'`), na superfície `bg-popover` e no `className` de um
popup do registry, em lista fechada (dialog, sheet, drawer, popover, hover card, tooltip, menus, select,
combobox; `CardContent`, `TabsContent` e `Command` não são popup, #1250), e sombra de hover reprova em
qualquer lugar; a largura de
`DialogContent`, `SheetContent`, `DrawerContent` e `PopoverContent` não é largura de conteúdo. `eslint-disable`
descrito fica para o caso que nenhuma dessas formas cobre.

- **Ícone**: peso `regular`; `fill` só na marca e no estado ativo; `bold` só em glifo até 16 px; `duotone`,
  `light` e `thin` não se usam.
- **`sonner` só nas casas do aviso**: `ui/sonner.tsx`, o toaster do tema, `lib/mutation-feedback.ts` e
  `lib/form-errors.ts`, e as peças do kit cujo aviso não é o fim de uma mutation (`lib/clipboard.ts`,
  `use-mutation-form`, `image-field`, `multi-file-upload`, `export-csv-button`, `bulk-archive`): lista fechada
  em `SONNER_HOUSES` do lint; tela nunca entra nela. Fora das casas, `slop/sonner` reprova `toast.success`,
  `toast.error`, `toast()` e o `Toaster`. `toast.warning`, `toast.info` e `toast.loading` ainda não têm casa
  no kit e passam até terem (#1197, aceita pelo dono).
- Arquivo de `routes/` com mais de um `Button` sem `variant` fora de ramo condicional gera aviso
  (`pattern:check`): duas ações primárias na mesma tela.

### 6.1 Compound component, nunca componente de muitas props

Componente com mais de uma área de conteúdo é **compound**: uma raiz que guarda o estado em
contexto e partes que se compõem como filhos. Forma do shadcn: cada parte é **named export**
(`Card`, `CardHeader`, `CardTitle`) e toda parte leva `data-slot`
(_doc-lib/shadcn.md#docs/components, #docs/tailwind-v4). O Base UI compõe da mesma forma
(_doc-lib/base-ui.md#react/handbook/composition).

```tsx
// errado: cada variação vira mais uma prop, e o componente decide o layout por if
<UserCard user={user} showAvatar showActions actionsPosition="bottom" title="..." />

// certo: quem usa monta; cada parte é pequena e substituível
<UserCard user={user}>
  <UserCardHeader>
    <UserCardAvatar />
    <UserCardTitle>{m.users_card_title()}</UserCardTitle>
  </UserCardHeader>
  <UserCardActions />
</UserCard>
```

```tsx
// certo: components/common/user-card/user-card-context.ts
type UserCardContextValue = { readonly user: AdministratorUserShowResponse }

export const UserCardContext = createContext<UserCardContextValue | null>(null)

export function useUserCardContext(consumer: string): UserCardContextValue {
  return useRequiredContext(UserCardContext, consumer, 'UserCard')
}

// certo: components/common/user-card/user-card-avatar.tsx
export function UserCardAvatar({ className, ...props }: Readonly<ComponentProps<'img'>>): React.JSX.Element {
  const { user } = useUserCardContext('UserCardAvatar')
  return <img data-slot="user-card-avatar" src={user.avatarUrl} alt={user.name} className={cn('size-8 rounded-full', className)} {...props} />
}

// certo: quem usa importa cada parte do arquivo dela, sem index.ts
import { UserCard } from '#/components/common/user-card/user-card'
import { UserCardAvatar } from '#/components/common/user-card/user-card-avatar'
```

Regras:

- **Named export por parte**, prefixado pela raiz, importado do arquivo da parte. Nunca
  objeto `{ Root, Header }` com acesso por ponto (`DECISIONS.md` #88).
- **Pasta própria** (`DECISIONS.md` #89): `<nome>.tsx` (raiz), `<nome>-context.ts`,
  `<nome>-<parte>.tsx` por parte grande, `<nome>.test.tsx`. Parte de poucas linhas pode
  morar no arquivo da raiz. Compound **route-local** (`-components/<peça>/`) segue a mesma forma.
- **Sem barrel file.** Nenhum `index.ts` que só reexporta, nem por peça nem agregador
  (`components/common/index.ts`, `hooks/index.ts`, `lib/index.ts`): a doc do Vite manda evitar barrel
  porque ele obriga a carregar e transformar todo arquivo reexportado
  (_doc-lib/vitejs.md#performance, `DECISIONS.md` #319). A única exceção é o ponto de entrada do
  pacote `shared/` (`architecture.md` §9), que é o contrato do pacote. O kit não tem barrel em
  pasta nenhuma e importa pelo caminho do arquivo (`#/components/common/page-shell/page-shell`, como o
  `form-shell-content.tsx`): **o projeto não cria `index.ts` em pasta do kit**, nem para encurtar o
  import da própria tela. O que o projeto importa de uma peça é o arquivo da peça, e o `index.ts` que
  ele criasse seria reexport sem dono, que o sync não conhece e o próximo upgrade do kit quebra.
  A pasta de rota (`routes/<rota>/index.tsx`) não é barrel: é a rota do TanStack Router
  (`DECISIONS.md` #821).
- **Toda parte leva `data-slot="<nome>-<parte>"`.** Layout que muda conforme a parte existe lê
  `has-data-[slot=<nome>-<parte>]:` no pai, nunca prop booleana. Slot nunca é detectado por
  `child.type`, `React.Children.map` ou `cloneElement`
  (_doc-lib/react-hook-form.md#advanced-usage#SmartFormComponent).
- **Estado no contexto da raiz**, lido por `use()` através do hook com o nome de quem chama, que
  lança apontando a parte fora do lugar. O `use` + `throw` é um só, `useRequiredContext(context,
  consumer, root)` de `hooks/use-required-context.ts`: o hook do contexto só o chama, nunca reescreve
  a guarda (`DECISIONS.md` #905). Contexto com mais de uma fonte possível tem a forma
  `{ state, actions, meta }`, e o provider é o único que sabe de onde o estado vem: trocar
  `useState` por mutation não toca a parte *(opinião da casa)*.
- Contexto partido por preocupação; valor de alta frequência (posição, digitação) não vai em
  contexto lido por muitos. Contexto não carrega genérico: a instância de `useTable<TData>` segue
  por prop, nunca `Context` com `as`.
- Prop booleana de mostrar/esconder (`showX`) é compound faltando: a parte existe ou não no JSX.
  Modo distinto vira componente-variante explícito (`PostFormCreate`, `PostFormEdit`), nunca
  `<PostForm isEditing />`.
- Elemento renderizado se troca pela prop `render` do Base UI, nunca `asChild` nem prop `as`
  (_doc-lib/base-ui.md#react/handbook/composition).
- `children` no lugar de `renderX`. Render prop só quando o pai entrega dado ao filho (linha
  virtualizada, `table.Subscribe`), e nunca se chama `render`.
- Prop continua certa para **dado** (`user`, `value`, `onChange`) e para variante de estilo do
  próprio componente (`variant`, `size` via `cva`). Estrutura é JSX, não prop.

**Nem toda estrutura de partes ganha `Context`** (`DECISIONS.md` #48): quando as partes não
compartilham estado, compound sem `createContext` já resolve, e contexto a mais é cerimônia sem
leitor.

Skills: `compound-pattern`, `react-composition-patterns` (vale a régua onde elas divergem:
`X.Part`, `as`, `useContext`).

### 6.2 Sobreposições: Dialog, AlertDialog, Sheet

A forma única está nas skills `dialog-pattern` e `sheet-pattern`; o resumo que vale aqui:

- **Uncontrolled e trigger-forward**: o componente recebe as props do `Trigger`
  (`Merge<Omit<ComponentProps<typeof DialogTrigger>, ...>, {...}>`) e espalha `{ ref, ...rest }`
  nele; sem `open`/`onOpenChange`/`useState` de abertura. Header sempre com Title e Description
  (`sr-only` quando esconder); "Cancelar" é `DialogClose render={<Button variant="outline" />}`.
- **Abrir sem clique do usuário** (atalho, alvo vindo de linha ou menu, efeito) usa
  `Dialog.createHandle()` e `open()`/`openWithPayload()`; nunca `useEffect` que clica um `ref`,
  nunca botão escondido. O `ref.click()` programático falha em silêncio no Base UI.
  `ref.current?.click()` dentro do `onClick` de um clique real continua válido.
  _doc-lib/base-ui.md#react/components/dialog.
- Dialog aberto de menu é irmão do `DropdownMenu`, fora do `DropdownMenuContent`; um handle por
  Dialog, não por lugar que abre.
- Dialog de formulário foca o primeiro campo (`initialFocus`); conteúdo montado só aberto (§4).
- **Dialog de formulário curto é o `FormDialog` do kit** (`components/common/form-dialog/`, `DECISIONS.md`
  #992): o componente é o gatilho (`render={<Button>…</Button>}`) ou abre por `handle`; o corpo é um
  componente próprio com o `<form>` (`useMutationForm`), montado só aberto; termina em
  `FormDialogFooter` (Cancelar + `SubmitButton` `type="submit"`), e o `onSuccess` fecha com
  `useFormDialog('…').close()` (o `actionsRef` do Root, nunca clique em botão escondido).
- **Diálogo aberto por item de menu devolve o foco ao botão do menu**: `useMenuDialog(createHandle)`
  (`hooks/use-menu-dialog.ts`) dá `handle`, `open` (o `onClick` do item) e `finalFocus` (do Popup); o
  `RowActions` faz o mesmo pelo próprio ref (`DECISIONS.md` #990).
- **Tab preso no modal também em rajada**: o `ui/dialog`, `ui/sheet` e `ui/alert-dialog` levam
  `onKeyDownCapture={PopupKeys.trapTab}` (`lib/popup-keys.ts`) pelo `ui-patches.json`. A guarda do
  Base UI devolve o foco um quadro depois, e um Tab em rajada passava para a página atrás do modal
  (`DECISIONS.md` #991). Campo nascido de ação do usuário fora do diálogo (modo de edição, linha nova)
  ganha foco por `useFocusOnMount()` (callback ref), nunca `autoFocus` (§10.2).
- **Dialog longo rola por dentro, com título e ações fixos** (`DECISIONS.md` #851). `DialogContent` e
  `AlertDialogContent` levam `max-h-[calc(100dvh-2rem)] overflow-y-auto` (o *inner scroll* da página
  do `Dialog`: o popup cabe na tela e o conteúdo rola dentro dele, https://base-ui.com/react/components/dialog.md),
  `DialogHeader` e `DialogFooter` ficam `sticky` e o rodapé é opaco. É patch do `ui-patches.json`, não
  retoque à mão (§6, "Patch exigido é cobrado"). Sem isso, sete linhas de horário passavam de 1500 px no
  celular e o Salvar ficava fora do alcance do toque.
- Sheet de filtro não guarda o filtro aplicado: desenha os controles; o aplicado mora nos search
  params e a edição pendente no rascunho do `ListShell` (§2.1, "Filtros da listagem"). Link de menu
  mobile vai em `<SheetClose nativeButton={false} render={<Link ... />} />`: `SheetClose` é
  `DialogClose`, que renderiza `<button>`; sem `nativeButton={false}` o Base UI acusa o elemento que
  não é botão no console e o teclado (Enter e Espaço) não fecha (`NativeButtonProps` em
  `@base-ui/react/dialog/close`, tipo instalado; _doc-lib/base-ui.md#react/components/dialog).
  Pelo mesmo motivo link com cara de botão é `Link` com `buttonVariants`, não `Button render={<Link />}`. O `pattern:check` reprova `Button render={<Link />}` (regra `link-as-button`, `DECISIONS.md` #440); `SheetClose nativeButton={false}` e `SidebarMenuButton` seguem permitidos, e o `Link` da seta de voltar, do descartar e do criar do kit já é `Link` com `buttonVariants`.
- Modal não é a primeira opção: só para tarefa que precisa interromper ou proteger o foco; o resto
  é inline, Sheet ou página *(opinião da casa)*.
- Ação destrutiva: `ConfirmDialog` do kit (AlertDialog) e as regras de §10.6.
  _doc-lib/base-ui.md#react/components/alert-dialog.
- Texto de toda sobreposição sai de `m.*()`.
- **`RowActions` (`components/common/row-actions/`) tem uma peça genérica e duas de exclusão** *(opinião
  da casa, `DECISIONS.md` #501)*. Ação de domínio com confirmação ("Reenviar convite") usa
  `RowActionsAction` (o item, `handle.open(null)`) com `RowActionsActionDialog` (o alerta: título,
  descrição, rótulo de confirmar, `destructive` e `onAction`; promessa segura o botão e fecha no sucesso,
  falha deixa aberto), irmão do menu como em `RowActionsConfirm`. `RowActionsArchive`, `Unarchive` e
  `Delete` são `RowActionsAction` com ícone e rótulo fixos; `RowActionsDelete` continua só para o
  arquivado (`*_NOT_ARCHIVED`). Exclusão direta, sem arquivar (contato pela LGPD): `RowActionsRemove` +
  `RowActionsRemoveDialog`, com texto próprio (`kit_row_remove_*`), sem supor arquivamento. Tela não
  reescreve item nem alerta de linha: escolhe a peça. Doc: _doc-lib/base-ui.md#react/components/alert-dialog.

### 6.3 Componentes e hooks

- Componente nunca é declarado dentro de outro componente, de hook ou de `useMemo`: tipo novo a
  cada render desmonta a subárvore e perde estado.
- React 19: `ref` é prop (sem `forwardRef`); contexto se lê com `use()`.
  _doc-lib/shadcn.md#docs/react-19.
- Lógica reutilizável sobe para hook; HOC e componente-container não entram em código novo. A tela
  recebe dado por hook (`useTeamPermission`) ou por `getRouteApi()`, não por wrapper que só busca
  (`solid.md` §4).
- Hook que devolve coisas com dependências independentes se parte em dois (quem lê `isMobile` não
  re-renderiza por `width`).
- Props `Readonly<...>` e retorno `React.JSX.Element` explícito em componente de `common/` e de
  `-components/`; hook e função exportada com retorno anotado (`typescript.md` §7)
  *(opinião da casa)*.
- Elemento clicável que não é `<button>`: §10.2.

### 6.4 Referência visual e componente de terceiro *(opinião da casa sobre a doc, `DECISIONS.md` #789)*

Duas coisas diferentes, com regra diferente.

**Referência (só olhar)**: Godly (`godly.website`) e Awwwards (`awwwards.com`) para direção e nível
de acabamento; Motionsites (`motionsites.com`) para landing animada; Anti UI Slop (`uizze.com`), de consulta contra
UI genérica (site, sem skill nem repositório; não conferido nesta sessão, fora do acesso). Entram **antes** do layout, na
direção visual (`design-taste-frontend`, `design-dna`), e o que se escolheu vai para
`docs/DESIGN.md` §12 com o porquê. O prompt pronto do Motionsites é ponto de partida para a
conversa, não especificação: o resultado passa pelos tokens do projeto e por esta régua. Marca,
logo, texto e imagem do site de referência nunca entram.

**Componente (copia e cola)**: 21st.dev, React Bits (`reactbits.dev`), Magic UI (`magicui.design`),
Aceternity UI (`ui.aceternity.com`), Animate UI (`animate-ui.com`), Motion Primitives
(`motion-primitives.com`), Cult UI (`cult-ui.com`) e Kibo UI (`kibo-ui.com`) entregam código que vira
arquivo do projeto, com as mesmas restrições (`DECISIONS.md` #789). O 21st.dev é registry
comunitário instalável por `shadcn add <url>`, e registry
comunitário "não passa por nenhuma curadoria do shadcn" (_doc-lib/shadcn.md#docs/directory): é
código de terceiro e se revisa **antes** de instalar. Ao trazer:

- **Só vitrine e efeito de marketing** (hero, fundo, texto animado, seção de landing). Formulário,
  tabela, Dialog, menu e qualquer primitivo interativo vêm do shadcn sobre Base UI (§6, §6.2), nunca
  de bloco copiado, porque teclado, foco e `role` já estão resolvidos lá.
- **Primitivo de Radix no código copiado** é trocado pelo equivalente do Base UI ou o bloco não
  entra (`SKILLS-MAP.md`, "Quando a skill contradiz a casa").
- **Dependência nova** que o bloco puxa (GSAP, Three.js, OGL) só entra com
  `_doc-lib/<lib>.md` e linha em `docs/DECISIONS.md` (`AGENTS.md`, "Autoridade"). Sem isso, a versão em CSS
  do bloco (o React Bits oferece variante CSS e Tailwind) ou nada. Motion já tem entrada
  (`_doc-lib/motion.md`): `motion/react` com `LazyMotion` + `m`, e Motion+ só com decisão do projeto.
- **Licença conferida** e anotada no topo do arquivo: React Bits e Animate UI são MIT com Commons
  Clause, 21st.dev varia por autor, Aceternity UI tem licença própria (só a camada gratuita; Pro é
  pago e fora). Sem licença declarada ou conferida por arquivo, o bloco não entra (o
  Motion Primitives está nesse caso em 2026-11-19).
- **O arquivo passa pela régua inteira**: TypeScript sem `any`/`as`/`!`, sem ternário, cores e
  raios só por token (§6, "Tokens e tema"), texto por chave de i18n (`i18n.md`),
  `prefers-reduced-motion` por componente (§10), e o lugar na árvore de `architecture.md`
  (`components/common/` só se duas rotas usam; senão `-components/` da rota).
- **Efeito pesado** (WebGL, canvas, shader) entra com `lazy` e fora do caminho crítico (§9.4, §9.8):
  fundo animado não pode piorar o LCP da página.

Conflito típico de cada registry e como o bloco entra (cada `_doc-lib/<slug>.md` traz a licença e
as páginas oficiais conferidas):

| Registry | Conflito típico | Como entra |
|---|---|---|
| Magic UI (`_doc-lib/magicui.md`) | `motion` direto; `lucide`; dependência extra (`cobe`) | `LazyMotion` + `m`, Phosphor; dependência nova só com `_doc-lib` e decisão |
| Aceternity UI (`_doc-lib/aceternity-ui.md`) | `motion` direto; `three`/`@react-three/fiber` nos 3D; Pro pago | só a camada gratuita; Pro e `three` só com decisão do dono |
| Animate UI (`_doc-lib/animate-ui.md`) | substitui primitivos de `ui/`; família Radix; ícones `lucide` | só componente de vitrine, variante Base UI; nunca reescreve o kit |
| Motion Primitives (`_doc-lib/motion-primitives.md`) | `lucide-react` exigido; Dialog e Accordion à mão; sem `LICENSE` | só efeito (texto, glow); sem licença conferida o bloco não entra |
| Cult UI (`_doc-lib/cult-ui.md`) | `lucide` (`Loader2`); `motion` direto; botões e inputs próprios | só vitrine; spinner e botão do kit |
| Kibo UI (`_doc-lib/kibo-ui.md`) | Radix e `lucide`; blocos funcionais (tabela, dropzone) | quase nada serve: tabela e upload são do kit |

Formulário, painel e qualquer primitivo interativo seguem o shadcn sobre Base UI do kit, de qualquer
registry. A anotação no topo do arquivo copiado leva fonte (URL da página), licença e data.

### 6.5 Uso estrito do kit *(opinião da casa sobre a doc, `DECISIONS.md` #300)*

Toda rota (com as `-components/` dela), todo `components/common/`, todo Sheet e todo Dialog monta
a tela com o componente de `components/ui/`. Elemento interativo cru (`<button>`, `<input>`,
`<select>`, `<textarea>`, `<table>`, `<dialog>`) não entra onde o registry tem o equivalente: o
`Button`, o `Input`, o `Select` e o resto já trazem o foco, o teclado, o estado e o alvo de toque
que o elemento cru deixa para cada tela refazer (§10.2; _doc-lib/shadcn.md#docs/components,
https://ui.shadcn.com/docs/components, aberta). A doc mostra o catálogo, mas não proíbe o elemento
cru; a proibição é da casa.

Só três exceções, e cada uma leva comentário de "por quê" na linha:

- o HTML que sai do Markdown dentro do componente de texto rico (`components/common/rich-text/`,
  estilizado por `prose`), que não é JSX escrito à mão;
- o `<input type="file">` escondido atrás de um `Button`, que abre o seletor de arquivo;
- o elemento que o registry não tem (a tabela de "Componentes do shadcn" do `docs/DESIGN.md` diz
  qual foi procurado).

**Cobrança** (`DECISIONS.md` #806): `no-restricted-syntax` sobre `JSXOpeningElement` em todo
`src/**/*.tsx`, menos `components/ui/`, os testes (`*.test.tsx`) e `lib/highlighter.tsx` (saída do
registry). Antes só `routes/` e `common/` eram cobrados, e `components/<outra pasta>`, `integrations/` e
`lib/` escapavam. A lista fica no `eslint.config.js` do kit (`RAW_ELEMENTS`, `RAW_ROLES`), com o par de
cada item no comentário, e a régua não a repete. Três famílias: o **elemento** que tem par
(`button`, `input`, `select`, `textarea`, `label`, `table` e partes, `dialog`, `form`, `progress`, `hr`,
`details`/`summary`, `fieldset`/`legend`, `kbd`); o **`<a>` que age** (com `onClick` e sem `href`, que é
`Button`); o **`role`** de widget que o registry entrega (`button`, `checkbox`, `radio`, `switch`,
`slider`, `tab*`, `dialog`, `alertdialog`, `menu*`, `tooltip`, `progressbar`, `separator`, `combobox`,
`listbox`, `option`, `alert`), só em tag minúscula: componente que recebe `role` é a via do registry.
Ficam de fora, por não terem par no registry: `menu`, `meter`, `output`, `nav`, `img` (`Picture` do kit),
os elementos de texto e os roles `status`, `list`, `region`, `group`, `presentation`, `navigation`
(região viva ou marco, não widget). `components/ui/` fica fora, porque é lá que o elemento cru mora. A
exceção é `// eslint-disable-next-line no-restricted-syntax -- <motivo>`, e o `require-description` de
`tooling.md` §4.1 já reprova a desativação sem motivo. O bloco repete o seletor de `new` da §4.1 ao
lado deste: quando dois objetos de configuração casam o mesmo arquivo, o de baixo substitui as opções
da regra em vez de somar (_doc-lib/eslint.md#docs/latest/use/configure/configuration-files,
https://eslint.org/docs/latest/use/configure/configuration-files, aberta, "Cascading Configuration
Objects"; seletor de atributo com regex em _doc-lib/eslint.md#docs/latest/extend/selectors,
https://eslint.org/docs/latest/extend/selectors, aberta). `scripts/eslint-raw-interactive.test.ts` prova
onde a regra vale e o que ela acusa.

**O que é permitido, por escrito** (#806):

- **Formulário.** O `<form>` existe em duas peças do kit, `FormShellContent` (tela de cadastro do painel)
  e `PlainForm` (entrada, perfil), cada uma com o `eslint-disable-next-line` e o motivo na linha. O
  registry tem o item `form`, mas ele é vazio (a entrada do índice do registry `base-nova` não tem `files`), então
  não substitui nada. Tela nenhuma escreve `<form>`: usa `FormShell`/`PlainForm` e os `Field*` (§4).
- **DOM de terceiro.** O que a biblioteca de terceiro renderiza por dentro (mapa Leaflet, editor,
  gráfico) fica isento, porque não é JSX nosso; os controles em volta dele (zoom, busca, filtro,
  botão, legenda clicável) são `ui/`.
- **Estrutura semântica sem comportamento.** `<ul>`, `<ol>`, `<li>` e `<nav>` não interativos são
  permitidos, como `div`, `section` e os títulos (§6, lista de estrutura).

### 6.6 Código exibido ao usuário *(`DECISIONS.md` #301)*

Código que o usuário lê (aula, documentação, post de blog) sai do `CodeBlock` do shadcn
(_doc-lib/shadcn.md#code-block, https://ui.shadcn.com/docs/components/base/code-block, aberta):

- **Cabeçalho** com `CodeBlockTitle` dizendo a linguagem ou o nome do arquivo.
- **Copiar** pelo `CodeBlockCopyButton`, com o `value` do código inteiro.
- **Número de linha** (`lineNumbers` no `CodeBlockContent`) em código, que a doc não copia junto
  com a seleção; **comando e saída de terminal** sem número, com título de terminal e a linguagem
  `"ansi"` quando a saída tem cor.
- **Realce sem pesar no cliente.** A doc tem dois caminhos: `highlightCode`, assíncrono, para o
  servidor, que deixa o Shiki fora do bundle; e o hook `useHighlightedCode`, que carrega cada
  linguagem no primeiro uso. A doc mostra o `highlightCode` dentro de Server Component, e RSC não
  entra na casa (§9.2). No TanStack Start o equivalente é uma `createServerFn` chamada pelo
  `loader` que devolve os tokens (texto e estilo de cada pedaço, que atravessam a rede) e não nó
  React, que não atravessa; o cliente monta o `CodeBlockLine` com eles
  (_doc-lib/tanstack-start.md#guide/server-functions, #guide/rendering-markdown). Essa adaptação é
  opinião da casa: a doc não cobre o Start. Onde o código só existe no cliente (editor, streaming), vale o hook, e a lista
  `languages` de `lib/highlighter.tsx` fica só com as linguagens que o projeto exibe.
- **Um highlighter só**: o `lib/highlighter.tsx` que o registry instala junto do `code-block`, sobre
  Shiki (`tooling.md` §0.1). Texto rico com bloco de código usa o mesmo, nunca um segundo
  realçador.
- **Ícone** da biblioteca do `components.json` (`iconLibrary`, `tooling.md` §0.1). Arquivo do
  registry que chega com ícone de outra biblioteca é trocado, com a linha marcada `// casa:` (§6).
- **Rótulos pelo i18n**: "Copiar", "Copiado", título de terminal e o `aria-label` de cada ação
  saem de `m.*()` (`i18n.md`).
- **Código inline sem crase na tela** (`DECISIONS.md` #427). O `@tailwindcss/typography` põe uma
  crase em `::before` e outra em `::after` de todo `code` fora de `pre`, e o leitor via `` `tsx` ``
  como se a crase fizesse parte do comando. Em `styles.css`, `.prose :where(code):not(:where(pre
  code))::before, ::after { content: none }`, e o fundo do `code` (token `--muted`) marca o trecho
  (_doc-lib/tailwindcss.md#typography-plugin, https://github.com/tailwindlabs/tailwindcss-typography,
  "Undoing typography styles").
- **Texto curto de conteúdo fora do texto rico** (pergunta e alternativa de quiz, rótulo vindo de
  frontmatter) passa por um `InlineCode` de `components/common/`: só o trecho entre crases vira
  `<code>`, o resto continua texto, crase sem par fica como está, e nada vira HTML. Nunca
  `dangerouslySetInnerHTML` nem um segundo parser de markdown para isso *(opinião da casa)*.

### 6.7 Lista de passos com status: `Trace` *(`DECISIONS.md` #302)*

Lista de passos em que cada item tem estado usa o `Trace` (_doc-lib/shadcn.md#trace,
https://ui.shadcn.com/docs/components/base/trace, aberta): o resultado por item de um quiz ou de um
formulário, um progresso em sequência (aulas de um curso, etapas de um protocolo), uma linha do
tempo. Uma linha é `TraceLine` com `TraceIcon` e `TraceTitle`; o detalhe abre por
`TraceCollapsible`. O `status` só tem `running`, `error` e `pending`: o passo concluído é a linha sem
`status`, e o ícone diz o resto.

- **Só onde não perde informação nem piora no celular.** O `TraceTitle` é uma linha que trunca: item
  com enunciado longo, mais de um valor por linha ou comparação entre colunas continua em tabela,
  lista ou card *(opinião da casa)*.
- **O estado vai no título**, porque cor e movimento não chegam a todo mundo: "Questão 3: errada",
  não só o ícone vermelho. O `TraceIcon` sai do leitor de tela, então o título é o nome acessível
  (doc, "Accessibility"). Título e descrição saem de `m.*()`.
- Os usos de IA do `Trace` (raciocínio, chamada de ferramenta, fontes) e os componentes de conversa
  do registry (`bubble`, `message`, `message-scroller`) ficam como "não se aplica" na tabela do
  `docs/DESIGN.md` até o projeto ter chat.

---

## 7. Nomenclatura

| Tipo | Forma | Exemplo |
|---|---|---|
| Componente | PascalCase, arquivo kebab | `TeamTable` em `team-table.tsx` |
| Props de componente | `<Componente>Props`, `Readonly` | `TeamTableProps` |
| Hook | `use-kebab-case.ts`, export `useCamelCase` | `use-team-permission.ts` |
| Hook de uma rota só | `-use-<nome>.ts` ao lado da rota | `teams/-use-team-filters.ts` |
| Rota config / stub | `index.tsx` / `index.lazy.tsx` | `teams/index.lazy.tsx` |
| Search da rota | `-search.ts` | `teams/-search.ts` |
| Peças do recurso | molde de §1.2 | `teams/-components/row-actions.tsx` |
| Parte de compound | `<nome>-<parte>.tsx`, export `<Nome><Parte>` | `user-card-avatar.tsx` → `UserCardAvatar` |
| Chaves | `queryKeys.<módulo>.<recurso>.<forma>` | `queryKeys.administrator.posts.detail(id)` |
| `queryOptions` | plural para lista, singular para detalhe | `postsQueryOptions(search)`, `postQueryOptions(id)` |
| Hook de mutation | `use<Recurso><Ação>Mutation` | `usePostArchiveMutation` |
| Query de combobox por entidade | `<entidade>sInfiniteQueryOptions(search)` e `<entidade>QueryOptions(id)` em `queries/<módulo>.ts`, ligadas num `AsyncComboboxQuery` (§2.1) | `teamsInfiniteQueryOptions`, `teamQueryOptions` |
| Módulo de `lib/` | `<tema>.ts`, nome do domínio | `lib/list-search.ts`, `lib/page-head.ts` |
| Teste Vitest | `<x>.test.ts(x)` ao lado | `lib/bulk.test.ts` |
| Teste E2E | `e2e/<fluxo>.spec.ts` | `e2e/post-publish.spec.ts` |
| `data-testid` | kebab, só onde um E2E lê (§11) | `data-testid="posts-row-actions"` |
| Tipo | PascalCase, sem prefixo | `AdministratorPostShowResponse`, `PostStatus` |
| Enum | trinca objeto/tipo/array de `@<projeto>/shared` (`typescript.md` §4) | `POST_STATUS`, `PostStatus`, `POST_STATUSES` |
| Chave de mensagem | `snake_case` prefixada pela área (`i18n.md` §2) | `posts_empty_title` |

Prefixo em nome de tipo e de enum: `typescript.md` §4. Arquivo "utilitário" genérico (`utils.ts`,
`helpers.ts`, `handle-*.ts`) não existe: função tem casa (`typescript.md` §6).

Regras de código (sem ternário, sem `any`, sem `as` exceto `as const`, sem `!`, `type` nunca
`interface`, `Merge` no lugar de `&`, lookup object, sem verificação de tipo dentro da função) são
as de `typescript.md`; este documento não as repete.

---

## 8. Kit comum *(opinião da casa)*

Todo frontend da casa tem estas peças, com o mesmo nome e a mesma API, e elas são o mesmo arquivo em
todo projeto: vêm de `_templates/code/` pelo sync e não se editam no projeto (`DECISIONS.md` #343;
a API composta de cada peça está em `_standards/_map/canon-2026-11/SINTESE/KIT.md` §2). Peça nova do
kit nasce compound (§6.1), entra no upstream e é citada no `docs/DESIGN.md` §7 (Componentes) do projeto.
A lista é fechada:

| Onde | Peça | Para quê |
|---|---|---|
| `components/common/page-shell/` | casca de tela: título, ações, corpo, breadcrumb, `DetailSkeleton` e `DetailRowsSkeleton` | toda tela do painel |
| `components/common/list-shell/` | as **partes de filtro** da listagem (`ListShellFilters`, `useFilterDraft`: rascunho + aplicar/limpar), montadas dentro do `TableToolbar`; a casca única da listagem do painel é a `Table` | toda lista do painel (§2.1, "Filtros da listagem") |
| `components/common/form-shell/` | casca de formulário: título, corpo, ações; `FormShellContent` é `<form method="post">` com `HydratedFieldset` | submit travado por upload em voo (§4) |
| `components/common/submit-button/` | botão de envio com estado de envio | sem duplo envio (§10.1) |
| `components/common/form-root-error/` | `FormRootError`: o erro do formulário que não é de campo (`errors.root`), com rolagem até a vista; o `FormShellContent` o monta sozinho | erro de servidor visível em todo formulário (§4) |
| `components/common/table/` | data table: `useTable({ rows, columns, getRowId, persistKey, actions, selectable })`, busca (`TableSearch`), paginação, colunas visíveis, ordenar no celular (`TableMobileSort`), redimensionar, esqueleto, virtualização, grade por teclado e colunas ao quadro opcionais (§2.1 "Tabela pesada", §9.9); o quadro que rola é `role="region"` com `tabIndex={0}`, `focus-ring` e nome (`label`, senão `kit_table_region`), §10.2 | toda listagem; layout persistido validado pelo schema de `shared/` |
| `components/common/filters/` | seções de filtro (toggle, segmentado, chips, data, multisseleção, `FilterAsyncCombobox` por busca de entidade) e o `FiltersSheet` | filtro de lista igual em toda tela |
| `components/common/row-actions/` | menu de ações por linha; o alerta aberto por um item devolve o foco ao botão do menu (`row-actions-context.ts`); `DetailArchiveActions{archived}` com `DetailArchiveEdit`/`Archive`/`Unarchive`/`Delete`, o par do menu no cabeçalho do detalhe (#1005) | ação de linha e de detalhe igual em toda tela |
| `components/common/copy-id-menu-item/` | `CopyIdMenuItem{id}`: "Copiar ID" no menu da linha, com toast de feito e de falha da área de transferência | id que não aparece em coluna (#861) |
| `components/common/list-page/` | listagem pública (vitrine): `ListPageHero` > `ListPageHeroTitle` (o `h1`), `ListPageHeroSubtitle`, `ListPageSearch{value, onSearch}` (a semântica do `useSearchDraft`, sem `<form>`); `ListPageSection` > `ListPageList`\|`ListPageGrid` > `ListPageItem`; `ListPageEmpty{search?}` (vazio da busca × vazio real). Cor só por token do tema | lista pública sem tabela; a do painel é o `ListShell` (#861) |
| `components/common/bulk-archive/` | arquivar, restaurar, remover em massa | detalhe e lista não reescrevem o ciclo |
| `components/common/confirm-dialog/` | confirmação de ação destrutiva (AlertDialog), com `confirm-dialog-handle.ts`; aviso e desafio como partes (`ConfirmDialogWarning`, `ConfirmDialogChallenge`) | §10.6, §2.4 |
| `components/common/disabled-reason/` | motivo do botão desabilitado, ligado ao próprio botão por `aria-describedby` | §2.4 |
| `components/common/empty-state/` | estado vazio por motivo, sobre `ui/empty` | §10.1; _doc-lib/shadcn.md#empty |
| `components/common/data-state/` | `DataState` e `DataStateSkeleton`: carregando, erro com refetch e vazio de lista sem paginação ou de cartões | §10.1 |
| `components/common/offline-notice/` | `OfflineNotice`: aviso global de sem conexão, montado pelo `PanelShell` e pelo `AuthShell` | §10.1 |
| `components/common/live-status/` | `LiveStatus`: região viva polida para tela em tempo real | §10.1 |
| `components/common/timer/` | `Timer`: relógio com `role="timer"` | §10.1 |
| `components/common/rail/` | trilho de rolagem lateral: lista com nome (`label`, por `m.*()`), `tabIndex={0}` e anel de foco do tema; `list` `ordered`/`unordered`; o utilitário `rail` mora no `styles.css` | §10.2, §10.4; _doc-lib/tailwindcss.md#adding-custom-styles |
| `components/common/route-status/` | `NotFoundPage`, `RouteError`, `RoutePending` (fallback raiz), `AccessDenied`, `QueryBoundary` | §5 |
| `components/common/card-skeleton/` | `MetricCardSkeleton`, `ChartSkeleton`, `ActivitySkeleton`: esqueleto do painel de métricas | §5 |
| `components/common/option-combobox/` | combobox de opções (+ `toOptions`) | combobox de lista fechada |
| `components/common/async-combobox/` | busca assíncrona com autocompletar, compound: `AsyncCombobox` (raiz, recebe a `source` de `useAsyncComboboxSource`), `AsyncComboboxInput` (um valor) ou `AsyncComboboxChips` (vários), `AsyncComboboxList` (+ `AsyncComboboxItem`, `AsyncComboboxLoadMore`, `AsyncComboboxPending`); I/O por prop (`AsyncComboboxQuery`) | todo campo e filtro que busca entidade no servidor (§2.1) |
| `components/common/date-picker/` | `DatePicker` (um dia) e `DateRangePicker` (período): digitar com a máscara do idioma, escolher no calendário (seta para baixo abre) e limpar no "x"; valor no formato da API (`YYYY-MM-DD`, Luxon), texto incompleto volta ao último dia válido no blur (#897) | campo de data, filtro e relatório por período |
| `components/common/field/` | campos do `AppField`: texto, área de texto, senha, número, seleção, combobox, `FieldAsyncCombobox`, data, switch, checkbox, `FieldTermsAcceptance` (aceite dos termos), imagem, arquivos, texto rico, máscara (`FieldMask`) e slug (`FieldSlug`, que acompanha o nome por `follow` até a pessoa digitar nele; prévia por `SlugDraft` de `lib/slug-draft.ts`, `DECISIONS.md` #901) | §4 |
| `components/common/hydrated-fieldset/` | trava os campos até a hidratação | formulário antes do JavaScript (§4) |
| `components/common/input-password/` | senha com mostrar/ocultar | formulário de sessão |
| `components/common/description-list/` | leitura rótulo/valor: `DescriptionList` (`<dl>`, `layout` `stacked`\|`rows`, `labelWidth` por `cva`) > `DescriptionItem` > `DescriptionTerm` + `DescriptionDetails`; o `DetailRowsSkeleton` desenha a própria lista; `DescriptionCard{icon, title, description, action}` é o card da seção, título `h2` (#897) | tela de detalhe só de leitura |
| `components/common/stat-card/` | número do painel: `StatCard` > `StatCardLabel`, `StatCardContent` > `StatCardValue`, `StatCardDelta{value, goodWhen?}` (variação por dado: seta, sinal e palavra, a cor só diz se é bom); carregando é o `MetricCardSkeleton`, de mesma forma | painel de métricas (§10.8: sem caixa de ícone) |
| `components/common/switch-card/` | configuração ligada ou desligada como cartão de escolha do `Field`: `SwitchCard` (o cartão é o `<label>` do switch) > `SwitchCardTitle`, `SwitchCardDescription` | configuração aplicada pela própria tela; campo de formulário é `FieldSwitch` |
| `components/common/truncated-text/` | `TruncatedText{value, lines}`: corta por `line-clamp` (CSS); só o texto de fato cortado (`hooks/use-is-overflowing.ts`) ganha botão que mostra o inteiro no tooltip e o expande ao pressionar | célula e linha de texto longo |
| `components/common/global-search/` | bloco opcional `global-search` (`--com=global-search`, `DECISIONS.md` #1145): busca global `Ctrl`/`⌘` `K`, compound: `GlobalSearch` (atalho e handle) > `GlobalSearchTrigger`, `GlobalSearchPanel` (`Dialog` de `md` para cima, `Sheet` em tela cheia abaixo) > `GlobalSearchInput`, `GlobalSearchList` > `GlobalSearchSource{query, toResult}` (query do projeto, `keepPreviousData`) ou `GlobalSearchGroup` + `GlobalSearchItem` (lista que o projeto já tem, com `useGlobalSearchTerm`); o kit não traz fonte | cabeçalho do painel (`PanelShellHeader`) |
| `components/common/export-csv-button/` | `ExportCsvButton{source, filename}`: as linhas vêm por prop, o código do CSV (`lib/csv-export.ts`) entra por `import()` no primeiro clique, um envio por vez, aviso por toast | exportar a lista |
| `components/common/picture/` | imagem com dimensão, `alt` e carregamento por posição; sem `src` ou com o arquivo que falha, o `fallback` (padrão: bloco `bg-muted` na mesma proporção, com o `alt` como nome; `null` não desenha nada), nunca o ícone de imagem quebrada | §9.6 (#936) |
| `components/common/rating-stars/` | nota de 1 a 5: `RatingStars{value}` (leitura, uma imagem com o número como nome, `kit_rating_value`) e `RatingStarsInput{value, onValueChange}` (escolha, `RadioGroup` de `ui/` com um rádio por estrela, setas entre os valores); acende por arredondamento, nunca meia estrela, em `warning`; a escolha prevê a nota sob o ponteiro; o número na tela é `formatRating` | avaliação (#937) |
| `components/common/legal-page/` | texto legal (privacidade, termos), compound: `LegalPage` (o `article`) > `LegalPageTitle` (o `h1`), `LegalPageUpdatedAt{date}` (`<time>`), `LegalPageToc{items}` (sumário de âncoras), `LegalPageSection{id, title}` (o `h2` e o texto em `prose`, `<p>`/`<ul>` das mensagens do projeto ou `RichText`); sem consulta à API | privacidade e termos (#938) |
| `components/common/maiyu-credit/` | crédito do rodapé: logo da Maiyu (`src/assets/maiyu.png`) + "Desenvolvido por Maiyu", com `Maiyu` em link para `https://maiyu.com.br` | abaixo |
| `components/common/lightbox/` | foto do álbum aberta em tamanho grande, sobre o `Dialog` de `ui/`: `Lightbox{images}` (cada imagem com `src`, `alt`, `width`, `height`), `LightboxTrigger{index}` (a miniatura, aceita `render`) e `LightboxContent{title}`; `←`/`→`/`Home`/`End` passam as fotos, o título do diálogo é "álbum: foto N de T", a troca vai a uma região `status`, e com uma foto só não há setas (`DECISIONS.md` #1217) | galeria de álbum, fotos de um registro; nunca um modal de foto escrito na rota |
| `components/common/message-markup/` | mensagem com marcação: `MessageMarkup{parts: m.x.parts(), tags}`, um renderizador por nome de tag (`{ children, options }`), tags aninhadas; sem renderizador a tag que envolve mostra o texto (`DECISIONS.md` #1213) | frase com link ou ênfase no meio, sem partir em três chaves (`i18n.md` §2) |
| `components/common/contact-link/` | contato que abre o app do aparelho: `ContactLink{kind: 'email'\|'phone', value, children?, variant?, size?}`, `<a href>` com `buttonVariants` (link continua link, #440); o `tel:` sem máscara vem de `lib/contact-href.ts` (`ContactHref`) | e-mail e telefone da loja, do suporte, do rodapé |
| `components/common/brand-mark/` | a marca: disco `bg-brand` (`--primary` sem `--brand`) com o símbolo Phosphor `fill` e o nome ao lado (`BrandMark` > `BrandMarkSymbol`, `BrandMarkName`); símbolo de `lib/brand.ts`, nome de `brand_name` | `size`: `sm`\|`md`\|`lg`; `label` no símbolo sozinho |
| `components/common/panel-shell/` *(bloco `painel`)* | casca do painel autenticado, compound: `PanelShell` (provedor, link de pular, contexto de conta e menu), `PanelShellSidebar` (marca, grupos filtrados pela conta, contador por item e slot `footer`), `PanelShellSidebarSignOut` (ação de saída no rodapé), `PanelShellInset`, `PanelShellHeader` (trilha, idioma, tema), `PanelShellAccountMenu` (o `AccountMenu` com o `TenantSwitcher`), `PanelShellContent` (área rolável, limite de erro e slot `footer` com `MaiyuCredit` por padrão) | `_private/layout.tsx` (§1.1); só depende da API pública do `ui/sidebar` do shadcn (`shadcn` de `kit.deps.json`) |
| `components/common/account-menu/` *(bloco `painel`)* | o menu de conta do painel e da área do cliente: `AccountMenu` (quem é, perfil, `children` do chamador, sair) e `AccountMenuSignOutConfirm` (a confirmação antes de sair) | `PanelShellAccountMenu`, `ConsumerShellHeader` |
| `components/common/site-shell/` *(bloco `site`)* | casca do site público (§1.1, #1216): `SiteShell{menu}` (link de pular, contexto do menu), `SiteShellHeader` (marca que leva ao início, navegação do `lg` para cima com `aria-current`, ações por `children`, por padrão idioma e tema), `SiteShellMenu` (os mesmos destinos num `Sheet` abaixo de `lg`), `SiteShellContent` (`<main>` com `OfflineNotice` e `QueryBoundary`, sem largura própria) e `SiteShellFooter` (`children` do projeto + crédito); o item é o `SiteMenuItem` de `lib/site-menu.ts` | `routes/_public/layout.tsx` |
| `components/common/consumer-shell/` *(bloco `painel`)* | casca da área do cliente, sem sidebar (§3.4, #839): `ConsumerShell` (link de pular, `OfflineNotice`, `<main>` em coluna legível dentro de `QueryBoundary`, rodapé com `footer` e `MaiyuCredit`) e `ConsumerShellHeader` (marca, navegação, idioma, tema, `AccountMenu`); a navegação é o `CONSUMER_MENU` do projeto (`lib/consumer.ts`), filtrado por `ConsumerMenu.visible`, e a escolha da casca é a `ShellChoice` (`lib/shell-choice.ts`) | `_private/layout.tsx` (§1.1), por `staticData.shell` da rota |
| `components/common/auth-shell/` *(bloco `painel`)* | casca das telas de sessão: `AuthShell` (`<header>` com a marca, `<main>` com o cartão, `<footer>` com o crédito), `AuthShellHeader`, `AuthShellTitle` (o `h1`), `AuthShellDescription`, `AuthShellContent`; o cartão ancora no topo, com a mesma folga em toda tela de sessão (#838). `AuthShellAside` é a coluna da marca do `lg` para cima, que o projeto escreve em `routes/_authentication/-auth-aside.tsx` e o layout passa como `aside`: sem ela (o esqueleto devolve `null`) a casca é a de sempre, com ela a tela parte em duas colunas (5 de 12 para a marca) e a marca do `<header>` sai, pela presença do `<aside>` (`:has()`), não por prop (#906) | `_authentication/` (entrada do kit; cadastro e recuperação do projeto) |
| `components/common/sign-in-form/` *(bloco `painel`)* | formulário de entrada: e-mail ou celular e senha, validator do `shared/`, mensagem do kit para `401 INVALID_CREDENTIALS`, e `FormRootError` para 429 (com o tempo de espera), 403, 5xx e rede; depois de entrar só invalida o router, e a guarda inversa decide o destino | `/sign-in` |
| `components/common/profile-incomplete-notice/` *(bloco `painel`)* | o aviso "complete o seu perfil": o que falta e o link para `/profile`; sem pendência não desenha nada | `PanelShellContent`, por `profilePending` (§3.6) |
| `components/common/account-profile-form/` *(bloco `painel`)* | o perfil da própria conta: foto (ligada pela prop `upload`, com `discard` opcional, como o `FieldImage`; a rota do perfil do kit passa o `upload` do `useMultipartUpload`), nome, celular, senha nova, tudo confirmado com a senha atual (`PUT /account/profile`); a foto vai como `avatarId` só quando mudou, e `null` remove; `AccountProfilePayload` traduz o texto dos campos para o validator do `shared/` | `/profile` |
| `components/common/permission-checklist/` *(bloco `groups`)* | as permissões de um grupo por área: `PermissionChecklist{name, label, areas, value, onChange}` > `PermissionChecklistArea{area}` ("Todas" em três estados, contagem) > `PermissionChecklistItem{permission}` (rótulo e descrição por `PermissionLabels`; `grantable: false` desabilita com o motivo escrito); `PermissionChecklistField` sob `AppField`, com os estados do catálogo (#1227) | formulário de grupo |
| `components/common/user-groups-form/` *(bloco `groups`)* | `UserGroupsForm{userId}`: os grupos de uma conta, lidos do seletor de quem tem `USERS_MANAGE`, com o grupo acima do teto desabilitado e as recusas do `PUT` no formulário (#1228) | detalhe ou edição de conta do projeto |
| `components/common/tenant-switcher/` *(bloco `painel`)* | grupo de itens de rádio para o menu de conta: troca o vínculo ativo, só aparece com dois ou mais | `PanelShellAccountMenu` |
| `components/common/plain-form/` *(bloco `painel`)* | o `<form method="post">` das telas que não são cadastro do painel (entrada, perfil); o outro `<form>` do kit é o do `FormShell` | formulário de sessão |
| `components/common/theme/` | provider, contexto, alternador de tema e o toaster | §6 |
| `components/common/locale-switcher/` | troca de idioma (nome único) | `i18n.md` §2 |
| `components/common/image-field/`, `multi-file-upload/` | campo que sobe o arquivo na escolha; I/O por prop; o `image-field` mostra o arquivo escolhido na hora (object URL local) e a barra `ImageFieldProgress` enquanto o envio informa progresso; a fila é `hooks/use-upload-queue.ts` e arrastar, soltar e colar é `hooks/use-file-drop.ts` (percorre pasta, só realça arrasto de arquivo, e o seletor, o drop e o colar passam pelo mesmo `accept`, `lib/accept-files.ts`, e pelo mesmo limite) | registra no `uploading-context` |
| `components/common/uploading-context/` | registro de upload em voo (`UploadingProvider`, `useRegisterUpload`, `useIsUploading`) | §4 |
| `components/common/rich-editor/` | editor de texto rico, carregado sob demanda (§9.4, `FieldRichText` o carrega por `lazy` com `RichEditorSkeleton`); grava o JSON do Tiptap | _doc-lib/tiptap.md |
| `components/common/entry/` | um registro de listagem pública, compound: `Entry` (o `article`, com o foco do link estendido por `link-stretch`) > `EntryMedia` + `EntryMediaPlaceholder`, `EntryMeta`, `EntryTitle` (`h3`), `EntrySummary` | vitrine (#864) |
| `components/common/text-list-field/` | `TextListField` e `FieldTextList`: lista curta de texto, um item por linha num `Textarea`, sem linha vazia; o teto é do validator | etiquetas, convidados (#864) |
| `components/common/storage-gallery/` | `StorageGallery` e `FieldStorageGallery`: galeria de imagens por id, miniaturas sobre a fila do `MultiFileUpload`; `upload` e `discard` por prop, como o `FieldFiles` | álbum, galeria de notícia (#864) |
| `components/common/unread-mark/` | `UnreadMark`: ponto de não lido, `aria-hidden`, com `kit_unread` em `sr-only` | caixa de entrada (#864) |
| `components/common/rich-text/` | leitura de conteúdo rico (JSON do editor ou Markdown de fora via `MarkdownManager.parse`) por `renderToReactElement` do `@tiptap/static-renderer`, sem editor e sem `innerHTML` | _doc-lib/tiptap.md#api/utilities/static-renderer |
| `lib/cn.ts` | `cn()` | §6 |
| `lib/labels.ts` | rótulo e variante visual de enum (do projeto, não do kit) | abaixo |
| `lib/i18n.ts` | `localized()`, formatador de data (Luxon) e de número, moeda e nota (`formatRating`, `Intl`) | `i18n.md` §2, §3.5 |
| `lib/form-errors.ts`, `lib/form-a11y.ts`, `lib/pressed-pointer.ts` | `applyHTTPErrorToForm`; `invalidProps`, `errorId`; `PressedPointer.afterRelease` | §4, §10.3 |
| `lib/list-search.ts`, `lib/redirect-search.ts`, `lib/filter-draft.ts` | fábrica de search de lista, `dateRangeFilter` (dias inteiros no fuso local) e `rememberListSearch`/`rememberedListHref`, gravado pelo `Table` sob o seu `to` (#1001); `validateRedirectSearch`; leitura e comparação do rascunho de filtro | §2.1, §3.5 |
| `hooks/use-history-back.ts` | `useHistoryBack(listPath)`: o "Voltar" do registro desfaz o histórico e, na entrada direta, cai na lista com a busca guardada (#1001) | detalhe aberto de uma lista |
| `integrations/tanstack-query/list-cache.ts` | `useListCache{queryKey, listsKey, mutationKey, getId}`: `setRows`, `applyOptimistic`/`rollback`/`settle` (seguros com duas mutações em voo) e `replaceInAllLists` sobre `Paginated<T>` (#1000) | quadro, lista reordenável, otimista de lista |
| `lib/reorder.ts` | `reorderOnDrop`, `moveToSlot`, `moveByStep`: a nova ordem pura, `null` quando nada muda; colunas da tabela e listas reordenáveis (#1002) | §10.10 |
| `hooks/use-id-selection.ts`, `components/common/selection-checkbox/` | `useIdSelection(resetKey, visibleIds?)` e `SelectionCheckbox{selection, id, label}`/`SelectionCheckboxAll{selection, ids}`: seleção fora da tabela, vazia quando a chave muda (#1003) | ação em massa sobre cards e mosaico |
| `components/common/chip-list/` | `ChipList{label, chips, limit}`: N chips e o "+K" que abre a lista inteira num `Popover`, pelo `splitVisibleChips` (#1004) | célula e card com várias etiquetas |
| `lib/page-head.ts`, `lib/load-or-not-found.ts` | `pageHead()`; `loadOrNotFound` | §9.7, §5 |
| `lib/local-store.ts` | `localStorage` versionado e validado | §2 |
| `lib/bulk.ts` | ação em massa sem endpoint dedicado | abaixo |
| `lib/mutation-feedback.ts`, `lib/focus-after-removal.ts`, `lib/confirm-challenge.ts` | `writeFeedback`; foco depois de remover; a conta do desafio | §2.4 |
| `lib/storage-download.ts` | `StorageDownload.href(id)`: o endereço de `GET /storages/:id/download` para um `<a href>`; o `fetch` desse endereço é erro de lint (`STORAGE_DOWNLOAD` no `eslint.config.js`) | listagem e detalhe de arquivos, linha de anexo |
| `lib/chunking.ts`, `multipart-upload.ts`, `upload-transport.ts`, `upload-resume.ts` | upload em partes, retomável; `MultipartUpload` (classe: `run`, `giveUp`, `discard`) é o envio inteiro, e `hooks/use-multipart-upload.ts` só guarda o que depende da vida do componente | arquivo grande sem refazer do zero |
| `lib/csv-export.ts` | `csvBlob`, `downloadBlob`: o arquivo com BOM UTF-8 e o download; a célula (fórmula neutralizada: `=`, `+`, `-`, `@`, TAB, CR, mesmo atrás de espaço, viram texto; número de verdade não; aspas do RFC 4180) é a `CsvCell` do `shared/`, a mesma da exportação do servidor (`DECISIONS.md` #961) | só o `ExportCsvButton` o importa, por `import()` |
| `lib/dropped-files.ts`, `lib/accept-files.ts` | arquivos de um drop (pasta, 100 por página, dotfile fora, teto); `accept` aplicado a drop e colar | `useFileDrop` |
| `components/common/move-buttons/` | `MoveButtons{item, index, count, onMove, axis}`: mover por clique, a alternativa de um ponteiro ao arraste (§10.2, §10.10); na borda o botão daquele lado desabilita (#897) | lista reordenável, quadro |
| `components/common/status-board/` *(bloco `board`)* | quadro por status (kanban): `StatusBoard{label, columns, items, getId, getColumn, getLabel, onMove, onDraggingChange, disabled, children}`; coluna é alvo de soltura, card tem alça e `MoveButtons`; a mutation e o otimista são do projeto, que pausa o `refetchInterval` por `onDraggingChange` (#897) | pedidos (PDV, KDS), ocorrências, tarefas |
| `components/common/chat-thread/` | `ChatThread{label, messages, onSend, readOnly}`: conversa da caixa de entrada sobre `message`, `bubble` e `message-scroller` do registry; Enter manda, Shift+Enter quebra linha, a caixa só limpa quando o envio resolve, estado do envio otimista por mensagem (#897) | cliente e loja num pedido, morador e gestão numa ocorrência |
| `components/common/editable-card/` | `EditableCardGroup` > `EditableCard{id, icon, title, description, view, edit, pending}`: card com leitura e edição, um por vez no grupo; o foco vai ao primeiro campo e volta ao "Editar" (#897) | tela de configurações e de perfil por blocos |
| `components/common/stepper/` | `Stepper{label, steps, current, onNavigate, isReachable}`: andamento de assistente em passos, `aria-current="step"` e o estado no nome acessível (#897); com `onNavigate` o passo alcançável (por padrão os feitos) vira botão (#1006) | configuração inicial, cadastro em etapas |
| `hooks/use-panel-sidebar-open.ts` | modo focado do painel: rota com `staticData: { focus: true }` (PDV, KDS, quadro) abre com a sidebar recolhida sem gravar a preferência; o gatilho espia até a rota mudar (#897) | `PanelShell` |
| `lib/clipboard.ts` | `copyText(text, {success, failure, id})`: avisa só depois de copiar; na recusa, o toast oferece o texto num `prompt` (#897) | copiar id, link, código Pix |
| `lib/uuid.ts` | UUID v4 também fora de contexto seguro (http na rede da loja), por `getRandomValues` (#897) | chave local de item |
| `lib/cache-control.ts` | `Cache-Control: private, no-store` na resposta do servidor que não pôs o próprio (`server.ts`, #897) | HTML que depende da sessão |
| `lib/sidebar-shortcut.ts` | Ctrl/Cmd+B da sidebar fica com o campo editável e com a tecla já tratada (negrito do `RichEditor`); ligado no `ui/sidebar` pelo `ui-patches.json` (#897) | `ui/sidebar` |
| `lib/dnd.ts` *(bloco `board`)* | `DND_PLUGINS` (anúncios e instruções do arraste no idioma da tela), `dndSensors(distance)` do `@dnd-kit/react` (#897) e `sortableDrop(event)`, a entrada de `reorderOnDrop` (#1002) | todo `DragDropProvider` |
| `lib/mask.ts` | aliases de máscara do `FieldMask`; `PhoneBr.national` (o que se cola) e `PhoneBr.format` (o E.164 que `Rule.phone()` grava, ou os dígitos nacionais, de volta à máscara; é o formatador de exibição do telefone, #937) | §4 |
| `lib/option-of.ts` | `optionOf` (o `string` do combobox de filtro de volta à união, sem `as`); a cópia sem chaves é `PlainObject.omit` do `shared/` (`DECISIONS.md` #959) | §2.1, `typescript.md` §2 |
| `integrations/tanstack-query/query-key-factory.ts`, `invalidate.ts` | `resourceKeys`, `KeyFamilies`; `useInvalidate`, `ResourceInvalidation` | §2.1 |
| `hooks/use-archive-actions.ts` | arquivar, restaurar e remover de vez com a mesma invalidação e o mesmo aviso em toda tela (`resource` por prop) | §2.3 (#864, #1090) |
| `integrations/tanstack-query/resource-mutations.ts`, `infinite-page.ts` | `ResourceMutations.crud` e `.trash`: os hooks de escrita de um recurso, com o schema de resposta por ação (#1091); `InfinitePage.nextOrUndefined` e `InfinitePage.FIRST` para o `infiniteQueryOptions` (#1092) | §2.1, §2.3 |
| `lib/list-deps.ts` | `ListDeps.of(<Validator>, search)`: o `loaderDeps` da listagem só com as chaves do validator dela (#1092) | §2.1 |
| `components/common/form-dialog/` | `FormDialog{title, description, render \| handle, finalFocus?}` (sem `handle`, o `render` é obrigatório no tipo) > corpo com o `<form>` > `FormDialogFooter{isPending}`; `useFormDialog().close` no sucesso (#992) | criar ou renomear em diálogo |
| `hooks/use-menu-dialog.ts` | `useMenuDialog(createHandle)`: abre Dialog/Sheet/AlertDialog de item de menu sem gatilho e devolve o foco ao botão do menu (`finalFocus`, #990) | menu de conta, menu de card |
| `hooks/use-focus-on-mount.ts` | callback ref que foca o campo quando ele aparece, uma vez por elemento; o lugar do `autoFocus` (#993) | editar no lugar, linha nova |
| `hooks/use-deep-link-open.ts` | `useDeepLinkOpen({items, idOf, open, param = 'rowId'})`: `?rowId=` abre o item uma vez, quando ele aparece na lista; o id é lido cru da URL e validado por `DeepLinkId.read`, porque o parse JSON do router estraga id numérico; quem gera o link usa `DeepLinkId.href(path, id)` (ou `encodeURIComponent(JSON.stringify(id))` no backend), que sobrevive ao 307 do servidor (#994) | link de notificação, menção |
| `lib/popup-keys.ts` | `PopupKeys.trapTab` (Tab e Shift+Tab giram dentro do popup mais interno no próprio keydown, também aninhado), `PopupKeys.keyDown(own?)` (alça do dnd-kit sem o handler do Base UI) e `PopupKeys.onActivateKey(handler)` (Enter/Espaço no clicável que não é `<button>`, §10.2); os dois primeiros ligados em `ui/{dialog,sheet,alert-dialog}` pelo `ui-patches.json` (#991) | todo modal; card e célula clicáveis |
| `hooks/use-document-capture.ts` | `useDocumentCapture(enabled, {onPointerDown, onKeyDown})`: escuta o documento em captura enquanto ligado, handlers por `useEffectEvent` (#995) | editor no lugar que fecha por clique fora ou Esc |

**Regra de import do kit** (`DECISIONS.md` #343): a peça importa só `#/components/ui/*`, outra peça
do kit pelo arquivo exato (nunca a pasta), os arquivos de `lib/` do kit, `m.kit_*()` de
`#/paraglide/messages` e, de `@<projeto>/shared`, só `merge.ts`, `rich-text-schema.ts`,
`table-layout.ts`, `enums/storage-mimetype.ts` e `enums/locale.ts`. I/O do projeto (mutation, upload,
rota) entra por prop; peça que importa `mutations/*` ou `#/lib/labels` não é do kit. Recurso da peça
liga por parte presente ou por prop de dado ou variante (`cva`), nunca por booleana de esconder ou de
layout. Só o tema (`styles.css`, `assets/brand/`) é do projeto.

**Crédito no rodapé** *(opinião da casa, `DECISIONS.md` #277)*: todo rodapé (o do site público e, onde
existir, o do painel e o da tela de sessão) mostra só `<MaiyuCredit />`, igual em todo projeto: a logo
decorativa (`alt=""`, 20 px, por `Picture`) e a frase "Desenvolvido por Maiyu" (mensagem
`kit_maiyu_credit`, `{#link}Maiyu{/link}` no catálogo de cada idioma), link com `target="_blank"` e
`rel="noopener noreferrer"`. Sem slogan, ano, "todos os direitos" ou outra frase de autoria; a cor vem
de quem usa (`className`). Montar o crédito à mão na tela é desvio.

**Contato único** *(decisão do dono, `DECISIONS.md` #830, escopo revisto na #852)*: todo projeto da
Maiyu publica o mesmo e-mail,
`contato@maiyu.com.br`, em toda superfície que mostra contato (política de privacidade, termos, rodapé
e LP), sempre por `<ContactLink kind="email" value="contato@maiyu.com.br" />`, nunca `<a href="mailto:">`
à mão; o `SECURITY_CONTACT` é `mailto:contato@maiyu.com.br` (linha do modelo `_templates/docs/ENV.md`).
O remetente `SMTP_FROM` é outro assunto e não muda. Contato de um projeto da Maiyu que não seja esse é
desvio. **Projeto de cliente** (hoje o simple-hub) publica o contato do cliente que o dono informar;
sem ele, a linha de contato fica oculta. Conteúdo, textos e visual da LP de projeto de cliente só mudam
por pedido do dono, nunca por iniciativa de sync ou de régua de design (#852).

**Link em conteúdo rico**: `href` só `https:`, `http:` e `mailto:`, conferido no validator do backend ao
gravar o JSON. O React 19 bloqueia `javascript:`, mas não `data:` (skill `security-audit`, CLIENT-SIDE.md).

**Conteúdo rico é só Tiptap** *(doc do Tiptap; `DECISIONS.md` #196)*: editar, ler e converter
Markdown usam as peças nativas do Tiptap, e nenhuma outra lib de Markdown entra (`react-markdown`,
`remark-*`, `rehype-*`, `marked` direto, `markdown-it` saem).

- **Gravar**: o editor grava JSON (`editor.getJSON()`).
- **Typography só com `emDash: false`**: a extensão troca `--` por travessão no texto do usuário, o
  que a régua não aceita em texto (`i18n.md` §5); as outras trocas (reticências, aspas curvas)
  ficam (_doc-lib/tiptap.md, "Catálogo: extensões", linha Typography;
  https://tiptap.dev/docs/editor/extensions/functionality/typography, "Disabling rules").
- **Ler**: o mesmo JSON vai para `renderToReactElement` (`@tiptap/static-renderer`), que a doc chama
  de caminho preferido para leitura em React: devolve elemento React, sem `innerHTML`
  (_doc-lib/tiptap.md#api/utilities/static-renderer).
- **Markdown que vem de fora** (resposta de IA, importação, conteúdo legado): `MarkdownManager.parse()`
  do `@tiptap/markdown` converte em JSON **sem editor** e o JSON segue pelo mesmo renderizador
  (https://tiptap.dev/docs/editor/markdown/api/markdown-manager). HTML embutido no Markdown só vira nó
  se uma extensão registrada o reconhece no `parseHTML`: o schema das extensões é a lista de
  permissão, no lugar de um schema de sanitização mantido à mão. Isso depende do `DOMParser`: no servidor (SSR) o
  `@tiptap/markdown@3.32` devolve todo HTML embutido como texto literal (código instalado,
  `parseHTMLToken`). Por isso a conversão roda **num lado só** (no backend, ao gravar, ou só no
  cliente) e a tela recebe JSON; converter no SSR e de novo no cliente quebra a hidratação.
- **Exportar Markdown**: `renderToMarkdown` do static renderer.
- Um componente só em `components/common/rich-text/` recebe JSON ou Markdown e devolve o elemento,
  com a mesma lista de extensões do editor.
- Custo aceito: o `@tiptap/markdown` é *early release* na doc (https://tiptap.dev/docs/editor/markdown);
  versão fixada e teste de ida e volta (Markdown → JSON → Markdown) cobrem a mudança de API.

**Ação em massa sem endpoint dedicado**: `Promise.allSettled` sobre as chamadas unitárias,
devolvendo `{ done, failed }`, e a mensagem relata "N de M". Nunca `Promise.all`: a primeira falha
esconde o que já foi feito.

**`lib/labels.ts`**: o enum vem de `@<projeto>/shared` (`architecture.md` §9); o rótulo é uma
função por valor que chama `m.*()` (é a função que faz o rótulo mudar com o idioma, `i18n.md` §2),
e a variante visual sai do `cva`. `satisfies Record<PostStatus, ...>` sobre o objeto literal cobra
no typecheck os dois sentidos: valor sem rótulo e rótulo sem valor. Nunca `if`/`switch` de rótulo
na tela.

```ts
// certo: lib/labels.ts
import { type PostStatus } from '@<projeto>/shared'

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>

export const POST_STATUS_LABELS = {
  DRAFT: () => m.post_status_draft(),
  PUBLISHED: () => m.post_status_published(),
} satisfies Record<PostStatus, () => string>

export const POST_STATUS_VARIANTS = {
  DRAFT: 'outline',
  PUBLISHED: 'default',
} satisfies Record<PostStatus, BadgeVariant>
```

- Plural e concordância (`1 post`, `2 posts`) saem da própria mensagem (variante com seletor
  `plural`, que usa `Intl.PluralRules` e devolve categoria, `one`/`other`, nunca número;
  _doc-lib/paraglide.md#/variants), nunca de `if` por tela nem de ternário.
- `lib/<tema>.ts` com lógica não trivial tem `lib/<tema>.test.ts` ao lado (§11).
- **Seleção em massa recusa por predicado** (`selectable`) o que a API recusaria (a própria conta), para o
  lote não mandar item que volta pulado (`backend.md` §4.8).
- **Linha clicável é `rowLink: (row) => LinkOptions`** no `TableGrid`, com preload do detalhe na intenção;
  `onRowClick` com `navigate` perde o link de verdade. A célula que nomeia a linha (a primeira coluna de dado; sem
  nenhuma, a primeira que não é seleção nem ações) vira o `Link`, esticado sobre a célula; o `<tr>` não ganha
  handler, o `Enter` da grade leva o foco ao link, o cartão do celular usa o `Link` no título, e `onRowClick` fica
  para o que não abre rota (`components/common/table/table-grid.tsx`, `DECISIONS.md` #1094).

---

## 9. Render, desempenho e SEO

### 9.1 Render do React

- **React Compiler ligado** (`babel-plugin-react-compiler` no `vite.config.ts`; regras do
  compiler no `eslint-plugin-react-hooks`, `tooling.md` §4). Sem `useMemo`/`useCallback`/`memo`
  manual por padrão; memo manual só depois de medir, com comentário do porquê. Componente que só
  recebe objetos da tabela (`row`, `cell`) lê estado por `table.Subscribe`.
  _doc-lib/tanstack-table.md#framework/react/guide/react-compiler (página oficial do React não
  conferida).
- Atualização não urgente em `startTransition`; valor que alimenta render caro em
  `useDeferredValue`; pendência por `isPending`, não por `useState` de loading.
- **Condicional de JSX com expressão booleana explícita**: `{count > 0 && <Badge />}`,
  `{items.length > 0 && <List />}`, nunca o valor cru (`{count && ...}` renderiza `0`). Dois ramos
  são o par `{c && <A />}{!c && <B />}` ou lookup; ternário é erro de lint (`no-ternary`).
- Painel caro que alterna visível/oculto e precisa manter estado pode usar `<Activity mode>`, com
  `mode` por lookup.

### 9.2 SSR por grupo de rota

| Grupo | `ssr` | Por quê |
|---|---|---|
| `_public/` | padrão (SSR completo, não declara) | o HTML do servidor é o único que crawler e preview de link leem |
| `_authentication/` | padrão | formulário funciona antes da hidratação (§4, `method="post"`) |
| `_private/` | `'data-only'` quando o cookie de sessão chega ao SSR (mesmo domínio-pai); `false` quando não chega | `beforeLoad` e `loader` seguem no servidor e o cache chega hidratado, sem o servidor renderizar tabela, editor e gráfico que ninguém indexa |

_doc-lib/tanstack-start.md#guide/selective-ssr. A herança vale para baixo e só fica mais
restritiva (página oficial não conferida). Projeto que já hidrata o painel mede antes de trocar
(o primeiro quadro passa a ser o `pendingComponent`).

- Componente que depende de API só de navegador (mapa, canvas, câmera, leitor de QR) vai em rota
  `ssr: false` ou atrás de `ClientOnly`; nunca `typeof window` no corpo do componente.
- SPA mode não é padrão da casa: todo projeto tem área pública. _doc-lib/tanstack-start.md#guide/spa-mode.
- Página institucional que só muda por deploy (sobre, termos) pode ser pré-renderizada com a lista de
  caminhos explícita, nos três prefixos de idioma; nunca página que lê cookie. No build com Nitro a
  lista vai em `nitro.prerender.routes` (_doc-lib/nitro.md#docs/prerendering): o `prerender` do Start
  (_doc-lib/tanstack-start.md#guide/static-prerendering) grava os arquivos depois do manifesto do
  Nitro, e o handler estático não os serve (medido no jhollyfer.com.br, #382).
- RSC não entra. Biblioteca pesada só de servidor (markdown, PDF) roda em `createServerFn` chamada
  pelo `loader`, e o módulo de servidor só é importado dentro do handler.
  _doc-lib/tanstack-start.md#guide/server-components, #guide/import-protection.

- **Data de exibição formata no fuso do produto** (`TIME_ZONE` de `lib/i18n.ts`, `DECISIONS.md` #393); data
  relativa só com `now` estável ou depois de `useHydrated()`: `Date.now()`/`new Date()` no render quebra a
  hidratação (lint `RENDER_CLOCK` do `eslint.config.js` do kit: corpo do componente, JSX fora de prop `on<Evento>`,
  e o que o React chama no render, o inicializador de `useState`/`useReducer` e a fábrica do `useMemo`; handler e
  efeito passam; `DECISIONS.md` #1093). A peça é `formatRelativeTime(valor, now, fuso?)` de `lib/i18n.ts`, com o
  `now` obrigatório: o `loader` devolve o instante junto com o dado (`DECISIONS.md` #1212).

### 9.3 Dados e streaming

- Dado do `head()` e do elemento de LCP é aguardado no `loader` (§2.2); LCP nunca nasce de fetch
  no cliente.
- O lento abaixo da dobra fica fora do `loader`: o componente lê com `useSuspenseQuery` dentro de
  `<Suspense>` próprio, com fallback de altura fixa, e a integração do Query com o router transmite
  o resultado no stream. A página manda, com Query, o `loader` disparar a busca lenta sem `await` e com
  `.catch`: `void queryClient.query(slowDataOptions()).catch(noop)`; promessa de Query sem `await` no
  `loader` sem `.catch` é desvio (https://tanstack.com/router/latest/docs/framework/react/guide/deferred-data-loading,
  "Deferred Data Loading with External libraries", aberta em 2026-11-28). `Await` com promessa sem `await`
  só onde não há Query. _doc-lib/tanstack-router.md#guide/deferred-data-loading;
  _doc-lib/tanstack-start.md#guide/tanstack-query.
- Proxy e CDN não podem bufferizar o HTML em stream (mesma família do gzip que quebra SSE):
  conferir com `curl -N` que o primeiro byte chega antes do fim.

### 9.4 Divisão de código

- `autoCodeSplitting` é o padrão do Start: não se desliga; o par `index`/`index.lazy` é convenção de forma (§1.3).
  _doc-lib/tanstack-router.md#guide/automatic-code-splitting.
- Componente pesado fora do primeiro quadro (editor rico, gráfico, mapa, upload multipart) é
  `lazy` + `<Suspense>`, carregado no gesto ou na visibilidade, com fallback da mesma altura:

```tsx
// routes/_private/posts/-components/form-fields.tsx
const RichEditor = lazy(async () => {
  const module = await import('#/components/common/rich-editor')
  return { default: module.RichEditor }
})

<Suspense fallback={<RichEditorSkeleton />}>
  <RichEditor name="body" />
</Suspense>
```

- **Overlay do Base UI aberto por botão do shell** (Sheet da gaveta, Dialog, Drawer): o botão vai no
  pacote inicial e o painel em `lazy` + `<Suspense>`, com `open` controlado, `finalFocus` no botão e o
  `import()` aquecido em hover, foco e toque. O `Dialog` do Base UI pesa uns 59 KB brutos; no
  jhollyfer.com.br o JS comum da primeira carga caiu de 216,1 para 168,8 KB gzip, abaixo da meta do
  §9.10, mantendo foco preso, Escape que devolve o foco e nenhum diálogo no DOM antes do gesto.
  A peça `SheetOnDemand` do kit (botão, `loadPanel` e `returnFocusTo` por prop) vem na leva 9.
- `import()` dinâmico por mapa de funções literais, nunca caminho em variável:
  `const CHART_MODULES = { bar: () => import('./bar-chart') } as const`.
- Sem `manualChunks`/`advancedChunks` por padrão: chunk manual só com medida antes/depois e
  `check-chunk-cycles` verde (§9.10).
- SDK de terceiro não crítico (analytics, Sentry de navegador, chat) entra por `import()` depois
  da hidratação e só nas rotas que usam; script externo por `head().scripts` com `defer`, nunca
  `<script>` síncrono no `<head>`. _doc-lib/tanstack-start.md#guide/observability.
- Antes de instalar dependência pesada, o nativo (`fetch`, `Intl`, `structuredClone`,
  `crypto.randomUUID`) e a política de `tooling.md` §0.

### 9.5 Preload

- Rota e dado: configuração do router (§1.4).
- Navegação que não é `<Link>` (clique na linha, card) antecipa o dado com
  `queryClient.query({ ...postQueryOptions(id), staleTime: 'static' })` em `onPointerEnter` e
  `onFocus`. _doc-lib/tanstack-query.md#guides/prefetching.
- `<link rel="preload">` por `head().links` só para a imagem de LCP e a fonte principal (fonte com
  `crossorigin` e `type="font/woff2"`); nunca `modulepreload` à mão.
- `preconnect` para a origem da API e do storage de mídia no `head()` de `__root.tsx`, montado do
  `env.ts`.

### 9.6 Imagens, fontes e assets

- Toda `<img>` tem `width`/`height` (ou `aspect-*`) e `alt` (§10.4). A posição decide o
  carregamento por lookup, na peça `picture/` do kit:

```tsx
const IMAGE_LOADING = {
  lcp: { loading: 'eager', fetchPriority: 'high', decoding: 'async' },
  top: { loading: 'eager', fetchPriority: 'auto', decoding: 'async' },
  fold: { loading: 'lazy', fetchPriority: 'auto', decoding: 'async' },
} as const

<img src={post.coverUrl} alt={post.title} width={1200} height={630} {...IMAGE_LOADING[placement]} />
```

- O `Picture` põe `decoding: 'async'` em toda posição e tem a posição `top` (acima da dobra sem ser a LCP:
  `eager`, prioridade normal): `placement` é `lcp`, `top` ou `fold`, e `loading`, `fetchPriority` e
  `decoding` não são props (`components/common/picture/picture.tsx`, teste da peça). A logo do `BrandMark`
  é `top`: 40 px com prioridade alta disputaria a banda com a LCP de verdade.
- Imagem de LCP nunca é `lazy`; abaixo da dobra, sempre. **O que o kit produz** (`DECISIONS.md` #1032): uma
  versão web (WebP) por imagem enviada, pelo bloco `image-processing` (`backend.md` §5.4); `srcset`/`sizes`
  só para asset do build (`src/assets/`), até um projeto pedir miniatura e o bloco passar a gerá-la.
- Sem `src` ou com o arquivo que não carrega, o `Picture` desenha o `fallback` no lugar (#936): a tela nunca mostra o ícone de imagem quebrada do navegador.
- Fonte auto-hospedada (woff2, subconjunto latino), importada para ganhar hash; nunca CSS de fonte
  de terceiro no caminho crítico. `font-display: swap` com métrica de fallback ajustada
  (`size-adjust`, `ascent-override`) no `@theme`.
- `public/` só para nome estável (`favicon.ico`, `manifest.json`, ícones do manifest); todo o resto
  se importa de `src/assets/`. _doc-lib/vitejs.md#assets.

### 9.7 Head, SEO e idiomas

Toda rota pública monta o `head` por `pageHead()` de `lib/page-head.ts`, pelo mecanismo oficial
de `head()`/`loaderData` (_doc-lib/tanstack-router.md#guide/document-head-management;
_doc-lib/tanstack-start.md#guide/seo). O formato é da casa (`DECISIONS.md` #47):

- título com o sufixo do site e descrição, por `m.*()`; título e descrição únicos por página. O
  separador é `|` (`<página> | <site>`), decidido para todo projeto: nada de `·`, `-` ou `—`;
- **canonical** absoluto: a URL do idioma atual sem query string, exceto o parâmetro de página;
  filtro e ordenação nunca geram canonical próprio;
- **hreflang** recíproco para `pt-BR`, `es` e `en`, mais `x-default` (a URL de `pt-BR`), pelo
  `localizeUrl(canonical, { locale }).href` do Paraglide: a função recebe URL absoluta (string ou
  `URL`) e devolve sempre `URL` absoluta, por isso o `.href` (_doc-lib/paraglide.md#/runtime;
  `i18n.md` §2);
- **barra no fim**: nenhuma URL pública termina em barra (`https://x.com/pt-br/tracks`,
  `https://x.com/pt-br`, `https://x.com/es`): todo idioma tem prefixo (#384), e a raiz exata de
  `urlPatterns` gera a raiz do idioma sem barra (_doc-lib/paraglide.md#/i18n-routing; `DECISIONS.md`
  #306). O `x-default` aponta para `/pt-br`. Canonical,
  hreflang e sitemap saem da mesma função, com teste da raiz nos três idiomas: no academy, a
  função tirava a barra de tudo, e o `hreflang` da raiz divergia do endereço que o navegador e o
  buscador leem;
- **Open Graph**: `og:title`, `og:description`, `og:type`, `og:image`, `og:url`, `og:locale`, e o
  cartão `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`. `pageHead` aceita
  `image` (caminho ou URL absoluta; sem ela vale `public/og-image.png`, gerado pelo
  `scripts/generate-icons.mjs`, "A marca") e `type` (`article` em notícia e post, `website` no resto) por página;
- **JSON-LD** por `head().scripts` com `type: 'application/ld+json'`, com `<` escapado
  (`JSON.stringify(data).replaceAll('<', '\\u003c')`): `Organization` na raiz, `BreadcrumbList`
  em detalhe, e o tipo do domínio (`Product`, `Course`, `Event`, `NewsArticle`) a partir do
  `loaderData` (formato de `scripts`: página oficial não conferida);
- **`pageHead()` uma vez por página, na rota folha.** O `head` do layout (`_authentication/layout.tsx`,
  `_private/layout.tsx`) só acrescenta o que é do grupo (o `robots`); canonical, `hreflang` e
  `x-default` saem do `pageHead` da folha, que é quem sabe o `pathname`. Chamá-lo no layout e na folha
  duplica `link rel="alternate"` e o `og:*` (`DECISIONS.md` #491);
- `robots: noindex, nofollow` em `_private/`, `_authentication/` e no 404; ambiente que não é
  produção responde `X-Robots-Tag: noindex, nofollow` em toda resposta, posto pelo `server.ts`
  quando `SITE_ENV` lida no servidor não é `production` (`DECISIONS.md` #356), nunca por
  `import.meta.env.PROD`, que é igual em staging e produção.

Mais:

- `<html lang>` no `shellComponent` de `__root.tsx`: regra em `i18n.md` §2.
  _doc-lib/tanstack-router.md#guide/internationalization-i18n.
- Recurso inexistente responde 404 de verdade (§5); slug público é estável, e trocar slug faz o
  antigo responder 404, sem redirect (`DECISIONS.md` #383, #781).
- **`sitemap.xml` e `robots.txt` são rotas de servidor** (`src/routes/sitemap[.]xml.ts`,
  `robots[.]txt.ts`), não arquivos de `public/`: a URL absoluta e o `Disallow: /` de staging
  dependem do ambiente. Sitemap só com URL canônica e indexável, `lastmod` do `updatedAt`, `priority`
  por entrada (início 1, listas 0.8, detalhes 0.6), uma
  entrada por idioma com `xhtml:link` de `hreflang`, `Cache-Control: public, max-age=3600`, cada
  fonte num `try` próprio; acima de 50 mil URLs, sitemap index. A lógica mora em
  `lib/sitemap.ts`, com teste: `sitemapResponse({ indexable, sources })` monta o XML, chama as fontes só
  em produção (fora dela, `urlset` vazio), deixa de fora a fonte que falhou e baixa o cache para
  `max-age=60`. O `sitemap[.]xml.ts` é ponto de extensão (`DECISIONS.md` #950): o projeto só lista as
  fontes (`SitemapSource`, uma por grupo de páginas); o `robots[.]txt.ts` é do kit.
  _doc-lib/tanstack-start.md#guide/server-routes.

### 9.8 Core Web Vitals e entrega

- Metas no p75 de campo, mobile *(opinião da casa)*: LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1,
  TTFB ≤ 0,8 s. Medida de campo por `web-vitals` é opcional (sem `_doc-lib`).
- **CLS**: espaço reservado sempre (imagem, embed, fallback de `Suspense`, `pendingComponent`);
  conteúdo novo nunca empurra o de cima (toast em camada).
- **INP**: busca aplica por Enter ou lupa (`TableSearch` do kit); filtro de controle (toggle, chip)
  aplica na hora; debounce só no combobox, no valor da chave (§2.1, `DECISIONS.md` #347); atualização pesada em transição (§9.1);
  laço longo cede a vez (`scheduler.yield()` com recuo para `setTimeout`).
- **Cache**: asset com hash `public, max-age=31536000, immutable`; HTML `no-cache`; resposta que é
  igual para todo visitante pode ter `public, s-maxage=<n>, stale-while-revalidate=<n>`; HTML ou
  API que varia por cookie é `private, no-store`, sempre. Por `headers()` da rota ou `routeRules`
  do Nitro. _doc-lib/tanstack-start.md#guide/isr, #guide/production-checklist; _doc-lib/nitro.md#config.
- Compressão numa camada só, no proxy, excluindo `text/event-stream`; sem plugin de compressão no
  build.
- Sourcemap de produção nunca publicado: `build.sourcemap: 'hidden'` quando a observabilidade
  precisa, enviado ao coletor e fora de `.output/public`. _doc-lib/vitejs.md#build.
- Early Hints (103) fica por último, e só depois de `curl` provar que o 103 atravessa o proxy.
  _doc-lib/tanstack-start.md#guide/early-hints.

### 9.9 Virtualização

Paginação de servidor é o padrão. Virtualizar só lista longa onde a paginação não serve (planilha,
combobox com milhares de opções, log), com `@tanstack/react-virtual`, nunca `react-window`. Na tabela
do kit são as peças `TableVirtualRows` e `TableVirtualCards` (§2.1, "Tabela pesada"). O
índice virtual indexa `table.getRowModel().rows`; lista virtualizada mantém rolagem por teclado e
`aria-rowcount`/`aria-rowindex`. Lista estática longa da vitrine tenta `content-visibility: auto`
com `contain-intrinsic-size` antes. _doc-lib/tanstack-table.md#framework/react/guide/virtualization.

### 9.10 Orçamento de bundle e ciclo de chunk

- **Ciclo de chunk**: `node scripts/check-chunk-cycles.mjs` roda depois do build (lê `.output/`)
  e é passo do portão do frontend (`tooling.md` §7). Ciclo entre chunks derruba o SSR em runtime
  com o build verde; a causa típica é import de `Route` fora do arquivo da rota (§1.3).
- **Orçamento** *(opinião da casa)*: JS inicial de rota pública ≤ 170 KB gzip; nenhum chunk acima
  de 200 KB gzip. Diagnóstico por `vite-bundle-visualizer` sob demanda, sem virar dependência.
- Projeto com vitrine pode rodar o Lighthouse na rodada antes do PR contra duas ou três URLs
  públicas (mobile, mediana de 3), pelo CLI, sem workflow (`tooling.md` §7).
- **Método de medida no laboratório** *(opinião da casa, #382)*, para comparar antes e depois de uma
  mudança, sempre na mesma máquina e no build de produção: TTFB por `curl`, 20 requisições por rota,
  mediana e p90, descartando a primeira; LCP por `PerformanceObserver` no Playwright, 5 cargas frias por
  rota nas larguras 390 e 1440, mediana; JS inicial é o que a rede baixa até o `load`, em gzip, sem o
  prefetch de link. O número vai no corpo do PR com a máquina e o que estava mockado (fonte, imagem
  externa). Laboratório compara; a meta de p75 de campo acima só se confere em produção.

### 9.11 Build verde com mensagem indefinida *(achado no maiyu.com.br, #780)*

O `pnpm build` e o `Dockerfile-production` saíam verdes com o compile do Paraglide quebrado: o
compilador só **avisa** (`PluginImportError: fetch failed`) quando não baixa o plugin do inlang do
jsDelivr e sai com 0; o catálogo vem vazio, o bundle sai com centenas de `IMPORT_IS_UNDEFINED`, todo
`m.*` fica indefinido e o `/health-check` responde 200. Três travas, em camadas:

- **Sem rede no caminho.** Os plugins são devDependencies de versão exata
  (`@inlang/plugin-message-format`, `@inlang/plugin-m-function-matcher`, em `kit.deps.json`) e o
  `project.inlang/settings.json` aponta para `./node_modules/@inlang/<plugin>/dist/index.js`. O SDK do
  inlang lê do disco o módulo cujo caminho não começa com `http` (e é um bundle sem imports, por isso
  funciona), então o compile e o `inlang check` não dependem do `cdn.jsdelivr.net`
  (_doc-lib/paraglide.md#/file-formats, https://paraglidejs.com/file-formats; código do SDK
  `project/directoryPlugins.js`, `importLocalPlugins`).
- **O compile tem código de saída.** `i18n:compile` é `paraglide-js compile --project ./project.inlang &&
  node scripts/check-i18n-compile.mjs`: o script sai com 1 se um `modules` for URL ou arquivo ausente, ou se
  alguma chave do `pt-BR.json` não virou função em `src/paraglide/messages.js`
  (_doc-lib/paraglide.md#/compiling-messages). É o que o `Dockerfile-production` e o `check` executam.
- **O build reprova import indefinido.** `vite.config.ts` põe `lib/build-log.ts` em
  `build.rolldownOptions.onLog`: log `IMPORT_IS_UNDEFINED` lança erro
  (o `defaultHandler('error', log)` da doc do Rolldown não basta: o do Vite só imprime e o build termina verde, conferido no Vite 8.3.8; _doc-lib/vitejs.md#build, https://vite.dev/config/build-options#build-rolldownoptions;
  https://rolldown.rs/reference/InputOptions.onLog). Cobre o caminho em que o plugin do Vite compila
  sozinho, sem passar pelo `i18n:compile`.

---

## 10. UX e acessibilidade

Meta: WCAG 2.1 AA *(página oficial não conferida; sem `_doc-lib` de WCAG)*. Teclado, foco e
`role` de diálogo, menu, abas e popover são do Base UI; o nome acessível é sempre do projeto
(_doc-lib/base-ui.md#react/overview/accessibility). Identidade visual fica fora daqui
(`docs/DESIGN.md`).

### 10.1 Estados de tela

- Toda tela que lê dado tem **quatro estados**: carregando, vazio, erro, preenchido. Carregando é
  esqueleto com a forma do conteúdo (§5, onde estão as peças, o celular e a exceção do spinner).
- **Vazio distingue o motivo**, pela peça `components/common/empty-state/` (compound sobre
  `ui/empty`, _doc-lib/shadcn.md#empty): primeiro uso (o que vai aparecer + ação de criar), busca
  ou filtro sem resultado ("limpar filtros"), sem permissão (por quê + como obter). Nunca "Nenhum
  item" solto. O motivo é a prop `reason: 'first-use' | 'filtered' | 'success' | 'trash' | 'forbidden' | 'error'`
  (`DECISIONS.md` #343, #829). `success` é o vazio que é boa notícia (fila sem ninguém esperando,
  caixa sem pendência): "tudo em dia", nunca "crie o primeiro" nem "nenhum resultado". Todo estado
  vazio é região viva: `role="status"`, e `role="alert"` só no `error`; o vazio que aparece depois de
  um filtro ou de uma ação é anunciado.
- **Lista sem paginação e tela de cartões** usam `components/common/data-state/` (`DataState`,
  `DataStateSkeleton`; `DECISIONS.md` #829): recebe o resultado da query (`isPending`, `isError`,
  `isFetching`, `refetch`), o `empty` e o `emptyState` da tela, e desenha esqueleto (`variant`
  `list` ou `cards`), erro com "Tentar de novo" que chama o `refetch` e o vazio, nessa ordem. É o que
  o `ListShell` já faz para a tabela (`TableSkeleton`, `TableEmpty`); tabela não usa `DataState`, e o
  `loader` do router tem o pending e o erro da rota (§5). O `refetch` em segundo plano mantém o dado
  na tela, sem piscar o esqueleto (_doc-lib/tanstack-query.md#guides/queries).
- **Sem conexão** é estado à parte (`DECISIONS.md` #837: a tela diz que está sem rede e o que ainda funciona) e o aviso global é o `OfflineNotice` (`components/common/offline-notice/`, #829), montado pelo `PanelShell`
  e pelo `AuthShell`, não pela tela: uma faixa discreta no topo, `role="status"` sempre no DOM, que
  aparece com `navigator.onLine` falso e some quando o evento `online` volta. `onLine` só sabe da
  rede do aparelho; a API fora do ar continua sendo erro da query. **Escrita sem rede falha na hora**
  (`DECISIONS.md` #851): o `QueryClient` do kit põe `networkMode: 'always'` nas mutações, porque o padrão
  (`'online'`) as deixa `paused` e as executa sozinhas quando a rede volta, minutos depois e sem aviso
  ("entreguei" e adesão enviados offline saíam depois). Offline a mutação rejeita como `NETWORK_ERROR` e a
  tela mostra a mensagem (`FormRootError`, `notifyError`) sob a faixa do `OfflineNotice`; leitura continua
  pausando até a rede voltar. _doc-lib/tanstack-query.md#guides/network-mode.
- **Tela em tempo real** (fila, pedido que chega, contagem): `LiveStatus`
  (`components/common/live-status/`, `role="status"`, `aria-live="polite"`, `aria-atomic`) recebe a
  frase pronta em `message` e a região fica montada desde o primeiro render; `Timer`
  (`components/common/timer/`, `role="timer"`) mostra o relógio por `seconds` e `label`, sem ler
  cada tick. Som de chegada nunca vai sozinho: o mesmo evento vai por `LiveStatus` em texto
  (_doc-lib/ARIA live regions e timer, MDN `status_role`, `timer_role`).

```tsx
<EmptyState>
  <EmptyStateTitle>{m.posts_empty_title()}</EmptyStateTitle>
  <EmptyStateDescription>{m.posts_empty_description()}</EmptyStateDescription>
  <EmptyStateAction render={<Link to="/posts/new" />}>{m.posts_create()}</EmptyStateAction>
</EmptyState>
```

- **Erro** oferece a recuperação (tentar de novo, voltar, entrar de novo), pelo mapa de §5. **Erro
  nunca se disfarça de vazio**: falha de leitura é `reason: 'error'`, nunca a lista vazia nem o
  "primeiro uso". **Offline** tem bullet próprio, acima ("Sem conexão").
  Os estados de toda tela se desenham e conferem pelo `craft-states` (§10.11, passo 3,
  `DECISIONS.md` #828 e #837).
- **Feedback de ação**: toda mutation confirma o resultado (toast curto, sem exclamação) e o botão
  que disparou fica `disabled` com indicador enquanto voa; nunca duplo envio.
- Mudança assíncrona é anunciada: toast, validação e status em `role="status"`
  (`aria-live="polite"`); erro urgente em `role="alert"`.

### 10.2 Controles, nome e teclado

- Todo controle tem os estados default, hover, `focus-visible`, active, disabled, loading e erro;
  hover sem foco equivalente é defeito.
- **Região que rola é focável e tem nome.** Elemento com `overflow` que rola e sem nada focável dentro
  reprova o axe `scrollable-region-focusable` (WCAG 2.1.1 e 2.1.3;
  https://dequeuniversity.com/rules/axe/4.10/scrollable-region-focusable): o teclado não alcança a
  rolagem. O próprio elemento leva `tabIndex={0}`, o `focus-ring` do tema e nome. Já tem papel (a lista
  do `Rail`): o nome vai por `aria-label` e não se acrescenta `role`. É um `div` sem papel (o quadro
  da `TableGrid`): `aria-label` solto num `div` é proibido pelo ARIA, então leva `role="region"` com o
  nome, e a tabela dentro mantém o papel dela. `ui/table.tsx` não se edita: o quadro é da peça do kit.
  O nome é da lista ou do quadro, nunca o do container rotulado que o envolve: o `responsive.spec.ts`
  cobra isso em toda tela (`ResponsiveAudit.repeatedNames`).
- **Nativo antes de ARIA**: `<button>` para ação, `<Link>` para navegação; nunca `<div onClick>`,
  nunca `<a><button>`.
- **Nome acessível**: botão só de ícone leva `aria-label` por `m.*()`; ícone decorativo
  `aria-hidden`; o nome contém o texto visível.
- **Ícone (Phosphor, `tooling.md` §0.1)**: o componente não põe `aria-hidden` nem `role`, então o
  padrão sai de um `IconContext.Provider` na raiz (`__root.tsx`) com `'aria-hidden': true`, o
  `size` e o `weight` da casa. O `value` substitui o padrão inteiro em vez de mesclar: sem `size`,
  o `<svg>` sai sem `width`/`height`. O raro ícone que carrega sentido sozinho recebe
  `aria-hidden={false}`, `role="img"` e `alt` por `m.*()`. Import pelo nome canônico `<Nome>Icon`
  (`TrashIcon`); o nome sem sufixo é `@deprecated`. `@phosphor-icons/react/ssr` não lê o
  `IconContext` e perde o `aria-hidden` comum: não se usa (TanStack Start não é RSC)
  (_doc-lib/phosphor.md, "O que muda a experiência", e _doc-lib/phosphor.md#react#props).
- **Foco visível** em todo interativo (`focus-visible:ring-*`, contraste ≥ 3:1); nunca
  `outline-none` sem substituto; ordem de foco igual à visual; sem armadilha de teclado; o foco
  volta ao gatilho quando a sobreposição fecha.
- Elemento clicável que não é `<button>`, quando inevitável, recebe `onActivateKey`
  (Enter/Espaço) junto do `onClick`, e a área sem rótulo próprio entra na allowlist de
  `label-has-associated-control` (`jsx-a11y`, `tooling.md` §4.2) em vez de ganhar `<label>` cosmético
  (`DECISIONS.md` #48).
- **Alvo de toque: o do shadcn** *(opinião da casa, `DECISIONS.md` #818, que desfaz #267 e #461)*. O
  `components/ui/` é o do estilo `base-nova`, **sem patch de altura, de largura mínima, de raio nem de
  tamanho de fonte**: `Button` 32 px (`sm` 28, `lg` 36), `Input`, `SelectTrigger`, `ComboboxInput`,
  `InputGroup` e `NativeSelect` 32 px, tudo medido no navegador. O `ui-patches.json` do kit guarda só
  o que o registry não faz: `motion-reduce` no `Skeleton`, o nome acessível de `Radio`, `Checkbox`,
  `Switch` e `Label` no HTML do servidor, o `max-sm:text-base` do `NativeSelect` e, no `Button`, `transition-all` trocado pela lista de
  propriedades que a variante muda mais `touch-manipulation` (`all` anima `height` e `width`, e sem
  `touch-action` o toque espera o duplo toque de zoom; `_doc-lib/tailwindcss.md#transition-property`,
  `DECISIONS.md` #821); a entrada de classe aceita `remove`, o token do registry que o `--fix` tira. O piso é o do WCAG 2.2 AA, 24 px (critério 2.5.8,
  https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html, o `touch-targets.spec` do
  §11.2 cobra 24 px no projeto `mobile`): o `size` do shadcn o cumpre, e o alvo menor só vale pela
  exceção de link em linha ou de espaçamento do próprio critério. O `max-sm:min-h-11` e o
  `h-11 sm:h-7` não existem mais, e o `max-sm:text-base` só volta no `NativeSelect`: o registry o
  deixa em `text-sm` (14 px) e o iOS Safari dá zoom na página ao focar um campo abaixo de 16 px, então
  o patch muda o tamanho da fonte no celular e nunca a altura (o `Input` do registry já é
  `text-base` no celular e `md:text-sm`); projeto com eles apaga os patches ao
  reinstalar o registry (`--fix`, "Reinstalar o registry", §6).
- **Raio e altura: do shadcn, só o tema muda o raio** *(`DECISIONS.md` #818)*. O `--radius` do
  `styles.css` é `0.25rem` (4 px) em todo projeto, e a escala sai dele como a documentação do shadcn
  manda (`--radius-sm: calc(var(--radius) * 0.6)` até `--radius-4xl: * 2.6`, https://ui.shadcn.com/docs/theming,
  "Radius Scale", aberta em 2026-11-21); o `theme-radius.test.ts` do kit reprova outro valor, outro
  nome de raio ou escala diferente. Altura de controle vem do `size` da peça (`size="sm"`, `"lg"`,
  `"icon-xs"`), nunca de `className`: a regra `CATALOG_SIZE` do `eslint.config.js` reprova `h-*`,
  `min-h-*`, `max-h-*`, `size-*` e `rounded-*` no `className` de `Button`, `Input`, `Textarea`,
  `NativeSelect`, `SelectTrigger`, `ComboboxInput`, `InputGroup`, `Badge`, `Tabs*` e `Toggle*`, e
  `rounded-*` no de `Card`, `DialogContent`, `SheetContent`, `PopoverContent` e `DropdownMenuContent`,
  nas peças de `components/common` e nas rotas (`h-auto` passa: botão de rótulo que quebra linha).
  `rounded-full` fica para o que é círculo de verdade (avatar, indicador, ponto de cor), que não são
  essas peças. O kit não tem token de raio próprio (`rounded-control` e `rounded-chip` saíram): peça
  do kit usa `rounded-md`/`rounded-lg` do catálogo. **Exceção única de tamanho** *(decisão do dono,
  `DECISIONS.md` #832)*: a **ação de campo** (operação feita no celular: aceitar, retirado, entregue,
  abrir ou fechar) usa `size="lg"`, que já é o do catálogo; nenhum outro botão sobe de tamanho, nem o CTA
  único da vitrine, que usa o tamanho padrão (`DECISIONS.md` #1022), e a ação irreversível pede confirmação
  ou oferece desfazer (§10.6).
- **`Card` é coluna e corta o que passa** *(`DECISIONS.md` #821)*. O `Card` do `base-nova` é
  `flex flex-col overflow-hidden` com `gap` e `py` de `--card-spacing`
  (https://ui.shadcn.com/docs/components/base/card): o que vai lado a lado dentro dele (imagem e
  texto, ícone e número) leva `className="flex-row"` no próprio `Card`, e a direção não é patch no
  `ui/card.tsx`. Um `Card` filho direto de coluna flex que rola (`PageShellContent`) não encolhe: a
  peça já traz `*:shrink-0`, e quem monta um contêiner de rolagem próprio faz o mesmo, senão o
  `overflow-hidden` do `Card` corta o conteúdo em vez de a área rolar.
- Sessão que expira avisa e permite estender.

### 10.3 Formulário acessível

- Rótulo visível sempre, acima do campo; placeholder é exemplo, nunca rótulo.
- Erro abaixo do campo, ligado por `aria-describedby`, com `aria-invalid`; nunca só a cor. O par
  central `invalidProps(invalid, id)` + `errorId(id)` mora em `lib/form-a11y.ts`. O `id` dos campos
  do `AppField` é o `controlId` do `useFieldValidation`: `useId()` do React mais o `name`, único por
  instância. Só o `name` repetia o `id` quando dois formulários da página tinham campo de mesmo nome
  (e-mail do checkout e da newsletter), e o `label for` de um apontava para o outro.
  _doc-lib/react-hook-form.md#advanced-usage#AccessibilityA11y; `useId` não tem entrada em
  `_doc-lib` (não coberto): https://react.dev/reference/react/useId.

```tsx
<Field data-invalid={fieldState.invalid}>
  <FieldLabel htmlFor={id}>{m.users_form_email()}</FieldLabel>
  <Input {...field} id={id} type="email" autoComplete="email" {...invalidProps(fieldState.invalid, id)} />
  <FieldError id={errorId(id)} errors={[fieldState.error]} />
</Field>
```

- No envio com erro, o foco vai ao primeiro campo inválido (`shouldFocusError`, §4).
- Atributos de entrada certos: `type` (`email`, `tel`, `url`), `inputMode`, `autoComplete`, `name`;
  `spellCheck={false}` em e-mail e código; nunca bloquear colar; input com fonte ≥ 16 px.
- Obrigatório e opcional marcados do mesmo jeito no produto inteiro; formato exigido aparece antes
  do envio (texto de ajuda), não só no erro. O digitado sobrevive ao erro.
- `Select` do Base UI sempre com `items`, para o rótulo (e não o valor cru) aparecer selecionado.
  _doc-lib/base-ui.md#react/components/select.

### 10.4 Estrutura, conteúdo e responsividade

- `<html lang>` do idioma atual (§9.7); um `<h1>` por tela, hierarquia sem pular nível; landmarks
  (`header`, `nav`, `main`, `footer`); skip link para `#main`; título por rota (`head()`); link
  ativo com `aria-current="page"`.
- Imagem com sentido tem `alt` que diz a informação (por `m.*()` ou do dado); decorativa `alt=""`.
- Contraste AA nos dois temas e em todo estado: texto 4,5:1 (inclui placeholder e ajuda), texto
  grande e componente 3:1. Cor nunca é o único sinal (erro = cor + ícone + texto).
- Celular primeiro: base sem prefixo, camadas `md:`/`lg:`, breakpoint em `--breakpoint-*`. Sem
  rolagem horizontal a 320 px, uso a 200% de zoom, nunca `user-scalable=no`/`maximum-scale=1`.
  _doc-lib/tailwindcss.md#responsive-design.
- **Peça que pode ir em coluna estreita decide o layout pelo container, não pela tela.** Card, trilho,
  grade de itens: o pai marca `@container` e o filho usa `@md:`/`@2xl:` (largura do pai), e não `md:`
  (largura da viewport), que erra quando a mesma peça cai numa sidebar, num `Sheet` ou numa coluna ao
  lado de outra. Peça de página inteira, que só ocupa a largura toda, segue pelo breakpoint da viewport.
  O container nomeado (`@container/nome`, `@md/nome:`) separa dois pais aninhados. Variante
  `@max-*` e faixa fechada (`@md:@max-2xl:`) valem como as de viewport
  (_doc-lib/tailwindcss.md#responsive-design; https://tailwindcss.com/docs/responsive-design, "Container queries").
- Altura cheia com `min-h-dvh`, nunca `h-screen`; filho de flex com `min-w-0`; texto longo com
  `truncate`/`line-clamp`/`break-words`; contêiner de texto sem largura fixa (es e en são mais
  longos que pt-BR). Celular adapta, não amputa: tabela vira lista de cartões ou rola dentro do
  próprio contêiner.
- Prosa em 65 a 75 caracteres de largura; `tabular-nums` em coluna numérica; corpo ≥ 1 rem.

- **Barra fixa só em dois lugares**: as ações do formulário no celular e a barra de seleção em lote, com
  `safe-area-inset-bottom` e o espaço reservado embaixo do conteúdo.

### 10.5 Movimento

- Movimento explica estado, relação ou feedback; tela de operação não tem coreografia de
  carregamento.
- Duração e curva são token: a escala de duração e de curva do Tailwind (`duration-150`, `ease-out`) conta
  como token; curva própria vira `--ease-<papel>` no `@theme` (o kit hoje não tem nenhuma), e `--animate-*`
  para a animação nomeada. Feedback 100 a 150 ms, estado 150 a 300 ms, overlay 300 a 500 ms; saída mais
  curta que a entrada.
- Animar só `transform` e `opacity`; nunca `transition: all`; `will-change` só durante a animação.
- **`prefers-reduced-motion` tem caminho por componente**: `motion-safe:`/`motion-reduce:` tiram
  deslocamento, parallax, loop e rolagem animada e mantêm a opacidade e a cor que carregam estado.
  O "kill global" (`* { animation-duration: 0.01ms !important }`) é proibido: apaga o feedback.
  _doc-lib/tailwindcss.md#hover-focus-and-other-states. Os popups, sheets e menus do registry animam
  pelo `tw-animate-css` e não levam patch por arquivo: um bloco do `styles.css`, sob
  `prefers-reduced-motion`, zera as variáveis de deslocamento, escala, rotação e desfoque
  (`--tw-enter-*`, `--tw-exit-*`) e deixa o fade; o `theme-contract.test.ts` cobra os três casos (sem
  kill global, sem escala e deslocamento, fade mantido; do lowcodejs, `DECISIONS.md` #1192).

```tsx
<PopoverPopup className="transition-[transform,opacity] motion-reduce:transition-opacity data-starting-style:opacity-0 motion-safe:data-starting-style:scale-95" />
```

- Nada pisca mais de três vezes por segundo; loop não essencial para fora da tela e pode ser
  pausado. Transição de navegação, se houver, só pela opção do router (página oficial não
  conferida).

### 10.6 Ação destrutiva

- Nunca imediata: **desfazer** (toast com ação) quando a recuperação é segura; **confirmação**
  (`ConfirmDialog`) quando é irreversível, cara ou em lote. AlertDialog não fecha por clique fora,
  fecha por Esc.
- A confirmação nomeia ação, objeto e consequência ("Remover a equipe Design?", nunca "Tem
  certeza?"); botões com verbo + objeto ("Excluir 5 posts" / "Manter"), nunca "Sim/Não/OK". O
  botão destrutivo usa a variante `destructive`; "Cancelar" nunca é `destructive`.

### 10.7 Texto de interface

Todo texto é chave de mensagem (`i18n.md`); a regra aqui é o conteúdo da chave:

- Botão diz verbo + objeto ("Salvar alterações"), nunca "OK", "Enviar", "Clique aqui"; o toast
  repete o verbo ("Publicar" → "Publicado"). Um termo por conceito no produto inteiro.
- Erro diz o que falhou, por quê (se útil) e como resolver; sem culpar, sem humor, sem código
  interno como mensagem principal.
- Carregando diz a operação ("Salvando…", reticência tipográfica).
- Caixa de frase em título e botão, nunca Title Case.
- Frase inteira por chave, com variável estruturada; nunca concatenar pedaços.
- Sem travessão em texto visível: reescrever com vírgula, dois-pontos, ponto ou parênteses.

### 10.8 Anti-padrões universais

Valem para qualquer identidade; o `docs/DESIGN.md` do projeto aponta para cá e acrescenta os dele.

- Card dentro de card, caixa dentro de caixa, card como contêiner padrão.
- Grade de cards iguais (ícone + título + texto) como estrutura da página; "métrica herói".
- Rótulo decorativo acima de título, numeração de seção "01/02/03", micro-UI falsa (pílula de
  status, "v0.6").
- Texto em gradiente, glass decorativo, neon, borda lateral colorida grossa em card ou alerta.
- Emoji ou caractere no lugar de ícone; famílias e espessuras de ícone misturadas.
- Conteúdo falso: lorem ipsum, "John Doe", "Acme", número redondo inventado, verbo-clichê.
- Toda ação como botão primário; mais de uma ação primária por área.
- Texto cinza sobre fundo colorido; seção de tema invertido no meio da página.
- `window.alert()`/`confirm()`; link para `#`; tela sem caminho de volta; 404 genérico do
  framework.
- Cursor personalizado, rolagem sequestrada, dica "role para baixo".
- Superfície do navegador sem tema (seleção, scrollbar, caret, anel de foco).

**Cara de gerador de interface** *(opinião da casa, sem página de biblioteca por trás,
`DECISIONS.md` #269)*: além da lista acima, estes sinais denunciam tela montada por IA e são desvio.
O `docs/DESIGN.md` do projeto diz o que usa no lugar, na identidade dele.

| Não fazer | Em vez disso |
|---|---|
| halo, brilho ou gradiente radial atrás de bloco | fundo liso; sobre foto, um véu só |
| quadradinho de ícone sobre cada item | número, verbo ou nada |
| grade de cards iguais repetida em toda seção | hierarquia: destaque e demais, ou o ritmo do tipo de conteúdo |
| eyebrow em caixa alta com `tracking` largo em toda seção | o título sozinho |
| botão em pílula repetido | um CTA primário por tela; o resto, link |
| hover que só faz `scale` | mudança de cor ou de opacidade |
| texto justificado | alinhado à esquerda, em medida de leitura (§10.4) |
| entrada animada e escalonada | nenhuma; só transição curta de cor (§10.5) |
| copy genérica ("Saiba mais", "Fique informado", "com sucesso") | verbo e objeto específicos (§10.7) |
| texto de slogan ou frase de efeito no hero | o que a coisa é e faz, em voz factual (§10.11) |
| serifada grande com itálico de efeito no título | sans neutra; hierarquia por tamanho e peso |
| hero gigante com parágrafo à direita e botão | conteúdo real primeiro: o produto, o dado, a tela |
| CTA escuro repetido a cada seção | um CTA por tela (linha acima) |
| fio colorido decorativo, ícone em círculo ou quadrado, sombra de enfeite, emoji | nada; o ícone só quando carrega informação, Phosphor |
| bloco de 3 colunas com ícone, título e texto | lista ou tabela do conteúdo real; destaque e demais |
| contador, depoimento ou logo de cliente inventado; fato sem fonte (número, prazo, nome, cargo) | no ar só dado com fonte; sem fonte o fato **some**, sem marcador, e volta quando o dono mandar a fonte (`DECISIONS.md` #831) |
| foto de banco de imagem; foto de pessoa sem consentimento | foto do dono, ilustração própria ou nenhuma |

### 10.9 Gráfico (Recharts pelo `chart` do shadcn)

- **Tipo**: todo gráfico tem o genérico do dado (`<Bar<MonthlyRevenue, number>>`) ou nasce de um
  helper tipado (`createHorizontalChart<T, X, Y>()`); sem isso `data` e `dataKey` caem em `any` e o
  `dataKey` errado passa no typecheck (_doc-lib/recharts.md#en-US/guide/typescript).
- **Cor** só por `var(--color-<chave>)`, a variável que o `ChartConfig` do `ChartContainer` gera a
  partir de `--chart-N`; nunca hex. `Bar` e `Scatter` sem `fill` saem pretos
  (_doc-lib/recharts.md, "O que muda a experiência"; _doc-lib/shadcn.md#chart).
- **Animação** fica em `isAnimationActive` `'auto'` (o padrão), que respeita
  `prefers-reduced-motion`; `isAnimationActive={true}` ignora a preferência do sistema e é proibido
  (_doc-lib/recharts.md#en-US/guide/animations; §10.5).
- **Carga**: gráfico fora do primeiro quadro entra por `lazy` + `<Suspense>` (§9.4).
- **Acessibilidade**: `accessibilityLayer` já é `true` na v3 e não se desliga (teclado e leitor de
  tela no tooltip); a raiz recebe `title` e `desc` com texto de `m.*()`
  (https://recharts.github.io/en-US/api/BarChart/). *(Opinião da casa, sem `_doc-lib` de WCAG)*:
  cor nunca é o único sinal entre séries (rótulo, legenda ou padrão junto, §10.4); o valor exato não
  depende só do hover do tooltip; gráfico que carrega informação essencial (não só tendência) tem a
  mesma informação numa tabela de dados, visível ou atrás de um "Ver como tabela".

### 10.10 Arrastar e reordenar (dnd kit)

- Peça nova de arraste nasce na geração `@dnd-kit/react` + `@dnd-kit/dom`, a que a doc manda adotar
  (_doc-lib/dnd-kit.md, "Pacotes e migração"): o `StatusBoard` (bloco `board`) e o `lib/dnd.ts` com
  os anúncios e os sensores (`DECISIONS.md` #897). A tabela do kit (`common/table/`, bloco opcional que
  só liga com `@tanstack/react-table` e `@dnd-kit/core`/`sortable`/`utilities` no `package.json`)
  continua na geração antiga até a migração, um commit só, pelo passo a passo de
  _doc-lib/dnd-kit.md#react/guides/migration (https://dndkit.com/react/guides/migration.md), com o
  teste de teclado de pé antes; o `kit.deps.json` declara as duas enquanto ela não sai.
- Nos projetos que já estão na API nova, `sensors` e `plugins` do `DragDropProvider` sempre na forma de função
  (`(defaults) => [...defaults, X]`): o array substitui o padrão e some com o `KeyboardSensor` e o
  plugin `Accessibility` (_doc-lib/dnd-kit.md#react/components/drag-drop-provider,
  #react/guides/sensors).
- Os anúncios e as instruções de leitor de tela do `Accessibility` saem do i18n
  (`Accessibility.configure({ announcements, screenReaderInstructions })` com `m.*()`); o padrão é
  em inglês (_doc-lib/dnd-kit.md, "O que muda a experiência").
- Teclado não é a alternativa de um ponteiro (§10.2): a lista reordenável tem também a ação
  "mover" por clique (menu "Mover para cima/baixo" ou os `MoveButtons` do kit).

---

### 10.11 Fluxo de design: tela nova, landing page ou mudança visual *(opinião da casa, `DECISIONS.md` #820, revisto na #828)*

O `craft` (`diego3g/craft`, `.claude/skills/craft*`) é a porta de entrada do design da casa; as
skills antigas viram apoio dentro das etapas dele. Tela nova, LP ou mudança visual passa por estas
etapas, nesta ordem, uma skill por etapa (`SKILLS-MAP.md`, "Por momento"). Em projeto de cliente, a
LP e o visual só entram neste fluxo por pedido do dono (§8, #852). Pular etapa é desvio; o que
a skill manda e a casa contradiz segue o cabeçalho de origem dela e "Quando a skill contradiz a casa"
(Base UI no lugar de Radix, Phosphor no lugar de lucide). `DESIGN.md` do craft é o `docs/DESIGN.md`
do projeto; o adaptador é o `html`, com a tela real em TanStack Start sobre `components/ui/` e prints
Playwright em 1280 e 375 px.

1. **Brief:** `craft-setup`, quando falta o `docs/DESIGN.md` (modelo em `_templates/docs/DESIGN.md`).
   Apoio: `hallmark` (verdade da marca e piso anti-genérico), `design-taste-frontend` em modo
   audit-first (olha o que existe antes de propor), `ui-ux-pro-max` (propõe paleta, par de fontes e
   estilo, só para o `docs/DESIGN.md`).
2. **A tela:** `craft`, que lê o brief, usa só peças de `components/ui/` e do kit e confere o próprio
   trabalho antes de mostrar.
3. **Estados:** `craft-states`, amarrado a `docs/RULES.md` e `docs/USER-FLOWS.md` e ao §8 do
   `docs/DESIGN.md` (carregando, vazio, erro, sucesso; dado longo, dado ausente, vários usuários).
4. **Opções:** `craft-explore`, só quando a direção está aberta ou o dono pede "opções": três
   propostas com prints para ele escolher. O board fica no scratchpad ou em `.evidencias/`, nunca em
   `src/`.
5. **Construir e corrigir:** `impeccable`, sobre `components/ui/` e o kit (§6).
6. **Token ou peça nova de kit:** `craft-system` e `craft-sync`, só para isso, e a mudança vai ao
   upstream, nunca ao projeto (`DECISIONS.md` #343). Paper, pen e Figma só se o projeto usar.
7. **Crítica no fim:** `craft-critique`, com `web-design-guidelines` (achados em `arquivo:linha`),
   `make-interfaces-feel-better` (superfície, tipografia, ícone) e `emil-design-eng` (movimento e
   gesto) como checklist; o filtro anti-slop é o `hallmark` e o lint `eslint/slop.js` (§6, "Lint de slop";
   o `sloplint` citado antes não existe).
8. **Ilustração de vitrine:** `stageshow`, só vitrine pública, nunca tela do produto.

`using-craft` é a skill de roteamento: `docs/DESIGN.md` ausente vai ao `craft-setup`; tela, ao `craft`;
"opções", ao `craft-explore`; revisão, ao `craft-critique`; token ou componente, ao `craft-system`;
estados, ao `craft-states`. **Edição pequena descrita exatamente** (trocar um texto, uma cor de token,
um espaçamento) não passa pelo fluxo: vai direto ao `impeccable`.

**Conteúdo real primeiro.** Escreva o texto, o dado e as telas reais antes do layout; a página
nasce do que existe. Voz factual (diz o que é e faz), sans neutra, hierarquia por tamanho e peso,
um CTA por tela, e só dado com fonte. O marcador `[dado do dono]` existe apenas em rascunho e em
proposta (`craft-explore`, board no scratchpad): **nunca em produção**; fato sem fonte some da página
no ar, sem marcador, e volta quando o dono mandar a fonte (`DECISIONS.md` #831). O que sobra de espaço
fica vazio, não preenchido por enfeite.

**Slop proibido** (a tabela completa, com o que fazer no lugar, está em §10.8): texto de slogan ou
frase de efeito; serifada grande com itálico de efeito; hero gigante com parágrafo à direita e
botão; CTA escuro repetido; fio colorido decorativo; ícone em círculo ou quadrado; blocos de 3
colunas com ícone; gradiente, brilho, sombra de enfeite, pílula, emoji; contador, depoimento ou
logo inventado; foto de banco de imagem; foto de pessoa sem consentimento. O dono reprovou esse
conjunto no maiyu.com.br.

**Evidência no PR de UI:** prints em desktop e em 375 px, antes e depois, e o relatório da
crítica (etapa 7) no corpo do PR (`tooling.md` §10.1). PR de UI sem os dois não sai do rascunho.

## 11. Teste de UI

A matriz por camada está em `architecture.md` §8; aqui fica o como do frontend. Sufixo separa o
runner (`DECISIONS.md` #113, C17): `<x>.test.ts(x)` é Vitest, ao lado do arquivo; `e2e/<fluxo>.spec.ts`
é Playwright. As regras de Playwright abaixo seguem `_doc-lib/playwright.md`; onde a casa escolhe
dentro do que a doc permite, a linha diz *(opinião da casa)*.

### 11.1 Vitest + Testing Library

- Hook e componente de `common/`, `-components/` com lógica, e todo `lib/<tema>.ts` não trivial têm
  teste. Ambiente `jsdom` declarado por arquivo. _doc-lib/vitest.md#config/environment.
- Componente se testa pelo que o usuário vê: `getByRole('button', { name })` e `userEvent`, nunca
  por classe nem por `data-testid` quando há papel. O nome vem da mesma chave (`m.*()`), nunca de
  string redigitada.
- Teste com Query: `QueryClient` novo por teste, com `retry: false`.
  _doc-lib/tanstack-query.md#guides/testing.
- Dado parcial por `fromPartial()` (`@total-typescript/shoehorn`), nunca `as` nem `fromAny()`.
- Lista e tabela têm um caso para cada um dos quatro estados (§10.1).
- **Hook que centraliza fiação repetida** (invalidar, avisar, navegar) tem teste próprio: o
  typecheck não vê a ligação removida.
- **Schema local** (o que `shared/` não cobre, em `lib/`) nasce com teste dos limites no mesmo
  commit: o tipo não vê um teto trocado.
- `afterEach(cleanup)` uma vez, no `vitest.setup.ts` do kit (`setupFiles` dos dois projetos do
  `vitest.config.ts`): sem `globals: true` no Vitest, a Testing Library não limpa o DOM sozinha, e
  a doc manda o `afterEach` de topo num arquivo de setup (_doc-lib/testing-library-react.md,
  _doc-lib/vitest.md#config/globals, `DECISIONS.md` #350); o `.test.tsx` não repete.
- Tempo por `vi.useFakeTimers()` com `vi.useRealTimers()` no `afterEach`.
  _doc-lib/vitest.md#mocking/timers.


### 11.2 Playwright

- **Seletor**: `getByRole(papel, { name })` → `getByLabel` → `getByText` → `getByTestId` só onde
  não há papel e nome estáveis (célula, canvas, item sem texto). CSS de classe/id e XPath nunca.
  O nome vem da mensagem compilada do idioma base:

```ts
import { m } from '../src/paraglide/messages'

await page.getByRole('button', { name: m.posts_form_save() }).click()
await expect(page.getByRole('alert')).toHaveText(m.posts_archived_conflict())
```

- **`data-testid`** (default do Playwright, sem configuração; nunca `data-test-id`) só existe
  onde um E2E lê (`DECISIONS.md` #113, C22).
- Sem espera fixa: nunca `waitForTimeout`, `sleep` nem `networkidle`. Espera é asserção web-first
  (`await expect(locator).toHaveText(x)`, nunca `expect(await locator.textContent())`),
  `waitForResponse` para fato de rede, `page.clock` para tempo.
- **Falha não se engole e rota não se solta à toa** (`DECISIONS.md` #931): `.catch()` que devolve
  `null`, `undefined`, `false`, `void 0` ou nada (`() => {}`, `function () {}`, `{ return null }`) esconde o erro que o
  teste devia ver, e
  `page.unroute(url, () => ...)` com função nova não remove nada, porque o Playwright tira a rota
  daquele handler, por identidade (_doc-lib/playwright.md#docs/network,
  https://playwright.dev/docs/api/class-page#page-unroute, aberta): guarde o handler numa constante
  ou chame `unroute(url)` sem ele. Cobrança: o bloco `e2e/**` do `eslint.config.js` do kit
  (`no-restricted-syntax`, mais `playwright/no-wait-for-timeout` para a espera fixa).
- Ator e helpers por fixture (`test.extend`) em `e2e/support/test.ts`; helpers por domínio em
  `e2e/support/<tema>.ts`; nada de Page Object com `new`, nada de função solta no spec. Sessão por
  `storageState` gravado num projeto `setup`.
- **Helpers do kit em `e2e/support/`** *(`DECISIONS.md` #1123, #1124)*, classes de método `static`, as
  mesmas em todo projeto: `BaseUi` (`base-ui.ts`: `pickOption`, `pickCombobox`, `pickMenuItem`, `toast`,
  `dismissOutside`; o popup do Base UI mora num portal, então a opção se procura a partir da página,
  _doc-lib/base-ui.md#react/overview/quick-start), `Keyboard` (`keyboard.ts`: `tabTo`, `roundTrip`,
  `focusRing`, cada um devolve o fato e o spec faz a asserção), `ListRow.find` (`list-row.ts`: a linha da
  tabela no desktop, o cartão no celular), `ScreenState` (`screen-state.ts`: o que ainda carrega e as
  telas de estado do kit, lidos pela fixture `expectScreen`) e `Shots.capture` (`shots.ts`: o print da
  evidência do PR em 1280 e 375 px, `deviceScaleFactor: 2`, `tooling.md` §10.1). O `e2e/support.spec.ts`
  prova a rede de erros e esses helpers no navegador, sem abrir tela do projeto. Helper que o projeto
  escreve e outro projeto também precisa sobe para cá.
- Isolamento: cada teste cria o próprio dado (prefixo + id único), pela API quando a tela não é o
  alvo, e limpa em `finally`; nenhum teste depende de ordem.
- **`page.route`** alcança só o que o **navegador** pede: o fetch do SSR, feito no Nitro, não passa
  por ele (_doc-lib/playwright.md#docs/network). A doc o recomenda para API de terceiro que o
  projeto não controla (gateway, CEP, mapa), com `route.fulfill`
  (_doc-lib/playwright.md#docs/best-practices, #docs/mock): esse é o uso livre. Contra o backend do
  próprio projeto *(opinião da casa)*, só para o que ele não produz sob demanda (5xx, latência para
  ver o esqueleto, offline); sucesso simulado do próprio backend é proibido, porque o E2E existe para
  pegar a costura com ele. O 5xx real do backend, porém, reprova o teste (a fixture `errors` de
  `e2e/support/test.ts`): o spec que **espera** o erro de servidor (a lista com "Tentar de novo") o
  declara pela opção `expectedApiErrors` da fixture (ou, no corpo do teste,
  `errors.allow({ kind: 'api', status: 503, url: /\/members/ })`), com status e padrão do endereço, e só esse
  erro, com o `console.error` que o navegador loga por ele (e o `HTTPError` do kit com o mesmo status,
  que o router loga no erro de um `loader`, `DECISIONS.md` #743), deixa de reprovar naquele teste
  (`test.use({ expectedApiErrors: [[{ status: 503, url: /\/members/ }], { scope: 'test' }] })`,
  dentro do `describe` do caso; lista leva o escopo,
  _doc-lib/playwright.md#docs/test-fixtures, "Fixtures-options", `DECISIONS.md` #731). Declarar e
  não receber o erro reprova também. Rota não precisa de `unrouteAll`: cada teste recebe contexto novo, e o
  `route` morre com ele.
- **Viewports** *(opinião da casa, `DECISIONS.md` #266)*: três projetos de viewport rodam os mesmos
  specs: `mobile` 360×740 com toque (`devices['Pixel 5']` com o viewport trocado), `tablet` 768×1024 e
  `desktop` 1440×900, cada um dependendo do `setup`. O `responsive.spec.ts` abre toda tela de cada
  perfil (visitante e cada papel) e reprova rolagem horizontal (`scrollWidth > clientWidth`), texto
  cortado sem `truncate`/`line-clamp` intencional e violação `serious`/`critical` do axe; o
  `touch-targets.spec.ts` roda só no `mobile` (§10.2). Projeto, dispositivo e viewport:
  _doc-lib/playwright.md#docs/test-projects (https://playwright.dev/docs/test-projects, aberta),
  #docs/emulation (https://playwright.dev/docs/emulation, aberta). Quando roda (fase final do plano,
  e a rodada antes de todo PR): `tooling.md` §7 e §10.1.
  **Site sem backend** (vitrine): com `E2E_API_URL` vazia o config não cria `setup` nem `cleanup`, nenhum
  projeto depende deles e só o app sobe; as specs públicas (`pages`, `touch-targets`, `a11y`, `locale`,
  `responsive`) rodam sem API e sem banco (`scripts/e2e-config.test.ts` carrega o config nos dois modos).
  `dependencies` só existe onde há projeto de preparação a esperar: _doc-lib/playwright.md#docs/test-projects
  (https://playwright.dev/docs/test-projects, aberta).
- **Axe mede depois das animações de tempo, não das de rolagem** (`DECISIONS.md` #429). A fixture
  espera `document.getAnimations()` terminarem antes de medir contraste, filtrando as infinitas e as
  que não correm na `DocumentTimeline`: animação ligada à rolagem (`animation-timeline: scroll()`,
  como o `scroll-fade` do `CodeBlock`) nunca termina sozinha e travava o teste até o tempo acabar.
  Página da Web Animations API (`Animation.timeline`) não conferida: não coberto pela `_doc-lib`.
- **Axe ignora o interior de iframe de terceiro** *(opinião da casa, `DECISIONS.md` #268)*: vídeo e
  player embutidos têm marcação que não é do projeto. A fixture exclui o conteúdo e mantém o próprio
  `<iframe>` (título, tamanho) checado: `new AxeBuilder({ page }).exclude({ fromFrames: ['iframe', 'body'] })`.
  O axe-core não está em `_doc-lib`: não coberto. Contexto de `fromFrames`:
  https://github.com/dequelabs/axe-core/blob/develop/doc/context.md (a página do GitHub responde 403
  neste ambiente; lido o mesmo arquivo cru em raw.githubusercontent.com, que cita `fromFrames`).
  O `exclude()` do `AxeBuilder` está em _doc-lib/playwright.md#docs/accessibility-testing.
- **Sonda de rotas e páginas** *(opinião da casa, `DECISIONS.md` #305)*: `e2e/pages.spec.ts` lista
  toda página pública (cada slug do seeder) e abre cada uma nos três idiomas e nos três viewports,
  exigindo o status da navegação (`response.status()`) `200`, um `h1`, o `lang` do idioma, nenhuma
  rolagem horizontal, console limpo e nenhum 5xx da API. URL inexistente, na raiz e com prefixo de
  idioma, e slug inexistente de cada detalhe exigem `404` no status, não só a tela de "não
  encontrado". No painel, cada recurso é **criado e editado pelo formulário** uma vez: dado criado
  só pela API no setup deixa passar o formulário que manda um formato que o validator recusa. No
  academy, com a suíte antiga verde, essa sonda achou cinco bugs: turma que o painel não criava nem
  editava (data em ISO contra validator `YYYY-MM-DD`, `backend.md` §4.4), URL desconhecida com
  `200` (§5), botão estourando a 360 px em `es` e `en`, `hreflang` da raiz sem a barra (SEO,
  abaixo) e uma mensagem de "não encontrado" no lugar de "é da turma".
- **Specs de sessão do kit** *(bloco `painel`, `DECISIONS.md` #491)*: `e2e/session.spec.ts` (credencial
  errada, entrada pelo formulário com `?redirect=` honrado e `//outro-site` recusado, guarda inversa,
  saída com confirmação, sessão que vence no meio do uso) e `e2e/panel-shell.spec.ts` (tema que persiste no
  cookie, idioma que mantém a rota, gaveta no celular, link de pular, axe na entrada em claro e escuro; o
  axe do perfil e das outras telas do painel é do `panel-pages.spec.ts`, abaixo) são o mesmo arquivo em
  todo projeto, com `support/session.ts` (`SessionPage`). O nome de cada
  controle vem da chave do JSON de mensagens (`import ptBR from '../messages/pt-BR.json'`, `ptBR.kit_sign_out`) e
  não de `src/paraglide/messages`: depois do `vite build` essa pasta é um módulo virtual que o carregador do
  Playwright não importa (`Only URLs with a scheme in: file, data, and node`). Cada entrada
  pelo formulário conta no limite da conta (20 por hora): só entra pelo formulário onde ele é o assunto,
  sempre com o administrador da plataforma de `auth.setup.ts`, e o resto usa o `storageState`. O papel
  errado devolvido a `homeOf` não tem spec do kit, porque o kit não traz rota de área: é do projeto.
- **Limiter ligado no E2E** *(opinião da casa, `DECISIONS.md` #305)*: desligar o limiter é testar
  outro servidor, e o E2E inteiro sai de um IP só, então o sexto cadastro da rodada (ou a segunda
  rodada na mesma hora) leva 429. Cada teste ganha um endereço de cliente próprio, da faixa de teste
  `198.18.0.0/15` (RFC 2544), no `X-Forwarded-For` das requisições do navegador à API, por
  `context.route('<api>/**', (route) => route.continue({ headers: { ...route.request().headers(),
  'x-forwarded-for': ip } }))` (_doc-lib/playwright.md#docs/network,
  https://playwright.dev/docs/network, "Modify requests", aberta). Não por `extraHTTPHeaders`: no
  Chromium ele vira cabeçalho da página, a requisição ganha preflight de CORS, e a API, que lista os
  próprios cabeçalhos, recusa. Funciona porque o backend da rodada confia no loopback
  (`TRUSTED_PROXIES=loopback`, `backend.md` §6.2), como o Traefik em produção. Esse `route` não
  simula resposta do backend, só identifica o cliente: não fere a regra de `page.route` acima. O
  fetch do SSR não passa por ele e continua no IP do Nitro.
- Todo spec termina sem erro de console inesperado (fixture `errors`); fluxo crítico roda
  `@axe-core/playwright` (falha em violação séria ou crítica) e tem um caso com
  `reducedMotion: 'reduce'` e viewport de 320 px.
- Formulário crítico em quatro tempos: vazio, inválido, 409/422 no campo, válido (com F5 e duplo
  clique gerando uma requisição só, e 5xx com "Tentar de novo").
- Configuração do runner (`forbidOnly`, `retries: 0`, trace na falha, credencial por env) e o
  comando da rodada: `tooling.md` §7.
- **Todo spec E2E reprova** erro de hidratação, console, `pageerror`, 5xx e requisição duplicada fora do
  `allow()` *(`DECISIONS.md` #1120, #1121)*: o coletor é o `ErrorCollector` de
  `e2e/support/error-collector.ts`, ligado pela fixture `errors` de `e2e/support/test.ts` à página de
  todo teste (e, pela `watch`, à página aberta à mão). `errors.allow({ kind, ... })` declara o erro
  esperado: `api` (status e endereço; o mesmo que a opção `expectedApiErrors`), `duplicate` (endereço) e
  `console`, `pageerror` e `hydration` (texto). Erro declarado que não vem reprova, como o não
  declarado que vem. Hidratação é categoria própria e não se libera por regra de `console`: no build de
  produção, que é o da rodada, ela chega como `Minified React error #418` (e 419, 421 a 425), pelo
  console ou num `pageerror`, e o coletor classifica os dois. Requisição duplicada é o mesmo `GET` de dado (`fetch`/`xhr`) duas vezes em menos de 1 s no
  mesmo documento (`e2e/support/repeated-reads.ts`); documento novo, escrita no meio e leitura que
  voltou com erro zeram a conta.
- **Axe nos dois temas, sem rolagem lateral a 320 px e alvo ≥ 24 px** também nas telas do painel, por
  conta *(`DECISIONS.md` #1122)*: `e2e/panel-pages.spec.ts` (bloco `painel`) abre cada rota de cada seção
  `## panel: <conta>` de `e2e/support/pages.md` com a sessão daquela conta. A conta é um nome das contas
  do E2E do projeto (`e2e/support/project-accounts.ts`, `E2eAccountsStore.named`), nunca um papel fixo no
  spec: o mesmo arquivo serve ao projeto que separa acesso por papel, por grupo ou por dono do registro.
  A rota que a conta não alcança reprova na fixture `expectScreen` (`h1` hidratado, nada carregando,
  nenhuma tela de estado do kit no lugar da página, caminho ainda o pedido), em vez de "acesso negado"
  ser medido como se fosse a página. Fixture chamada `expect<O quê>` conta como asserção para o lint
  (`playwright/expect-expect`, `assertFunctionPatterns` no bloco `e2e/**` do `eslint.config.js`).
  `pages.md` sem seção de painel, seção sem rota e conta repetida param a rodada.

---

## Decisões de forma

- **Query key factory: arquivo central com seção por módulo** (§2.1; `DECISIONS.md` #78, substitui
  a #9); `queryOptions` e mutations por módulo (#113, C3).
- **`components/ui/` editável com `// casa:`** (§6; #113, C10).
- **Par `index`/`index.lazy` como convenção de forma**, não como mecanismo de chunk (§1.3).
- **`verbatimModuleSyntax` desligado no frontend**: a doc do TanStack Start avisa que ligado ele pode
  vazar bundle de servidor para o cliente (_doc-lib/tanstack-start.md#build-from-scratch,
  `tooling.md` §3, `DECISIONS.md` #319). O `import type` continua cobrado pelo
  `consistent-type-imports`.
- **Semicolon/prettier**: `tooling.md` §5, a mesma régua no frontend e no backend.
