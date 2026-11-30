# Migrações pendentes por projeto

## Todos os projetos — nomes em inglês (`DECISIONS.md` #120)

| Hoje | Vira | Como |
|---|---|---|
| `_padroes/` | `_standards/` | `node <maiyu-pattern>/scripts/sync-to-project.mjs .` cria a pasta nova; apagar `_padroes/` no mesmo commit |
| `.claude/skills/maiyu-padrao/` | `.claude/skills/maiyu-standards/` | idem; apagar a pasta antiga |
| referência a `_padroes/…`, `arquitetura.md`, `DECISOES.md`, `MIGRACOES.md` em `CLAUDE.md`, `AGENTS.md`, comentários e scripts (`sync:check`, `pattern:check`) | nome novo | busca e troca no mesmo commit |

## lowcodejs — rows tipadas (`architecture.md` §10)

| Hoje | Vira |
|---|---|
| valor de row como objeto solto, conferido com `typeof`/`instanceof` nas rotas de rows, no model-builder e no front | `FieldValue` (união discriminada por `FieldType`) e `Row`, em `shared/src/dynamic/` |
| schema da tabela dinâmica montado em lugares diferentes no back e no front | um `RowSchemaBuilder.build(fields)` em `shared/`, usado pelos dois lados |
| conversão para Mongo/Postgres espalhada | lookup por `FieldType` dentro do repository da row de cada driver |

## Todos os projetos — versões (`DECISIONS.md` #121)

| Projeto | Hoje | Vira |
|---|---|---|
| adacaibs (backend e frontend) | `typescript-native: npm:typescript@^7` para o typecheck | sai o alias; typecheck com `typescript@~6` |
| interclasse (backend e frontend) | `npm:@typescript/typescript6` | `typescript@~6` direto |
| lowcodejs backend | `typescript@^7` | `typescript@~6`, corrigindo o que o 7 permitiu |
| lowcodejs frontend, matiscraft | `typescript@^5.x` | `typescript@~6` |
| lowcodejs backend | `mongodb@^7.7` | última major do driver, ajustando a API |


## Todos os projetos: régua de 2026-10 (`_map/scan-2026-10/application/`)

Vale para o projeto que tiver o item; cada linha aponta a regra dona.

| Hoje | Vira | Regra |
|---|---|---|
| tipo `I<Nome>`, enum `E_<NOME>` (ex.: `E_AREA_CAPABILITY` no lowcodejs) | sem prefixo: `AreaCapability`, `AREA_CAPABILITY` | `typescript.md` §4 |
| enum em `lib/entity.ts` ou `core/entity.ts` | `shared/src/enums/<nome>.ts`; rótulo em `lib/labels.ts` | `typescript.md` §4 |
| `lib/utils.ts` com `cn()` | `lib/cn.ts`, só com `cn()` | `typescript.md` §6 |
| `src/validators/`, `lib/validator.ts` no frontend e script `validators:check` de paridade | validator único em `shared/`; o `validators:check` do **frontend** sai; o do backend Adonis fica (paridade entre `app/validators/` e o shared, `DECISIONS.md` #326, #359) | `architecture.md` §9 |
| tipo de resposta montado pelo model ou redigitado no frontend | schema `…Response` em `shared/src/responses/` e presenter no backend | `architecture.md` §10 |
| `ensureQueryData` no loader | `context.queryClient.query()` com a fábrica de `queryOptions` | `frontend.md` §1.3 |
| `data-test-id` | `data-testid`, só quando não há papel e nome acessível | `frontend.md` §11 |
| edição por `?mode=edit` | rota `$id/edit` | `frontend.md` §1.2 |
| `robots.txt` em `public/` | rota de servidor `robots[.]txt.ts` | `frontend.md` §9.7 |
| E2E `<ação>.spec.ts` | `<ação>.e2e.spec.ts` | `architecture.md` §3 |
| `<nome>-contract.service.ts` | `<nome>.contract.ts`; contrato só para I/O externo, o resto vira classe concreta | `solid.md` §2 |
| hook em `backend/.husky` | `.husky/` na raiz, um para o repositório | `tooling.md` §6 |
| `npx commitlint@N` em hook ou script | `pnpm exec commitlint`, versão da devDependency da raiz | `tooling.md` §6 |
| espera do MinIO por `sleep` | espera pelo estado (o bucket existe e responde) | `tooling.md` §7 |
| deploy por workflow (`main.yml`, `main-docker-*`, `main-deploy-coolify.yml`, imagem no Docker Hub) | recurso do Coolify que constrói do Git com *Auto Deploy* e healthcheck em `/health-check`; secrets de deploy apagados do Actions (#290) | `tooling.md` §8.3 |
| qualquer `.github/workflows/` (CI de PR, push, imagem, deploy) | nada: hook local, rodada de suítes antes do PR e *Auto Deploy* do Coolify; o sync apaga a pasta e a proteção de branch perde o check do Actions (#298) | `tooling.md` §7, §8.1, §9 |
| `docs/adr/`, `<projeto>-threat-model.md`, `.specs/STATE.md` (`AD-xxx`), `LESSONS.md` | `docs/DECISIONS.md`, `docs/SECURITY.md` §2, `docs/MEMORY.md` | `documentation.md` §1 |


Gerado a partir de `_standards/_map/*.md` (seções Desvios do padrão) e de `architecture.md` (tabelas
"Migração estrutural"). Linhas
ordenadas por risco — segurança/comportamento primeiro, estilo depois.

Vale para todos: `.claude/settings.json` ganha `enabledPlugins` com `superpowers`,
`claude-code-setup` e `claude-security` (`@claude-plugins-official`, `AGENTS.md`); `.gitignore` ganha
`CLAUDE-SECURITY-*/` (`tooling.md` §9, §10.4).

Vale para todos: data só por Luxon e ícone só por Phosphor (`tooling.md` §0.1). `date-fns` sai dos
frontends de simple-hub, adacaibs, matiscraft, academy, lowcodejs e manganga e dos backends de
matiscraft e lowcodejs; `lucide-react` sai do matiscraft (o `frontend-old` do manganga já saiu, em `e7bdde2`); `zod` deixa de ser proibido (`DECISIONS.md` #241): fica no matiscraft (Fastify), onde já é o schema, e entra no frontend e no `shared/` de todos.

Vale para todos, schema (`DECISIONS.md` #241): Zod no frontend e em `shared/`, em qualquer projeto;
VineJS só no backend Adonis (simple-hub, adacaibs, interclasse, academy). No Fastify (lowcodejs,
matiscraft) o Zod vale também no backend. `@vinejs/vine` sai de frontend, `shared/` e Fastify, e o
ESLint ganha `no-restricted-imports` dele nesses três lugares; `yup` segue proibido. Cada schema
Zod é lido na doc em `_doc-lib/zod.md#basics` e `#api`.

Vale para todos: backend e frontend que ainda não expõem o próprio `GET /health-check`
independente criam o seu (`architecture.md` §7, obrigatório). Estado em 2026-10-14:

| Projeto | Backend | Frontend | O que fazer |
|---|---|---|---|
| simple-hub | `/health-check` | `/health-check` | Nada |
| adacaibs | `/health-check` | `/health-check` | Nada |
| interclasse | `/health-check` | `/health-check` | Nada |
| lowcodejs | `/health-check` | `/health-check` | Nada |
| academy | `/health-check` + `GET /health` (revisão da imagem) | `/health-check` + alias `src/routes/health.ts` | Remover `/health` dos dois lados e apontar o healthcheck do recurso no Coolify para `/health-check`; a prova de revisão saiu com o deploy por workflow (`tooling.md` §8.3, #290) |
| manganga | sem rota (`backend-old/` em Fastify; nasce no `backend/` Adonis) | `src/routes/health.ts` | Criar no `backend/`; renomear a do front para `health-check.ts`; `Dockerfile-production` e deploy apontam para `/health-check` |
| matiscraft | **sem rota**; o compose de produção sonda `/health-check` e o container nunca fica saudável | sem rota; o compose sonda `/` | Criar as duas rotas; probe do frontend para `/health-check` |

## Todos os projetos: `doclib:check` (`DECISIONS.md` #1080)

O sync traz `scripts/doclib-check.mjs` e o `.husky/pre-commit` que o chama com `--staged`, e a `_doc-lib/`
com ids e blocos ` ```doclib `. Neste primeiro ciclo toda regra é `warn`: o commit lista e passa. No
próximo o upstream troca para `error`, então o achado de agora é tarefa. A troca só acontece depois das
quatro condições de `tooling.md` §11.4 (#1134); o sync que traz o runner dos quatro estados do `--hook`
(#1131) e o `doc:` do `pattern:check` (#1132) não pede nada do projeto além de ser aplicado.

| Hoje | Vira | Como achar |
|---|---|---|
| raiz sem `doclib:check` | `"doclib:check": "node scripts/doclib-check.mjs"` no `package.json` da raiz, e o `check` da raiz começando por `pnpm doclib:check && ` | o `--check` do sync lista `doclib-script:` (informativo neste ciclo) |
| achado `warn` do `pnpm doclib:check` | linha em `docs/TASKS.md` por id (`zod#14`, `tanstack-query#22`...), corrigida antes do próximo sync | `pnpm doclib:check`; cada achado cita `_doc-lib/<lib>.md#<entrada>` e a URL |
| commit, PR e comentário de "por quê" que citam a decisão pela âncora | citam o id (`zod#15`) junto da entrada | revisão |

Achados conhecidos ao entrar (rodado do upstream com `--doc-lib`). Os que vêm do kit somem com o próprio sync
(`tanstack-query#22` no `-use-session-expiry-redirect.test.ts`, `vinejs#1` no `slug.unit.spec.ts`,
`react-hook-form#2` no `use-field-validation.test.tsx`). Os do projeto:

| Projeto | Achados do projeto |
|---|---|
| adacaibs | `react-hook-form#2` 1 (`contact-form.tsx`, campo `message`) |
| curupira | `react-hook-form#2` 1 (`status-form.tsx`, campo `message`), `tailwindcss#23` 1 (`styles.css`, `@layer components`) |
| delivery | nenhum |
| lowcodejs | `react-hook-form#2` 4 (campo `type`), `zod#14` 3 (`shared/src/validator.ts`), `tailwindcss#26` 3 (kanban), `playwright#28` 2, `playwright#41` 1, `tanstack-start#2` 1 (`frontend/tsconfig.json`) |

## Todos os projetos: invalidação pelo nome do recurso e dados do frontend (`DECISIONS.md` #1090 a #1098)

O sync troca a forma de invalidar o cache e liga quatro regras de lint. Nada disso mexe em banco nem em
API; quebra o `typecheck` e o `lint` do frontend até o projeto ajustar o que é dele, no mesmo PR do sync.

**1. O mapa (`frontend/src/hooks/tanstack-query/_query-keys.ts`, ponto de extensão).** O kit passa a importar
`keyFamilies` desse arquivo (`integrations/tanstack-query/invalidate.ts`). Sem a exportação o `typecheck` para em
`invalidate.ts` (`TS2305: has no exported member 'keyFamilies'`). O projeto que já tem o esqueleto do kit não
muda nada; o que tem mapa próprio (`FAMILIES` e `DEPENDENTS`) exporta
`export const keyFamilies = new KeyFamilies(FAMILIES, DEPENDENTS)` (de
`#/integrations/tanstack-query/query-key-factory`) e apaga `familyOf`, `dependentsOf`, `familiesOf` e o
`type Resource` local: o tipo agora é o `Resource` de `invalidate.ts`, tirado do mapa. O sync avisa
`extension-stale:` nesse arquivo; depois do merge, `--ack-extension=frontend/src/hooks/tanstack-query/_query-keys.ts`.

**2. Quem escreve nomeia o recurso.** O nome é uma família do mapa (`'administrator.posts'`), e os dependentes
vêm dele:

| API antiga | Vira |
|---|---|
| `useResourceForm({ invalidate: <chave>, alsoInvalidate: [...] })` | `invalidate: '<módulo>.<recurso>'`; a linha `alsoInvalidate` sai |
| `useMutationForm({ invalidate: [<chaves>] })` e `writeFeedback({ invalidate: [<chaves>] })` | `invalidate: '<módulo>.<recurso>'`; no `writeFeedback` passa a ser opcional |
| `useArchiveActions({ families: [...] })` | `resource: '<módulo>.<recurso>'` |
| `<BulkArchive queryKey={...}>` | `resource="<módulo>.<recurso>"`. O `onSuccess` que invalidava os dependentes a cada item da mutação sai: o `BulkArchive` invalida o recurso e os dependentes uma vez, no fim |
| `useInvalidate()([<chaves>])` | `useInvalidate()('<módulo>.<recurso>')` |
| `queryClient.invalidateQueries({ queryKey })` na tela ou no hook | `ResourceInvalidation.run(queryClient, '<módulo>.<recurso>')` (serve dentro de efeito, com o `queryClient` de dependência) ou `useInvalidate()`. O lint reprova a chamada crua fora de `invalidate.ts`, `list-cache.ts` e `mutations/account.ts` |

Chave que hoje se invalida e não é família (só as listagens de um recurso, por exemplo) entra no mapa com
nome próprio, `'<módulo>.<recurso>.list': queryKeys.<módulo>.<recurso>.lists()`, com a linha de dependentes.
Os hooks de escrita de um recurso podem sair de `ResourceMutations.crud` e `.trash` (#1091); os que o projeto
já tem continuam valendo.

**3. Lint novo.** Reprova, com a troca na mensagem: caminho da API montado com template, `+` ou `concat`
(o id vai em `params`); `loaderDeps: ({ search }) => search` (vira `ListDeps.of(<Validator>, search)` ou só as
chaves que o loader lê); `Date.now()` e `new Date()` no render de componente; `localStorage` fora de
`lib/local-store.ts` (vira `LocalStore`).

O relógio no render reprova no corpo do componente, no JSX fora de prop `on<Evento>`, e no que o React chama
durante o render: `useState(new Date())`, `useState(() => new Date())`, `useReducer` e a fábrica do `useMemo`.
Handler e efeito passam. Os dois casos que aparecem nos projetos:

| Caso | Vira |
|---|---|
| ano do rodapé, `{new Date().getFullYear()}` | `currentLocalYear()` de `lib/i18n.ts` lido no `loader` da rota (ou do layout) e entregue ao rodapé por `useLoaderData()`; na virada do ano o servidor e o navegador mostram o mesmo |
| calendário ou datepicker, `useState(new Date())` ou `useState(() => new Date())` para o mês aberto | o mês nasce do valor do campo (`useState(value)`) ou do `now` que o `loader` devolve; sem valor, o "hoje" é lido no handler que abre o calendário (`onOpenChange`) ou depois do `useHydrated()` |

Medido com a regra do kit sobre os `.tsx` das referências: adacaibs 1 (`routes/_public/-components/footer.tsx:139`,
o ano); lowcodejs 4 (`components/common/datepicker/datepicker.tsx:180`,
`components/common/dynamic-table/auto-save-status.tsx:29`, `table-calendar-view.tsx:80` e
`table-gantt-view.tsx:105` em `routes/_private/tables/$slug/-components/table-views/`). Nenhum é falso
positivo: todos leem o relógio no render.

**4. Formulário, tabela e trilha.** Não quebram nada: o `useMutationForm` aceita validator que transforma, o
"Tentar de novo" espera a mutação e o formulário salvo deixa de pedir "sair sem salvar" (#1096). Onde a tela faz
`onRowClick={(row) => navigate(...)}` no `TableGrid`, troca por
`rowLink={(row) => linkOptions({ to: '<rota>/$id', params: { id: row.id } })}` (#1094): a célula do nome vira o link e a linha deixa de ser clicável fora dela; a rota de `$id` troca
`crumb: Breadcrumbs.detail` por `crumb: Breadcrumbs.record<Registro>((registro) => registro.name)` (#1095).
Layout de painel com `QueryErrorResetBoundary` + `ErrorBoundary` próprios tira o par: o `PanelShellContent` já
monta o `QueryBoundary` (#1098).

| Projeto | Hoje | Vira |
|---|---|---|
| adacaibs | `_query-keys.ts` com `FAMILIES`, `DEPENDENTS`, `familyOf`, `dependentsOf`, `familiesOf` e `_query-keys.test.ts` sobre `familiesOf`; 14 formulários com `invalidate: familyOf(...)` + `alsoInvalidate: dependentsOf(...)`; 8 `bulk-actions.tsx` com `queryKey={familyOf(...)}` e `onSuccess: () => invalidate(dependentsOf(...))`; `familiesOf` em `storages/-components/{upload,row-actions,detail}.tsx`; `invalidateQueries` cru em `contacts/-components/detail.tsx`; 15 rotas com `loaderDeps: ({ search }) => search` | os passos 1 a 3. Conferido numa cópia do projeto: com `keyFamilies` exportado e as chamadas trocadas, o `tsc` não acusa nenhum arquivo do kit, e o que resta são os imports antigos de `_query-keys` nas telas. O teste do mapa passa a exercitar `keyFamilies.familiesOf` |
| lowcodejs | `invalidate.ts` próprio com `DEPENDENTS` por tupla, `useResourceForm` com `invalidate: [queryKeys.x.all]`, `invalidateQueries` cru em 11 arquivos fora de `invalidate.ts` (`hooks/use-chat-socket.ts`, `routes/_private/user-metadata-groups/**`, `routes/_private/tables/**`, `lib/mutation-feedback.ts`, `hooks/use-resource-form.ts`, `components/common/action-dialog/action-dialog.tsx`) | ao receber este lote: o mapa vira `keyFamilies`, as tuplas de dependente (`['row', slug, id]`) viram família nomeada ou ficam em `list-cache.ts`, e os passos 2 e 3 |
| demais | esqueleto do kit em `_query-keys.ts` | só o passo 2 nas telas que passam chave crua, e o passo 3 |

## Todos os projetos — escopo de tenant fechado fora de requisição (`DECISIONS.md` #1010 a #1013)

Depois do sync, ler ou gravar tabela de tenant (`TenantScoped`, `CustomerScoped`, `TenantScope.reads`/
`writes`/`readsOwned`/`writesOwned`/`*TargetOf`) fora de requisição sem declarar o escopo lança
`TenantScopeMissingError`. Os do kit já declaram; os do projeto quebram até declarar.

| Hoje | Vira | Como achar |
|---|---|---|
| comando `ace` do projeto que lê ou grava dado de tenant | `override async run() { await TenantScope.system(() => this.<passo>()) }`, ou `TenantScope.of(tenantId, ...)` por tenant | `rtk grep -l "extends BaseCommand" backend/commands` e, em cada um, se toca repositório, use-case ou model de tabela com `tenant_id` |
| job do projeto (`extends Job`) | `TenantScope.of(this.payload.tenantId, () => ...)`; o tenant entra no payload no `dispatch` | `rtk grep -l "extends Job" backend/app/jobs` |
| listener de `emitter.on` que chama use-case ou repositório | evento leva `tenantId`; o listener (ou o job que ele enfileira) declara `of` | `rtk grep -n "emitter.on\|emitter.listen" backend/start backend/app` |
| seeder do projeto e `DemoProject.seed`/`purge`, `ProjectE2eAccounts.link`, `ProjectE2eCleanup` | o kit já chama dentro de `system`; seeder próprio declara `system` no `run` | `rtk grep -l "extends BaseSeeder" backend/database/seeders` |
| `backend/database/seeders/user.seed.ts` (ponto de extensão: o sync não o reescreve e acusa `extension-stale`) | merge à mão do modelo: `run()` chama `TenantScope.system(() => this.populate())`; depois `--ack-extension=backend/database/seeders/user.seed.ts` | o `--check` lista `extension-stale: backend/database/seeders/user.seed.ts`; até o merge, o `db:seed` (que roda em todo deploy) lança `TenantScopeMissingError` se o seeder tocar dado de tenant |
| `TenantScope.system`/`of` chamado em use-case, controller, service ou middleware do projeto | lança dentro de requisição, também depois de `JobDispatch.outsideRequest` (#1012, #1013), e o `pattern:check` reprova `tenant-scope-declaration` (também índice, desestruturação, apelido e import renomeado de `TenantScope`); o escopo da requisição já basta, e job do projeto despachado de uma requisição sai por `JobDispatch.outsideRequest` | `rtk grep -n "TenantScope\|JobDispatch" backend/app backend/start` e `pnpm pattern:check` |
| `setInterval`, worker próprio, script em `scripts/` que faz boot do app | declarar `system` ou `of` em volta do trabalho | `rtk grep -n "setInterval\|app.booted\|container.make" backend/scripts backend/app` |
| spec unitário que roda use-case com repositório em memória sem `within(...)` | `asSystemProcess(group)` de `#tests/http-context-fixtures`, ou `TenantScope.of` no teste | rodar `node ace test unit`: o teste que falha com `TenantScopeMissingError` é um deles |
| fixture de e2e que chama repositório fora de requisição | `TenantScope.system(() => ...)` na fixture | rodar `node ace test functional`, mesmo critério |
| spec do projeto que atribui `OptimizeImageJob.dispatcher` | o campo ficou privado (#1013): `await OptimizeImageJob.dispatchingWith(fake, async () => { ... })` | `rtk grep -n "OptimizeImageJob.dispatcher" backend` (o tsc também acusa) |
| middleware de servidor do projeto em `start/kernel.ts` | o kit põe `#middleware/tenant-request.middleware` em primeiro no `server.use`; ninguém vem antes dele | conferir a ordem do `server.use` depois do sync |
| listener do projeto em `storage:uploaded` | o payload ganhou `tenantId` (#1011); job do `OptimizeImageJob` pendente no formato antigo falha no validator e não volta | ler o payload novo em `start/events.ts` |

## Todos os projetos: Tab preso no modal em rajada (`DECISIONS.md` #991)

O sync traz `frontend/src/lib/popup-keys.ts` e oito entradas novas no `scripts/ui-patches.json`
(`ui/dialog`, `ui/sheet`, `ui/alert-dialog`: o import de `PopupKeys` e `onKeyDownCapture={PopupKeys.trapTab}`
no Popup; `ui/dialog` e `ui/sheet` também `onKeyDown={PopupKeys.keyDown()}`). Depois do sync, o `check-ui-patches` reprova até rodar `node frontend/scripts/check-ui-patches.mjs --fix`
e o Prettier nos três arquivos; é uma vez por projeto.

| Projeto | Hoje | Vira |
|---|---|---|
| lowcodejs | `lib/popup-keys.ts` próprio, com `popupKeyDown`, `onActivateKey` e `trapTab` soltos (+ `lib/popup-keys.test.ts` e o `dom-target`) | o sync sobrescreve os dois arquivos com os do kit, que expõem só a classe `PopupKeys` (`trapTab`, `keyDown`, `onActivateKey`, `tabbables`). **No mesmo PR do sync**, antes do `typecheck`: (1) os cinco importadores de `onActivateKey` trocam `import { onActivateKey } from '#/lib/popup-keys'` por `import { PopupKeys } from '#/lib/popup-keys'` e `onActivateKey(` por `PopupKeys.onActivateKey(`: `src/extensions/apps/modules/passwords/channel-sidebar.tsx:31` (uso :97), `src/components/common/rich-editor/table-picker.tsx:8` (:90), `src/routes/_private/tables/$slug/-components/gantt/gantt-bar.tsx:18` (:78), `src/routes/_private/tables/$slug/-components/kanban/kanban-row-description.tsx:3` (:71), `src/routes/_private/tables/$slug/-components/kanban/kanban-row-attachments-section.tsx:7` (:164); (2) `src/components/ui/dialog.tsx` e `src/components/ui/sheet.tsx` perdem as três linhas `// casa:` próprias (o `import { popupKeyDown }` das linhas 9 e 7, o `onKeyDown` desestruturado das props e o `onKeyDown={popupKeyDown(onKeyDown)}`), e o `check-ui-patches --fix` põe as do kit (`onKeyDown={PopupKeys.keyDown()}` e `onKeyDownCapture={PopupKeys.trapTab}`). Nenhuma tela do lowcodejs passa `onKeyDown` ao `DialogContent` ou ao `SheetContent`, então nada mais muda; quem passar compõe com `PopupKeys.keyDown(o seu)`. O pulo do `sortable` do dnd-kit segue igual, agora no kit |
| demais | sem trava de Tab além da do Base UI | `--fix` e Prettier; nada no código do projeto. Link profundo que o projeto gera (notificação, e-mail) passa a usar `DeepLinkId.href` no frontend ou `encodeURIComponent(JSON.stringify(id))` no backend (#994) |

---

## simple-hub

| Item | Onde | Regra | Correção |
|---|---|---|---|
| Limite por IP sem agrupar IPv6 (#943) | `backend/start/limiter.ts:26,66` (`signInThrottle`, `signUpThrottle` com a chave padrão `ip_${request.ip()}`) | backend.md §4.10 | Passar a chave pelo `LimiterKey.ipOf` do kit (`usingKey`), ou trocar a política própria pela do `start/limiter.base.ts` |
| `userId: string` no Payload em vez de `actor` | 79 use-cases/controllers, ex. `features/producer/products/update.use-case.ts:1`, `features/company/**` (62x), `features/customer/orders/**` | backend.md §4.3 | Trocar `userId` por `actor: Actor` (tipo do `ActorSchema` de `shared/`); o middleware de autenticação deixa `ctx.actor` e o controller o repassa |
| `pre-commit` não roda nada | `.husky/pre-commit:20` (`#pnpm check && pnpm test`) | tooling.md §6 | Descomentar, ou documentar a exceção com o porquê |
| `new DemoSeeder(...)` fora do container em teste | `tests/functional/{lote,storefront,storefront-organizations,storefront-privacy,storefront-qrcode,company-identity,demo_seeder,origin,prova}.spec.ts` (50 ocorrências, 9 arquivos) | backend.md §2.1 | `app.container.make(DemoSeeder)`; ESLint não pega porque `Seeder` não está no seletor — ver tooling.md §4 atualizado |
| I/O externo sem contrato | `services/storage.service.ts`, `brasil-api.service.ts`, `opentimestamps.service.ts`, `rfc3161.service.ts` | solid.md §2 | `abstract class *Contract`; dívida aceitável até um teste precisar trocar fornecedor |
| Posse de empresa/produtor fora de policy nomeada | `features/_shared.organization.ts:38` (`companyOf`), 70+ use-cases | backend.md §4.6 | `CompanyPolicy`/`ProducerPolicy` no formato de `UserPolicy`, se virar padrão citado em revisão |
| `_shared` fazendo I/O (consulta ao banco) | `_shared.organization.ts`, `_shared.impact.ts` | backend.md §4.9 | Mover para service injetável (`SessionScopeService`); `_shared` é só função pura sobre dado já em mãos |
| `tsconfig.json` sem `noUncheckedIndexedAccess`/`noImplicitOverride` (frontend) | `frontend/tsconfig.json:14-29` | tooling.md §3 | Somar as duas flags — `noUncheckedIndexedAccess` importa aqui pelo uso de `Record<string,string>` em `HTTPError.errors` |
| `form-edit.tsx` não reflete produto carregado depois do primeiro render | `producer/products/-components/form-edit.tsx:50-55` | frontend.md §4 | `useState(product?.category ?? null)` → mover para `values:` do RHF, como o resto do mesmo form |
| Formulário de autenticação repete `onError` cru (sem retry/código) | `authentication/_sign-in/-components/sign-in-form.tsx:70,82`, `sign-up/customer-sign-up.tsx:69,79`, `producer-sign-up.tsx`, `multi-step-form.tsx` | frontend.md §4 | Extrair o mesmo helper de `use-resource-form.ts` (`applyHTTPErrorToForm`) |
| `Merge<A,B>` substituído por `&` (gerado) | `components/ui/native-select.tsx:6` | typescript.md §1 | Baixa prioridade — saída de `shadcn add`, isento por desenho |
| `pnpm@11.21.0` | `backend/package.json:7`, `frontend/package.json` | tooling.md §0 | Confirmar `12.x` publicado e migrar |
| `slugify` próprio duplica o `SlugDraft` do kit | `frontend/src/lib/slug.ts` e os 5 importadores: `components/common/category/form-fields.tsx`, `subcategory/form-fields.tsx`, `product/product-form-identity.tsx`, `organization/organization-form-identity.tsx`, `routes/_private/administrator/materials/-components/form-fields.tsx` (e `techniques/-components/form-fields.tsx`, se ainda importar) | frontend.md §8, `DECISIONS.md` #901 | `slugify(x)` vira `SlugDraft.from(x)` (`#/lib/slug-draft`); o par `onChange` do nome + `form.setValue('slug', …)` quando `!isDirty` vira `<FieldSlug follow={useWatch({ control, name: 'name' })} />` sob `AppField name="slug"`; depois `lib/slug.ts` sai. O teto passa de 254 a `Rule.SLUG_MAX_LENGTH` (80), o mesmo do validator |
| `Cpf.format(x)`/`Cnpj.format(x)` estáticos de value object próprio | `frontend/src/lib/format.ts:44,50` | domain.md §3, `DECISIONS.md` #910 | O kit traz `Cpf` e `Cnpj` no `shared/` (`validator.ts`), e neles o texto guardado vai à máscara por `Cpf.display(x)`/`Cnpj.display(x)` (estático); `format()` é método de instância. Trocar as duas chamadas por `display` e apagar o VO próprio do projeto no mesmo PR do sync |

### Migração estrutural — simple-hub

Plano canônico de 2026-11 (`DECISIONS.md` #362; fases **0** segurança, **1** stack, **2** árvore e
camadas, **3** kit, **4** testes e infra; P até meio dia, M um a três dias, G mais que isso). Passo F da
ordem entre projetos.

| Fase | Item | Tam. |
|---|---|---|
| 0 | `start.ts` com CSRF; shield sem cookie XSRF inútil; SEC-24 (janela de regravação) | P |
| 1 | **`shared/` de VineJS para Zod**: 38 validators reescritos, `@vinejs/vine` sai de `shared/package.json` e do frontend; `app/validators/<m>/<r>.validator.ts` criados em VineJS; `core/validator.ts` deixa de reexportar do shared; `validators:check` liga (#326) | G |
| 1 | hash scrypt para Argon2 (rehash); `@tanstack/*query*` em versão exata; Tuyau como transporte do `request()` e `@tuyau/core` na mesma versão nos dois lados (#324) | M |
| 2 | criar `shared/src/merge.ts`, `core/trusted-proxies.ts` (kit), `features/health-check.controller.e2e.spec.ts`; `repositories/unit-of-work/transaction-context.ts` para `core/`; `repositories/memory-page.ts` para `core/memory-rows.ts` | M |
| 2 | presenters escondidos em `features/_shared.{order,product,category,subcategory,address,storage,company,review}.ts` viram `_shared.<e>.presenter.ts` (#341); `_shared` em classe | M |
| 2 | `providers/repositories.provider.ts` para `repository.provider.ts`; specs de service renomeados (#342); `rating.unit.spec.ts` para `rating.value-object.unit.spec.ts`; `database/demo.e2e.spec.ts` para `seeders/dev/demo.e2e.spec.ts`; `shared/src/responses/{columns,text-enum}.ts` para `records/` e `enums/`; `validators.test.ts` por arquivo | M |
| 2 | `hash.verify` importado nos use-cases (4) vira `PasswordContract`; `origin.middleware` sem `#start/env` (config); `features/authentication/session` para `sessions` | M |
| 2 | `scripts/depcruise-resolve.mjs` para `scripts/depcruise.config.ts` | P |
| 3 | 43 `common/*/index.ts` e 7 de `-components/` saem; kit inteiro (table, confirm-dialog, form-shell, page-shell sem `borderBottom`, empty-state com `reason`, image-field com upload por prop, option-combobox compound, filters, row-actions, bulk-archive, route-status, theme; `copy-id-menu-item` some; `currency-input` e `basis-points-input` viram `FieldMask` ou `FieldNumber`, #325); telas: 20 `table.tsx`, 15 `form-edit`, 12 `form-create`, 19 `row-actions`, 12 `bulk-actions` | G |
| 3 | `invalidate.ts`; `new.tsx` só onde há loader (#356); `routes/{artesao.$slug,organizacao.$slug,carrinho,authentication.*}.ts` e `lib/moved-url.ts` saem, sem redirect (#383: o caminho antigo dá 404); `routes/-theme.ts` para `integrations/theme/get-theme.ts`; `router-register.d.ts` e `query-register.d.ts` para `router.tsx` e `http.ts`; `lib/interfaces.ts` e `lib/async-handler.ts` redistribuídos; `http.ts:185`; usar o `_schema` que hoje é ignorado (`http.ts:524-532`) | M |
| 3 | Colisão de sync `rating-stars` (#937): `components/common/rating-stars/` do projeto (`RatingStars{value}` com `aria-hidden` e `RatingPill{average, count}`) ocupa o caminho do kit; o sync não sobrescreve (`collision:`). Apagar a pasta e o `index.ts` barril, rodar o sync e migrar os 5 importadores (`common/product-card/product-card-body.tsx`, `routes/_private/orders/-components/review-dialog.tsx`, `routes/_private/administrator/reviews/-components/columns.tsx`, `routes/_public/product/-components/{detail,product-reviews}.tsx`): leitura por `RatingStars` do kit (já nomeada, sem número repetido para o leitor), o `RatingPill` vira composição na tela (`RatingStars` + `formatRating` + contagem; sem nota não desenha nada) e o `ToggleGroup` de estrelas do `review-dialog` vira `RatingStarsInput` | M |
| 3 | Colisão de sync `legal-page` (#938): `components/common/legal-page/` do projeto (`LegalBlock`, `LegalSection` com `title: () => string`, `legal.data.ts`) ocupa o caminho do kit. Apagar a pasta e o `index.ts` barril, rodar o sync e reescrever `routes/_public/{privacy,terms}.tsx` com as partes (`LegalPage` > `LegalPageTitle`, `LegalPageUpdatedAt`, `LegalPageToc`, `LegalPageSection` com `<p>`/`<ul>` das mensagens); o conteúdo de `legal.data.ts` (seções, `LEGAL_UPDATED`) e o aviso de rascunho (`Alert`) ficam no projeto, em `-components/` da rota | M |
| 3 | `lib/format.ts` `formatPhone` duplica `PhoneBr.format` do kit (`lib/mask.ts`, #937), que lê o E.164 de `Rule.phone()` e os dígitos nacionais: os chamadores passam a `PhoneBr.format`, e `formatPhone` com o caso de `format.test.ts` sai | P |
| 4 | `tsr.config.json` sai; `paraglide.config.ts`; `.env.production`; `.env.example` (back e front) pelo modelo; `.github/workflows/` (10) e secrets saem; `docs/ARCHITECTURE.md` atualizado; e2e com três viewports, `touch-targets`, `responsive`, `pages`; `afterEach(cleanup)` nos 13 `.test.tsx` | M |

### Versões — simple-hub

| Pacote | Atual | Última |
|---|---|---|
| `@adonisjs/core` | ^7.5.0 | 7.6.0 |
| `@adonisjs/lucid` | ^22.4.2 | 22.4.2 |
| `@adonisjs/drive` | ^4.0.0 | 4.0.0 |
| `@vinejs/vine` | ^4.4.0 | 4.4.0 |
| `zod` | (novo, frontend e `shared/`) | 4.6.7 |
| `react-hook-form` | ^7.82.0 | 7.89.0 |
| `@hookform/resolvers` | ^5.4.0 | 5.9.1 |
| `shadcn` | ^4.13.1 | 4.21.4 |
| `tailwindcss` | ^4.1.18 | 4.3.3 |
| `@tanstack/react-query` | ^5.101.4 | 5.104.1 |
| `@tanstack/react-router` | ^1.170.23 | 1.170.42 |
| `@tanstack/react-start` | ^1.168.40 | 1.168.61 |
| `@tanstack/react-table` | ^9.1.0 | 9.2.8 |
| `@tiptap/core` | 3.30.5 | 3.31.4 |
| `use-mask-input` | ^3.13.0 | 3.14.2 |
| `vite` | ^8.0.0 | 8.3.4 |
| `vitest` | ^4.1.5 | 5.0.3 |
| `@base-ui/react` | ^1.6.0 | 1.9.0 |

---

## adacaibs

| Item | Onde | Regra | Correção |
|---|---|---|---|
| Limite por IP sem agrupar IPv6 (#943) | `backend/start/limiter.ts:43,150` (`signInThrottle`, `contactThrottle` com a chave padrão `ip_${request.ip()}`) | backend.md §4.10 | Passar a chave pelo `LimiterKey.ipOf` do kit (`usingKey`), ou trocar a política própria pela do `start/limiter.base.ts` |
| `!` sem narrowing em código sem `Either` | `app/services/cookie.service.ts:162-163` (`accessToken.value!.release()`, `refreshToken.value!.release()`) | typescript.md §1 | `if (!accessToken.value) throw new Error(...)` antes do `.release()` |
| `!` sem narrowing em teste | `tests/helpers.ts:49-50` | backend.md §2 + typescript.md §1 | `if (!cookie) throw new Error('cookie ausente na resposta de sign-in')` |
| `whereNotNull('deletedAt')` escrito à mão (7 arquivos, `unarchive.use-case.ts`) | `app/features/administrator/{albums,events,notices,podcasts,testimonials,users,videos}/unarchive.use-case.ts` | backend.md §4.8 | Criar `static onlyDeleted = scope(...)` por model, usar `withScopes` |
| idem, em `paginate.use-case.ts` (7 arquivos) | mesmos módulos, `paginate.use-case.ts:25` | backend.md §4.8 | scope `trashed(mode)` no model (`_shared` não modifica query) |
| `pattern-check.ts` só cobre `whereNull`, não `whereNotNull` | `scripts/pattern-check.ts:525` (módulo congelado, espelhado nos 4 repos) | backend.md §10 | Estender o regex nos quatro repositórios (régua §11) |
| `padrao.manifest.json::softDeleteExempt` com entradas de outro projeto | `padrao.manifest.json` | backend.md §4.8 | Reduzir à lista real deste repositório, ou nomear por projeto |
| `VITE_API_URL` lido direto por `import.meta.env`, sem `env.ts` | `frontend/src/integrations/tanstack-query/http.ts:143` (idem em maiyu.com.br) | frontend.md §3 | Extrair para `src/env.ts` (`architecture.md` §4) com checagem explícita |
| Fábrica de query key centralizada (não por módulo) | `frontend/src/hooks/tanstack-query/_query-keys.ts` (164 linhas, 13 recursos) | frontend.md §2.1 (divergência já registrada) | Documentar como 3º projeto que diverge, ou migrar |
| `.dark .animate-shimmer` escrito à mão | `frontend/src/styles.css:530` | frontend.md §6 ("Tokens e tema") | Trocar por `@variant dark { ... }` dentro da regra (com o tema `system` o `<html>` fica sem classe e o CSS segue o sistema; `lib/theme-contract.test.ts` reprova `.dark` escrito à mão, `DECISIONS.md` #915) |
| Tema lido pela classe do `<html>`, errado no `system` | `frontend/src/routes/_private/-components/theme-toggle.tsx:35` (`classList.contains('dark')`) | frontend.md §6 ("Tokens e tema"), `DECISIONS.md` #915 | Trocar por `resolvedTheme()` de `lib/theme.ts` do kit |
| Colisão de sync `rating-stars` (#937) | `frontend/src/components/common/rating-stars/` + `index.ts`; importadores: `routes/_private/administrator/testimonials/-components/{detail,columns,form-fields}.tsx`, `routes/_public/-components/testimonials.tsx` | frontend.md §6.1 (sem barril), kit único (#343) | Apagar a pasta do projeto, rodar o sync (`collision:` some) e importar de `#/components/common/rating-stars/rating-stars`; leitura por `RatingStars{value}` (já nomeada; tirar o número repetido para o leitor) e a escolha do `form-fields.tsx` por `RatingStarsInput{value, onValueChange}` |
| Colisão de sync `legal-page` (#938) | `frontend/src/components/common/legal-page/` (`LegalPage{title, subtitle, sections: LegalSection[]}`) + `index.ts`; importadores: `routes/_public/{privacy,terms}/-components/{privacy,terms}.tsx` | frontend.md §6.1 (compound, sem barril), kit único | Apagar a pasta, rodar o sync e reescrever as duas telas com as partes: `LegalPage` > `LegalPageTitle`, `LegalPageUpdatedAt{date}`, `LegalPageToc{items}`, `LegalPageSection{id, title}` com o parágrafo; o `subtitle` vira `<p>` do projeto abaixo do título |
| `lib/phone.ts` `formatPhone` duplica `PhoneBr.format` (#937) | `frontend/src/lib/phone.ts`; chamador `routes/_private/administrator/events/-components/registrations.tsx` | zero duplicidade | Trocar por `PhoneBr.format` de `#/lib/mask` (lê E.164 e dígitos) e apagar `lib/phone.ts` |
| `#/lib/omit` saiu do kit (#959): o `--check` sai com `removed-in-use` | `frontend/src/routes/_private/-components/sidebar.tsx`, `frontend/src/routes/_private/administrator/-components/dashboard.tsx`, `frontend/src/routes/_public/events/-search.ts` (`import { omit } from '#/lib/omit'`) | kit único (#343), zero duplicidade | Trocar por `PlainObject.omit(value, keys)` de `@adacaibs/shared` (mesma assinatura, mesmo `Omit<T, K>`), apagar o `lib/omit.ts` do projeto e rodar o sync |

### Migração estrutural — adacaibs

| Atual | Alvo (`architecture.md`) | Como |
|---|---|---|
| Ação como par de arquivos no recurso: `app/features/<módulo>/<recurso>/<verbo>.{controller,use-case}.ts` | Pasta por ação: `app/features/<módulo>/<recurso>/<ação>/<ação>.{controller,use-case,unit.spec,e2e.spec}.ts` | `git mv` por recurso; `start/routes.ts` aponta para `#features/.../<ação>/<ação>.controller`; import do use-case irmão continua relativo (`./<ação>.use-case.ts`) |
| Validators num arquivo só: `app/core/validator.ts` | Backend continua VineJS (nativo do Adonis), um validator por recurso com o mesmo caminho e nome do schema Zod de `shared/src/validators/<módulo>/<recurso>.validator.ts`; regras compartilhadas, `PAGINATION` e mensagens nos três idiomas ficam em `app/core/validator.ts` (`architecture.md` §3, §9; `DECISIONS.md` #241) | Quebrar por recurso; spec de paridade VineJS × Zod confere os campos dos dois lados; a meta-spec varre os dois antes do corte |
| Mensagens do provider em `start/validator.ts` | `app/core/validator.ts` | Mover; `start/` só registra o provider no boot |
| Specs em `tests/functional/<tema>.spec.ts` | `<ação>/<ação>.e2e.spec.ts` (e `<ação>.unit.spec.ts`) ao lado da ação; transversais ao lado do que cobrem (`app/core/validator.unit.spec.ts`, `app/middleware/<nome>.middleware.e2e.spec.ts`); `tests/` só fixtures | Quebrar cada spec de recurso por ação; suítes do Japa `unit` (`app/**/*.unit.spec.ts`) e `functional` (`app/**/*.e2e.spec.ts`), `architecture.md` §3.2 |
| Middleware e policy em snake_case: `app/middleware/<nome>_middleware.ts`, `app/policies/<entidade>_policy.ts` | `app/middleware/<nome>.middleware.ts`, `app/policies/<entidade>.policy.ts` | Renomear + atualizar `start/kernel.ts` e imports `#middleware/*`/`#policies/*` |
| Model em snake_case, se houver | `app/models/<entidade>.ts` em kebab-case | Renomear |
| Service solto: `app/services/<nome>.service.ts` | `app/services/<nome>/<nome>.service.ts` (+ `<nome>.contract.ts` e `<nome>.fake.ts`, só se I/O externo) | Mover; subpath import `#services/*` cobre a profundidade nova |
| `CLAUDE.md` por camada/módulo/recurso + `docs:sync`/`docs:check` | Só `/CLAUDE.md`, `backend/CLAUDE.md`, `frontend/CLAUDE.md`; operação documentada pelo OpenAPI | Apagar os `CLAUDE.md` internos depois de mover para comentário de use-case o porquê que não está no OpenAPI |
| `PADRAO-BACKEND.md` local + `padrao.manifest.json`/`sync:check` entre irmãos | `_standards/`, `_doc-lib/` e skills via `node scripts/sync-to-project.mjs <dir>`; `--check` à mão a partir do `maiyu-pattern`, nunca no CI | Remover o manifesto e o `PADRAO-BACKEND.md`; `softDeleteExempt` e a lista de ENV fora do leitor vão para a config do `pattern:check` |
| Validators do frontend num arquivo só (`src/lib/validator.ts`) | Zod em `shared/src/validators/<módulo>/<recurso>.validator.ts`, com par de caminho e nome no validator VineJS do backend; `z.config` com as mensagens pt-BR/es/en, formulário por `zodResolver` (`architecture.md` §9; `DECISIONS.md` #241; `_doc-lib/zod.md#error-customization`) | Reescrever cada validator em Zod no `shared/`; apagar a cópia local e trocar `vineResolver` por `zodResolver` (`@hookform/resolvers/zod`); o spec de paridade substitui o script antigo |

### Mapa das referências — adacaibs (`_map/referencias-2026-11/SINTESE.md` §5.1)

| Item | Onde | Regra | Correção |
|---|---|---|---|
| `loaderDeps` com a busca inteira | 15 rotas de listagem | `frontend.md` §2.2 | `listDeps(search)` + `useLoaderDeps()` |
| `$id` sem `notFoundComponent`; `<dl>` à mão; `CountRow` no lugar de `StatCard`; lote calculado no cliente | `frontend/src/routes/_private/**` | `frontend.md` §1.4, §8 | peças do kit e lote no servidor |
| Rota `account/email/confirm` ausente | `app/features/account/profile/update/update.use-case.ts:54,134`; `start/routes.ts` | `backend.md` §4.10 (link de uso único) | registrar a rota (`_findings/adacaibs.md`, bug 1) |
| Throttle de escrita anônima com nome próprio | `start/limiter.ts` (`contactThrottle`, `registrationThrottle`) | `backend.md` §4.10 | `anonymousWriteThrottle` do kit |
| `route-params` do kit ausente na cadeia | `start/kernel.ts` | `backend.md` §4.10 (ordem do kernel) | adotar o middleware do kit |
| Variante `dark` de duas regras sem script; `.dark .animate-shimmer`; pesos `duotone`/`light`; `SkipLink` à mão na vitrine | `frontend/src/styles.css`, `components/` | `frontend.md` §6 (ícone, `@variant dark`) | `@variant dark`, peso `regular`, `SkipLink` do kit |
| 429 manual com IP em claro | `app/exceptions/handler.ts:170` | `backend.md` §5.5, #975 | `SecurityEvent` do kit |
| `limiter.base.ts` antigo, sem /64 | `start/limiter.base.ts` | `backend.md` §4.10 | sync do kit |
| `runtime.provider.ts` liga relógio e gerador de id de novo | `providers/runtime.provider.ts` | `solid.md` §2 (composition root único) | apagar |
| `Translation.t` global em 78 arquivos; `_shared` em função solta; base de lixeira própria; HTML do Scalar no use-case | `app/features/**` | `backend.md` §4.2; `typescript.md` §6 | `I18n` injetado, classe, base do kit |
| Busca `%${search}%` sem escape | 9 repositórios `app/repositories/*/*.lucid.repository.ts` | `backend.md` §4.5 | `LucidMapping.contains` |
| `db.transaction` próprio e `updateOrCreate` no `save` | `notice.lucid.repository.ts:150-151`, `album…:90`, `user…:217`; `updateOrCreate` em 10 repositórios | `domain.md` §5.2 | `this.transaction.client()` e `unitOfWork.run` no use-case |
| `delete` sem `Promise<boolean>` | 9 repositórios de conteúdo | `domain.md` §5.1, `backend.md` §4.8 | devolver `boolean` |
| `COLUMN_LIMITS.SLUG = 255` com coluna e validador em 512 | `shared/src/` (`COLUMN_LIMITS`) | `backend.md` §4.7 (modelagem) | 512 |
| Dois scopes de lixeira (`trashed` e `notDeleted`) | models | `backend.md` §4.8 | só `trashed` |
| `users.password` sem `serializeAs: null` em `schema_rules.ts` | `database/schema_rules.ts` | `backend.md` §4.7 | incluir |
| Migrações de dado sem spec | `…371497`, `…371510`, `…372500` | `backend.md` §4.13 | spec em `tests/migrations/` |
| `DemoProject` vazio com `ready()` `ok: true` | `database/demo/demo.project.ts:35-50` | `backend.md` §7 | um registro por entidade ou `ok: false` |
| Únicos de conteúdo sem índice parcial entre vivos | migrations de conteúdo | `backend.md` §4.8 | `(slug) WHERE deleted_at IS NULL`, `<tabela>_slug_alive_key`, em expandir e contrair (o projeto tem dado real) |
| Galeria sem ordem | `app/domain/**/gallery.value-object.ts` | `domain.md` §3, #1103 | `position` no pivô; passo a passo na seção do lote X, abaixo |
| Foto do perfil perdida ao adotar o perfil do kit | `frontend/src/routes/_private/account/**` | `frontend.md` §8, #1109 | Chega pelo sync: a rota do perfil do kit já passa o `upload` ao `AccountProfileForm` e a foto volta, sem ação. Tela própria de perfil passa `upload` (e `discard`, se tiver a mutation) ao formulário |
| `mutation.mutate` no retry, retry no SSR, erro raiz em cada `form-fields`, painel sem `QueryBoundary` | `frontend/src/hooks/use-mutation-form.ts:158`, `lib/query-retry.ts:15-20`, `routes/_private/**/-components/form-fields*` | `frontend.md` §3.2, §5 | sync do kit (`DECISIONS.md` #1096, #1097, #1098); erro raiz no `FormShellContent` |
| `Dockerfile-production` sem `ARG GIT_COMMIT` (`/version` responde `null`) | `backend/Dockerfile-production` | `tooling.md` §8.2 | sync do kit |
| `.env.example` com 29 das chaves do catálogo; `frontend` sem `@adacaibs/`; `docs/ENV.md:115` velho | raiz e `frontend/package.json` | `tooling.md` §1, §8.1, #417 | catálogo completo, um `.env.example` por app e o nome do pacote |
| `test:changed` ausente; `check-cycles` com outro nome | `frontend/package.json` | `tooling.md` §1 (scripts do kit) | bloco `scripts` do kit |
| PRs do Dependabot sem rodada (#181, #149) | GitHub | `tooling.md` §7 | rodar a rodada e pôr o resultado no corpo |
| 28 barris `index.ts` | `frontend/src/**/index.ts` | `frontend.md` §1.1 | remover |
| `e2e:accounts`/`e2e:cleanup` sem marca de comando de teste | `commands/` | `backend.md` §4.12 | nome que diga teste e recusa em produção (não conferido) |
| Botão `size="lg"` na vitrine | `frontend/src/routes/_public/events/-components/detail.tsx` | `frontend.md` §6, #1022 | tirar (linha de "Todos os projetos") |

Fora desta tabela, pela #1050 (permissão por grupo; adacaibs expande, migra o dado e contrai antes do lote 7): área do
painel por `pathname` (vira `AreaRule` por permissão, lote 4), fixture de tenant com `tenantId: null` (sai no lote 7) e
`areAttachableByTenant` sem conferir quem enviou (vira `areAttachable(ids, ownerId)`, lote 7); os bugs ficam em `_findings/adacaibs.md`.

### Versões — adacaibs

| Pacote | Atual | Última |
|---|---|---|
| `@adonisjs/core` | ^7.5.0 | 7.6.0 |
| `@adonisjs/lucid` | ^22.4.2 | 22.4.2 |
| `@adonisjs/drive` | ^4.0.0 | 4.0.0 |
| `react-hook-form` | ^7.82.0 | 7.89.0 |
| `@hookform/resolvers` | ^5.4.0 | 5.9.1 |
| `shadcn` | ^4.13.1 | 4.21.4 |
| `tailwindcss` | ^4.1.18 | 4.3.3 |
| `@tanstack/react-query` | ^5.101.4 | 5.104.1 |
| `@tanstack/react-router` | ^1.170.23 | 1.170.42 |
| `@tanstack/react-table` | ^9.1.0 | 9.2.8 |
| `@tiptap/core` | 3.30.5 | 3.31.4 |
| `vite` | ^8.0.0 | 8.3.4 |
| `vitest` | ^4.1.5 | 5.0.3 |
| `@base-ui/react` | ^1.6.0 | 1.9.0 |

---

## lowcodejs

| Item | Onde | Regra | Correção |
|---|---|---|---|
| `apiKey!`/`baseUrl!` sem checagem prévia (5x) | `application/services/chat/internal/llm-chat/llm-chat.service.ts:98,103,109,118,125` | typescript.md §1 | Validar antes de montar `PROVIDERS`, ou estreitar `ResolvedLlmConfig` por provider |
| `messages[i]!` em loop indexado | `application/services/chat/internal/providers/claude-provider.service.ts:158` | typescript.md §1 | `for...of` ou `if (!msg) continue` |
| `mcpClient!` sem checagem na mesma função | `application/services/chat/chat-socket/chat-socket.service.ts:556` | typescript.md §1 | Guard antes da chamada |
| `process.env.NODE_ENV` lido fora de `env.ts` | `application/services/email/email.service.ts:227` | backend-fastify.md §7 | Expor via `Env`/flag dedicada |
| `new X()` em migration/seeder/remodel sem exceção registrada na régua geral | `database/migrations/{08,29,72}*.ts`, `remodels/migrate-fieldgroup-to-relationship.ts`, `seeders/1786000000-default-workspace.seed.ts`, `shared/task-logger.ts`, `migrations/13-*.ts` | backend.md §2.1 | Nenhuma correção de código — registrar a isenção de `database/` na tabela de isenções nomeadas de §2.1 (hoje só no `CLAUDE.md` local) |
| `no-restricted-syntax` de `new *Service\|...` ausente do `eslint.config.js` | `eslint.config.js` (raiz) | tooling.md §4 | Adicionar o bloco; incluir override de `files` para `database/**` |
| Sem `.env.example` | raiz do backend | backend.md §6 | Criar, ou registrar que `.env.test`/`.env.test.import.example` cobrem o papel |
| `userId: string` em vez de `actor` (perfil Fastify) | `notification/_shared.validator.ts:29,36,38,42` + 4 consumidores | backend.md §4.3 | `actor` sai das claims do JWT validadas pelo `ActorSchema`, sem consulta extra por rota (`backend-fastify.md` §3, `DECISIONS.md` #115) |
| Mesmo dado, três nomes (`actorUserId`/`userId`/`ownerId`) | `table/show/show.use-case.ts:22`, `setting/base/show/show.use-case.ts:142`, `table/schema-import/schema-import.use-case.ts:268`, `table/file-import/commit/commit.use-case.ts:71,198` | backend.md §4.3 | Padronizar em `actor` |
| `try/catch` global ausente em use-case | `storage/files/download/download.use-case.ts:39`, `storage/files/changes/changes.use-case.ts`, `storage/migration/status/status.use-case.ts` | backend.md §4.2 | Envolver em `try/catch` com tag `[módulo > recurso > verbo][error]` |
| `as <Tipo>` em fixture de teste sem helper | `extension/toggle/toggle.controller.spec.ts:50,230` | typescript.md §1/§4 | Helper de fixture tipado em vez de `as` |
| 17 `CLAUDE.md` de operação fora do formato (sem `## Endpoint`/`## Testes`, ou com JSON embutido) | 11 arquivos com JSON (`menu/base/bulk-*`, `user-group/base/bulk-*`, `user/base/bulk-*`) + 6 fora do esqueleto (`row/base/bulk-delete`, `row/base/bulk-move-list`, `row/base/empty-trash`, `logger/errors/paginated`, `logger/errors/resolve`, `setting/setup/database`) | backend.md §8 | Remover JSON (forma deriva do validator/model); reformatar os 6 para `## Endpoint`/`## Fluxo`/`## Erros Possiveis`/`## Testes` |
| `as` em frontend sem `satisfies` na origem (3x) | `_private/settings/-components/card-ai-assistant.tsx:50,121`, `table-forum-view.tsx:510` | typescript.md §1 | Tipar na origem em vez de assertar |
| `!` sem guard único (12 acessos no mesmo bloco) | `_private/tables/$slug/-components/field-management/use-table-field-management.ts:93-107` | typescript.md §1 | Um `if (!field.relationship) return` no topo troca os 12 `!` |
| `!` sem narrowing (demais ocorrências) | `calendar-event-dialog.tsx:575,583,594`, `kanban-row-dialog.tsx:1027,1232,1235`, `table-calendar-view.tsx:107`, `table-kanban-view.tsx:794,802` | typescript.md §1 | Guard no topo da função ou type guard no `.filter` |
| `value!`/`children!` sem narrowing (frontend core) | `tree-node.tsx:227`, `tree-list.tsx:201`, `table-field-validations-field.tsx:234,258`, `calendar-helpers.ts:199,200,215`, `menu-ref.ts:43`, `-value-map-sheet.tsx:115`, `cascade-dropdown/index.tsx:329` | typescript.md §1 | Narrow explícito antes do uso, caso a caso (ver `_map/lowcodejs-frontend-core.md`) |
| `useEffect` sincronizando dado de servidor já disponível | `_private/tables/$slug/-components/table-row/field-form-sections.tsx:369-376` | frontend.md §4 | Mover para `onSuccess` da query ou `defaultValues` |
| `pnpm@12.4.1` vs. demais projetos em `11.21.0` | `package.json:7` | tooling.md §0/§1 | Alinhar todos os projetos na mais nova publicada |
| `health-check.*` solto em `features/`, path não conferido | `application/features/health-check.*` | architecture.md §7 | Conferir `GET /health-check`, `200` + `Cache-Control: no-store`, corpo mínimo e sem consulta a banco/frontend |
| `Cpf.parse`/`Cnpj.parse` (entrada `unknown`) do VO próprio | `shared/src/dynamic/row-schema.ts:57,59` | domain.md §3, `DECISIONS.md` #910 | No kit o passo é `Cpf.normalize`/`Cnpj.normalize` (`string` para `string`, a máscara sai e o resto volta como veio); a `transform` já recebe texto. Trocar as duas chamadas e apagar `value-objects/{check-digits,cpf,cnpj}.ts` próprios, cujo par é o do kit. O `Cnpj` do kit aceita o alfanumérico, mais largo que o do projeto: conferir o campo de formato CNPJ |
| Tema lido pela classe do `<html>`, errado no `system` | `frontend/src/routes/_private/tables/$slug/-components/table-views/table-document-view.tsx:164` (`root.classList.contains('dark')`) | frontend.md §6 ("Tokens e tema"), `DECISIONS.md` #915 | Trocar por `resolvedTheme()` de `lib/theme.ts` do kit |
| E2E que engole falha (185 achados do bloco `e2e/**` do ESLint do kit, 175 deles `.catch(() => null)`) | `frontend/e2e/**` | frontend.md §11.2, `DECISIONS.md` #931 | Tirar o `.catch`: a promessa reprova ou vira asserção web-first; `unroute` com o handler guardado numa constante ou sem handler; `waitForTimeout` vira asserção |

### Migração estrutural — lowcodejs

| Atual | Alvo (`architecture.md`) | Como |
|---|---|---|
| Raiz `application/` | Raiz `app/` | `git mv application app`; bootstrap do `fastify-decorators` passa a varrer `app/features` |
| Alias `@application/*`, `@database/*`, `@extensions/*` em `tsconfig.json#paths` | Subpath imports `#core/*`, `#features/*`, `#services/*`, `#models/*`, `#middleware/*`, … no `package.json#imports` | Reescrever imports por codemod; remover `paths`; conferir que SWC/Vitest resolvem `#` (nativo do Node) |
| `application/model/` | `app/models/<entidade>.ts` | Mover |
| `application/middlewares/` | `app/middleware/<nome>.middleware.ts` | Mover + sufixo kebab |
| Ação em `features/<x>/<ação>/<verbo>.{controller,use-case}.ts` (um nível só acima da ação) | `app/features/<módulo>/<recurso>/<ação>/<ação>.{controller,use-case,unit.spec,e2e.spec}.ts` | Introduzir o nível que faltar (`<módulo>` ou `<recurso>`); arquivo repete o nome da pasta da ação |
| `_shared.validator.ts` por módulo, em VineJS | Zod em `shared/src/validators/<módulo>/<recurso>.validator.ts`; regra de 2+ recursos vira função em `shared/src/validator.ts` | Reescrever em Zod, separar por recurso; ninguém importa `@vinejs/vine` no backend Fastify, no frontend nem em `shared/` (ESLint `no-restricted-imports`, `DECISIONS.md` #241; `_doc-lib/zod.md#api`) |
| E2E `*.controller.spec.ts` | `<ação>/<ação>.e2e.spec.ts`; unit continua `*.unit.spec.ts` | Renomear; configs do Vitest `unit` e `e2e` (`architecture.md` §8) |
| `start/schema.generated.ts` | `app/core/openapi/schema.generated.ts` | Mover; `openapi:check` confere (`openapi.md`) |
| Middleware em tripla (`-middleware-contract.service.ts` + `-middleware.service.ts` + `.middleware.ts`) | Classe `@Service()` + `hook()` estático em `<nome>.middleware.ts` | `backend-fastify.md` §1 |
| Schema de rota em `@vinejs/vine` 4.4.0 (backend) e `start/env.ts` manual | Zod: rota por `fastify-type-provider-zod` (`validatorCompiler`, `serializerCompiler`, `jsonSchemaTransform` para o `@fastify/swagger`); `start/env.ts` vira `z.object(...).safeParse(process.env)`, síncrono no import, com todas as falhas listadas de uma vez | `DECISIONS.md` #241; `_doc-lib/zod.md#basics`, `#error-formatting`, `#json-schema`; `_doc-lib/fastify-plugins.md#fastify-type-provider-zod`; resposta do OpenAPI por `z.toJSONSchema` |
| Store sobre a collection | Repository Mongo (`<entidade>.mongo.repository.ts`) com contrato e memória | `domain.md` §5 |
| Contrato para service sem I/O (20 ou mais) | Classe `@Service()` concreta | `backend-fastify.md` §3 |
| `actorUserId` no Payload | `actor` | `backend.md` §4.3 |
| `CLAUDE.md` por operação/recurso | Só raiz, backend e frontend; operação pelo OpenAPI (`backend.md` §8) | Apagar depois de mover o porquê para comentário do use-case |
| Validators do frontend num arquivo só (`src/lib/validator.ts`) | Zod em `shared/src/validators/<módulo>/<recurso>.validator.ts`, o mesmo schema nos dois lados (Fastify); `z.config` com as mensagens pt-BR/es/en, formulário por `zodResolver` (`@hookform/resolvers/zod`) (`architecture.md` §9; `DECISIONS.md` #241; `_doc-lib/zod.md#error-customization`) | Mover junto com o corte do backend do mesmo recurso; apagar a cópia do frontend e o script de paridade, que deixa de existir quando o schema é um só |

### Kit Fastify da borda — lowcodejs (`DECISIONS.md` #939 a #942)

O sync sobrescreve estes arquivos do backend com os do kit; cada linha se resolve no mesmo PR do sync.

| Atual | Alvo | Como |
|---|---|---|
| `@fastify/rate-limit` 11.2.1 | 11.3.0 ou mais nova | Subir antes do sync: na 11.2.1 o `{ refund: true }` é ignorado e a devolução do login conta de novo (balde dobrado) |
| `app/middleware/rate-limit.middleware.ts` próprio (vaga em voo no Redis, `SecurityEventContract`) | o do kit: consumir-e-devolver, IPv6 por /64, log `[security > rate_limited]` | Aceitar o do kit; o evento `rate-limit` do `security-event` deixa de sair por aqui (o log tem o mesmo conteúdo com a tag do kit) |
| `RateLimitKey.ipAndTable` em `start/limiter.ts:111` | `RateLimitKey.ipAndParam('slug')` | Trocar a referência; o tsc acusa até a troca |
| `RateLimitKey.email` devolvendo o e-mail em claro e `''` sem e-mail | hash da conta e queda na chave de IP | Nada a fazer: os contadores antigos expiram com a janela |
| 403 `FORBIDDEN` da barreira de origem (`hooks/csrf-origin/`), lido em `frontend/src/integrations/tanstack-query/http.ts:88` | `OriginMiddleware` do kit, 403 `ORIGIN_NOT_ALLOWED`, `same-site` recusado | Trocar o hook do kernel por `HttpEdge.register` (ou `OriginMiddleware.hook`), apagar `hooks/csrf-origin/` e incluir `ORIGIN_NOT_ALLOWED` no mapa de códigos do `http.ts` |
| Borda registrada à mão em `start/kernel.ts` | `HttpEdge.serverOptions` + `await HttpEdge.register(kernel, config)` (`start/kernel.base.ts`) | O kernel passa `config.helmet` com a exceção da CSP do Scalar, `corsAllowedHeaders` (`X-Timezone`, `X-Workspace`…), `multipart.fileSize` de 200 MiB e o `rateLimitRedis` |
| Sign-in que responda 422 depois de conferir a senha | 401 | O refund devolve 409/422; 422 depois da senha errada abriria a força bruta |

### Kit Fastify restante — lowcodejs (`DECISIONS.md` #970 a #974)

O sync sobrescreve `app/features/health-check.controller.ts` e `app/features/documentation/openapi/show/`
e traz as peças novas; cada linha se resolve no mesmo PR do sync.

| Atual | Alvo | Como |
|---|---|---|
| `start/kernel.ts` registra helmet, CORS, rate-limit, cookie, JWT, multipart, idioma e origem à mão, sem `HttpEdge.register` | `HttpEdge.serverOptions` + `await HttpEdge.register(kernel, config)` | A mesma linha do bloco "Kit Fastify da borda" acima, ainda aberta |
| `start/limiter.ts` declara as políticas do kit de novo, sem `...LIMITER_BASE` | `LIMITER = { ...LIMITER_BASE, <as do projeto> } satisfies ...` | Apagar as políticas que o `start/limiter.base.ts` já tem e espalhar `LIMITER_BASE` |
| `_shared.*-refusal.ts` (`access`, `field-validation`, `row-access`, `table`, `validation-token` e as de cada módulo) em `export function` solta | classe sobre `RefusalBase` (`features/_shared.refusal.base.ts`), tabela por `code` com `satisfies RefusalTable<Fato>` | Um arquivo por PR, com o use-case que chama; `typescript.md` §6 |
| `app/hooks/session-required/`, `app/hooks/docs-guard/`, `app/hooks/cache-control/` (hook com contrato em `app/hooks/`) | `SessionRequiredMiddleware`, `DocsGuardMiddleware`, `PrivateCacheMiddleware` do kit, registrados no `kernel.ts` depois do `HttpEdge.register` | Reescrever o ponto de extensão `app/services/docs-access/docs-access.service.ts`, que o sync cria fechado (ninguém lê), com `SessionService.userFromAccessCookie` + `UserGroupAuthorityService.isMaster`; trocar os três hooks do kernel e apagar as pastas; o cache privado passa a valer também para o `Set-Cookie` do login |
| `GET /openapi.json` com `AuthenticationMiddleware` + `RoleMiddleware([ROLE.MASTER])` e `docs` por `OpenApiDocs.defineDocs` | `PUBLIC_ROUTE` + `DocsGuardMiddleware.hook()`, sem `defineDocs`; no `kernel.register(scalar, ...)` da referência em `/documentation`, `hooks: { onRequest: DocsGuardMiddleware.hook() }` | `authz:check --update` (a guarda vira `Public + DocsGuard`) e `openapi:generate` (o resumo e a descrição das duas rotas saem do gerador). Sem o `hooks.onRequest` no Scalar, a referência responde 401 depois do sync: o `SessionRequiredMiddleware` só dispensa da sessão a rota de documentação que leva a guarda no próprio `onRequest` (`DECISIONS.md` #971, #972) |
| `start/env.ts` com `EnvReader`/`EnvBoot` próprios | `EnvReader`, `EnvSecrets.refine`, `EnvBoot.parse` de `start/env.base.ts` | O `env.ts` fica só com o schema e o `Env`; o segredo do setup e os getters continuam dele. `COOKIE_SECRET`, `PASSWORDS_ENCRYPTION_KEY` e as demais chaves de assinatura são declaradas com `EnvReader.secret()`: é o que o `EnvBoot.parse` confere em produção (32 caracteres ou mais), sem lista a manter; as que devem diferir entre si vão em `EnvSecrets.refine({ distinct })`. As mensagens do boot passam a sair em inglês, como as do kit Adonis: os specs `cookie-secret-length`, `redis-url-password` e `trust-proxy` trocam o texto esperado |
| `services/queue/queue.service.ts` (`QueueBase`) e `services/queue-worker/queue-worker.service.ts` (`QueueWorkerBase`) | `QueueProducer` e `QueueWorker` de `app/services/queue/*.base.ts` | Cada fila e cada worker estende a base do kit; a conexão do produtor ganha `enableOfflineQueue: false` (o `createQueueConnection` do `RedisContract` hoje serve aos dois); `JobFailure` e a ponte `userId` ficam no projeto |
| `Idempotency-Key` tratado dentro de `file-batches/commit` e `table-imports/commit` | `...IdempotencyMiddleware.hooks({ required: true, scope })` na rota (bloco `idempotency`) | `--com=idempotency`, `idempotency.mongo.repository.ts` com o contrato do kit (claim por `findOneAndUpdate` + `upsert`, índice único `{ tenantId, key }`), `idempotency: typeof idempotency` no `Catalog` de `core/i18n.ts`, e os dois use-cases deixam de buscar o vencedor |

### Kit Fastify do núcleo — lowcodejs (`DECISIONS.md` #980 a #985)

O sync sobrescreve `app/core/controllers.ts`, `app/core/request-headers.ts`, `app/core/i18n.ts` e
`app/services/i18n/`, e traz as peças novas; os pontos de extensão (`app/core/i18n.catalog.ts`,
`resources/lang/*/common.json`, `resources/lang/*/http.json`, `tsdown.project.ts`) já existem no
lowcodejs com outro conteúdo e entram como `extension-baseline`. Cada linha se resolve no mesmo PR do sync.

| Atual | Alvo | Como |
|---|---|---|
| `type Catalog` com os 22 módulos dentro de `app/core/i18n.ts` | `Catalog` em `app/core/i18n.catalog.ts` (ponto de extensão) e o resto do `i18n.ts` do kit | Mover a lista de `import type` e o `Catalog` para o `i18n.catalog.ts`, com `export type Catalog`; o `i18n.ts` do kit o importa |
| `LOCALES`/`BASE_LOCALE` lidos de `MESSAGE_LOCALES`/`BASE_MESSAGE_LOCALE` do shared, e `enums/locale.ts` com o idioma da instalação (`pt-br`, `en-us`) | `LOCALES`, `BASE_LOCALE` e `Locale` de `shared/src/enums/locale.ts` do kit (`pt-BR`, `es`, `en`) | Renomear o enum da instalação (`INSTALLATION_LOCALE` ou parecido) antes do sync, porque o `enums/locale.ts` é do kit; as mensagens já usam os três do kit |
| `LOCALE_BY_LANGUAGE` fixo no `I18nService` | derivado de `LOCALES` | Nada a fazer: mesma resposta para `pt`, `es`, `en` |
| `app/exceptions/handler.ts` com toda a tradução | `ExceptionHandler extends ExceptionHandlerBase` (`app/exceptions/handler.base.ts`), com `projectException` devolvendo `ErrorTranslation.writeRefusalException(t, error.refusal)` para o `WriteRefusalError` | `ErrorTranslation` fica no `handler.ts` do projeto; saem do arquivo o mapa de status, o de multipart, o reparse do schema da rota, o `BSONError` e a chave duplicada, que a base já faz. A ordem muda: `HTTPException` antes do schema da rota, e a resposta fora do schema vira 500 sem `issues` |
| `validationFieldErrors`/`validationOptions` do shared no handler | `ValidationMessage.fieldErrors`/`ValidationMessage.options` do `shared/src/validator.ts` do kit | Trocar as chamadas no resto do backend no mesmo PR |
| `tsup.config.ts` com `esbuild-fix-imports-plugin` e `onSuccess` copiando arquivo | `tsdown.config.ts` do kit + `tsdown.project.ts`: `exclude: ['database/seeders/dev/**', '**/test/**']`, `copy` dos `manifest.json` das extensões, `resources/templates/**/*.ejs`, `scripts/**/*.sh` e `../templates/**` (`to: 'build/templates'`), e a cópia dos logos para `_storage/` no `hooks['build:done']` | `npx tsdown-migrate --dry-run` como referência, em dois estágios (`_doc-lib/tsdown.md`, "Migração a partir do tsup"); `package.json`: `build` vira `tsdown`, sai `tsup` e `esbuild-fix-imports-plugin`, entra `tsdown`. Conferir que nada de `tests/` é importado por `app/` (o build de prova levou `tests/*-fixtures` para `build/`) |
| `bin/server.ts` com `shuttingDown`, `SHUTDOWN_TIMEOUT_MS` e `process.on` à mão; `uncaughtException` só loga e segue servindo | `new ServerLifecycle().onShutdown(...)...install()` de `start/server.base.ts`: workers e `ExtensionRuntime.stopAll`, `io.close`, `kernel.close()`, `VmRunner.stop`, `Redis.close` como passos, nesta ordem | A exceção não tratada passa a sair com 1 (`DECISIONS.md` #360); sai o ouvinte de `unhandledRejection` |
| `Dockerfile-production` com `templates/` obrigatório, `test -f .../template.json`, logos em `_storage/` e `CMD node --no-node-snapshot` | o do kit: `COPY template[s]` opcional, `ENTRYPOINT` root que só faz o `chown` do volume e cai para `node` por `su-exec`, `CMD ["node", "bin/server.js"]` (`DECISIONS.md` #985) | `copy` do `tsdown.project.ts` leva `../templates/**`, os logos (para `build/_storage/`) e `scripts/**/*.sh`; `NODE_OPTIONS=--no-node-snapshot` na plataforma (Coolify); o `scripts/docker-entrypoint.sh` do kit substitui o do projeto e faz o `chown` do `STORAGE_VOLUME_DIR` (`/app/_storage`) a cada subida; o *Post-deployment command* do Coolify passa a `su-exec node sh scripts/migrate.sh` (o `docker exec` entra como root sem `USER node`, `tooling.md` §8.2) |
| `_types/fastify.d.ts` e `app/core/openapi/types.ts` com o `ModelResource` do `define-model` | `_types/fastify.d.ts` é ponto de extensão (fica o do projeto); `types.ts` do kit importa `ModelResource` de `app/core/openapi/model-resource.ts` (ponto de extensão) | Mover `ModelResource` e `RelationMap` para o `model-resource.ts`; `SchemaObject` do kit é `{ [key: string]: unknown }`, e quem precisa do `JsonObject` estreita na origem |
| `start/env.ts` do lowcodejs | ponto de extensão (`kit-manifest.mjs`, `EXTENSION_POINTS`): o do projeto fica | Antes do #985 o perfil Fastify não tinha modelo de `start/env.ts`, e o sync não o criava em projeto novo; agora cria o mínimo (`NODE_ENV`, `PORT`, `COOKIE_SECRET`, `GIT_COMMIT`, `BUILD_TIME`). O lowcodejs não muda |
| `HttpResponseService.sendCsv`/`sendZip` | só `sendError`; CSV por `ResponseEnvelope.sendCsv` (corpo `Readable`) | Os cinco controllers de CSV trocam a chamada; o `sendZip` vai para o `_shared` da extensão `tables-import-export`, que é a única que o usa |
| `request.headers['idempotency-key']`/`['sec-fetch-site']` lidos à mão | `RequestHeaders.text` | Já no kit; os quatro controllers que importam `#core/request-headers` seguem iguais |

### Kit Fastify M2 — lowcodejs (`DECISIONS.md` #1175 a #1182)

Medido sobre o lowcodejs `96f03b9` com os arquivos do lote por cima (o lowcodejs com o kit inteiro da `main` já
não compila: o `shared` não constrói e o `tsc` do backend acusa 1731 erros das linhas de cima, que são de
lotes anteriores). O sync sobrescreve `scripts/pattern-check.ts`, `scripts/pattern/**`, `eslint.config.js`,
`app/core/logger.ts`, `app/core/openapi/types.ts` e `app/services/domain-events/domain-events.service.ts`, e
traz as peças novas. Cada linha se resolve no mesmo PR do sync; até lá o `check` fica vermelho no passo dito, menos no `lint`: `.then` e `../../` do `eslint.config.js` do perfil estão no primeiro ciclo e são aviso (`tooling.md` §11.5, #1251).

**Colisão no sync.** Hoje o lowcodejs não tem `.maiyu/`: o primeiro sync dele sobrescreve todo arquivo de kit, sem
`collision:`. Depois que o `.maiyu/` existir (um sync de lote anterior ao M2), o kit passa a ocupar sete caminhos
que o projeto já tem com outro conteúdo, o `--check` os acusa, e o sync **não os sobrescreve** e sai 1, enquanto
os arquivos novos do lote (os specs e `pattern-check.regex-source.ts`) entram: fica o motor velho com o spec novo.
Os sete: `backend/app/services/domain-events/domain-events.service.ts`, `backend/eslint.config.js`,
`backend/scripts/pattern/pattern-check.{rules,support,tree}.ts`,
`backend/scripts/pattern/pattern-check.tree.unit.spec.ts` e `shared/src/records/search-pattern.ts`. O passo, antes
do sync: mover o mapa de eventos para `app/core/domain-events.ts` (linha abaixo), apagar os sete arquivos do
projeto (não têm nada dele: o conteúdo é o que subiu para o kit) e rodar o sync, que os recria do kit; o
`--check` seguinte não acusa mais `collision:`.

| Atual | Alvo | Como |
|---|---|---|
| `scripts/pattern/**` e `scripts/pattern-check.ts` próprios | os do kit, com o mesmo motor; `scripts/pattern-check.config.ts` é ponto de extensão e fica o do projeto | Nada nos arquivos. As três regras novas reprovam o `pattern:check` até cada uma ser zerada ou entrar no baseline: somar o motivo em `PATTERN_CONFIG.baseline` e rodar `pnpm pattern:check --write-baseline` |
| `$regex` ou `new RegExp(` com variável (25 em 12 arquivos de `app/`: `repositories/{logger,menu,table,user,user-group}`, `repositories/shared/postgres-sql-translator.ts`, `services/{field-filter,extension}`, `extensions/forms/plugins/cascade-dropdown` e três de `extensions/core/tools/bpm-modeler`: `bpmn-codegen.service.ts` e os repositórios Mongo e em memória de `bpm-process`) | `SearchPattern.escape(x)` ou `SearchPattern.normalize(x)` no ponto de uso, sozinho ou somado a literal (regra `regex-unescaped`; literal somado a variável também reprova) | O do BPM (`bpm-process.mongo.repository.ts:152`) é texto cru do usuário e se corrige primeiro; nos outros a variável já saiu de `SearchPattern.normalize` linhas acima: chamar no ponto do `$regex` ou baseline com esse motivo |
| `WriteRefusalError.isDuplicateKey`/`11000` em 9 use-cases e em `app/core/write-refusal.ts` (11 ocorrências) | `MongoMapping.unlessDuplicate(work, key?)` no repository, que devolve `left(UNIQUE_CONFLICT)`; o use-case só vê `Either` (regra `driver-code-outside-repository`) | Um recurso por PR: o `save`/`create` do contrato passa a devolver `Either<UniqueConflict, T>`, a implementação em memória devolve o mesmo `left` (não lança `Error('E11000 …')`), o `catch` do use-case perde o ramo do driver. Os nove: `menus/{create,update}`, `user-groups/create`, `user-metadata-groups/create`, `workspace-members/invite`, `workspaces/create`, `sessions/sign-up`, `relationships/create`, `tables/create` |
| `export const docs = OpenApiDocs.defineDocs({ handle: {…} })` em 249 controllers | `static docs = OpenApiDocs.defineDocs({ summary, description })` na classe (regra `docs-module-export`) | Primeiro o gerador do projeto (`scripts/openapi/introspect.ts`, `readDocs`) passa a ler a propriedade estática da classe e a aceitar a operação sem chave de método (`OpenApiDocs.isOperation`); depois os controllers migram, com `openapi:check` igual antes e depois. Até lá, baseline. O `scripts/make-extension.mjs` do projeto gera controller com `export const docs`, e o spec dele roda o `pattern:check` sem baseline: o modelo do gerador troca para `static docs` no mesmo PR do sync (3 testes de `make-extension.unit.spec.ts` reprovam até lá) |
| paginação com `sort: { ...criteria.sort }`, `skip` e `limit` no critério | `MongoMapping.page(collection, filter, criteria, toItem)`, com critério `page`/`perPage`/`sort`/`direction` (`#core/page-criteria`) | Um repositório por PR; o contrato troca `pageMatching` + `countMatching` por um `paginate` que devolve `{ total, data }`. O `ScopedCollection` do projeto serve de `PageableCollection` como está |
| `app/core/logger.ts` com nível fixo | o do kit, que lê `Env.LOG_LEVEL` | **No mesmo PR do sync** (senão o `tsc` acusa 1 erro em `app/core/logger.ts`): declarar `LOG_LEVEL: EnvReader.logLevel()` no schema de `start/env.ts`, com o `EnvReader` de `start/env.base.ts`. Sem a chave no ambiente nada muda (`info`; `error` na suíte). A chave entra também no `.env.example` e na lista que o `scripts/env-migrate.mjs` do projeto mantém: o `env-migrate.unit.spec.ts` compara as duas e reprova até lá |
| mapa `DomainEventPayload` dentro de `app/services/domain-events/domain-events.service.ts`, nomes com `.` | o serviço do kit e o mapa em `app/core/domain-events.ts` (ponto de extensão), nomes com `:` | **No mesmo PR do sync**, e antes dele se o projeto já tem `.maiyu/` (aí o sync acusa `collision:`, ver acima): mover o mapa para `app/core/domain-events.ts` e renomear os cinco eventos (`field:removed`, `table:removed`, `forum-message:posted`, `row-members:added`, `row-comment:mentioned`). Contado um a um no `backend/` (`app/`, `tests/`, `database/`), fora o serviço, que o kit substitui: 34 ocorrências de código em 22 arquivos (o nome entre aspas simples, em `on`, `publish` e no tipo indexado; são as que o `tsc` cobra) e mais 19 menções em comentário, entre crases, em 15 arquivos; 53 em 31 arquivos ao todo. Fora do backend o nome antigo aparece em `docs/ARCHITECTURE.md` (2), `docs/TASKS.md` (3) e num comentário de `frontend/src/routes/_private/extensions/-components/table-scope-sheet.tsx`. Os importadores de `DomainEventPayload`/`DomainEventName` seguem importando do serviço, que os reexporta. O `mailTo` de `row-comment:mentioned` faz o `core/` importar `#services/mail-queue` (`core-imports-above`): sai com o payload só de ids, que já está na linha do mapa das referências |
| ação do kit `app/features/documentation/openapi/show/` sem `show.e2e.spec.ts` (regra `action-spec`, 1 achado em todo projeto Fastify, novo ou não) | o spec vem do kit com o harness de E2E do perfil (lote M2b) | Até lá: `'action-spec'` em `PATTERN_CONFIG.baseline` com esse motivo e `pnpm pattern:check --write-baseline`. O lowcodejs cobre a rota em `app/core/openapi/openapi.e2e.spec.ts`; quando o spec do kit chegar, a entrada sai do baseline |
| `SearchPattern` próprio em `shared/src/records/search-pattern.ts` | o do kit (bloco `mongo`, ligado pela dependência `mongodb`), mesmo conteúdo, com o teste | Nada: o `export` do `shared/src/index.ts` já existe |
| `backend/eslint.config.js` próprio | o do kit, com `.then` e `../../` no primeiro ciclo (aviso, `lint:notice`) | Os 12 `../../` da tabela de "regras de 2026-11-08" acima, trocados durante o ciclo; zero `.then`. O `backend/package.json` do lowcodejs é dele: acrescente `"lint:notice": "eslint . --config eslint.notice.config.js"` e termine o `lint` em `&& pnpm lint:notice` |

### Mapa das referências — lowcodejs (`_map/referencias-2026-11/SINTESE.md` §5.2)

| Item | Onde | Regra | Correção |
|---|---|---|---|
| Rotas `*/create/index.tsx` e redirect de `?mode=edit`; login em `/`; `$<x>Id` | `frontend/src/routes/**` | #383, `frontend.md` §1.2 | molde do recurso, `/sign-in`, `$id` |
| `useSuspenseQuery` na lista sem `cause`; 48 `head` no painel; casca e busca do cabeçalho por regex (`ROUTES_WITHOUT_SEARCH_INPUT`); detalhe em `FormShell`; `FormShellFooter`; parser de busca à mão, `order-*`, `trashed` booleano | `frontend/src/routes/**`, layouts | `frontend.md` §1.4, §2.2, §8 | peças e helpers do kit |
| Backend sem prefixo de módulo, `/paginated`, `PATCH :id`, `/purge`, `_id`, hook de sessão por rota; `PaginationMeta.page` | `backend/app/features/**`, `core/response.ts` | `backend.md` §4.5, §4.8 | tabela de rotas e `currentPage` |
| Cookie sem prefixo `__Secure-` com `COOKIE_DOMAIN` | `backend/app/services/session/session.service.ts:59-60` | `backend.md` §4.10 | prefixo do kit |
| Origem aceita `same-site` e o refresh fica isento (`SESSION_UPKEEP_ROUTES`) | `backend/app/hooks/csrf-origin/csrf-origin.service.ts:20-22,62-64` | `backend.md` §4.10 | remover a isenção; o SSR manda `Origin` |
| Limite de taxa próprio, chave com e-mail em claro | `backend/app/middleware/rate-limit.middleware.ts:135-147` | `backend.md` §4.10 | `@fastify/rate-limit` + `RateLimitKey` do kit |
| Lote recusado inteiro por conter o próprio id | `features/administrator/users/bulk-delete/bulk-delete.use-case.ts:35-36` | `backend.md` §4.8 | pular o item |
| `ErrorReply` redeclarado | `backend/app/core/response.ts` | `backend.md` §4.5 (envelope único) | `ErrorEnvelope` do `shared/` |
| `buildJobId` com `Math.random`; evento com `.` e texto/e-mail no payload (`forum.message.posted`, `row.comment.mentioned`); log de acesso desligado; auditoria fora da transação | `backend/app/services/**`, `jobs/` | `backend.md` §4.2, §4.12; `backend-fastify.md` §9.1 | id do gerador, `:` e só ids, log de acesso, `append` no `run` |
| Desempate sem `_id`; `skip`/`limit` no critério; `isDuplicateKey`/`11000` no use-case; memória lança `Error('E11000 …')`; `$regex` cru no BPM | `backend/app/repositories/**`, `features/**` | `backend-fastify.md` §4, `domain.md` §5 | `MongoMapping.page`/`unlessDuplicate` e `SearchPattern` do kit ("Kit Fastify M2", abaixo) |
| `DEMO_MODE` + `DEMO_PASSWORD` e e-mail fixo de demo; contrato `findActive*`/`findTrashed*`; `trashed` + `trashedAt` | `backend/.env.example:163-171`, `start/env.ts:369-379`, `database/seeders/1778025600-demo-users.seed.ts` | `architecture.md` §3.3, `domain.md` §5.1, `backend-fastify.md` §4 | `SEED_DEMO_PASSWORD`, critério `trashed` |
| Use-case de 318 linhas e 12 dependências; `delete` + `dropDanglingEncompasses` sem unidade de trabalho; default de construtor com `getInstanceByToken`; `accessDenialException` copiado em 5 extensões; 58 specs com `new` | `features/administrator/users/create/create.use-case.ts`, `user-groups/delete/delete.use-case.ts:57-61`, `app/extensions/**` | `backend.md` §2; `solid.md` §1; `architecture.md` §3.1 | quebrar, `unitOfWork.run`, construtor, casa comum, `configureServiceTest` |
| `request<T>` sem schema em 180 chamadas; `as` em `app-field.tsx:45`; `<html>` fora do `shellComponent`; `DataErrorBoundary`; `formatRelativeTime` com `Date.now()` no render; `defaultPendingMs: 0` | `frontend/src/**`, `router.tsx:82` | `frontend.md` §3.4, §5, §9.3, #814 | `request(Schema)`, `QueryBoundary`, `now` estável, 100 ms |
| Raio 4 px e escala ×0,6; `pointer-coarse:h-11` (e os 44 px do spec); `status-badge.ts`; paleta crua em `table-files-view.tsx`, `google-drive-create-dialog.tsx`, `files-folder-tree.tsx`; `STAT_ACCENT`; 547 `text-xs/sm`; `--brand-*` e `bg-brand-gradient`; `float`/`pulse-dot`/`rise-in`; `sonner` em 78 arquivos; `--font-geist-sans`; manifesto com `theme_color` fixo | `frontend/src/**`, `public/manifest.json` | `frontend.md` §6 | lote Y no projeto |
| Nove workflows de GitHub Actions vivos, com publicação no Docker Hub | `.github/workflows/*.yml` | #298, #1027 | `--remover-workflows` (linha de "Todos os projetos"); sem publicação para self-host |
| `get-pnpm` por `npx` no build; `node_modules` no estágio final do front; `ARG VITE_API_URL`; digest de `node` diferente do kit; `ARCHITECTURE.md` diz "sem `ENTRYPOINT`" | `Dockerfile-production` (dois apps), `docs/ARCHITECTURE.md:300-320` | `tooling.md` §8.2 | Dockerfile do kit |
| Hooks, scripts e ENV fora do kit (`test:unit` fora do `check`, `chunks:check`) | `.husky/`, `package.json`, `.env.example` | `tooling.md` §1, §6, §8.1 | sync |
| `docs/plans/` fora do conjunto; `skills-lock.json` na raiz; PRs sem seção de evidência | raiz | `documentation.md` §1, `tooling.md` §8.1, §10.1 | remover; evidência no corpo |
| Dez shells de operação | `backend/scripts/**/*.sh` | #348 | `commands/<recurso>-<verbo>.command.ts`, rodado do build |
| `structure.test.ts` exige barril em `common/` | `frontend/src/structure.test.ts:10-14` | `frontend.md` §1.1 | inverter: só pastas de peça |
| `UPLOAD_URL_TTL_SECONDS` de 12 h | `.env.example` | `backend.md` §5.4, #1033 | 5 min na parte única, 1 h no multipart |

Fora desta tabela, pela #1050: a permissão recalculada no cliente (`use-plane-access.ts`) passa a ler só o
`capabilities` do perfil (lote 4 no kit; o lowcodejs alinha quando o kit Fastify tiver o par, lote 12); o bug fica em
`_findings/lowcodejs.md`.

### Versões — lowcodejs

| Pacote | Atual | Última |
|---|---|---|
| `fastify` | 5.12.3 | 5.12.5 |
| `mongodb` | ^7.6.0 | 7.7.0 |
| `zod` | (novo) | 4.6.7 |
| `fastify-type-provider-zod` | (novo) | 7.0.0 |
| `@vinejs/vine` | ^4.4.0 | sai (`DECISIONS.md` #241) |
| `bullmq` | ^6.3.2 | 6.3.12 |
| `socket.io` | ^4.8.3 | 4.8.4 |
| `isolated-vm` | ^7.0.1 | 6.x enquanto o Node for 24: a 7.x é para o Node 26 (_doc-lib/isolated-vm.md#compatibility) |
| `vitest` (backend) | ^5.0.0 | 5.0.3 |
| `react-hook-form` | ^7.68.0 | 7.89.0 |
| `@hookform/resolvers` | ^5.2.2 | 5.9.1 |
| `shadcn` | ^4.21.2 | 4.21.4 |
| `tailwindcss` | ^4.0.6 | 4.3.3 |
| `@tanstack/react-query` | ^5.66.5 | 5.104.1 |
| `@tanstack/react-router` | ~1.170.1 | 1.170.42 |
| `@tanstack/react-start` | ~1.168.1 | 1.168.61 |
| `@tanstack/react-table` | ^9.2.4 | 9.2.8 |
| `@tiptap/core` | 3.31.3 | 3.31.4 |
| `vite` | ^8.3.0 | 8.3.4 |
| `vitest` (frontend) | ^5.0.1 | 5.0.3 |
| `@base-ui/react` | ^1.0.0 | 1.9.0 |

---

## interclasse

| Item | Onde | Regra | Correção |
|---|---|---|---|
| `!` sem narrow (5 pontos, mesmos do padrão canônico) | `cookie-access-tokens.guard.ts:17` (tipo `A & B`), `account/show.controller.ts:20`, `account/update.controller.ts:32`, `account/update.use-case.ts:64`, `administrator/users/update.controller.ts:40`, `cookie.service.ts:162-163` | typescript.md §1 | `Merge<A,B>` no guard; `if (!value)` nos demais |
| `whereNotNull('deletedAt')` à mão | `administrator/users/unarchive.use-case.ts:25`, `paginate.use-case.ts:33` | backend.md §4.8 | `onlyDeleted` com `withScopes`, ou o scope `trashed(mode)` no model |
| `as unknown as X` em frontend | `hooks/use-resource-form.ts:196`, `http.ts:407`, `components/ui/sonner.tsx:19`, `components/ui/sidebar.tsx:167,223,666` | typescript.md §1 | Tipar na origem; `sidebar.tsx` é saída de shadcn, baixa prioridade |
| Ternário em teste (não isento aqui) | `validator-messages.test.ts:61,84`, `http.test.ts:38` | backend.md §2 (vale para `tests/`) | Extrair variável com `if` antes |
| `PADRAO-BACKEND.md` local ~119 linhas atrás da régua canônica | `/PADRAO-BACKEND.md` | — (meta, `sync-check.ts`) | Copiar a versão atual (onlyDeleted, docs:check, `actor`, §4.6 Bouncer) |
| `padrao.manifest.json::softDeleteExempt` com 4 entradas mortas | `backend/padrao.manifest.json` | backend.md §4.8 | Remover ou confirmar intenção |
| Manifesto não lista o próprio projeto como irmão | `backend/padrao.manifest.json::irmaos` | — (meta) | Adicionar `../../interclasse/backend` ou documentar que o fork não participa do `--propagate` |
| **Autorização sem Bouncer** (gap estrutural, não só estilo) | `backend/app/policies/user_policy.ts`, `backend/app/guards/**` | backend.md §4.6 (reescrito, decisão #20/#21 de `DECISIONS.md`) | Adotar `@adonisjs/bouncer`: policy estende `BasePolicy`, checagem via `ctx.bouncer.with(Policy).authorize/allows/denies/execute`; registrar `app/abilities/main.ts` |
| `SYSTEM_THEME_SCRIPT` importado de `#/lib/theme`, que o kit tirou (o sync sobrescreve `lib/theme.ts` e o `tsc` quebra) | `frontend/src/components/common/theme-provider/theme-provider.tsx:4` | frontend.md §6 ("Tokens e tema"), `DECISIONS.md` #915 | Apagar o provider próprio e usar o do kit (`components/common/theme/theme-provider.tsx`, sem `ScriptOnce` nem `matchMedia`), no mesmo PR do sync |
| `.dark .animate-shimmer` escrito à mão | `frontend/src/styles.css:516` | frontend.md §6 ("Tokens e tema") | Trocar por `@variant dark { ... }` dentro da regra (com o tema `system` o `<html>` fica sem classe e o CSS segue o sistema; `lib/theme-contract.test.ts` reprova `.dark` escrito à mão, `DECISIONS.md` #915) |

### Migração estrutural — interclasse

| Atual | Alvo (`architecture.md`) | Como |
|---|---|---|
| Ação como par de arquivos no recurso: `app/features/<módulo>/<recurso>/<verbo>.{controller,use-case}.ts` | Pasta por ação: `app/features/<módulo>/<recurso>/<ação>/<ação>.{controller,use-case,unit.spec,e2e.spec}.ts` | `git mv` por recurso; `start/routes.ts` aponta para `#features/.../<ação>/<ação>.controller`; import do use-case irmão continua relativo (`./<ação>.use-case.ts`) |
| Validators num arquivo só: `app/core/validator.ts` | Backend continua VineJS (nativo do Adonis), um validator por recurso com o mesmo caminho e nome do schema Zod de `shared/src/validators/<módulo>/<recurso>.validator.ts`; regras compartilhadas, `PAGINATION` e mensagens nos três idiomas ficam em `app/core/validator.ts` (`architecture.md` §3, §9; `DECISIONS.md` #241) | Quebrar por recurso; spec de paridade VineJS × Zod confere os campos dos dois lados; a meta-spec varre os dois antes do corte |
| Mensagens do provider em `start/validator.ts` | `app/core/validator.ts` | Mover; `start/` só registra o provider no boot |
| Specs em `tests/functional/<tema>.spec.ts` | `<ação>/<ação>.e2e.spec.ts` (e `<ação>.unit.spec.ts`) ao lado da ação; transversais ao lado do que cobrem (`app/core/validator.unit.spec.ts`, `app/middleware/<nome>.middleware.e2e.spec.ts`); `tests/` só fixtures | Quebrar cada spec de recurso por ação; suítes do Japa `unit` (`app/**/*.unit.spec.ts`) e `functional` (`app/**/*.e2e.spec.ts`), `architecture.md` §3.2 |
| Middleware e policy em snake_case: `app/middleware/<nome>_middleware.ts`, `app/policies/<entidade>_policy.ts` | `app/middleware/<nome>.middleware.ts`, `app/policies/<entidade>.policy.ts` | Renomear + atualizar `start/kernel.ts` e imports `#middleware/*`/`#policies/*` |
| Model em snake_case, se houver | `app/models/<entidade>.ts` em kebab-case | Renomear |
| Service solto: `app/services/<nome>.service.ts` | `app/services/<nome>/<nome>.service.ts` (+ `<nome>.contract.ts` e `<nome>.fake.ts`, só se I/O externo) | Mover; subpath import `#services/*` cobre a profundidade nova |
| `CLAUDE.md` por camada/módulo/recurso + `docs:sync`/`docs:check` | Só `/CLAUDE.md`, `backend/CLAUDE.md`, `frontend/CLAUDE.md`; operação documentada pelo OpenAPI | Apagar os `CLAUDE.md` internos depois de mover para comentário de use-case o porquê que não está no OpenAPI |
| `PADRAO-BACKEND.md` local + `padrao.manifest.json`/`sync:check` entre irmãos | `_standards/`, `_doc-lib/` e skills via `node scripts/sync-to-project.mjs <dir>`; `--check` à mão a partir do `maiyu-pattern`, nunca no CI | Remover o manifesto e o `PADRAO-BACKEND.md`; `softDeleteExempt` e a lista de ENV fora do leitor vão para a config do `pattern:check` |
| Validators do frontend num arquivo só (`src/lib/validator.ts`) | Zod em `shared/src/validators/<módulo>/<recurso>.validator.ts`, com par de caminho e nome no validator VineJS do backend; `z.config` com as mensagens pt-BR/es/en, formulário por `zodResolver` (`architecture.md` §9; `DECISIONS.md` #241; `_doc-lib/zod.md#error-customization`) | Reescrever cada validator em Zod no `shared/`; apagar a cópia local e trocar `vineResolver` por `zodResolver` (`@hookform/resolvers/zod`); o spec de paridade substitui o script antigo |

### Versões — interclasse

| Pacote | Atual | Última |
|---|---|---|
| `@adonisjs/core` | ^7.5.0 | 7.6.0 |
| `@adonisjs/lucid` | ^22.4.2 | 22.4.2 |
| `@adonisjs/drive` | ^4.0.0 | 4.0.0 |
| `react-hook-form` | ^7.82.0 | 7.89.0 |
| `@hookform/resolvers` | ^5.4.0 | 5.9.1 |
| `shadcn` | ^4.13.1 | 4.21.4 |
| `tailwindcss` | ^4.1.18 | 4.3.3 |
| `@tanstack/react-query` | ^5.101.4 | 5.104.1 |
| `@tanstack/react-router` | ^1.170.23 | 1.170.42 |
| `@tanstack/react-table` | ^9.1.0 | 9.2.8 |
| `vite` | ^8.0.0 | 8.3.4 |
| `vitest` | ^4.1.5 | 5.0.3 |
| `@base-ui/react` | ^1.6.0 | 1.9.0 |

---

## maiyu.com.br (frontend)

| Item | Onde | Regra | Correção |
|---|---|---|---|
| `VITE_API_URL` lido direto, sem `env.ts` | `src/integrations/tanstack-query/http.ts:143` | frontend.md §3 | Extrair para `src/env.ts` (`architecture.md` §4) |
| Health check em `GET /health` | `src/routes/health.ts` | architecture.md §7 | Renomear para `src/routes/health-check.ts` (`GET /health-check`); atualizar o probe do deploy junto |
| Ternário só em código gerado (`paraglide`), fora de autoria do time | `src/paraglide/runtime.js`, `server.js` (20 ocorrências) | typescript.md §2 | Nenhuma ação — fora do critério de autoria |

### Migração estrutural — maiyu.com.br (frontend)

| Atual | Alvo (`architecture.md`) | Como |
|---|---|---|
| Validators do frontend num arquivo só (`src/lib/validator.ts`), onde houver formulário | Zod em `shared/src/validators/<módulo>/<recurso>.validator.ts`, com par de caminho e nome no validator VineJS do backend; `z.config` com as mensagens pt-BR/es/en, formulário por `zodResolver` (`architecture.md` §9; `DECISIONS.md` #241; `_doc-lib/zod.md#error-customization`) | Reescrever cada validator em Zod no `shared/`; apagar a cópia local e trocar `vineResolver` por `zodResolver` (`@hookform/resolvers/zod`); o spec de paridade substitui o script antigo |

### Versões — maiyu.com.br (frontend)

| Pacote | Atual | Última |
|---|---|---|
| `react-hook-form` | ^7.82.0 | 7.89.0 |
| `@hookform/resolvers` | ^5.4.0 | 5.9.1 |
| `shadcn` | ^4.13.1 | 4.21.4 |
| `tailwindcss` | ^4.1.18 | 4.3.3 |
| `@tanstack/react-query` | ^5.101.4 | 5.104.1 |
| `@tanstack/react-router` | ^1.170.23 | 1.170.42 |
| `@tanstack/react-start` | ^1.168.40 | 1.168.61 |
| `@tanstack/react-table` | ^9.1.0 | 9.2.8 |
| `@tiptap/core` | 3.30.5 | 3.31.4 |
| `use-mask-input` | ^3.13.0 | 3.14.2 |
| `vite` | ^8.0.0 | 8.3.4 |
| `vitest` | ^4.1.5 | 5.0.3 |
| `@base-ui/react` | ^1.6.0 | 1.9.0 |

---

## academy

Backend AdonisJS com Lucid; o roteiro sai do mapa canônico de 2026-11 (`_map/canon-2026-11/`).

### Migração estrutural — academy

Plano canônico de 2026-11 (`DECISIONS.md` #362; fases e tamanhos como em simple-hub). Passo G: o mais
longe entre os Adonis (sem `shared/`, sem `domain/`, 152 imports de model), feito com a régua estável.

| Fase | Item | Tam. |
|---|---|---|
| 0 | SEC-2, SEC-4, SEC-5 (handler 500, throttle da troca de senha, oráculo do cadastro); `same-site` inválido devolve `lax`; `origin` pela forma canônica; `verify-email` por `POST`; limiters de refresh, export, convite e sala; CSP da API | M |
| 1 | criar `shared/` (Zod, responses, enums, `either.ts`) e ligar ao workspace da raiz; tirar lockfile e `pnpm-workspace.yaml` do frontend; `@vinejs/vine` sai do front | G |
| 1 | Markdown das aulas para JSON do Tiptap por `MarkdownManager.parse` no backend (#323), antes de trocar a tela; `react-markdown` e `rehype` saem; Paraglide 3 confirmado como o da casa ou volta a 2 (ler `#/changelog`) | G |
| 1 | `next-themes` sai (tema por cookie); Argon2; Tuyau como transporte do `request()` (#324) | M |
| 2 | `domain/` e `repositories/` para os 24 models; tirar 152 imports de `#models/*` de `features/` e 33 de `services/`; `services` para `features` (27) | G |
| 2 | 32 `features/<m>/<r>/<r>.validator.ts` para `app/validators/<m>/<r>.validator.ts` e o par Zod (#326) | M |
| 2 | 124 `<ação>.spec.ts` para `<ação>.e2e.spec.ts` e `<ação>.unit.spec.ts` novos; `services/<n>/<n>-contract.service.ts` (7) para `<n>.contract.ts` e `.fake.ts`; specs de middleware e core renomeados | G |
| 2 | `core/{either,entity,aggregate}.ts` saem; `core/locale.ts` e `request-locale.ts` viram middleware de idioma e `I18n` injetado (#334); `start/{mail,scheduler,transmit}.ts` ficam (#351); `scripts/{lessons-import,quiz-reorder}.ts` viram comandos (#348); `check-report.ts` vira o do kit; `database/*.spec.ts` para o lado do seeder; `database/content/` para `database/data/` (#354) | G |
| 2 | serviços de domínio de e-mail (`notification`, `token-link-mail`) viram composição no use-case com `MailContract` | M |
| 3 | 20 `index.ts`; 33 peças soltas em pasta; `rich-editor` (Markdown, prefixo `I`, `IMerge`) vira o do kit; `rich-text` do kit; `empty-state` (hoje `section-card`); `masked-input` vira `FieldMask` (#325); `queries.ts` e `mutations.ts` únicos viram um por módulo; `invalidate.ts`; `integrations/response.ts` sai | G |
| 3 | rotas: `validateSearch` inline para `-search.ts`; `new/index(.lazy).tsx` para `new(.lazy).tsx`; `$id/edit/index` para `$id/edit`; `routes/authentication/` vira server route em `_public/`; `routeFileIgnorePattern` para os testes em `routes/`; `lib/` com `form-a11y`, `load-or-not-found`, `local-store` | M |
| 4 | `.cta.json`, `.cursorrules`, `.vscode/`, `.idea/`, `tsr.config.json` saem; `.dockerignore` na raiz; `tmp/.gitkeep` sai; fixture de erros no e2e; porta pela tabela de `tooling.md` §8.4 | P |
| 3 | `slugify` de `frontend/src/lib/slug.ts` (e o de `lib/utils.ts`) duplica o `SlugDraft` do kit (`DECISIONS.md` #901): `components/common/rich-text.tsx` e `lib/lessons.ts` passam a `SlugDraft.from(x)` (`#/lib/slug-draft`), e `lib/slug.ts` + `slug.test.ts` saem. A âncora do `h2` passa a ser cortada em 80 (`Rule.SLUG_MAX_LENGTH`) em vez de 254, igual nos dois lados (índice e texto), então link de âncora antigo com título longo muda | P |
| 3 | `frontend/src/styles.css:976` (`.dark .prose code span`): trocar por `@variant dark { ... }` dentro da regra (com o tema `system` o `<html>` fica sem classe e o CSS segue o sistema; `lib/theme-contract.test.ts` reprova `.dark` escrito à mão, `DECISIONS.md` #915) | P |
| 3 | Colisão de sync com o kit (#938): `components/common/legal-page/` do projeto (`LegalPage`, `LegalPageTitle`, `LegalPageUpdatedAt` com `children`, `LegalPageContent`) ocupa o caminho da peça do kit e o sync não sobrescreve (`collision:`). Apagar a pasta e o `index.ts` barril, rodar o sync e migrar `routes/_public/{terms,privacy}/-components/{terms,privacy}-page.tsx`: `LegalPageUpdatedAt date="YYYY-MM-DD"`, cada seção em `LegalPageSection{id, title}` (o `LegalPageContent` em `prose` vira o corpo de cada seção) e `LegalPageToc{items}`; a chave `common_legal_updated_at` dá lugar a `kit_legal_updated_at`. `lib/format.ts` `formatPhone` vira `PhoneBr.format` (`#/lib/mask`, #937), que lê E.164 e dígitos | M |

---

## Todos os projetos: regras de 2026-11-08 sem projeto aplicando

Entram como item na fase 1 ou 2 de cada projeto abaixo e dos de cima, onde ainda faltarem.

| Regra | Onde ela mora |
|---|---|
| nome do cookie de sessão com prefixo `__Host-` ou `__Secure-` (`DECISIONS.md` #320) | `backend.md` §4.10 |
| hash de senha Argon2, com rehash no login (`DECISIONS.md` #314) | `backend.md` §5.6, item 6 |
| `keepAliveTimeout` acima do timeout do proxy | `backend.md` §5.6, item 7 |
| log do use-case pelo `ctx.logger` (`DECISIONS.md` #314) | `backend.md` §4.2 |
| `disableRollbacksInProduction` (`DECISIONS.md` #291) | `backend.md` §4.13 |
| `verbatimModuleSyntax: false` no frontend (`DECISIONS.md` #319) | `tooling.md` §3 |
| teste de contrato com as implementações como dataset (`DECISIONS.md` #316) | `domain.md` §5.4 |

Ordem entre projetos: adacaibs, interclasse, curupira, aporta, simple-hub, academy, lowcodejs,
manganga, matiscraft. Passa ao próximo só com `sync-to-project.mjs <dir> --check`
limpo no anterior, `pnpm check` verde, suítes pesadas uma vez antes do PR e deploy com healthcheck
verde.

## Todos os projetos: rótulo de campo e teto de lista saem do kit

O `shared/src/validator.ts` e o `resources/lang/<l>/validator.json` do kit passam a ter só os
rótulos que o próprio kit valida (sessão, storage, usuário, listagem), e `LIST_LIMITS` sai dos dois
`validator.ts`. O sync seguinte sobrescreve os dois arquivos: o rótulo de recurso e o teto de lista
que o projeto tinha ali somem no mesmo passo, e o typecheck quebra onde `LIST_LIMITS` era importado.

| Hoje | Vira | Como |
|---|---|---|
| rótulo de recurso (`title`, `tags`, `coverId`...) em `FIELD_LABELS` do `shared/src/validator.ts` | `PROJECT_FIELD_LABELS` em `shared/src/records/field-labels.ts` (KIT.md §3.4) | o sync cria o arquivo vazio quando falta; antes do sync, copiar para ele as chaves que não são do kit, nos três idiomas |
| o mesmo rótulo em `shared.fields` do `resources/lang/<l>/validator.json` | `resources/lang/<l>/validator/shared/fields.json`, só as chaves do projeto, sem o prefixo | o `lang.unit.spec.ts` acusa a chave do shared que falta no backend |
| `LIST_LIMITS` em `shared/src/validator.ts` e em `backend/app/core/validator.ts` | `LIST_LIMITS` em `shared/src/records/list-limits.ts`, uma cópia, importada de `@<projeto>/shared` pelos dois lados | trocar o import nos validators que o usam; projeto sem lista com teto não cria o arquivo |

## Todos os projetos: mensagens contra o código (`DECISIONS.md` #934)

O kit traz `backend/app/exceptions/http.exception.unit.spec.ts`: toda chave que chega ao tradutor tem
texto nos três idiomas, nenhuma chave de `resources/lang/<l>/*.json` (fora `validator*`) fica sem
literal que a nomeie, nenhuma chave é montada em runtime e a chamada com dados passa as variáveis ICU
do texto. Aceita chave em maiúscula (`errors.ACCESS_DENIED`). Sem lista de exceção (decisão do
dono): a limpeza de cada projeto entra no **mesmo PR do sync** que traz o spec, para o `test:unit` e o
hook de `pre-commit` nunca ficarem vermelhos na `develop`.

| Projeto | Órfãs | Chave dinâmica | Também |
|---|---|---|---|
| delivery | 3 | 1 | |
| simple-hub | 15 | 0 | |
| curupira | 35 | 0 | |
| adacaibs | 3 | 2 | o `app/exceptions/http.exception.unit.spec.ts` próprio é substituído pelo do kit (mesmo caminho); a cobrança de `fields.json` dele sai junto |
| academy | 11 | 1 | |

Como limpar, no PR do sync: apagar a chave órfã nos três idiomas (o `lang.unit.spec.ts` cobra a
paridade); a chave montada em runtime vira tabela `satisfies Record<União, …>` com literais
(`domain.md` §11.1). Contagem do verificador da `feat/kit-lixeira-digest-specs`; o spec do projeto
dá a lista exata.

## Todos os projetos: `sitemap.xml` pelo `sitemapResponse` (`DECISIONS.md` #950)

O `routes/sitemap[.]xml.ts` virou ponto de extensão: o sync não reescreve o do projeto, e o
`lib/sitemap.ts` do kit chega com `sitemapResponse`. Quem tem a rota própria (adacaibs, simple-hub,
curupira, manganga, lowcodejs) a reduz à lista de fontes.

| Hoje | Vira | Como |
|---|---|---|
| a rota chama `sitemapXml` (ou `buildSitemap`/`buildSitemapXml`) e monta `Response`, cache e `try` à mão | `sitemapResponse({ indexable: readRuntimeEnv(process.env).indexable, sources })`, com uma `SitemapSource` por grupo de páginas | cada fonte devolve `SitemapEntry` (`pathname` sem idioma, `lastModified`); helper próprio de `lib/sitemap.ts` (`collectPages`, `SITEMAP_STATIC_PATHS`, `indexableFrom`) sai ou vai para a rota; o teste do projeto cobre só as fontes |

## Todos os projetos: CSV, trilha e `GET /version` (`DECISIONS.md` #961–#964)

O sync leva a `CsvCell`/`CsvFile` ao `shared/`, o `CsvExportService`, as rotas `GET /version`,
`GET /administration/audit-logs/:id` e `GET /administration/audit-logs/stats` (estas duas no bloco
`audit`) e as chaves `GIT_COMMIT` e `BUILD_TIME`. O PR do sync de cada projeto faz, à mão:

| Hoje | Vira | Como |
|---|---|---|
| `authz-baseline.json` sem as rotas novas | baseline com `GET /version` (pública) e, com o bloco `audit`, `audit-logs/:id` e `audit-logs/stats` (grupo `staff`) | `node ace authz:check --write` e `node ace openapi:generate` no PR do sync, com o diff do baseline revisado |
| `.env.example` e `start/env.ts` sem `GIT_COMMIT`/`BUILD_TIME` (`env-diverge:`) | as duas chaves vazias no bloco `# Build`, depois de `TRUSTED_PROXIES` | merge à mão do `start/env.ts` (`extension-stale`), `docs/ENV.md` com as duas linhas e, no Coolify, `GIT_COMMIT=$SOURCE_COMMIT` nas variáveis do recurso |
| `start/routes.ts`, `config/openapi.ts`, `core/openapi/response.ts`, `shared/src/index.ts` do modelo antigo | as linhas novas do modelo | merge à mão (`extension-stale`) e `--ack-extension` de cada um |
| export CSV próprio (academy `features/_shared.csv.ts`, lowcodejs `services/csv-export/`) ou `dateFromISO`/`calendarDate` por use-case (simple-hub, adacaibs) | `CsvCell` + `CsvExportService` + `CsvResponse.send`; `WireDate.fromPayload`/`payloadDay` | item a item, com teste; o do lowcodejs só depois de portar o serviço para o kit Fastify |

## Todos os projetos com upload: cópia selada no `complete` (`DECISIONS.md` #951)

O `complete` do kit passa a conferir e guardar uma cópia do objeto em chave nova, e o
`StorageContract` ganha `copy` e `seal` (com `freshName` abstrato). Subclasse de `StorageContract`
fora do kit precisa implementar os dois. Fluxo de upload de parte única **próprio do projeto**, que
assina `signSingle` e confere o objeto fora de `storages/files/complete`, tem o mesmo furo e se corrige
no PR do sync, chamando `bucket.seal(path)` antes de conferir e gravando a chave selada no claim:

| Projeto | Onde | Como |
|---|---|---|
| delivery | `backend/app/features/courier/documents/create/create.use-case.ts:57` (`signSingle`) | se o documento fecha por um `complete` próprio, selar a cópia nele como o do kit; se fecha pelo `storages/files/complete` do kit, só conferir com o e2e de sobrescrita |
| curupira | `backend/app/features/storefront/report-draft-photos/` (`create` assina parte única; `complete` confere e usa `overwrite`) | selar antes de conferir e reescrever a cópia selada, não a chave assinada; apagar a original depois do claim |

## Todos os projetos Adonis: teto do S3, rota e Bouncer no `pattern:check`, balde da senha (`DECISIONS.md` #986–#989)

O sync leva o `requestHandler` do `config/drive.ts`, o `PasswordAttempts` do `limiter.base.ts`,
o `pattern-check.route-rules.ts` e as quatro regras novas. Os dois modelos que são ponto de extensão
mudaram (`extension-stale`), e o PR do sync de cada projeto faz, à mão:

| Hoje | Vira | Como |
|---|---|---|
| `start/routes.ts` do modelo antigo (`PUT /account/profile` com `accountThrottle`) | o `PUT /account/profile` sem throttle de rota (o controller do kit conta a senha errada por `PasswordAttempts`); o import do `accountThrottle` na região `mail` (só a confirmação do e-mail o usa) | merge à mão e `--ack-extension=backend/start/routes.ts`; a rota de troca de senha própria do projeto que confere `currentPassword` (academy, delivery: `accountThrottle`; adacaibs, aporta: `currentPasswordThrottle` próprio em `start/limiter.ts`, chave `signin:<email>`, que conta toda edição) passa ao `PasswordAttempts` do kit, e o próprio sai de `start/limiter.ts` |
| `scripts/pattern-check.config.ts` sem `BOUNCER_REQUIRED`, ou com outra forma | `export const BOUNCER_REQUIRED: ReadonlyArray<BouncerRequiredEntry>` com `{ file, reason }`, caminho a partir da raiz (`backend/app/features/...`) | adacaibs e aporta: `configuration.bouncerRequired` vira `BOUNCER_REQUIRED`, com `backend/` na frente de cada `file`; simple-hub: o `BOUNCER_REQUIRED` de `{ path: RegExp }` por pasta vira uma entrada por controller (o motor recusa a forma antiga com erro que a nomeia); os outros, `[]` ou a lista dos próprios controllers com policy. `--ack-extension=backend/scripts/pattern-check.config.ts` |
| regras do adacaibs e do aporta no `pattern-check.ts` próprio (`controller-without-route`, `bouncer-required`, `actor-as-id`, `local-pagination-constant`) | as do kit (`scripts/pattern-check.route-rules.ts`, `pattern-check.rules.ts`) | sai a cópia própria quando o projeto adota o motor do kit |

Rodadas as regras novas contra o kit e contra os backends de adacaibs, simple-hub e curupira em
2026-11-28: o kit e o adacaibs passam limpos. simple-hub (`storages/files/{complete,delete,download,parts}`)
e curupira (`storages/files/{complete,delete,parts,show}`) reprovam `bouncer-required` só nos
controllers de storage do kit que ainda têm a versão antiga sem `ctx.bouncer`, e o sync os troca pela
do kit; nenhum dos três tem controller sem rota, `actor` como id ou constante de página por ação.

---

## Todos os projetos: administração de contas do kit (`DECISIONS.md` #953 a #956)

O kit passa a ter `features/administration/users` e `features/lookup/users`. A conta ganha
`deletedAt` no contrato, então chegam como `extension-stale` os pontos `user.entity.ts`,
`user.repository.ts`, `user.lucid.repository.ts`, `user.memory.repository.ts`, `start/routes.ts`,
`app/core/openapi/response.ts`, `config/openapi.ts` e `shared/src/index.ts`. O merge é à mão e depois
vem `--ack-extension`; a baseline do `authz:check` ganha as 9 rotas novas (`--write`).

`user.entity.ts` e os três `user.*.repository.ts` são pontos de extensão: o sync não os reescreve, e
o que o kit mudou neles chega só como `extension-stale`. No PR do sync de cada projeto, o merge à mão
leva também: o dono do celular lido com a lixeira no `save` do Lucid (`phoneOwner`, sob o lock do
número), `findByPhone(phone, trashed?)` no contrato e nas duas implementações, `findForCredentialChange`
(lido com lock pelo `update` da administração) e `User.administrableBy`, que a `UserPolicy` e o use-case
de update leem. Sem isso, celular de conta arquivada volta a dar 500 e o update deixa de repetir a regra
de papel sobre a linha travada.

| Hoje | Vira | Como |
|---|---|---|
| CRUD próprio de contas (simple-hub `administrator/{administrators,customers}`, adacaibs `administrator/users`, lowcodejs `administrator/users`) | as ações do kit, com a regra de papel de `User.manageableBy`/`User.outranks` | o que for do produto (CPF, grupo de usuário, export) fica na feature do projeto; o resto passa a ser o do kit e sai da pasta do projeto |
| `UserProps` sem `deletedAt`, `UserRepository.delete` em `Promise<void>` | `deletedAt` em `UserProps`, `toEntity` e `save`; `delete` em `Promise<boolean>`; `findWritable`, `findManyWritable`, `paginate`, `lookup`, `findByEmail(email, trashed)` | o campo novo do projeto no `toEntity` e no `save` continua; o memory passa a respeitar a lixeira |
| seletor de conta que reusa a listagem da gestão | `GET /lookup/users` (`id` e `name`, membros do tenant da sessão) | o frontend troca a fonte do campo de escolha de conta |

## Todos os projetos: eventos de segurança pseudonimizados (`DECISIONS.md` #975–#976)

- O detalhe do evento de login troca `loginHash` por `subjectHash`, e `sourceHash`/`subjectHash` passam a ser HMAC (`encryption.blindIndex` no Adonis, `LogPseudonym` no Fastify): o valor muda para todo IP e login. Painel, alerta ou consulta de log que filtre pela chave antiga ou compare hash antigo com novo precisa ser ajustado no PR do sync.
- `login` e `addr` entram no redact do log: campo próprio com esses nomes sai como `[redacted]`.

## Todos os projetos Adonis: borda que nega por padrão e specs de dados do kit (`DECISIONS.md` #1110 a #1118)

Este lote não é só spec: muda a borda em produção. O sync troca o `start/kernel.ts` (arquivo do kit, que
passa a ter o `session-required` no `router.use`) e **não** toca no `start/routes.ts` (ponto de extensão,
do projeto). Entre as duas coisas o projeto fica assim: **toda rota dele que hoje responde sem sessão
porque não tem `auth()` passa a responder 401 `AUTHENTICATION_REQUIRED`**, o login e o refresh incluídos,
até levar `middleware.public()`. Não há migration neste lote e nenhuma coluna muda.

**Passo a passo, no mesmo PR do sync, antes do merge (o merge na `main` é o deploy):**

1. Rode o sync. Ele lê o `start/routes.ts` do projeto e, para cada rota sem porta, imprime
   `rota-sem-porta: backend/start/routes.ts:<linha> <MÉTODO> <caminho>` debaixo de um aviso em destaque, e
   sai com 1; o `--check` conta o grupo e reprova (#1119). Não espere `extension-stale` no `routes.ts`:
   quando o arquivo ainda tem trecho de bloco desligado, o sync para no `block-region` antes de comparar o
   modelo (é o caso do adacaibs), e o `authz:check` também não acusa, porque `public()` não muda a proteção
   que o `openapi.json` publica.
2. Em cada rota (ou grupo) da lista, decida: é pública de propósito → `.use(middleware.public())`; devia
   exigir sessão → `.use(middleware.auth())`. Rota com `auth()`, `silentAuth()` ou `documentation()` não
   muda. A porta se escreve na rota ou no grupo, como `middleware.<porta>()`: o sync lê o texto, e
   middleware passado por variável ele não enxerga.
3. Repita o sync até não sobrar `rota-sem-porta`.
   **O que essa leitura não vê** (ela é do texto do `start/routes.ts`, não do router): rota registrada por
   `router.on(...)`, router usado por alias (`const r = router`), rota em outro arquivo, e a porta que só
   aparece dentro de uma string da cadeia (essa conta como porta sem ser). Middleware passado por variável
   dá o erro contrário: a rota é acusada mesmo protegida. Quem cobre tudo isso é o passo 4.
4. Rode `node ace test unit --files=app/middleware/session-required.middleware.unit.spec.ts`: ele percorre o
   router de verdade (pega a rota registrada em outro arquivo, que o sync não lê) e reprova `public()` e
   `auth()` na mesma rota. Depois `pnpm authz:check` (a baseline não muda) e a suíte funcional inteira.
5. Depois do deploy, confira o login em produção.

| Projeto | O que tem de fazer |
|---|---|
| adacaibs (Adonis, em produção) | Os cinco passos acima. O sync lista hoje 19 das 98 rotas dele: `health-check`, `authentication/sign-in`, `refresh` e 16 de `storefront/*` (basta um `.use(middleware.public())` no grupo `storefront`). E os outros itens da tabela abaixo |
| Arena (Adonis, em produção) | Os cinco passos acima; a lista do passo 2 é a fonte, não este texto |
| lowcodejs (Fastify) | Nada deste lote: ele recebe `backend.fastify/`, que já nega por padrão com o `SessionRequiredMiddleware` e a marca `PUBLIC_ROUTE` (#971). Os eventos novos de segurança e os specs de dados são do kit Adonis |

**`COLUMN_LIMITS.SLUG` 255 → 80 não encurta nada.** `app/core/column-limits.ts` é ponto de extensão: o
sync nunca o reescreve, só avisa `extension-stale`. O número novo é o do **modelo** (as colunas `slug` do
kit são `varchar(80)`); o projeto mantém o dele, que é o tamanho da coluna mais longa que ele tem. Nenhuma
migration acompanha a mudança, nenhuma coluna é alterada e nenhum slug gravado é tocado. O projeto com
slug maior que 80 (adacaibs: `notices.slug` e `events.slug` em `varchar(512)`) **sobe** o teto para o da
coluna (512), nunca desce a coluna: com 255 hoje, um slug de 300 caracteres grava e a rota pública o
recusa. Projeto que copiar 80 sem olhar a coluna é acusado pelo `column-limits.e2e.spec.ts`, que lê o
tamanho no banco.

| Item | Onde | Regra | Correção |
|---|---|---|---|
| Rota pública sem a marca | `start/routes.ts` do projeto | `backend.md` §4.10, #1112 | Passo a passo acima |
| `COLUMN_LIMITS` diferente da coluna | `app/core/column-limits.ts` (ponto de extensão) | `backend.md` §4.7, #1111 | O valor de cada chave é o `varchar(N)` da coluna mais longa com aquele nome; o `column-limits.e2e.spec.ts` diz o número. adacaibs: `SLUG` 512 |
| Coluna de credencial sem `serializeAs: null` | `database/schema_rules.ts` e `database/schema.ts` (pontos de extensão) | `backend.md` §4.7, #1113 | Somar ao `schema_rules.ts` as colunas que o `schema-credentials.unit.spec.ts` listar (no kit: `consumed_refresh_tokens.hash`, `email_changes.token_hash`, `charges.receipt_digest`, `idempotency_keys.request_hash`) e regenerar o `schema.ts` com `node ace migration:run` em desenvolvimento. Só muda o `serialize()` do model; a resposta já sai pelo presenter |
| `DemoProject.ready()` `ok: true` com `seed` vazio | `database/demo/demo.project.ts` (ponto de extensão) | `backend.md` §7, #1115 | Escrever o `seed` (um registro por entidade) ou responder `{ ok: false, reason }`; o `demo.project.e2e.spec.ts` reprova o meio-termo. O arquivo é do projeto: a demonstração em produção não muda com o sync, só o spec fica vermelho até a escolha |
| `truncateAndSeed` importado do núcleo | `tests/http-skeleton-fixtures.ts` (ponto de extensão) | `backend.md` §7, #1116 | Trocar por `DatabaseFixtures.reset()` de `#tests/database-fixtures`. Projeto que já tem um `tests/database-fixtures.ts` próprio (adacaibs: `resetDatabase` e `countRows`, 86 specs) recebe `collision:` no sync e o arquivo do kit não entra: passar as chamadas para `DatabaseFixtures.reset()`, levar o `countRows` para a fixture do tema que o usa e apagar o arquivo para o do kit entrar. Só código de teste |
| Painel ou alerta de log sem os eventos novos | onde o projeto lê `[security > ...]` (`docs/SECURITY.md`) | `backend.md` §5.5, #1114 | Somar `password_changed`, `email_changed`, `role_changed` e `sessions_revoked`. São linhas a mais no log, sem mudança de resposta. Use-case do projeto que troca senha, e-mail ou papel chama `AccountSecurity.record({ stored, saved })` depois da escrita |
| `SESSION_FIELDS` local no repositório da conta | `app/repositories/user/user.repository.ts` (ponto de extensão; o sync acusa `extension-stale: backend/app/repositories/user/user.repository.ts`) | `backend.md` §5.5, #1114 | Apagar a constante `SESSION_FIELDS` do arquivo e, em `endsSessions`, usar `SessionFields.changed(stored, next).length > 0` de `#core/session-fields`, a casa única da lista; depois `--ack-extension`. Sem isso nada quebra, mas a lista do projeto e a do kit podem divergir. A ordem dos `reasons` do `sessions_revoked` é a de `SessionFields.ALL` (senha, papel, e-mail, telefone, status) e depois `archived`: quem lê o log compara por item, não pelo texto inteiro |
| Migração de dado sem spec | `database/migrations/` com `this.defer` | `backend.md` §4.13, #1117 | Copiar `tests/migrations/data-migration.e2e.spec.ts` para `tests/migrations/<nome>.e2e.spec.ts` e trocar a migration de rascunho pela real |

## Todos os projetos: mapa das referências de 2026-11 (`_map/referencias-2026-11/SINTESE.md`, `DECISIONS.md` #1021 a #1043)

| Item | Onde | Regra | Correção |
|---|---|---|---|
| Módulo `administration` do kit | `_templates/code/backend/app/features/administration/` (`users`, `audit-logs`, `permission-groups`, `permissions`, `user-groups`), o grupo `administration/*` do `start/routes.ts` e todo projeto que já o recebeu pelo sync | `architecture.md` §3 (catálogo de módulos), #1021 | O kit renomeia para `administrator` (lote U2); o projeto que tem `administration` renomeia no PR de sync, com classe, código de 500, tag de log, nome de rota e o par do `shared/`. Hoje nenhum projeto da casa tem a pasta fora do que o kit leva |
| `size="lg"` em botão da vitrine | adacaibs `frontend/src/routes/_public/events/-components/detail.tsx`, curupira `frontend/src/routes/_public/-components/next-collection.tsx`, academy `frontend/src/routes/_public/quiz/**` (três arquivos) | `frontend.md` §6 (exceção única de tamanho), #1022 | Tirar o `size="lg"`; o academy confere antes se o botão do quiz é ação de campo (feita no celular, na sala), a única que fica com `lg` |
| Workflows de publicação de imagem no Docker Hub | lowcodejs `.github/workflows/*.yml` (nove) | `tooling.md` §8.1, §8.2, #1027 | `sync-to-project.mjs . --remover-workflows` depois que o Coolify constrói cada app pelo `Dockerfile-production`; sem `scripts/release-images.sh` nem publicação para self-host |
| Peças e cobranças que o mapa pôs em lote de kit | todos | regras marcadas "peça de kit prevista" em `_standards/` | Chegam pelo sync quando o lote entrar; nada a fazer no projeto antes |
| Tenant, papel e permissão do mapa | todos | `backend.md` §4.14, #1050 | Permissão por grupo, dono do registro e recurso dono, nos lotes 0 a 12 da #1050; projeto com tenant em produção expande e migra o dado antes de sincronizar o lote 7 |
| Catálogo de permissões no `shared` (lote 1) | todos: `shared/src/index.ts`, `shared/src/enums/permission.project.ts` | `backend.md` §4.14, #1050 | O sync acusa `extension-stale: shared/src/index.ts` (o modelo ganhou `export * from './enums/permission.js'`): acrescente a linha à mão e confirme com `--ack-extension=shared/src/index.ts`. O sync cria o esqueleto vazio `permission.project.ts` se faltar; o projeto põe ali as permissões do produto |
| Tabelas, seed, `can()`/`owner()` e `owner:grant` (lote 2) | todos os Adonis: `backend/providers/repository.provider.ts`, `backend/database/migrations/1700000000170`–`..200`, `backend/database/schema.ts`, `backend/database/data/permission-groups.project.ts` | `backend.md` §4.14, #1070 | **Ordem, em projeto com dado em produção: as tabelas sobem antes do código.** O `auth()` do lote lê `user_groups` a cada requisição de quem não é `OWNER` (`backend/app/middleware/auth.middleware.ts:86`, `slugsOf`), e no Coolify o `migration:run` é o *Post-deployment*, que roda com o container novo já no ar (`tooling.md` §8.2). Código e tabelas no mesmo deploy deixam toda rota privada respondendo 500 para quem não é `OWNER` até a migration terminar, e sem prazo se ela falhar. São dois PRs, cada um com o seu deploy: **(1)** só as quatro migrations e o `database/schema.ts` regerado pelo `migration:run`; merge, deploy, e a conferência das quatro tabelas em produção, antes de abrir o PR 2: no `psql` do banco de produção, `select (select count(*) from information_schema.tables where table_schema = current_schema() and table_name in ('permissions', 'permission_groups', 'permission_group_permissions', 'user_groups')) as tabelas, to_regclass('permission_groups_slug_alive_key') is not null as indice;` tem de responder `4` e `t` (num banco sem as migrations responde `0` e `f`), e o `node ace migration:status` no container mostra as quatro como `completed`; **(2)** o sync do lote (o código, o `bind`, o seed e o ponto de extensão), cujo `db:seed` do *Post-deployment* cria o catálogo e os grupos. Entre o container do deploy 2 subir e o seed terminar, a capacidade de todos vem vazia, sem efeito, porque nenhuma rota muda de guarda neste lote: `role()`/`platform()` seguem até o lote 7 (as rotas de contas e de auditoria do kit só trocam lá, #1237). **Se o *Post-deployment* do PR 1 falhar**, nada sai do ar: o container novo tem o mesmo código de antes mais os arquivos de migration, e nenhum código lê as tabelas ainda. Cada migration roda na própria transação (padrão do Lucid, https://lucid.adonisjs.com/docs/migrations, `disableTransactions`), então a que falhou não deixa nada dela, e as anteriores do lote ficam aplicadas e registradas em `adonis_schema`. Leia o erro no log do *Post-deployment*, corrija em novo PR (a migration que não chegou a `completed` se corrige no próprio arquivo; a que já está `completed` nunca se edita, vem uma nova por cima), faça o deploy de novo e repita a consulta até dar `4` e `t`. **O PR 2 só sai depois disso**: mandá-lo "para consertar" é pôr no ar o `auth()` que lê tabela que não existe. A migration de dado que enche `user_groups` a partir do papel de hoje é o passo "migrar" do desenho (`_map/permissoes-2026-11/DESENHO.md` §5.1): vem em PR próprio, depois que o seed criou os grupos e antes do lote 7 (o lote 6 não troca guarda que dependa de grupo, #1237). **Timestamp das migrations.** As quatro chegam como `migration-missing:`. Projeto novo, nascido do kit, recebe as do kit com o nome do kit (a `users` dele é a `1700000000005`). Projeto que tem a própria migration de `users` copia as quatro com timestamp **maior que o da `users` dele**, na mesma ordem, iguais em tabela, coluna, FK e nome de índice, e confirma cada uma com `--ack-extension=<migration>` (com a cópia no projeto o sync passa a acusar `migration-changed:` no lugar de `migration-missing:` até o ack): a `1700000000200_create_user_groups_table` referencia `users`, e com o timestamp do kit ela roda antes da `users` do projeto em banco vazio (suíte, `migration:fresh`, máquina nova) e falha com `relation "users" does not exist`. Em produção ela passaria, porque a tabela já existe, e o defeito só apareceria no próximo banco vazio. **Por projeto com dado em produção.** adacaibs e Arena (interclasse): a `users` é a `1787985600020_create_users.ts` nos dois; as quatro entram no PR 1 com timestamp depois da última migration do projeto, e o sync no PR 2. lowcodejs (Fastify, Mongo): nada deste lote chega a ele; o par do Fastify é o lote 12 da #1050, e ele não migra estrutura (desenho §5.1). **No PR 2.** O sync acusa `extension-stale: backend/providers/repository.provider.ts`: acrescente o `bind(PermissionRepository, ...)` do modelo (**sem ele o `auth()` não resolve e toda rota privada responde 500**) e confirme com `--ack-extension=backend/providers/repository.provider.ts`. O `database/schema.ts` acusa `extension-stale`: o `migration:run` do PR 1 já o regerou com as quatro classes novas; confirme com `--ack-extension=backend/database/schema.ts`. O sync cria `permission-groups.project.ts` com só `administrator` (catálogo inteiro); o projeto põe ali os grupos do produto, e o `db:seed` do deploy os cria. Projeto com cadastro público põe no `SIGN_UP_GROUP` do mesmo arquivo o slug do grupo de quem se cadastra (um grupo da lista, nunca o `'all'`; `null` é cadastro sem grupo) e chama `PermissionRepository.joinSignUpGroup(conta.id)` no use-case de sign-up, na transação que cria a conta; o método não recebe slug, o grupo é sempre o do `SIGN_UP_GROUP` |
| Administração de grupos de permissão (lote 3) | todos os Adonis: `shared/src/index.ts`, `backend/providers/repository.provider.ts`, `backend/start/routes.ts`, `backend/app/core/openapi/response.ts`, `backend/config/openapi.ts` | `backend.md` §4.14, #1165 | **Sem migration.** O lote usa as quatro tabelas do lote 2 e só entra depois dele em produção (PR 2 do lote 2 no ar e o seed rodado). O sync acusa `extension-stale` em cinco pontos; em cada um, merge à mão pelo modelo e `--ack-extension=<arquivo>`: **(1)** `shared/src/index.ts`: as cinco linhas `export * from` de `responses/administration/{permission-groups,permissions,user-groups}.response.js` e de `validators/administration/{permission-groups,user-groups}.validator.js`; **(2)** `backend/providers/repository.provider.ts`: o `bind(PermissionGroupRepository, ...)` (sem ele as rotas novas respondem 500 e o `di:check` reprova); **(3)** `backend/start/routes.ts`: os três grupos novos, `administration/users/:id/groups` com `can(USERS_MANAGE)`, `administration/permission-groups` e `administration/permissions` com `can(GROUPS_MANAGE)`, cada um com `auth()`, que o `session-required` exige (#1112); **(4)** `backend/app/core/openapi/response.ts`: as entradas `administration/permission-groups`, `administration/permission-groups/bulk-archive`, `administration/permissions/list` e `administration/user-groups`; **(5)** `backend/config/openapi.ts`: as tags `Grupos de permissão` e `Catálogo de permissões`. Depois, `pnpm openapi:generate` e `pnpm authz:check -- --write`: onze rotas novas entram no baseline como `authenticated`; do lote 6 em diante o `authz:check` lê o `can()` e elas passam a `can(<slug>)` (#1235) (a guarda de verdade é o `can()` da rota, e o `openapi.json` já declara o `403` de cada uma, pelo `docs.errors` do controller); os dois arquivos gerados vão no mesmo PR. **Sem escopo de tenant.** `GET` e `PUT /administration/users/:id/groups` alcançam conta de qualquer tenant, como as rotas de contas do kit hoje: enquanto o lote 7 não entra, quem tem `USERS_MANAGE` troca os grupos de qualquer conta, dentro do teto de concessão. Projeto com mais de um tenant no mesmo deploy só dá `USERS_MANAGE` a quem pode gerir todas as contas. **Grupo de cadastro.** Projeto com `SIGN_UP_GROUP`: a tela não põe `GROUPS_MANAGE` nem `USERS_MANAGE` nesse grupo (`403`, #1168); se o produto quer isso, declara no `permission-groups.project.ts`. **O que não muda.** Nenhuma rota existente troca de guarda e nenhuma conta ganha ou perde acesso: só alcança as rotas novas quem já tem `GROUPS_MANAGE` ou `USERS_MANAGE` por grupo (o `administrator` do seed) ou é `OWNER`. Projeto que estende `TrashUseCaseBase` não precisa de nada: o `refused(fato)` é novo e, sem ser sobrescrito, responde o 500 de antes (#1166). Painel ou alerta de log soma `permissions_changed` (#1167). **Seletor de grupos da tela de contas.** A listagem de grupos exige `GROUPS_MANAGE`; quem só tem `USERS_MANAGE` lê e troca os grupos de uma conta, mas não lista os grupos para escolher. O seletor (`lookup`) chega com a tela, no lote 5. **Por projeto.** adacaibs e Arena (interclasse): depois do PR 2 do lote 2. lowcodejs (Fastify): só os schemas do `shared/` chegam, sem uso; ele tem a administração de grupos dele, e o par do Fastify é o lote 12 da #1050 |
| Tela de grupos e campo de grupos da conta (lote 5) | todos os Adonis: `shared/src/index.ts`, `backend/start/routes.ts`, `backend/config/openapi.ts`, `backend/app/core/openapi/response.ts`, `backend/openapi.json`, `authz-baseline.json`; quem liga o bloco `groups`: `frontend/src/hooks/tanstack-query/_query-keys.ts`, `frontend/src/lib/areas.ts`, `frontend/src/lib/panel.ts`, `frontend/src/lib/permission-labels.project.ts` | `backend.md` §4.14, `frontend.md` §3.4, #1225 a #1228 | **Sem migration.** **Backend (todo projeto Adonis):** o sync acusa `extension-stale` em quatro pontos; merge à mão pelo modelo e `--ack-extension=<arquivo>`: **(1)** `shared/src/index.ts`: as duas linhas `export * from` de `responses/lookup/permission-groups.response.js` e `validators/lookup/permission-groups.validator.js`; **(2)** `backend/start/routes.ts`: o grupo `GET /lookup/permission-groups`, com `auth()` e `can(KIT_PERMISSION.USERS_MANAGE)`; **(3)** `backend/config/openapi.ts`: a entrada `/lookup/permission-groups`; **(4)** `backend/app/core/openapi/response.ts`: `'lookup/permission-groups': LookupPermissionGroupResponse`. Depois `pnpm openapi:generate` e o `authz-baseline.json` com a rota nova. Sem o merge do item 2 a rota não existe, e nenhuma rota existente muda. **Frontend:** nada chega a quem não liga o bloco. Para ter a tela: as rotas do lote 3 e a do item 2 no `start/routes.ts` (o registro do Tuyau sai delas), o bloco `table` ligado, e `node scripts/sync-to-project.mjs . --com=groups`. O sync cria `lib/permission-labels.project.ts` e acusa `extension-stale` em três pontos, com o trecho `optional: groups` do modelo: `_query-keys.ts` (as chaves `administration.permissionGroups` e `userGroups`, as famílias `'administration.permission-groups'` e `'administration.user-groups'` e os dependentes, com `account`), `lib/areas.ts` (o import de `GROUPS_AREA` e a linha `groups: GROUPS_AREA`) e `lib/panel.ts` (o import e a linha `GROUPS_MENU_ITEM`, os dois de `lib/groups-area.ts`). Projeto com permissão própria preenche `PROJECT_PERMISSION_LABELS` e `PROJECT_PERMISSION_AREA_LABELS` (sem isso não compila) e as chaves `permission_<slug>` nas três línguas. A tela de contas do projeto monta `<UserGroupsForm userId={id} />` onde edita a conta. A URL é `/administration/groups` até o lote U2 |
| Perfil com `capabilities` e guarda de área por permissão (lote 4) | todos com painel: `backend/openapi.json`, `frontend/src/lib/areas.ts`, `frontend/src/lib/panel.ts`, os `use<Recurso>Permission` do projeto | `backend.md` §4.14, `frontend.md` §3.4, #1200, #1201 | Nada quebra no sync: o perfil ganha dois campos, e as áreas por papel (`platform`, `tenant`, `customer`) seguem valendo. **Qualquer ordem de deploy funciona** (#1202). Frontend novo contra backend antigo: os dois campos têm default no schema (`[]` e `false`), a resposta sem eles passa e o painel por papel abre como antes; só a área e o botão por permissão ficam fechados até o backend subir. Backend novo contra frontend antigo: o schema antigo ignora campo a mais. E daqui em diante, quando o catálogo crescer: `capabilities` é lista de texto, então o slug que o frontend publicado ainda não conhece é ignorado, e a dona (que recebe o catálogo inteiro) não perde o painel. O que o projeto faz: **(1)** `pnpm openapi:generate` e o `openapi.json` no mesmo PR do sync (o `openapi:check` reprova sem isso); **(2)** fixture do projeto que monta `AccountProfileShowResponse` à mão ganha `capabilities: []` e `isPlatformOwner: false` (o `tsc` aponta cada uma); **(3)** quando a rota de um recurso passar a `middleware.can()`, a área dele em `lib/areas.ts` vira `{ permission: PERMISSION.X }` e o `use<Recurso>Permission` vira `usePermission(PERMISSION.X)`, no mesmo PR; antes disso não, porque a API ainda confere o papel; **(4)** código do projeto que chame `ProfilePresenter.show` ou `.update` direto passa o `actor` no terceiro parâmetro, que antes era `actor.tenant` (o `tsc` aponta); **(5)** `AreaCapability.isCustomer` passa a ser falso para a conta `USER` sem vínculo que está em grupo com permissão (e para a dona): o `homeOf` do projeto que manda `isCustomer` à vitrine deixa de mandar essa conta, e o `/profile` dela abre no painel, não no `ConsumerShell`. Projeto sem ninguém em grupo não vê diferença. O modelo de `lib/areas.ts` não mudou neste lote (sem `extension-stale`) |
| Cobrança por script e rotas de plataforma por `owner()` (lote 6) | todos os Adonis: `backend/start/routes.ts`, `backend/scripts/pattern-check.config.ts`, `backend/app/core/openapi/authz-baseline.json`, `backend/openapi.json`, `frontend/messages/<locale>.json` | `backend.md` §4.14, #1235 a #1237 | **Sem migration e sem ordem de deploy.** Nenhuma conta muda de acesso: `owner()` faz o mesmo teste de `platform()` sem papéis, e as rotas de contas e de auditoria do kit seguem por papel. **Rota do projeto por papel continua funcionando**: `role()`, `staff()`, `platform()` e `customer()` seguem no kit, e a regra nova os aceita como guarda. No PR de sync: (1) `extension-stale` em `backend/start/routes.ts`: no grupo `platform`, troque `.use([middleware.auth(), middleware.platform()])` por `.use([middleware.auth(), middleware.owner()])`; `platform({ roles })` e as rotas do projeto ficam como estão; (2) `extension-stale` em `backend/scripts/pattern-check.config.ts`: some o import de `AnyAccountRoute` e `export const ANY_ACCOUNT_ROUTES: ReadonlyArray<AnyAccountRoute> = []`; (3) `pnpm pattern:check`: cada rota do projeto atrás de `auth()` sem `can()`, `owner()` nem papel aparece em `permission-required`; a que é de qualquer conta (o pedido do próprio comprador, a notificação da própria conta) entra em `ANY_ACCOUNT_ROUTES` com o nome do `.as()` e o motivo, e a que não é ganha a guarda; (4) cada slug de `PROJECT_PERMISSION` ganha `permission_<slug em minúsculas>` nos três `frontend/messages/<locale>.json` (os `kit_permission_*` chegam pelo sync); (5) `pnpm openapi:generate` e `pnpm authz:check -- --write`, com o diff do baseline no PR: as rotas de `platform/*` passam de `OWNER` a `owner` e toda rota atrás de `can()` passa de `authenticated` a `can(<slug>)`; outra linha mudando é achado; (6) depois dos dois merges, `--ack-extension` dos dois arquivos. **adacaibs**: as 13 rotas dele só com `auth()` são as do kit e já estão na regra; as 56 por `role()` e as 8 por `platform()` passam; nada a listar. Faz os passos 1, 2 e 5. **Arena (interclasse)**: sem tenant; os grupos por `role()` passam; faz os passos 2, 3 e 5, e o 1 se tiver o grupo `platform`. **Projetos sem dado**: os mesmos passos, em qualquer ordem. A troca de `role()` por `can()` nas rotas do projeto é do PR do próprio projeto, com a migração de dado do papel para o grupo (desenho §5.1), e não deste sync |

## Todos os projetos: o kit cumpre o que cobra (lote W, `DECISIONS.md` #1060 a #1066)

O sync leva o `THEN_RULE` e o `PARENT_OF_PARENT` aos `eslint.config.js` do backend Adonis, do frontend e
do `shared/`, o terceiro argumento do `AuditChangeSet.diff` e o `countExpired` do repositório de
idempotência. O `di:check` no `check` **não chega sozinho**. O PR do sync de cada projeto faz, à mão:

| Hoje | Vira | Como |
|---|---|---|
| `check` do `backend/package.json` sem `di:check` (adacaibs e lowcodejs têm o script e não o chamam no `check`) | `... && pnpm validators:check && pnpm di:check && pnpm test:unit`, com `"di:check": "node ace di:check"` no Adonis; no Fastify, o `di:check` do projeto no mesmo lugar, antes do `test:unit` | editar o `package.json` no PR do sync: ele é ponto de extensão, o sync não o reescreve e o `--check` ainda não acusa a falta (só compara scripts do frontend; o `scripts-diverge:` do backend é do lote AA). Sem a linha, o binding quebrado só aparece no boot, porque a rodada antes do PR deixou de ter o passo próprio; até editar, rode `pnpm --filter ./backend di:check` nela (`tooling.md` §7) |
| `.then(` em código do projeto | `await`, com `try`/`catch` onde havia `.catch` e `Promise.all` onde várias promessas corriam juntas | o `pnpm lint` reprova com "Use await, não .then". `Promise.resolve().then(fn)` passa; o `*.unit.spec.ts` do backend e a saída do registry (`components/ui/`, `hooks/use-mobile.ts`, `hooks/use-highlighted-code.ts`, `lib/highlighter.tsx`) ficam fora |
| import `../../` em `app/` ou `src/` | o alias (`#core/*`, `#database/*`, `#/…`, `@<projeto>/shared`) | o `pnpm lint` reprova com "Import relativo só dentro do recurso". Passam `./`, `../` e, de qualquer profundidade, `messages/`, `resources/` e `project.inlang/`; o `shared/` não tem a regra |
| `AuditChangeSet.diff(before, after)` em use-case do projeto | `AuditChangeSet.diff(before, after, [<campos da ação>])` | o terceiro argumento é obrigatório e o `tsc` reprova a chamada antiga. Passe a lista fechada dos campos que a trilha daquela ação pode guardar, escrita à mão; nunca `Object.keys(after)`, que devolve o furo (coluna nova do snapshot entra na trilha sem ninguém decidir). Campo fora da lista não entra, mesmo que os dois snapshots o tragam |
| implementação ou dublê próprio de `IdempotencyRepository` | a classe com `countExpired(now: Date): Promise<number>` | o método é abstrato: conta as chaves com `expiresAt < now` sem apagar (é o que o `idempotency:purge --dry-run` lê). As duas do kit (`idempotency.lucid.repository.ts`, `idempotency.memory.repository.ts`) chegam pelo sync; só quem estende o contrato fora delas escreve o método |

Medido em 2026-11-29 com o lint do kit, só as duas regras, sobre a `main` de cada projeto. Nenhum dos dois
chama `AuditChangeSet.diff` nem estende `IdempotencyRepository` fora do kit.

| Projeto | `.then` | `../../` |
|---|---|---|
| adacaibs, frontend (`486dfcb`) | 6 em 2 arquivos depois do sync: `src/routes/sitemap[.]xml.ts` (5) e `e2e/support/project-test.ts` (1). Hoje são 10 em 6; os outros quatro (`use-file-drop.ts`, `invalidate.test.ts`, `responsive-audit.ts`, `eslint-raw-interactive.test.ts`) são do kit e chegam corrigidos | 3 em 3: `src/routes/_public/-not-found.test.ts` (`routeTree.gen`), `src/routes/_public/news/-components/listing.tsx` (o `-components/` do pai) e `e2e/support/storefront-menu.ts` (`src/paraglide/runtime`) |
| adacaibs, backend | zero no que é do projeto (o `start/limiter.base.ts` é do kit e chega corrigido) | 2 em 1: `app/core/seeders.e2e.spec.ts` (`database/seeders/`, que tem o alias `#database/*`) |
| lowcodejs, backend (Fastify, `96f03b9`) | zero (o kit passou a trazer o `eslint.config.js` do perfil no lote M2, `DECISIONS.md` #1176) | 12 em 11, todos specs e2e de `app/extensions/core/tools/installation-import/**` que importam `../../test/helpers.import` (11) e `../../version-detect.service` (1): trocar pelo alias `#extensions/core/tools/installation-import/...` |
| lowcodejs, frontend (`96f03b9`) | 13 em 11, todos em `e2e/`: `auth-routes`, `cross-a11y-dark`, `cross-language-validation`, `cross-ssr-network`, `extensions-workshop` e `support/{a11y,menus,permissions,rich-editor,sockets,views}.ts` | 52 em 40: `src/integrations/tanstack-query/{mutations,queries}/extensions/` (13 em 6) e `src/routes/**` (39 em 34) |

**As duas regras entram como aviso, não como erro** (palavra do dono, `DECISIONS.md` #1251; `tooling.md`
§11.5). O `check` não fica vermelho por elas: `.then` e `../../` saíram do `eslint.config.js` que o `lint`
roda com `--max-warnings 0` e estão no `eslint.notice.config.js`, que o `pnpm lint:notice` lista no fim de
todo `lint` e sai 0. A troca dos 52 `../../` e dos 13 `.then` do frontend do lowcodejs, e dos 5 e 6 do
adacaibs, é feita durante o ciclo, em PRs por área se convier; quando o `lint:notice` de cada projeto
zerar, o upstream vira as duas para erro. O projeto só precisa do passo de script da seção "Regras no
primeiro ciclo", abaixo.

**Destino dos imports de rota.** Os 39 de `src/routes/**` do lowcodejs importam `-components/` ou `-use-*` de
outra rota: 37 da rota pai ou avó (`../../-use-row-list-cache`, `../../-components/row-detail`) e 2 de uma
rota irmã (`../../$slug/-components/…`, `../../$slug/-use-table-field-management`). Viram o caminho inteiro
pelo alias, `#/routes/<caminho>/-components/…` e `#/routes/<caminho>/-use-*`, sem mover arquivo; o do
adacaibs (`news/-components/listing.tsx`) vira `#/routes/_public/-components/notice-entries`. Os 13 de
`src/integrations/tanstack-query/` viram `#/integrations/tanstack-query/…`.

Arquivo do kit ou de `components/ui/` que reprovar numa dessas regras depois do sync é defeito do kit: o
projeto não o edita nem desliga a regra, relata no upstream. Os dois que o adacaibs acusava
(`components/ui/code-block.tsx` e `hooks/use-highlighted-code.ts`, saída do registry) saíram da cobrança do
`.then` neste lote.

## Todos os projetos com upload: storage e imagem (lote X, `DECISIONS.md` #1100 a #1109)

| Item | Onde | Regra | Correção |
|---|---|---|---|
| Coluna que aponta para `storages` fora do `STORAGE_REFERENCES` | todos; no **adacaibs** são nove: `album_storage.storage_id`, `notice_storage.storage_id`, `albums.cover_id`, `events.cover_id`, `notices.cover_id`, `podcasts.audio_id`, `podcasts.cover_id`, `testimonials.avatar_id`, `videos.cover_id` (o `storage.references.ts` dele só tem `users.avatar_id`) | `backend.md` §5.4, #1100 | **Antes de rodar `storages:prune` em produção** e antes de liberar `DELETE /storages/:id`, somar cada coluna ao `backend/app/repositories/storage/storage.references.ts` com o rótulo do erro; o `storage.references.e2e.spec.ts` do kit reprova a suíte funcional enquanto faltar uma |
| `PATCH /reorder` e validador global `ReorderValidator` | todos: `backend/app/core/validator.ts`, `shared/src/validator.ts`, `backend/resources/lang/*/errors.json` | `backend.md` §4.7, #1102 | Chega pelo sync, sem ação. Projeto que já tinha um `ReorderValidator` próprio no `shared` renomeia o dele (o `validators:check` trata o do kit como global). Recurso com ordem manual passa a estender `ReorderUseCaseBase` e a gravar com `Positions.reorder` |
| `Gallery` do kit ocupa `app/domain/shared/gallery.value-object.ts` | **adacaibs** (tem o arquivo, com outro conteúdo: o sync acusa `collision:` e não sobrescreve) | `domain.md` §3, #1103 | 1. Apagar o `gallery.value-object.ts` e o `gallery.value-object.unit.spec.ts` do projeto e rodar o sync. 2. Trocar `import Gallery from` por `import { Gallery } from` em `album.entity.ts`, `notice.entity.ts` e `notices/create/create.use-case.ts` (o do kit é export nomeado). 3. `equals` passa a comparar a ordem: trocar a ordem das fotos agora é mudança |
| Pivô de galeria sem `position` | **adacaibs**: `album_storage`, `notice_storage` (dado real) | `domain.md` §3, `backend.md` §4.7, #1103 | Migration **aditiva**, uma por pivô, sem tocar linha existente além da numeração: `alter table album_storage add column position integer not null default 0`; `update album_storage as target set position = ranked.position from (select id, row_number() over (partition by album_id order by created_at, id) - 1 as position from album_storage) as ranked where target.id = ranked.id`; `create index album_storage_album_id_position_index on album_storage (album_id, position)`. O `default 0` fica: o código antigo, ainda no ar durante o deploy, insere sem a coluna. Depois o repositório grava com `Positions.replacePivot(trx, { table: 'album_storage', parentColumn: 'album_id', parentId, itemColumn: 'storage_id' }, gallery.positions())` e lê com `Positions.pivotIds`. A capa (`cover_id`, `SET NULL`) o adacaibs já tem em `albums`, `notices`, `events`, `podcasts` e `videos`: nada a migrar |
| Tradução própria do arquivo não anexável | **adacaibs**: `app/features/administrator/{albums,events,notices,podcasts,users,videos,testimonials}/_shared.*-refusal.ts` (entrada `STORAGE_NOT_FOUND` com 422) | `backend.md` §5.4, #1104 | Trocar por `FileRefusal.notAttachable(this.i18n, '<campo>')` e apagar a entrada; o código da resposta passa de `STORAGE_NOT_FOUND` a `STORAGE_NOT_ATTACHABLE` (o frontend do adacaibs não lê esse código: conferido por `grep` em `frontend/src` e `shared/src`) |
| Projeção pública própria do arquivo | **adacaibs**: `app/features/storefront/_shared.file.ts` (`storefrontFile`, `storefrontFiles`), `StorefrontFileResponse` no `shared` | `backend.md` §5.4, #1105 | Trocar por `FilePresenter.public` e `FilePresenter.publicList` e por `StoragesFilePublicResponse` (mesmos cinco campos), e apagar o arquivo e o schema do projeto |
| Allowlist de tipo kit + projeto | todos: `shared/src/enums/storage-mimetype.ts`, `storage-signature.ts`, `storage-mimetype.project.ts`; `backend/app/domain/storage/storage.entity.ts`, `backend/app/services/storage/storage.service.ts` | `backend.md` §5.4, #1106 | Chega pelo sync; o `storage-mimetype.project.ts` nasce vazio e nada muda no que o projeto aceita. `STORAGE_EXTENSIONS` saiu: código do projeto que o lê troca `STORAGE_EXTENSIONS[tipo]` por `StorageTypeCatalog.extension(tipo)`. `STORAGE_MIMETYPES` deixa de ser tupla literal (é `ReadonlyArray<StorageMimetype>`): quem indexa por posição ajusta. Tipo novo (planilha, documento) entra no arquivo do projeto com a assinatura ou a família, nunca editando o kit |
| Campo de imagem com progresso e pré-visualização | todos com `ImageField`/`FieldImage`; **adacaibs**: `frontend/src/hooks/use-storage-upload.ts` (`uploadImage: (file, signal) => ...`) e sete `-components/form-fields.tsx` | `frontend.md` §4, #1109 | Chega pelo sync e nada quebra: o `upload` ganhou `onProgress` como terceiro argumento, opcional para quem chama. Para a barra aparecer, repassar o progresso (`(file, signal, onProgress) => upload(file, onProgress, signal)`, com o `upload` do `useMultipartUpload`); tela que monta o `ImageField` à mão (sem o `FieldImage`) acrescenta `<ImageFieldProgress />` entre as ações e a descrição |
| Cancelamento do envio avisa o servidor | todos com upload: `frontend/src/hooks/use-multipart-upload.ts`, `frontend/src/lib/multipart-upload.ts` | `frontend.md` §4, #1107 | Chega pelo sync, sem ação: a assinatura do `upload` não muda. Hook próprio de upload no projeto (o `use-storage-upload.ts` do adacaibs) passa a usar o `useMultipartUpload` do kit para herdar o `DELETE` no cancelamento e no unmount |
| Download por `fetch` | todos; **adacaibs**: `frontend/src/routes/_private/administrator/storages/-download.ts` (`downloadHref`) | `frontend.md` §4, #1108 | Trocar `downloadHref(id)` por `StorageDownload.href(id)` e apagar o arquivo do projeto; o lint novo (`STORAGE_DOWNLOAD`) reprova `fetch` e `api.get` em `/storages/:id/download` |
| `Picture` sem `decoding` como prop e com a posição `top` | todos | `frontend.md` §9.6 | Chega pelo sync. Quem passava `decoding` ao `Picture` tira a prop (a posição decide); logo e ícone de cabeçalho que estavam como `lcp` passam a `top` |
| URL de leitura estável por janela | todos com upload: `backend/app/services/storage/storage.service.ts`, `backend/config/drive.ts` | `backend.md` §5.4, #1101 | Chega pelo sync. `URL_TTL` passa de `'15 mins'` a `15 * 60` (segundos) e o `StorageService` recebe o `S3Client` pelo construtor (`@inject()`): código do projeto que importa `URL_TTL` como texto ou faz `new StorageService()` ajusta; o `staleTime` do cliente segue abaixo de `URL_TTL` |

## Todos os projetos: rede de erros do E2E e telas do painel por conta (`DECISIONS.md` #1120 a #1125)

O sync traz `e2e/support/{error-collector,repeated-reads,base-ui,keyboard,list-row,screen-state,shots}.ts`,
`e2e/support.spec.ts` e, no bloco `painel`, `e2e/panel-pages.spec.ts`; tira `e2e/support/expected-api-errors.ts`
e `scripts/e2e-expected-api-errors.test.ts` (`removido:`). O que o projeto faz no PR do sync:

| Hoje | Vira | Como |
|---|---|---|
| `e2e/support/pages.md` só com `## 200` e `## 404` (projeto com o bloco `painel`) | uma seção `## panel: <conta>` por conta do E2E, com as telas que ela alcança | o sync acusa `extension-stale: frontend/e2e/support/pages.md`; acrescente as seções à mão, antes do `## 404`, e confirme com `--ack-extension=frontend/e2e/support/pages.md`. `<conta>` é um nome de `PROJECT_E2E_ROLE_NAMES` ou de `PROJECT_E2E_ACCOUNT_NAMES` (`e2e/support/project-accounts.ts`). Sem nenhuma seção a rodada para dizendo o que falta |
| spec que passava com erro de hidratação ou com a mesma leitura pedida duas vezes | reprova | corrija a causa (loader e componente buscando o mesmo dado, data ou `Date.now()` no render do SSR); só o que é de propósito leva `errors.allow({ kind: 'duplicate', url: /.../ })` no teste |
| import de `ExpectedApiErrors` ou de `./expected-api-errors` fora do `test.ts` do kit | `ErrorCollector` e o tipo `ExpectedApiError` de `./error-collector` | a opção `test.use({ expectedApiErrors: ... })` não muda |
| `e2e/support/list-row.ts` próprio (adacaibs) | o do kit, no mesmo caminho | o sync o reescreve; nada a mudar nos specs |
| helper próprio de select, combobox, menu, toast, Tab e anel de foco (lowcodejs `support/base-ui.ts`, `support/a11y.ts`) | `BaseUi` e `Keyboard` do kit, onde a função é a mesma | troca quando o spec for tocado; o que é do produto (captcha, sidebar, filtros) continua no arquivo do projeto |
| axe do perfil no `panel-shell.spec.ts` | linha `- /profile` na seção da conta em `pages.md` | o modelo já traz `## panel: platformOwner` com `/profile`; projeto sem o esqueleto multi-tenant usa o nome da própria conta dona |

## Todos os projetos: sync, scripts e produção (lote AA, `DECISIONS.md` #1140 a #1149)

### Trava do tenant no sync (`DECISIONS.md` #1140)

O sync é espelho. No dia em que o kit deixar de ter o núcleo de tenant (lote 7 das permissões, #1050), ele
reescreveria o código de quem ainda vive de tenant em produção. Por isso, com o kit sem a migration que cria
`tenants` e o projeto com `tenants` citado em `backend/database/migrations/`, o sync **sai 2 sem escrever nada**
e o `--check` lista `tenant-pendente:`. Hoje o kit ainda tem o núcleo e a trava dorme; o que o projeto faz
antes de ela acordar:

| Projeto | O que faz | Como destrava |
|---|---|---|
| com dado em produção (adacaibs) | Expandir, migrar e contrair em PRs separados: (1) as quatro tabelas de grupos; (2) a **migração de dado**, uma migration do projeto com o `insert into user_groups ... select ... from tenant_memberships` e a conferência de contagem que lança se não bater; (3) só depois do deploy do passo 2 conferido em produção e de `pg_dump`, a contração | A migração de dado no disco (o `up()` lê `tenant_memberships` e insere em `user_groups`; comentário e `down()` não contam) **e** `sync-to-project.mjs <dir> --tenant=migrado`, que grava em `.maiyu/kit-extension-points.json` o arquivo e o sha256 dela (`"tenant": { "migracao", "sha" }`). O sync recusa a flag sem a migration, a migration sem a flag não destrava, e o literal `"migrado"` escrito à mão também não. Migration editada depois do registro volta a travar: rode a flag de novo. A flag é a palavra do dono de que o deploy do passo 2 foi conferido em produção; isso o sync não vê |
| sem dado (reset liberado) | Apaga as migrations de tenant e as de backfill do projeto antes do sync, recria o banco e roda o seed | Sem `tenants` nas migrations a trava não se aplica |
| sem tenant no código (interclasse) | Nada | Não se aplica |

`--so-regua` e `--perfil=codigo` não escrevem código do kit e não travam: a régua continua chegando enquanto o
projeto migra. O desenho completo está no upstream, em `_standards/_map/permissoes-2026-11/DESENHO.md` §5.1
(a pasta `_map/` não vai para o projeto).

### Cobranças novas do `--check` (`DECISIONS.md` #1141, #1143)

O sync não conserta nenhuma delas: acusa, e a correção é do projeto. Todas valem só no perfil completo.

| Código | Reprova? | O que o projeto faz |
|---|---|---|
| `package-name:` | sim | `name` de `backend/`, `frontend/` e `shared/package.json` vira `@<projeto>/<app>` (o escopo é o do `shared`); troque junto os `--filter` e os `workspace:*` que citam o nome antigo e rode `pnpm install` |
| `scripts-diverge:` (#1142) | sim (já reprovava dois scripts do frontend) | Copie para o `scripts` do `package.json` cada entrada de `frontend/kit.scripts.json` e de `shared/kit.scripts.json` (o sync os traz) e, no backend Adonis, as do esqueleto do kit que o `--check` listar. O que muda em quem segue o adacaibs: `lint` do frontend compila as mensagens antes (#861), `test:unit` deixa de recompilar, `format` é só `prettier --write .`, e entra `test:changed` (`vitest run --changed origin/main`). Script próprio do projeto fica |
| `release-age-stale:` | sim | Em `minimumReleaseAgeExclude` do `pnpm-workspace.yaml`: ponha `# GHSA-...` ao lado ou na linha de cima de cada entrada, troque a exclusão do pacote inteiro por `pacote@versão`, e tire a linha cuja versão já saiu do `pnpm-lock.yaml` |
| `env-duplicado:` | sim | Apague o `.env.example` da raiz; o compose lê o do `backend/` por `env_file` |
| `env-quebra:` | sim | Chave que saiu do `.env.example` (e do catálogo do kit) ganha uma linha `- **QUEBRA:** \`ANTIGA\` → \`NOVA\`` em `docs/CHANGELOG.md`, e o PR lista a troca no painel do Coolify. O primeiro sync só grava as chaves no manifesto (`env`), sem acusar |
| `docs-sobra:` | sim | O que está em `docs/` fora dos doze arquivos migra para dentro deles: plano vira `TASKS.md` ou `.specs/features/<f>/`, ADR vira linha de `DECISIONS.md` (`documentation.md` §1) |
| `from-diverge:` | sim | Todo `FROM node:...` de `Dockerfile*` na raiz e nos apps usa a imagem e o digest do `Dockerfile-production` do kit |
| `workflow-pendente:` | sim (já reprovava, #371) | `sync-to-project.mjs <dir> --remover-workflows`, depois que o Coolify constrói cada app pelo `Dockerfile-production` |
| `memory-longo:` | não, só avisa | "Parou em" do `docs/MEMORY.md` fica com o estado da última sessão (até 20 linhas não vazias); o histórico vai ao `CHANGELOG.md` |

Achados conhecidos ao entrar:

| Projeto | Achados |
|---|---|
| adacaibs | `scripts-diverge:` em `frontend/package.json` (`lint`, `format`, `test:unit`, `test:changed`) e `shared/package.json` (`format`, `test:changed`); `package-name:` no `frontend/package.json` (`"frontend"` → `@adacaibs/frontend`); `release-age-stale:` nas duas entradas do `@inlang` (sem motivo, e as duas versões já saíram do lock); `memory-longo:` ("Parou em" com centenas de linhas) |
| lowcodejs | `scripts-diverge:` em dez scripts do frontend: `build` (hoje `NODE_OPTIONS='--max-old-space-size=8192' vite build`; o do kit é `vite build`, e o limite de memória não se perde na imagem porque o `Dockerfile-production` do kit já define `ENV NODE_OPTIONS=--max-old-space-size=8192` na linha 69; fora do Docker, quem constrói na máquina exporta a variável), `build:deps` e `format:check` (ausentes), `typecheck` (recompila as mensagens), `i18n:compile` (sem o `check-i18n-compile.mjs` e com `--silent`), `i18n:check` (`--source src` no lugar de `--source ./src`), `check-cycles` (existe como `chunks:check`), `check` (sem `build:deps`, sem `i18n:compile` e sem `test:unit`), `test:changed` (contra `develop`) e `test:e2e` (`-c` no lugar de `--config`, sem o `i18n:compile` antes). No `shared/`, quatro: `dev` (sem `--preserveWatchOutput`), `format:check` (ausente), `check` (sem `format:check` e sem `test:unit`) e `test:changed` (contra `develop`); `package-name:` no backend e no frontend (`low-code-js-api`, `low-code-js-frontend`); `env-duplicado:` (`.env.example` na raiz); `docs-sobra: docs/plans/`; `from-diverge:` (digest de `node:24-alpine` diferente do kit); `workflow-pendente:` (nove workflows) |

### Comando agendado no §9.1 do `ARCHITECTURE.md` (`DECISIONS.md` #1149)

`node scripts/scheduled-tasks.mjs <projeto> --check`, rodado do upstream, acusa o comando de retenção que o
projeto tem e o `docs/ARCHITECTURE.md` §9.1 não cita com o cron e o timeout da lista. A correção é colar a
linha de `node scripts/scheduled-tasks.mjs <projeto>` na seção e criar (ou conferir) a *Scheduled Task* no
recurso da API no Coolify.

| Projeto | Achado |
|---|---|
| adacaibs | `scheduled-missing: node ace storages:prune` (cron `10 3 * * *`, timeout 300): o comando existe e a seção não o lista. O `demo:purge` é de uso único e não entra |

### Teto e preparação do E2E (`DECISIONS.md` #1148)

Dois testes estáticos chegam pelo sync e rodam no `test:unit` do frontend.

| Projeto | O que faz |
|---|---|
| segue o `playwright.config.ts` do kit (adacaibs) | Nada: o teto é 15 min e a preparação já é o projeto `setup` |
| suíte que passa de 30 min (lowcodejs, ~5 h num worker, `globalTimeout` de 6 h) | Recorta: marca `@critica` no que roda em todo PR e roda o resto pela área tocada (`--only-changed origin/main` + `--grep`), dizendo o recorte no corpo do PR. O teto não sobe |
| `globalSetup` que limpa o rate limit (lowcodejs `e2e/support/global-setup.ts`, `resetRateLimit` em `support/env.ts`) | Tira o `docker exec ... redis-cli del`: o 429 se trata com o `SignInRetry` e o `ClientAddress` do kit (#712), e o aquecimento do dev server sai com o `webServer` do config do kit |

### `/revision.txt` do frontend e conferência de produção (`DECISIONS.md` #1146)

| Item | O que o projeto faz |
|---|---|
| `GIT_COMMIT` no catálogo do frontend | O `--check` acusa `env-diverge: frontend/.env.example: GIT_COMMIT a menos`: acrescente o bloco `Build` com `GIT_COMMIT=` entre `Site` e `Storage`, como no modelo, e a linha em `docs/ENV.md` (`api, web`) |
| Rota `/revision.txt` | Chega pelo sync (`routes/revision[.]txt.ts`, `lib/revision.ts`); rode o build do frontend e faça o commit do `src/routeTree.gen.ts` regenerado |
| `scripts/prod-check.sh` | Chega pelo sync. Depois do merge e do deploy: `sh scripts/prod-check.sh <api> <web> "$(git rev-parse origin/main)"`, e a saída vai no relato. O smoke do workflow de deploy (lowcodejs) sai junto com os workflows |
| `Dockerfile-production` do frontend | Chega pelo sync com `ARG GIT_COMMIT`; no Coolify, `GIT_COMMIT=$SOURCE_COMMIT` nas variáveis do recurso do **frontend**, como já é no da API. Sem a variável a rota responde 404 e a conferência reprova |

### Busca global vira bloco (`DECISIONS.md` #1145)

`components/common/global-search/` e `hooks/use-shortcut-modifier.ts` saem do núcleo e viram o bloco
`global-search`.

| Projeto | O que faz |
|---|---|
| usa a busca (alguma rota importa `GlobalSearch`) | `sync-to-project.mjs <dir> --com=global-search`, uma vez; o manifesto guarda a escolha. Sem isso o sync acusa `extra-in-use:` em todo arquivo do bloco e não apaga nenhum deles: com um arquivo do bloco importado, os irmãos sem importador direto, o teste, o hook e as mensagens `kit_global_search_*` ficam também. O bloco não tem chave de ENV nem dependência própria |
| recebeu a peça e nunca a montou (adacaibs) | Nada: o sync tira a pasta, o hook e as mensagens `kit_global_search_*` |
| sem manifesto ou sem `blocos` gravado, com a peça no disco | Nada: o bloco liga sozinho e o sync grava a escolha; quem não a usa roda `--sem=global-search` |

### Catálogo de ENV do perfil Fastify (`DECISIONS.md` #1144)

O backend sem `@adonisjs/core` deixa de ser comparado com o catálogo do Adonis e passa ao do perfil,
`_templates/backend.fastify/.env.example`, que hoje tem as seis chaves que o kit Fastify lê (`NODE_ENV`, `PORT`, `LOG_LEVEL`,
`COOKIE_SECRET`, `GIT_COMMIT`, `BUILD_TIME`).

| Projeto | O que faz |
|---|---|
| lowcodejs | O `backend/.env.example` tem 53 chaves; o `--check` lista como `a mais` as que o catálogo do perfil não tem. Nenhuma se apaga por isso: cada uma sobe ao catálogo junto com a peça do kit Fastify que a lê (banco, JWT, Redis, storage, MCP) ou é reconhecida como chave só do produto e sai do `.env.example` para o lugar dela. Até lá a lista do `env-diverge:` é o inventário do que falta decidir, e o `VITE_API_URL` que mora no `.env.example` do backend vai para o do frontend |
| projeto Adonis | Nada: segue no catálogo de `_templates/backend/.env.example` |

## Todos os projetos: lint de slop, contraste do tema e tokens novos (`DECISIONS.md` #1190 a #1199)

O sync traz `frontend/eslint/slop.js` (o `eslint.config.js` do kit já o liga), `lib/theme-palette.ts`,
`lib/theme-contrast.test.ts`, `lib/theme-color.test.ts`, `lib/brand-logo.ts`, cria `lib/theme-color.ts` se
faltar e reescreve as peças de `components/common` na escala de papel. `styles.css`, `lib/brand.ts` e
`routes/__root.tsx` são do projeto: o sync acusa `extension-stale` e o merge é à mão.

**O lint de slop, o contraste do tema e a cor só em `oklch()` entram como aviso** (palavra do dono,
`DECISIONS.md` #1251; `tooling.md` §11.5). O `check` não fica vermelho por eles: as 14 regras `slop/*` são
listadas pelo `pnpm lint:notice` no fim de todo `lint`, e os dois testes de tema escrevem `aviso: contraste do
tema: ...` e `aviso: cor do tema em oklch(): ...` e passam. No lowcodejs são 839 achados de lint em 286
arquivos: a troca vai em PRs por área de `routes/`, durante o ciclo, sem travar commit. Não se espalha
`eslint-disable` para fechar a conta: a regra ainda não reprova, e o comentário para uma regra que o
`eslint.config.js` não carrega seria acusado como diretiva sem uso.

**O que continua reprovando no PR do sync**, porque sem isso as peças do kit quebram na tela: o
`theme-tokens.test.ts` e o `theme-contract.test.ts` cobram os tokens que as peças novas leem (escala de
papel, contêiner, `--color-brand`, bloco de reduced-motion), e o `theme-color.test.ts` cobra o arquivo
gerado. A ordem no PR do sync é: (1) o tema (as linhas abaixo até `theme-color`); (2) os scripts de `lint`
da seção "Regras no primeiro ciclo"; o resto é do ciclo.

| Hoje | Vira | Como |
|---|---|---|
| `styles.css` sem os tokens de contêiner | `--container-form: 42rem`, `--container-page: 72rem`, `--container-column: 48rem` no `@theme` | copie do esqueleto (`extension-stale: frontend/src/styles.css`); sem eles `max-w-form`, `max-w-page` e `max-w-column` das peças não geram CSS e o `theme-contract.test.ts` reprova |
| `styles.css` sem a escala de papel completa (lowcodejs: só `--text-caption`, de 0,6875 rem, mais `--text-glyph`, `--text-meta` e `--text-body-sm`) | `--text-caption` (0,75 rem), `--text-supporting`, `--text-body`, `--text-lead`, `--text-title`, `--text-subtitle`, `--text-heading`, `--text-heading-lg`, `--text-display*`, com a altura de linha de cada um | **primeiro passo no lowcodejs, antes de qualquer troca de classe**: copie o bloco do esqueleto. Sem ele `text-supporting`, `text-body`, `text-lead`, `text-subtitle` e `text-title` não geram CSS (a peça perde o tamanho sem erro; o `theme-tokens.test.ts` é quem acusa), e `text-xs → text-caption` sairia em 11 px, não 12. `--text-caption` do lowcodejs muda de 11 para 12 px: quem usava `text-caption` de propósito em 11 px passa a 12, ou o projeto mantém um token próprio de outro nome em `cn-project.ts` |
| `styles.css` sem `--color-brand` | `--color-brand: var(--brand, var(--primary))` e `--color-brand-foreground: var(--brand-foreground, var(--primary-foreground))` no `@theme inline` | sem as duas linhas o disco do `BrandMark` fica sem cor. Projeto cuja cor de marca não é a de ação declara `--brand` e `--brand-foreground` no `:root` e no `@variant dark` (adacaibs já tem `--brand`; falta o `-foreground`: o par mede 2,92:1 no escuro) |
| popup, sheet e menu com zoom e deslize para quem pediu menos movimento | só o fade | copie o bloco `@media (prefers-reduced-motion: reduce)` do esqueleto, com as dez variáveis `--tw-enter-*`/`--tw-exit-*`; kill global de `animation-duration` sai |
| `--elevation-card*` e `--shadow-card*` no tema | fora, se o projeto não usa `shadow-card*` | apague os seis; quem usa na vitrine mantém no próprio tema e põe o grupo `shadow` em `lib/cn-project.ts` (o `cn` do kit deixou de conhecê-los) |
| tokens escuros em `.dark { }` (adacaibs) | `:root { @variant dark { ... } }` | já cobrado pelo `theme-contract.test.ts`; sem isso o `ThemePalette` lê o escuro igual ao claro e o `theme-color.test.ts` reprova |
| par de cor abaixo da razão | 4,5:1 em texto, 3:1 no anel | aviso no primeiro ciclo: `pnpm vitest run src/lib/theme-contrast.test.ts` lista `aviso: contraste do tema: <tema>: <par>: <razão>` e passa. Medido: adacaibs 16 (14 por token que falta: `--link`, `--info`, `--badge-*`, `--surface-invert`; 2 no par da marca), lowcodejs 10 (`--ring` 2,59:1 no claro; `--success-foreground`, `--warning-foreground` e `--info-foreground` são tinta sobre o tom sólido lá e viram a tinta sobre `bg-<x>/10`; `--badge-*` falta) |
| `--input` no valor do registry (adacaibs 1,26:1, lowcodejs 1,27:1 contra o fundo) | borda de campo em 3:1 (palavra do dono, #1195) | **todo projeto ajusta `--input` no próprio `styles.css`; no primeiro ciclo o `theme-contrast.test.ts` lista o par como aviso, e reprova a partir da virada** (12 linhas no adacaibs e no lowcodejs). Ponto de partida, o do esqueleto: `oklch(0.62 0 0)` no claro e `oklch(0.6 0 0)` no escuro, opaco; afine pelo teste, que cobra a borda contra `background`, `card` e `popover`, contra o fundo do campo (`--input` a 30% no escuro) e o placeholder sobre esse fundo. Muda a cara de todo campo, checkbox e botão `outline`: confira por print, claro e escuro, antes de fechar o PR. `--border` não muda |
| cor do tema em hex, `rgb()`, `hsl()` ou nome | só `oklch()` (palavra do dono, #1199) | aviso no primeiro ciclo: `pnpm vitest run src/lib/theme-contract.test.ts` lista `aviso: cor do tema em oklch(): --nome: valor` e passa. Token de cor (todo `--color-*` e o que ele lê por `var()`) só aceita `oklch()`, `var()`, `transparent` e `currentColor`: `color-mix()`, `oklch(from ...)` e nome de cor reprovam (#1250). Medido: adacaibs 0; lowcodejs 4, os `--success-text`, `--info-text`, `--warning-text` e `--error-text` do toast, que copiam do esqueleto já convertidos. Hex não se escreve no tema: o `theme-color` e os ícones saem do token pelo `generate-icons.mjs` |
| sem `<meta name="theme-color">` | dois, claro e escuro | `...themeColorMeta()` em `meta` do `head` do `__root.tsx` (`extension-stale`), depois `node scripts/generate-icons.mjs` (com `--logo=...` no projeto de logo próprio) e versione `src/lib/theme-color.ts`. lowcodejs tira o `theme_color: #000000` fixo do manifesto |
| `Brand` com `logo?: string` em `lib/brand.ts` | `logo?: BrandLogoSource` de `#/lib/brand-logo` | opcional: o tipo antigo continua valendo. Logo que some no tema escuro passa a `{ light, dark }` ou `{ mask }` (adacaibs: `{ mask }` se o SVG for de uma cor) |
| classe ou aviso que o lint reprova em `routes/`, `components/` e `lib/` do projeto | token, peça ou casa do aviso | `pnpm lint` lista por regra; a tabela abaixo dá a troca |

**O que muda na tela ao receber o lote** (o resto é troca de mesmo valor, medido em 56 pares de classe a 1280
e a 375 px):

| Onde | Antes | Depois |
|---|---|---|
| `FormShell` (formulário de página inteira) | 48 rem de largura | 42 rem (D16, #1035) |
| `LoadError` e `AccessDenied` | degradê `from-muted/50` atrás do bloco | fundo da página |
| o que era `text-xl` (título do `AuthShell`, subtítulo do `not-found`, nome da marca `lg`) | 20 px em toda largura | `text-subtitle`: 20 px no desktop, 18 px a 375 px |
| o que era `text-4xl md:text-5xl` (título de `LegalPage`, do hero de `ListPage`, do `not-found`) | 36 px, 48 px a partir de 768 px | `text-display`: fluido, 36,6 px a 375 px e 48 px a partir de 832 px |
| o que era `text-lg` e `text-2xl`, **em tema que declara `--text-lead` e `--text-title` com `clamp()`** (adacaibs: `clamp(1rem, …, 1.125rem)` e `clamp(1.25rem, …, 1.5rem)`) | 18 px e 24 px em toda largura | `text-lead` e `text-title` do tema: 16 px e cerca de 20 px a 375 px, iguais no desktop. No esqueleto do kit os dois são fixos e nada muda |
| `text-xs` no lowcodejs | 12 px | 12 px, **desde que** `--text-caption` vá para 0,75 rem antes da troca (acima); com o valor de hoje sairia em 11 px |

Troca por regra, com o que cada projeto tem hoje (medido com o lint sobre `frontend/src`, fora de `ui/` e de
teste; a coluna do adacaibs é a de depois do sync, com as peças do kit já migradas: hoje são 68):

| Regra | adacaibs | lowcodejs | Troca |
|---|---|---|---|
| `slop/text-scale` | 0 | 591 em 221 arquivos | **depois** de o tema ter a escala de papel: `xs`→`caption`, `sm`→`supporting`, `base`→`body`, `lg`→`lead`, `xl`→`subtitle`, `2xl`→`title`, `3xl`/`4xl`→`heading`/`heading-lg`, `5xl` em diante→`display*`. `--text-meta` (10 px), `--text-glyph` (8 px) e `--text-body-sm` (13 px) não têm par na escala: o que os usa vai para `caption` ou `supporting` e a tela muda 1 a 2 px, a conferir por print |
| `slop/sonner` | 4 chamadas em 4 arquivos | 202 chamadas em 96 arquivos | a regra cobra o que tem casa: `toast.success` no fim de uma escrita → `writeFeedback` (`lib/mutation-feedback.ts`) ou `useMutationForm`; `toast.error` → `notifyError` (`lib/form-errors.ts`); `toast()` sem método → um dos dois. **`toast.warning` (16 no lowcodejs), `toast.info` (3 no lowcodejs, 1 no adacaibs, 1 no kit) e `toast.loading` (2) não têm casa no kit e a regra não os reprova**; continuam como estão até o kit ganhar a casa (o `pending-toast` do lowcodejs é o candidato para `loading`), e aí a regra passa a cobrá-los, com linha nova aqui |
| `slop/container` | 23 em 13 arquivos | 10 | `max-w-2xl` de formulário → `max-w-form`; `max-w-6xl` de página → `max-w-page`; coluna de 48 rem → `max-w-column`; texto corrido → `max-w-prose`. Largura de `DialogContent`, `SheetContent`, `DrawerContent` e `PopoverContent` não é cobrada |
| `slop/icon-weight` | 6 | 0 | `duotone` e `light` saem: `regular` (o do contexto), ou `fill` no estado ativo |
| `slop/backdrop-blur` | 2 | 0 | botões do lightbox sobre a foto: fundo opaco (`bg-background`), ou a peça ganha `fixed`/`sticky` se for de fato overlay |
| `slop/eyebrow` | 0 | 15 | tira `uppercase` + `tracking-*` aberto; a hierarquia vai por tamanho e peso; `@utility text-eyebrow` sai do tema |
| `slop/palette` | 0 | 12 em 3 arquivos | cor de tipo de arquivo → `--chart-N` ou token de papel (`table-files-view`, `google-drive-create-dialog`, `files-folder-tree`) |
| `slop/shadow` | 0 | 5 | sombra de hover em cartão (`new-choice`, `google-drive-import-dialog`, `kanban-card`) e sombra fixa em cartão (`table-forum-view`) saem; a lista de sugestões do editor (`mention-list`, um `Command` que flutua) ganha a superfície `bg-popover` na mesma classe, ou vai para dentro de um `PopoverContent`. Barra `sticky`/`fixed`, item arrastado e popup do registry (lista fechada, #1250) já passam sem comentário |
| `slop/gradient` | 0 | 2 | os dois são `load-error` e `access-denied`, que viram os do kit |
| `slop/hover-scale`, `slop/animate` | 0 | 1 e 1 | hover muda cor ou borda; o laço sai |
| **total** | **35** | **839** | |

## Todos os projetos: frontend-base e site público (lotes P e R, `DECISIONS.md` #1210 a #1220)

O sync traz `lib/account-store.ts`, `components/common/{message-markup,lightbox}/` e
`components/common/panel-shell/panel-shell-not-found.tsx`, e muda `integrations/tanstack-query/http.ts`,
`lib/{i18n,page-head,form-errors,upload-resume}.ts`, `mutations/account.ts` e o `MaiyuCredit`. Nada disso pede
mudança para o projeto continuar como está; o que cada um faz quando for usar:

| Hoje | Vira | Como |
|---|---|---|
| tela que compara `error.code === HTTPErrorCode.NETWORK_ERROR` para o prazo vencido | `REQUEST_TIMEOUT` (prazo) e `REQUEST_ABORTED` (cancelamento); `NETWORK_ERROR` fica para rede caída | só quem comparava o `code`: o status continua `0` e `isServerError`, o `retry` e o `isRetrySafe` não mudam (#1210) |
| exportação, importação ou relatório que estoura os 15 s | `request(Schema, call, { timeout: LONG_TIMEOUT })` | por chamada; o padrão não muda |
| chave de `localStorage` com dado de quem está logado (rascunho, histórico, filtro por registro) | `AccountStore.key('<família>', sufixo?)` | o sign-out, a sessão que vence e o sign-in do kit apagam o prefixo `account:`, a retomada de upload e a busca lembrada das listagens; a chave antiga o projeto migra ou apaga (#1211, #1219) |
| tela que contava com dado em cache atravessando o login (query lida antes de entrar) | o sign-in esvazia o cache de queries inteiro | releia no `loader` da tela de destino (#1219) |
| `formatRelativeTime` próprio com `Date.now()` por padrão (lowcodejs `lib/i18n.ts`) | o de `lib/i18n.ts` do kit, com o `now` vindo do `loader` | `loader: () => ({ now: Date.now() })` e `formatRelativeTime(valor, now)` (#1212) |
| `message-markup.tsx` na rota (adacaibs `_public/-components/`) ou recorte de `parts()` por índice | `MessageMarkup` de `components/common/message-markup/` | o renderizador passa a receber `{ children, options }`, não o `children` direto (#1213) |
| `head` de rota pública de detalhe (`/news/$slug`) | `head: ({ matches, ... }) => pageHead({ ..., matches })` | sem os `matches` o 404 do detalhe sai com canonical (#1214) |
| `_private/layout.tsx` sem `notFoundComponent` | `notFoundComponent: PanelShellNotFound` | o sync acusa `extension-stale: frontend/src/routes/_private/layout.tsx`; acrescente a linha e o import, depois `--ack-extension=frontend/src/routes/_private/layout.tsx` (#1215) |
| `_private/<área>/$.tsx` escrito à mão, ou área sem ele | `createFileRoute('/_private/<área>/$')(panelNotFoundRoute)` | um arquivo por área de `lib/areas.ts` que tenha pasta em `routes/_private/` (#1215) |
| cabeçalho, rodapé e menu móvel da vitrine em `_public/-components/` (adacaibs) | `SiteShell` do kit, com o `SITE_MENU` em `lib/site.ts` | o sync sem flag não traz nada do bloco, e a vitrine do projeto em `_public/layout.tsx` e `_public/$.tsx` nunca é acusada nem apagada com o bloco desligado (#1218); `sync --com=site` traz a casca e cria `lib/site.ts`, e o `_public/layout.tsx` e o `_public/$.tsx` do projeto não são tocados. A troca é PR do projeto: os destinos vão para o `SITE_MENU`, as ações do cabeçalho e as colunas do rodapé entram por `children`, e a cor da faixa vira tema (#1216) |
| lightbox dentro da rota da galeria (adacaibs `gallery/-components/lightbox.tsx`) | `Lightbox`, `LightboxTrigger` e `LightboxContent` de `components/common/lightbox/` | as fotos entram por `images` com `src`, `alt`, `width` e `height` (#1217) |

## Todos os projetos: regras no primeiro ciclo (`tooling.md` §11.5, `DECISIONS.md` #1251 a #1253)

Regra nova de lint ou de teste de contrato entra como aviso por um ciclo de sync e vira erro no seguinte.
O sync traz, em cada app, `eslint/first-cycle.js`, `eslint.notice.config.js` e `eslint.enforce.config.js`, e
no frontend `src/lib/first-cycle.ts`. O que o projeto faz no PR do sync:

| Hoje | Vira | Como |
|---|---|---|
| `"lint": "eslint . --max-warnings 0"` (frontend: `pnpm i18n:compile && eslint . --max-warnings 0`) | o mesmo, terminado em `&& pnpm lint:notice`, mais `"lint:notice": "eslint . --config eslint.notice.config.js"` | o `package.json` é do projeto; o `sync --check` acusa `scripts-diverge:` nos três apps até a troca. No backend Fastify (lowcodejs) o script não é conferido pelo sync: acrescente à mão |
| achado do `lint:notice` e linha `aviso:` dos testes de tema | zero | cada regra vira linha de `docs/TASKS.md`; a troca é do ciclo, não do PR do sync |
| `// eslint-disable-next-line slop/<regra>` escrito durante o ciclo | não escreva | o `eslint.config.js` do projeto registra o plugin só no config da cobrança: a diretiva seria de regra desconhecida. A exceção de forma já está na regra; o `disable` descrito entra quando a regra virar erro |

| Regra | Onde | Estado | adacaibs (depois do sync) | lowcodejs (depois do sync) |
|---|---|---|---|---|
| `slop/*` (14 regras, #1190) | `frontend/eslint/slop.js` | aviso desde 2026-11-29 | 35 | 822 no `lint:notice` com as peças do kit já migradas (839 hoje) |
| `.then` só por `await` (#1063, #1176) | `no-restricted-syntax` de `frontend`, `backend`, `backend.fastify` e `shared` | aviso desde 2026-11-29 | frontend 7, backend 0 | frontend 13, backend 0 |
| `../../` só dentro do recurso (#1063, #1176) | `no-restricted-imports` de `frontend`, `backend` e `backend.fastify` | aviso desde 2026-11-29 | frontend 3, backend 2 | frontend 52, backend 12 |
| contraste do tema (#1195) | `frontend/src/lib/theme-contrast.test.ts` | aviso desde 2026-11-29 | 24 | 25 |
| cor do tema só em `oklch()` (#1199, #1250) | `frontend/src/lib/theme-contract.test.ts` | aviso desde 2026-11-29 | 0 | 4 |

A virada de cada linha para "erro desde <data>" é do upstream, num PR só para ela, quando os dois projetos
zerarem a coluna (`tooling.md` §11.5).

## curupira

Mesma origem do interclasse: os itens da seção dele valem aqui, mais estes.

| Fase | Item | Tam. |
|---|---|---|
| Limite por IP sem agrupar IPv6 (#943) | `backend/start/limiter.ts:97,139` (`signInThrottle`, `refreshThrottle` e as demais com a chave padrão `ip_${request.ip()}`) | backend.md §4.10 | Passar a chave pelo `LimiterKey.ipOf` do kit (`usingKey`), ou trocar a política própria pela do `start/limiter.base.ts` |
| 0 | upload anônimo da denúncia: decisão do dono, exceção nomeada com limite forte ou dono técnico (`DECISIONS.md` #363) | P e dono |
| 0 | `Dockerfile-production:52-55`: `STORAGE_SECRET` sai do `ENV`; `start.ts` com CSRF; CSP da API | P |
| 2 | itens do interclasse (6 entity specs, 7 refusals, core, specs soltos, scripts extras, `sync-check.ts`) | M |
| 2 | `domain/neighborhood/nearest-neighborhood.ts` (função solta) vira classe `neighborhood.<conceito>.ts`; `core/{cors-origins,instant,local-day,report-photo-key,semaphore}.ts` conferidos pelo critério de `core/<tema>.ts` (#340); `report-photo-key` para `domain/report/` ou `services/storage/` | M |
| 2 | `database/seeders/assets/` para `database/data/<n>/` (#354) | P |
| 3 | 26 `index.ts`; `table/` reduzida vira a do kit; `option-select/` monta `OptionCombobox`; `_private/management/layout.tsx` (guard de área) no lugar dos 3 por recurso; `-schema.ts` x2 para o shared | M |
| 4 | e2e do interclasse; porta nova pela tabela de `tooling.md` §8.4 (colidia com aporta em 9006/9007) | P |
| 3 | `frontend/src/styles.css:483` e `:539` (`.dark .animate-shimmer`): trocar por `@variant dark { ... }` dentro da regra (com o tema `system` o `<html>` fica sem classe e o CSS segue o sistema; `lib/theme-contract.test.ts` reprova `.dark` escrito à mão, `DECISIONS.md` #915) | P |

## aporta

| Fase | Item | Tam. |
|---|---|---|
| 0 | `.dockerignore` com `**/` (kit); se alguma imagem saiu para registry, rotacionar o que o `backend/.env` tinha | P e dono |
| 0 | criar `src/start.ts` (CSRF e `requestScope`) e `http.server.test.ts`; `env.ts` com `throw`, sem `localhost` | P |
| 1 | `@tanstack/react-table` entra com a primeira listagem do kit; Argon2; tema por cookie (`integrations/theme/get-theme.ts`, hoje `lib/theme.ts`); Tuyau como transporte do `request()` (#324) | M |
| 2 | presenters `_shared.{listing,place,profile}.presenter.ts` ficam (#341); `_shared.storage-orphans.e2e.spec.ts`, `storage.e2e.spec.ts` e `storefront.e2e.spec.ts` viram spec das ações; `listing.repository.ownership.e2e.spec.ts` vira casos no spec de contrato; `tests/listing-repository-subject.ts` fundido em `listing-fixtures.ts` | M |
| 2 | arquivar por `PATCH :id/archive` (hoje `DELETE :id`), status pela tabela (#345); `unit-of-work/` com 0 usos sai até a primeira transação | M |
| 2 | upload pela canônica (multipart em `storage`, `content-length`, claim); `staff-create` vira o comando canônico de criar o primeiro admin | M |
| 3 | 35 `index.ts`; `confirm-dialog`, `empty-state`, `not-found-page`, `modal-dialog`, `pagination-nav`, `search-pill`, `queue-search`, `segmented-filter`, `filter-bar`, `action-button`, `pill-button`, `field`, `form-notice` trocados por peça do kit ou `ui/` | G |
| 3 | `invalidate.ts` com `DEPENDENTS`; `-components/use-enter-session.ts` para `-use-enter-session.ts`; `lib/*-failure.ts` (x5), `*-form.ts` e `zod-jitless.ts` para `-<tema>.ts` das rotas; `paraglide.config.ts`; `.env.production` | M |
| 4 | `tmp/.gitkeep` sai; `styles.css` com `.dark` e escala `--z-*`; `docs/` sem Docker Hub e workflows | P |

## manganga

Monorepo da casa desde `e7bdde2` (#365): o antigo `jhollyfer/manganga.api` (Fastify com Prisma) está em
`backend-old/` e migra para `backend/` em Adonis com Lucid; o front é `frontend/`.

| Fase | Item | Tam. |
|---|---|---|
| 0 | backend: refresh aceito como access (conferir `type`); refresh sem verificação; hash na resposta (presenter); `role()` em `administrator/*`; log de headers; tempo e limite no login; tetos de `perPage` e `page` | M |
| 0 | backend: dono: `backend-old/prisma/seeders/{users,members,responsibles}.csv` (CPF, RG, nascimento) fora do repositório e do histórico do manganga e do antigo `jhollyfer/manganga.api` | P e dono |
| 0 | frontend: `env.ts` com `throw` (nada de `localhost` em build); `server.ts` com cabeçalhos; `start.ts` com CSRF; pedido sem CPF no `localStorage` (ou com validade) | P |
| 1 | backend: Adonis 7, Lucid, VineJS, Argon2 e `@adonisjs/auth`; `xlsx` não migra (avaliar o export) | G |
| 1 | frontend: `package.json` na raiz e workspace `backend/`, `frontend/` e `shared/` (#365); `@vinejs/vine` sai; `date-fns` para Luxon; `next-themes` para tema por cookie; `@base-ui/react` e `@tanstack/react-table` sobem | M |
| 2 | backend: `app/controllers` e `app/use-case` para `features/<m>/<r>/<ação>/`; `get-by-id` para `show`, `list-paginated` para `paginate`; `dashboard` para `administrator/dashboard/show/`; `welcome` para `health-check.controller.ts`; validators para `app/validators/` com o Zod no `shared/`; `domain/`, `repositories/`, `models/`, `database/migrations/` (de `prisma/schema.prisma`), `providers/`, `tests/`; `backend-old/` sai quando o `backend/` cobrir as rotas dele | G |
| 2 | frontend: `routes/health.ts` para `health-check.ts`; `robots[.]txt.ts` (sai o `public/robots.txt`); `http.ts` canônico e `http.server.ts`; `queries.ts` e `mutations.ts` em pastas; `_query-keys.ts`, `invalidate.ts`; hooks em `-components/use-*.ts` (4) para `-use-<nome>.ts`; `lib/{utils,entity,interfaces,model,validator}.ts` redistribuídos; `lib/store/` para `lib/store-<tema>.ts`; `_private/painel/layout.tsx` (guard de área quando a API tiver papel) | M |
| 3 | frontend: recebe o kit inteiro (hoje 5 peças); `brand-mark`, `not-found-page` e `theme-toggle` viram as do kit; `scenery` fica; crédito em `lib/site.ts` vira `MaiyuCredit`; `components/common/CLAUDE.md` sai; os 35 arquivos de `ui/` sem consumidor ficam (registry inteiro, #299) | M |
| 3 | frontend: i18n: `paraglide.config.ts`, `inlang check`, chaves em snake; renomear as 503 chaves é decisão do dono (#197) | M e dono |
| 4 | backend: `.env.example` do modelo (sem `JWT_*`, `ADMIN_*` para `SEED_OWNER_*`, sem credencial `hydra`); `credential-generator.sh` sai; compose e Dockerfile da casa | M |
| 4 | frontend: `e2e/` inteiro (config, `support/test.ts`, `pages.spec.ts` da vitrine); `.cta.json`, `.vscode/` e `tsr.config.json` saem; workflows e secrets saem | M |
| 3 | `frontend/src/styles.css:390`, `:532` e `:540` (`.dark body::before`, `.dark .scene-day`, `.dark .scene-night`): trocar por `@variant dark { ... }` dentro da regra (com o tema `system` o `<html>` fica sem classe e o CSS segue o sistema; `lib/theme-contract.test.ts` reprova `.dark` escrito à mão, `DECISIONS.md` #915) | P |

## matiscraft

Fastify com Prisma, migra para Adonis com Lucid e tem o front refeito: o maior risco, por último, sobre
a régua já provada.

| Fase | Item | Tam. |
|---|---|---|
| 0 | **antes de tudo, no código atual**: `jwtVerify` (S1); dono rotaciona chave RSA e Mailtrap, workflow sai, histórico limpo (S2) | P e dono |
| 0 | `password` fora das respostas (S3, SEC-2); `PermissionMiddleware` nega sem usuário (S4); upload e delete com sessão e posse (S5); IDOR (S6); listagem pública só de aprovados, com DTO (S7); rascunho filtrado (S8); upload com allowlist e sem SVG inline (SEC-1); `rehypeRaw` sai da vitrine (XSS) | M |
| 0 | QueryClient por requisição (S9); guard de papel no front (S10); rate limit registrado com `trustProxy` (S11, SEC-7); helmet (SEC-8); enumeração (S12, SEC-3, SEC-4); cookie `maxAge` e sign-out (S13, S14); seeder de faker com guarda (SEC-9); tetos (SEC-10, SEC-16); doc fora de produção (SEC-17) | M |
| 1 | Adonis 7, Lucid, VineJS, `@adonisjs/auth` e Argon2 (rehash ou reset); front: Radix (26) para Base UI, axios para o `request()` sobre Tuyau (#324), zustand sai, `react-markdown` para o renderer estático do Tiptap com o dado migrado para JSON, `jsonwebtoken`, `@modelcontextprotocol/sdk`, `@t3-oss/env-core`, `next-themes` e `vite-tsconfig-paths` saem, i18n para Paraglide | G |
| 2 | `application/` para `app/`; `resources/<m>/<r>/<a>/` para `features/<m>/<r>/<a>/`, toda ação com módulo; 69 `.schema.ts` para `app/validators/` (Vine) com o Zod no shared, deduplicados (approve x6, `SectionSchema` x5); 76 `.doc.ts` para `OpenApiDocs.defineDocs`; `repositories/<e>-repository/*` para `repositories/<e>/*` com spec de contrato; `domain/` a partir de `core/entities.ts`; migrations a partir do `schema.prisma`; seeders para `database/seeders/` e `dev/demo.ts`; `services/email` para `services/mail`; presenters (#315) | G |
| 3 | `common/` reescrito no kit (36 soltos); front refeito por rota (par `.lazy`, `-components/`, layouts de área, `start.ts`, `server.ts`, `http.ts`, `invalidate.ts`); `dialog-*-report.tsx` e `edit-*-profile-sheet.tsx` ficam como domínio sobre o kit; PDF no servidor | G |
| 4 | `package.json` na raiz (o sync não roda sem); pnpm no lugar de `package-lock.json`; `Dockerfile-production`, `prettier.config.js`, `vitest.config.ts`, `check-chunk-cycles.mjs`; `e2e/` inteiro; `.cta.json`, `.vscode/`, `.prettierrc` e `dockerfile-development` saem; 7 workflows saem | G |

## jhollyfer.com.br

Portfólio pessoal, só frontend com `shared/` mínimo (#361), hoje em Next.js 15 com publicação por Actions e
Docker Hub. Achados com ID em `_findings/jhollyfer.com.br.md`.

| Fase | Item | Tam. |
|---|---|---|
| 0 | sync da régua; `AGENTS.md` do modelo, `CLAUDE.md` com `@AGENTS.md`, `docs/` da casa (DOC-1 a DOC-14, ARV-20 a ARV-24) | M |
| 0 | `.github/workflows/` sai e o README perde Vercel e Actions (SEC-1, INF-10, INF-17, #369); secrets e Coolify com o dono (INF-9) | P e dono |
| 0 | cabeçalhos de segurança, `poweredByHeader` desligado, limite e honeypot no contato, `.max(254)` no e-mail (SEC-2, SEC-4 a SEC-6) | P |
| 0 | `Dockerfile-production` multi-stage no molde do academy, `USER node`, digest, `/health-check` com `HEALTHCHECK` (INF-1 a INF-5, INF-11, INF-12); troca pelo do kit quando chegar | M |
| 0 | "Enviar outra" sem os campos em erro (FRM-5) | P |
| 0 | dono: destino do contato (SEC-3), CV (TST-3), autoria (INF-8), `.claude/settings.json` (TST-12) | dono |
| 1 | linha de base E2E no site atual antes de qualquer troca (TST-2) | M |
| 1 | workspace pnpm `frontend/` e `shared/`, Node 24, TypeScript, tsconfig, ESLint, Prettier, husky, commitlint, scripts de check (STK-7 a STK-17, TST-8 a TST-10, INF-7, INF-13, INF-16) | G |
| 1 | TanStack Start, Paraglide (pt-BR, en, es; `en-US` vira `en` com o dono), Phosphor, Base UI via shadcn, `motion/react`, Luxon, tema por cookie (STK-1 a STK-6, STK-18 a STK-21, ARV-1, ARV-2, ARV-11, ARV-14, ARV-16 a ARV-19, RTA-1 a RTA-3, I18N-1 a I18N-3, I18N-6, I18N-8, I18N-14, CMP-12 a CMP-15, TS-8) | G |
| 2 | árvore da régua: `templates/` para `-components/`, `lib/` redistribuído, `shared/src/{enums,records,validators}`, `LocalizedText` no conteúdo (ARV-3 a ARV-10, ARV-13, ARV-15, ARV-25 a ARV-28, I18N-4, I18N-5, I18N-7, I18N-11, I18N-12) | G |
| 2 | tipos: sem `interface`, `as`, ternário, função solta; `readonly`; enums pela trinca (TS-1 a TS-14) | M |
| 2 | SEO: canonical, hreflang, sitemap, robots, `X-Robots-Tag` fora de produção, JSON-LD (RTA-4 a RTA-6, RTA-9, RTA-10) | M |
| 3 | kit inteiro e #366: `ui/` do shadcn, seletor de idioma, abas, tema, gaveta como Sheet, links como Button, `Picture`, ícones locais, `MaiyuCredit`, `brand-mark`, `route-status`, formulário com RHF e `AppField` (CMP-1 a CMP-11, CMP-16 a CMP-20, FRM-1 a FRM-10, RTA-7, SEC-11, I18N-10, I18N-13, TS-12) | G |
| 4 | Vitest e Playwright com axe, `.env.e2e.example`, `pnpm audit`, Dockerfile do kit, `docs/ARCHITECTURE.md` §9.1 (TST-1, TST-5 a TST-7, TST-16 a TST-18, STK-12, STK-23, DOC-12) | M |
