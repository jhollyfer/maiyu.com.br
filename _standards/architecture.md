# Arquitetura da casa

Uma arquitetura só para todo projeto, **independente da tecnologia**. Mesma filosofia, mesmas
camadas, mesmos diretórios, mesmos nomes. O framework (AdonisJS, Fastify, ou o que vier) muda o
**como** dentro de cada camada — nunca o **onde** nem o **o quê**. Os arquivos de perfil
(`backend.md`, `backend-fastify.md`, `frontend.md`) descrevem só esse "como"; domínio e
persistência estão em `domain.md`.

**É guia obrigatório.** A árvore desta página é fechada: pasta, arquivo ou sufixo que não
aparece aqui é desvio, e o `pattern:check` cobra (§6). A raiz do repositório e o pacote
`shared/` estão no §9.

Autoridade continua a mesma: `_doc-lib/` (doc oficial) é o contrato de cada lib. Esta estrutura
é **escolha** que todas as docs da stack permitem — nenhuma delas impõe árvore de diretório
para feature — e por isso é marcada *(opinião da casa)* onde a doc não fala.

---

## 1. Filosofia

1. **Fatia vertical.** Uma operação é uma pasta com tudo dela: entrada, regra, teste. Achar o
   código de "arquivar post" é abrir uma pasta, não cinco.
2. **Cada camada tem um papel só.** Controller traduz HTTP; use-case orquestra; a **entidade de
   domínio** guarda a regra de negócio e as invariantes; o repository persiste; o service fala
   com o mundo de fora; a policy autoriza; o model só descreve a tabela.
3. **A dependência aponta para dentro** (Clean Architecture): `features → domain`, e o use-case
   conhece só contratos (repository, service). Quem liga contrato a implementação é o container.
4. **Falha esperada é valor** (`Either`), exceção é bug. O domínio devolve fato; o use-case
   traduz para `HTTPException`.
5. **Dependência entra pelo construtor**; persistência e I/O externo entram por contrato
   (`solid.md`, `domain.md`).
6. **Dado de fora é `unknown` até o validator** — o mesmo schema Zod, nos dois lados, num arquivo
   só em `shared/` (§9). No backend Adonis o validator é VineJS (nativo do framework), com par de
   caminho e nome no Zod do `shared/` e spec de paridade (§9; `DECISIONS.md` #241).
7. **Toda função tem casa** (`typescript.md` §6). Pasta genérica (`utils/`, `helpers/`) não existe.
8. **Doc oficial é contrato**; padrão aplica a doc; código segue o padrão.
9. **Mesmo nome para a mesma coisa** em todo projeto: quem abre um projeto novo já sabe onde está tudo.
10. **Sem duplicidade; procure antes de criar** *(opinião da casa)*. Antes de escrever função,
    hook, componente, service, regra de validator ou tipo, procure o que já existe
    (code-review-graph, `grep`, `shared/`, `core/`, `domain/`, `components/common/`, `lib/`) e
    reuse ou estenda. A mesma lógica em dois lugares sobe para a casa dela. Vale para a régua
    também: regra escrita uma vez, os outros arquivos apontam. **Por quê:** cópia diverge na
    primeira mudança, e o bug corrigido num lugar segue vivo no outro.

## 2. Camadas

| Camada | Responsabilidade | Pode importar | Nunca |
|---|---|---|---|
| `shared/` (pacote) | o que roda igual nos dois lados: `Either`, validators, mensagens, enums, value objects puros, tipos de registro, tipos de resposta | `zod`; `@tiptap/*` só em `src/rich-text-schema.ts` | banco, HTTP, framework |
| `core/` | mecanismos transversais do backend: envelope de resposta, OpenAPI, validator do backend (Fastify: o `z` configurado; Adonis: o `vine` do backend) (o `Either` vem de `shared/`; o `HTTPException`, de `exceptions/`) | `shared` | qualquer outra camada do app |
| `domain/` | entidades com comportamento, value objects do backend, fatos de domínio | `core`, `shared` | model, repository, service, HTTP, framework |
| `repositories/` | contrato de persistência e suas implementações (ORM e memória) | `domain`, `models`, `core` | regra de negócio, HTTP |
| `models/` | schema da tabela/coleção (Lucid ou driver Mongo) | `core` | ser importado fora de `repositories/` (e do guard, abaixo) |
| `services/` | integração externa (e-mail, storage, fila, CEP, CNPJ, pagamento) atrás de contrato | `core`, `shared` | regra de negócio, `features/` |
| `policies/` | "quem pode" sobre um registro | `core`, `domain` | consultar banco por conta própria |
| `middleware/` | transversal de requisição (auth, papel, tenant, idioma) | `core`, contratos | regra de uma feature |
| `guards/` *(Adonis)* | guard de autenticação do framework (§3.2) | `core`, contratos, e o model da conta: o `GuardContract<User>` do `@adonisjs/auth` devolve o model e o provider de tokens mora nele | regra de negócio; qualquer outro model |
| `features/` | operações: controller + use-case + testes | `domain`, contratos de `repositories/` e `services/`, `policies`, `core`, `exceptions` (`HTTPException`), `shared` | importar outra feature; importar `models/` ou implementação concreta, **exceto** `*.memory.repository.ts` e `*.fake.ts` importados por `*.unit.spec.ts` (DECISIONS #331) |
| `exceptions/` | `HTTPException` e a tradução de erro → resposta HTTP | `core` | — |

A seta é sempre para dentro:

```
controller → use-case → domain
                │
                └→ contratos (repository, service)  ←  implementações (Lucid/Mongo, memória, API externa)
                                                        ligadas no container (provider / registry)
```

`domain/` e `shared/` são o centro: não sabem que existe banco, HTTP ou framework.

## 3. Árvore do backend

```
backend/
├── package.json  tsconfig.json  eslint.config.js  prettier.config.js  .prettierignore
├── tsconfig.depcruise.json          # §3.4: só quando o alias vem de `paths`; alias por `imports` dispensa
├── Dockerfile-production  docker-compose.yml   # compose = só infra local; o .dockerignore é da raiz (§9, tooling.md §8.2, DECISIONS #327)
├── .env.example  .env.test                                     # backend.md §6
├── openapi.json                                                # artefato commitado (openapi.md)
├── infra/<serviço>/                 # Dockerfile e script do serviço local (minio…); config de provedor em infra/<provedor>-<tema>.json (§3.4)
├── app/
│   ├── core/
│   │   ├── response.ts              # envelope { message, status, code, errors? }, Paginated<T>
│   │   ├── same-site.ts             # valor de sameSite do cookie de sessão, decidido no boot (backend.md §4.10)
│   │   ├── trusted-proxies.ts       # TRUSTED_PROXIES em lista, validado no boot; igual em todo projeto (_templates/code/, DECISIONS #280)
│   │   ├── request-id.ts            # X-Request-Id só de proxy de TRUSTED_PROXIES e com forma fixa, senão UUID; Adonis no servidor Node do bin/server.ts, Fastify no genReqId (backend.md §5.6, DECISIONS #1015)
│   │   ├── env-blocks.ts  env-secrets.ts   # o portão do boot depois do schema: bloco pela metade e segredo fraco (APP_KEY curta, Redis sem senha em produção); backend.md §6.2, DECISIONS #417, #880
│   │   ├── transaction-context.ts   # AsyncLocalStorage da transação, lido por 2+ repositories; `begin()` abre o savepoint do `run` aninhado (domain.md §6)
│   │   ├── audit-context.ts  audit-changes.ts   # bloco `audit`: conta, tenant e requisição da entrada; o resumo `diff`/`of` sem segredo (backend.md §4.17)
│   │   ├── tenant-scope.ts          # o que a requisição lê e escreve entre os tenants (backend.md §4.14, DECISIONS #390); sai no lote 7 (#1050)
│   │   ├── membership-access.ts     # quando uma escrita de vínculo tira acesso e derruba a sessão (backend.md §4.14, DECISIONS #581); sai no lote 7 (#1050)
│   │   ├── profile-gate.ts          # quais campos do perfil faltam para uma função; a recusa é `_shared.profile-gate-refusal.ts` (backend.md §4.16, DECISIONS #799)
│   │   ├── credential.ts            # contrato e peças da credencial pública que acha o tenant (backend.md §4.14, DECISIONS #583); sai no lote 7 (#1050)
│   │   ├── validator.ts             # Fastify: reexporta o z de shared/ + regras só do backend; Adonis: o vine do backend (arquivo)
│   │   ├── validator.unit.spec.ts   # meta-spec dos validators (backend.md §4.4)
│   │   ├── memory-rows.ts  page-criteria.ts  unique-conflict.ts   # helpers nomeados (DECISIONS #340)
│   │   ├── terminal-text.ts  error-message.ts   # TerminalText.plain; ErrorMessage.of(unknown)
│   │   ├── <tema>.ts                # helper puro usado por 2+ camadas, em classe; o nome é o tema (DECISIONS #340)
│   │   ├── <tema>.{unit,e2e}.spec.ts # spec de configuração ou de recurso sem arquivo-casa (trust proxy, arquivos de idioma)
│   │   └── openapi/                 # OpenApiDocs.defineDocs, registro de resposta, authz-baseline.json; conversores {vine-schema,zod-schema,field-patches}.ts e scalar.ts, porque a meta-spec importa deles (openapi.md, DECISIONS #357)
│   ├── domain/
│   │   ├── <entidade>/
│   │   │   ├── <entidade>.entity.ts       # classe rica: create/restore, transições, invariantes
│   │   │   ├── <entidade>.errors.ts       # fatos de domínio (sem status HTTP)
│   │   │   └── <entidade>.unit.spec.ts
│   │   └── shared/<nome>.value-object.ts  # value object só do backend (Slug com unicidade…; `trash.value-object.ts`, o `deletedAt` e suas transições, DECISIONS #932); o que roda no front, Money incluído, vai para shared/src/value-objects/ (domain.md §3)
│   ├── repositories/
│   │   ├── shared/tenant-scoped.ts        # o filtro de `tenant_id` de toda tabela de tenant (backend.md §4.14)
│   │   ├── shared/<nome>.ts               # serve a 2+ repositories e importa model ou faz I/O de persistência (Adonis: lucid-mapping.ts; driver: conexão, coleção com escopo); helper puro vai para core/ (DECISIONS #278)
│   │   ├── unit-of-work/{unit-of-work.ts, unit-of-work.lucid.ts, unit-of-work.memory.ts}   # domain.md §6
│   │   ├── session/                       # contrato e implementações da sessão (DECISIONS #339)
│   │   ├── audit-log/                     # bloco `audit`: a trilha, só `append` e `paginate` (backend.md §4.17, DECISIONS #840)
│   │   ├── idempotency/                   # bloco `idempotency`: `claim`, `complete`, `release`, `purgeExpired` das chaves de entrada (backend.md §4.11, DECISIONS #844)
│   │   └── <entidade>/
│   │       ├── <entidade>.repository.ts            # contrato: abstract class, métodos por intenção
│   │       ├── <entidade>.lucid.repository.ts      # implementação (Adonis); .mongo. no Fastify
│   │       ├── <entidade>.memory.repository.ts     # implementação em memória para unit
│   │       └── <entidade>.repository.e2e.spec.ts   # o mesmo teste de contrato nas duas
│   │   (storage/ tem ainda storage.references.ts: do projeto, toda coluna que aponta para storages)
│   ├── models/<entidade>.ts         # schema; só repositories/ importa
│   ├── services/
│   │   └── <nome>/                  # um por integração externa: mail, storage, cep, cnpj, pix…
│   │       ├── <nome>.contract.ts   # abstract class: o que a aplicação precisa
│   │       ├── <nome>.service.ts    # implementação (provedor real)
│   │       ├── <nome>.fake.ts       # dublê em memória para unit
│   │       └── <nome>.unit.spec.ts
│   │   (csv-export/ é a exceção sem contrato: não fala com o mundo de fora, só escreve o CSV em stream; backend.md §4.5, DECISIONS #961)
│   ├── policies/<entidade>.policy.ts (+ .unit.spec.ts)   # base comum: permission-policy.base.ts (`allows`, `hidden`, `forbidden`, backend.md §4.14, #1070); session-scoped-policy.base.ts a estende até o lote 7
│   ├── middleware/<nome>.middleware.ts (+ .e2e.spec.ts)   # inclui private-cache.middleware.ts (Cache-Control com sessão, DECISIONS #339; credential-tenant.middleware.ts (tenant de código, token ou protocolo, #583); idempotency.middleware.ts (`Idempotency-Key` de entrada, bloco `idempotency`, #844)
│   ├── exceptions/{http.exception.ts, handler.ts}   # HTTPException e fábricas por status (backend.md §4.2); handler → envelope
│   └── features/
│       ├── health-check.controller.ts  health-check.controller.e2e.spec.ts   # infra pura, sem módulo (§7)
│       ├── documentation/openapi/show/                     # /openapi.json como ação
│       ├── documentation/reference/show/                   # página do Scalar (openapi.md, DECISIONS #357)
│       ├── _shared.<tema>.ts        # só função pura, usada por 2+ módulos (backend.md §4.9)
│       ├── _shared.refusal.base.ts  # base dos tradutores de fato de domínio em HTTPException (DECISIONS #341)
│       ├── _shared.trash.base.ts    # archive/unarchive/delete de todo recurso com lixeira, sobre o `Trash` (backend.md §4.8, DECISIONS #932)
│       ├── _shared.reorder.base.ts  # `PATCH /reorder` de todo recurso com ordem escolhida, sobre o `Ordering` e o `Positions` (backend.md §4.7, DECISIONS #1102)
│       ├── _shared.<tema>-refusal.ts       # refusal usado por 2+ módulos
│       ├── _shared.<entidade>.presenter.ts # presenter usado por 2+ módulos
│       ├── _shared.session-cookie.ts       # cookie da sessão (authentication e account), sem I/O (DECISIONS #414)
│       ├── authentication/{sessions,registrations,invitations,passwords,tenants}/<ação>/   # DECISIONS #339; tenants: vínculos e escolha (#390)
│       ├── administrator/audit-logs/{paginate,show,stats}/   # o kit ainda em `administration/` até o lote U2; bloco `audit`: a leitura da trilha pela equipe do tenant, o detalhe e as contagens (backend.md §4.17, DECISIONS #962)
│       ├── administrator/{permission-groups,permissions,user-groups}/<ação>/   # o kit ainda em `administration/` até o lote U2; grupos de permissão, catálogo com `grantable` e grupos de uma conta (backend.md §4.14, DECISIONS #1165)
│       ├── lookup/{users,permission-groups}/paginate/   # seletores dos formulários: contas (#954) e grupos, com `assignable` (#1225)
│       ├── public/instance/version/         # `GET /version`: commit, build e ambiente, a prova do deploy (tooling.md §10.1, DECISIONS #963)
│       ├── platform/{cities,overview}/<ação>/   # área do dono da plataforma (backend.md §4.14)
│       ├── storefront/{cities,tenants}/list/    # catálogo público de cidades e clientes da cidade
│       └── <módulo>/                # só do catálogo fechado de módulos (regra abaixo, DECISIONS #1021)
│           ├── _shared.<tema>.ts    # só função pura, usada por 2+ recursos do módulo
│           ├── _shared.<tema>.base.ts   # abstract class de template method de 2+ recursos (backend.md §3)
│           └── <recurso>/           # substantivo no plural: posts, users, sessions, profile
│               ├── _shared.<entidade>-refusal.ts  # tradutor fato de domínio → HTTPException (se houver), entidade no singular
│               ├── <recurso>.presenter.ts         # entidade → response do shared/ (§10)
│               └── <ação>/          # verbo kebab: create, paginate, show, update, archive, sign-up…
│                   ├── <ação>.controller.ts
│                   ├── <ação>.use-case.ts
│                   ├── <ação>.unit.spec.ts        # use-case com memory repository + fakes
│                   └── <ação>.e2e.spec.ts         # rota real, banco real
├── commands/<recurso>-<verbo>.command.ts   # `audit-purge.command.ts` (`audit:purge`) é do bloco `audit`; `idempotency-purge.command.ts` (`idempotency:purge`), do bloco `idempotency`
├── commands/_<recurso>-<verbo>.command.e2e.spec.ts   # o loader do Ace ignora o que começa com `_`
├── config/<nome>.ts                 # só configuração; Adonis: session-token.ts guarda nome e atributos do cookie (DECISIONS #339)
├── database/
│   ├── migrations/                  # nome do framework (backend.md §3)
│   ├── seeders/{<nome>.seed.ts, dev/<nome>.ts}   # só seeder: o Lucid carrega todo .ts daqui como seeder
│   ├── demo/{demo.config,demo-seed,demo-purge,demo-image}.ts, demo.project.ts   # a demonstração (backend.md §6.2, #802): lógica do `demo.seed.ts` e do `demo:purge`; `demo.project.ts` é do projeto. Fora de `seeders/` por isso
│   ├── permissions/permission-seed.ts   # lógica do `permission.seed.ts` (catálogo e grupos de sistema, backend.md §4.14, #1070), fora de `seeders/` pelo mesmo motivo
│   ├── factories/<entidade>.factory.ts   # só para teste
│   └── data/{<nome>.ts, <nome>.project.ts, <nome>/}    # dado de seed/conteúdo, fora de seeders/; `cities.project.ts` e `permission-groups.project.ts` (#1070) são do projeto (#849); a pasta guarda asset (DECISIONS #354); `data/demo/sample.png` é a imagem da demonstração
├── scripts/{pattern-check.ts, pattern-check.config.ts, pattern-check.rules.ts, pattern-check.route-rules.ts, pattern-check.permission-rules.ts, authz-check.ts, check-report.ts, <nome>-check.ts} (+ .unit.spec.ts)
├── (operação é comando em `commands/`, nunca script em `scripts/`; shell de operação não existe, DECISIONS #348)
├── scripts/depcruise.config.ts      # regras de camada (domain.md §8), passado por `depcruise --config`
├── scripts/openapi/{introspect,emit,errors}.ts   # Adonis; Fastify: {generate,introspect,emit,errors}.ts (openapi.md, DECISIONS #357)
├── start/{env.ts, kernel.ts, limiter.base.ts, limiter.ts, events.ts}   # limiter.base.ts: os do kit, limiter.ts: os do projeto; events.ts: os eventos do kit (`EventsList`) e os listeners dos blocos ligados (DECISIONS #968); [opc] mail.ts scheduler.ts transmit.ts, com a dependência (DECISIONS #351)
└── tests/
    ├── bootstrap.ts | setup.<suíte>.ts
    ├── database-guard.ts (+ .unit.spec.ts)   # recusa banco sem `_test` no nome ou fora de host local (backend.md §7, DECISIONS #350)
    ├── seeders/{<nome>.seed.e2e.spec.ts, dev/<nome>.seed.e2e.spec.ts}   # spec do seeder, espelha database/seeders/ (DECISIONS #380); a demonstração tem também `demo.config.unit.spec.ts` e `demo-image.e2e.spec.ts` aqui (#802)
    ├── migrations/<nome>.e2e.spec.ts   # spec de migration de dado, mesmo nome do arquivo sem o timestamp (DECISIONS #380); o molde é o `data-migration.e2e.spec.ts` do kit, com `MigrationFixtures.up` (#1117)
    └── <tema>-fixtures.ts           # helper usado por 2+ specs; sem helpers.ts genérico
```

Regras da árvore:

- **Sempre três níveis em `features/`**: `<módulo>/<recurso>/<ação>/`. O módulo é o público ou o
  contexto; o recurso é substantivo no plural; a ação é verbo. Quando módulo e recurso coincidem,
  repete-se (`account/profile/`). Nenhum módulo sem recurso.
- **O primeiro nível de `features/` sai de um catálogo fechado** (`DECISIONS.md` #1021). Cada módulo
  tem um significado e o middleware do grupo dele (`backend.md` §4.8, grupos por quem entra):

  | Módulo | Quem entra | Middleware do grupo |
  |---|---|---|
  | `authentication` | quem ainda não tem sessão, e a troca de tenant | `public()` no login e no refresh / `auth()` no sign-out e em `tenants` |
  | `account` | a própria conta logada | `auth()` |
  | `administrator` | a equipe que administra (o painel) | `auth()` + `staff({ roles })`; `platform({ roles })` nos usuários da plataforma |
  | `platform` | o dono da plataforma | `auth()` + `platform()` |
  | `storefront` | o visitante da vitrine | `public()` + `publicTenant()` |
  | `public` | qualquer um, sem tenant (`instance/version`) | `public()` |
  | `lookup` | opções de seletor do painel | `auth()` |
  | `storages` | envio e leitura de arquivo | `auth()` (`publicTenant` na rota anônima) |
  | `payments` | cobrança | `auth()` + `idempotency()` |
  | `webhooks` | provedor externo | `public()` + assinatura do provedor |
  | `documentation` | o OpenAPI e o Scalar | `documentation()` |

  Rota sem `auth()`, `silentAuth()`, `public()` ou `documentation()` na cadeia responde 401
  (`session-required.middleware.ts`, `backend.md` §4.10, `DECISIONS.md` #1112): "nenhum" não é opção.

  O nome é `administrator`, nunca `administration` (o kit renomeia; `MIGRATIONS.md`, "Todos os
  projetos"). Módulo do produto fora da tabela entra no `pattern-check.config.ts` do projeto com a
  linha em `docs/DECISIONS.md`; módulo novo da casa entra aqui por `DECISIONS.md`. Cobrança:
  `pattern:check` (módulo fora do catálogo; peça de kit prevista: lote U2).
- **Ação é pasta**, sempre, inclusive a trivial. Os arquivos repetem o verbo
  (`archive/archive.controller.ts`). Não existe `.service.ts` dentro da ação: persistência é
  repository, regra é domínio, mundo de fora é `services/`.
- **Validator mora em `shared/`** (§9), um arquivo por recurso, em Zod. Ninguém importa `zod`
  direto nos validators: o `z` configurado (locale e mensagens da casa) sai de `shared/src/validator.ts`.
  **No backend Adonis** o validator de request é VineJS, em `app/validators/<módulo>/<recurso>.validator.ts`
  (§3), e ninguém importa `@vinejs/vine` direto: o `vine` configurado sai de `core/validator.ts`.
  Regra de domínio de 2+ recursos tem o par no mesmo caminho do `shared/`:
  `app/validators/<módulo>/_shared.<tema>.ts`, ou `app/validators/_shared.<tema>.ts` entre módulos.
  Validator é forma e formato; unicidade e existência são do use-case via repository (409/404).
- **`_shared` é só função pura** (sem model, `db`, `drive` nem estado; o `pattern:check` recusa).
  Base de template method compartilhada é `abstract class` em `_shared.<tema>.base.ts`, nunca em
  `_shared.<tema>.ts`.
- **Teste fica ao lado do que cobre**: `<x>.unit.spec.ts` e `<x>.e2e.spec.ts` (§8). `tests/` guarda
  só o que serve a várias specs.
- **Nome de arquivo é kebab-case com sufixo de papel**: `.controller.ts`, `.use-case.ts`,
  `.entity.ts`, `.value-object.ts`, `.errors.ts`, `.repository.ts`, `.lucid.repository.ts`,
  `.mongo.repository.ts`, `.memory.repository.ts`, `.contract.ts`, `.service.ts`, `.fake.ts`,
  `.policy.ts`, `.base.ts`, `.presenter.ts`, `.middleware.ts`, `.validator.ts`, `.unit.spec.ts`,
  `.e2e.spec.ts`. Gerador de
  framework que produza outro formato é renomeado — exceto migration (`backend.md` §3).
- **Classe deriva do caminho**: `features/administrator/posts/archive/` →
  `AdministratorPostArchiveController`. Validator, código de 500 e tag de log também derivam; a
  tabela completa é a de `backend.md` §3.
- **Augmentação de módulo do framework mora no arquivo que a provoca** (`config/<x>.ts`,
  `start/<x>.ts`). Pacote sem tipos tem `backend/types/<pacote>.d.ts`, um por pacote. Pasta com `_` na
  raiz do app não existe (o `_types/fastify.d.ts` do kit Fastify migra para `types/`).
- **Presenter recebe a URL assinada pronta** e nunca importa `#services/` como valor: quem assina é o
  use-case, pelo contrato do storage.
- **Evento se declara em `start/events.ts`** (`EventsList`). Listener que faz mais que despachar um job
  é classe em `app/listeners/<recurso>-<particípio>.listener.ts`, ligada por
  `emitter.on(evento, [Listener, 'handle'])`.
- **Gerador de código, se existir, é do upstream** (`scripts/`): gera o molde do kit e sai verde no
  `pattern:check`. Gerador por projeto não existe.
- **O kit cumpre o que cobra**: todo use-case de `_templates/code/` tem `unit.spec` ao lado, cobrado por
  `scripts/kit-use-case-unit.test.mjs` com a lista de pendentes que só encolhe (`DECISIONS.md` #1064). O
  `pattern:check` rodar também sobre `_templates/` (no `kit-check`) é peça de kit prevista: lote W.
- Alias de import por subpath imports do `package.json` (`#core/*`, `#domain/*`,
  `#repositories/*`, `#models/*`, `#services/*`, `#policies/*`, `#middleware/*`, `#features/*`,
  `#exceptions/*`, `#start/*`, `#config/*`) — nativo do Node, igual em qualquer framework. O
  pacote compartilhado entra como `@<projeto>/shared`.

### 3.1 Camadas opcionais — só quando o projeto precisa *(opinião da casa)*

Não nascem vazias "para depois" (YAGNI). Entram quando a necessidade aparece, com esta forma:

| Camada | Forma | Quando |
|---|---|---|
| `app/extensions/<grupo>/<tipo>/<id>/` | `manifest.json`, `boot.ts`, e dentro a mesma fatia vertical (`<recurso>/<ação>/…`, validators em `shared/`; no Adonis, o VineJS em `app/validators/`) | produto com funcionalidade instalável (plugin). Descoberta por varredura de pasta no boot; o `pattern:check` aplica as mesmas regras com raiz na extensão |
| `frontend/src/extensions/<grupo>/<tipo>/<id>/index.tsx` | tela da extensão do backend, mesmo caminho lógico; componente em `export default`, achado por `import.meta.glob` em `lib/extensions-registry.ts` e carregado sob demanda (_doc-lib/vitejs.md#features); dado pela mesma camada de API do app (`integrations/tanstack-query/`), nunca uma própria | extensão do backend que tem tela; nada fora de `extensions/` e do registry importa de lá |
| `app/hooks/<nome>/` | `<nome>.contract.ts` + `<nome>.service.ts` | ciclo de vida do framework que não é requisição (`onReady`, carga de extensões). Hook global de requisição (`onRequest`, `preParsing`, `onSend`) não mora aqui: é `app/middleware/<n>.middleware.ts` com `static hook()` registrado no kernel (DECISIONS #360) |
| `app/domain/shared/ownership.value-object.ts` | value object `Ownership` (`of({ createdBy, collaboratorIds })`, `reaches(actorId)`, `owns(actorId)`), lido pela entidade do recurso; coluna `created_by` e tabela `<recurso>_collaborators` nas migrations do projeto | bloco `ownership` (lote 10, `DECISIONS.md` #1050): recurso com autor e colaboradores e permissão `_OWN` (`backend.md` §4.14) |
| `app/core/resource-access.ts` + `app/middleware/member.middleware.ts` | `ResourceAccess<TRole>` sobre o contrato `ResourceMembershipRepository<TRole>` (`roleOf`, `resourceIdsOf`), implementado pelo projeto; o recurso dono (`stores`, `schools`) e a tabela de membros são do domínio do projeto | bloco `owner-resource` (lote 11, #1050): vários clientes no mesmo deploy, recurso ativo na URL, dono como primeiro parâmetro do repositório, sem `AsyncLocalStorage` |
| `app/core/tenant-scope.ts` | escopo por `AsyncLocalStorage` (`node:async_hooks`), lido por todo repository | **sai no lote 7** (#1050, que revê a #394): enquanto existir, falta de escopo **lança** (erro fechado), nunca vira "sem filtro". Feature nova usa o recurso dono, acima |
| `app/core/request-context.ts` | `AsyncLocalStorage` com o `request.log` da requisição, preenchido no `onRequest` | só Fastify, quando código fora do handler loga (`backend.md` §5.6, item 4). **Não existe no kit ainda** (lote previsto): hoje o Fastify correlaciona pelo `request.log` de quem recebe a requisição (handler global incluído). No Adonis o `HttpContext` já cumpre esse papel |
| `app/services/<nome>/internal/<sub>/` | sub-service não injetável de fora | integração grande que se divide por dentro |

Varredura de pasta por convenção usa **um** utilitário de listagem em `core/` — não um `readdir`
por mecanismo.

Regras da extensão (`app/extensions/`), quando a camada existe:

- A extensão se registra no núcleo (`boot.ts` chama `<Núcleo>.register(...)`) e reage por evento
  tipado. `core/`, `domain/`, `features/`, `services/`, `repositories/`, `middleware/` e `hooks/` nunca
  importam `app/extensions/` (depcruise).
- Toda rota de extensão leva o guard de ativa (`404 EXTENSION_NOT_ACTIVE`). O estado ligado/desligado
  é da instalação: o kit não tem tenant, e o cliente que divide o deploy é recurso dono do projeto
  (`backend.md` §4.14, `DECISIONS.md` #1050; tenant sai no lote 7).
- `requires.<núcleo>` do manifesto é conferido por semver no `load()`; incompatível fica
  `available: false`, com log.
- O refusal comum das extensões mora em `app/extensions/_shared.<x>-refusal.ts`; `boot.ts` é a
  exceção nomeada de "nenhuma função solta" (`typescript.md` §6).

### 3.2 Só no AdonisJS

```
backend/
├── adonisrc.ts  ace.js  bin/{console,server,test}.ts
├── app/
│   ├── abilities/main.ts            # criado por `node ace add @adonisjs/bouncer` (backend.md §1.1)
│   ├── core/column.ts               # prepare/consume compartilhados das colunas
│   ├── core/rich-text.ts            # [opc] RichTextRule.richText(), com @tiptap/core no shared (bloco opcional do sync)
│   ├── core/column-limits.ts        # ponto de extensão: teto das colunas que o kit valida (`COLUMN_LIMITS.SLUG`, KIT.md §3.4)
│   ├── guards/<nome>.guard.ts
│   ├── validators/<módulo>/<recurso>.validator.ts   # VineJS, par de caminho e nome do Zod em shared/ (§9)
│   ├── validators/<módulo>/_shared.<tema>.ts   # par VineJS do `_shared` de mesmo caminho em shared/src/validators/: regra de 2+ recursos do módulo, classe static (typescript.md §6)
│   ├── validators/_shared.<tema>.ts   # a mesma regra entre módulos, par de shared/src/validators/_shared.<tema>.ts; nunca importa `_shared` de outro módulo
│   ├── jobs/<nome>.job.ts
│   ├── services/image-processing/   # [opc] bloco `image-processing`: versão web da imagem enviada (sharp), rodada pelo `jobs/optimize-image.job.ts` (DECISIONS #968)
│   └── listeners/<nome>.listener.ts # [opc] com o primeiro evento, registrado em start/events.ts (DECISIONS #351)
├── .adonisjs/{client,server}/       # gerado pelo framework e VERSIONADO: o código importa `#generated/*` (§3.4)
├── providers/{repository.provider.ts, <contrato>.provider.ts, i18n.provider.ts}   # composition root, um por contrato; i18n.provider: bind(I18n) para fora de requisição (ace, job, seeder) (DECISIONS #334, #340)
├── database/{schema.ts (gerado), schema_rules.ts}
├── resources/lang/{pt-BR,es,en}/{*.json, validator/shared/fields.json}   # i18n.md §3; fields.json: rótulo de campo do projeto
├── resources/views/emails/<template>.edge   # [opc] com o primeiro e-mail (DECISIONS #351)
└── start/{routes.ts, routes/<módulo>.ts, validator.ts}
```

`start/routes.ts` é o preload das rotas. Quando o arquivo ultrapassa o limite do linter, ele
pode importar módulos de rotas em `start/routes/<módulo>.ts`. Cada módulo registra os seus
grupos completos no mesmo router e mantém prefixos, nomes, ordem de resolução e middleware.
Confira as rotas emitidas e a matriz de autorização após a extração.

`tmp/` (pasta de trabalho do Adonis) é ignorada pelo `.gitignore` e **não** leva `.gitkeep`: o
framework a cria quando precisa (_doc-lib/adonisjs.md#folder-structure,
https://docs.adonisjs.com/folder-structure).

Suítes Japa: os globs estão em §8 (fonte única, DECISIONS #330). _doc-lib/adonisjs.md#guides/testing/introduction.

### 3.3 Só no Fastify

```
backend/
├── bin/server.ts                    # boot HTTP + workers; o desligamento é o ServerLifecycle de start/server.base.ts (DECISIONS #984)
├── tsdown.config.ts  tsdown.project.ts  vitest.unit.config.ts  vitest.e2e.config.ts   # build do kit + o que o projeto soma (DECISIONS #983)
├── app/core/{di-registry.ts, controllers.ts, request-headers.ts, openapi/schema.generated.ts}   # ControllerLoader + PUBLIC_ROUTE e leitura tipada de cabeçalho (DECISIONS #980)
├── app/core/{i18n.ts, i18n.catalog.ts}   # tipos do catálogo; o .catalog.ts é ponto de extensão (DECISIONS #981)
├── app/core/openapi/{types.ts, model-resource.ts}   # vocabulário do gerador; o model-resource.ts sai no lote M2b (openapi.md, registro-de-resposta)
├── app/services/http-response/http-response.service.ts   # saída única da recusa no controller (DECISIONS #985)
├── _types/fastify.d.ts              # decoração da requisição (locale, actor, config.public); ponto de extensão (DECISIONS #985)
├── app/exceptions/{handler.base.ts, handler.ts}   # envelope de erro do kit; o handler.ts do projeto o estende (DECISIONS #982)
├── app/services/i18n/{i18n.service,i18n.fake}.ts   # service de i18n injetado (i18n.md §3, DECISIONS #981)
├── app/services/multipart/          # leitura do arquivo do upload sob o teto da rota, sem contrato (backend-fastify.md §11 item 7)
├── app/middleware/{origin,rate-limit}.middleware.ts   # barreira de origem e guarda de limite do kit (DECISIONS #939, #941)
├── app/middleware/{session-required,docs-guard,private-cache}.middleware.ts   # negar por padrão, documentação 404, cache privado (DECISIONS #971, #972)
├── app/services/docs-access/docs-access.{contract,service}.ts   # quem lê a documentação; o .service.ts é ponto de extensão, fechado no esqueleto (DECISIONS #972)
├── app/services/queue/{queue-producer,queue-worker}.base.ts   # [opc] bases BullMQ (backend-fastify.md §9, DECISIONS #973)
├── app/features/{health-check.controller.ts, documentation/openapi/show/}   # features mínimas do kit (DECISIONS #970)
├── start/env.base.ts                # EnvReader/EnvSecrets/EnvBoot: leitor Zod síncrono do kit; o env.ts do projeto declara as chaves (DECISIONS #973)
├── start/server.base.ts             # ServerLifecycle: SIGTERM/SIGINT para os passos na ordem, com prazo; exceção não tratada sai 1 (DECISIONS #984)
├── start/kernel.base.ts             # HttpEdge: a borda do kit na ordem de backend-fastify.md §11; o kernel.ts do projeto o chama (DECISIONS #940)
├── resources/lang/{pt-BR,es,en}/*.json   # mensagens de negócio (i18n.md §3)
├── database/
│   ├── migrations/<NN>-migrate-<descrição>.ts
│   ├── seeders/{<epoch>-<nome>.seed.ts, main.ts}   # main.ts roda os seeders em ordem; demonstração pela mesma SEED_DEMO_PASSWORD do Adonis, sem DEMO_MODE
│   ├── remodels/<descrição>.ts      # manual, destrutivo, dry-run por padrão
│   └── runners/{migration,remodel}-runner.ts
└── tests/{setup.unit.ts, setup.e2e.ts, <tema>-fixtures.ts}
```

Repository Mongo: `<entidade>.mongo.repository.ts` sobre o driver `mongodb`
(_doc-lib/mongodb.md). Detalhes do perfil em `backend-fastify.md`.

### 3.4 Arquivos de apoio: config de ferramenta, gerado, fixture *(opinião da casa, `DECISIONS.md` #256)*

Arquivo que não é código de camada também tem casa. O que não está aqui nem na árvore é desvio.

| Arquivo | Casa | Regra |
|---|---|---|
| `.editorconfig` | raiz do repositório, um só | vale para os três pacotes; nenhum pacote tem o seu |
| `.gitleaks.toml` | raiz, só se o projeto usa `gitleaks` (`tooling.md` §7) | allowlist com o motivo de cada entrada |
| `.prettierignore` | um por pacote (`backend/`, `frontend/`, `shared/`) | só gerados e saída de build: o `.gitignore` da raiz não alcança o pacote onde o Prettier roda. No frontend entram `project.inlang/.lix`, `project.inlang/.meta.json` e `project.inlang/README.md`, que o compilador do Paraglide e o `inlang check` regravam a cada rodada, e o `format:check` reprova. No backend entram `database/schema.ts` (reescrito pelo `migration:run`) e `openapi.json` (o `openapi:check` compara byte a byte), e todo markdown de conteúdo que o projeto importa (aula, post): o Prettier reescreve texto e código inline dentro dele, e quem cobra a forma é o check do conteúdo (`DECISIONS.md` #308; https://prettier.io/docs/ignore, aberta, sem entrada em `_doc-lib`) |
| `tsconfig.depcruise.json` | raiz do backend, só quando o alias do app não resolve pelo `tsConfig` | estende `tsconfig.json` e repete o alias em `paths`; o `tsConfig` do dependency-cruiser só lê `compilerOptions` (_doc-lib/dependency-cruiser.md#doc/options-reference.md). Com o alias no campo `imports` do `package.json` (Fastify), o `tsConfig` apontando para o `tsconfig.json` e as `conditionNames` do `enhancedResolveOptions` já resolvem: o arquivo não existe, para o alias não ficar em dois lugares (`DECISIONS.md` #263) |
| `scripts/depcruise.config.ts` | `backend/scripts/` | `depcruise app --config scripts/depcruise.config.ts` (_doc-lib/dependency-cruiser.md#doc/cli.md) |
| `backend/infra/<serviço>/` | Dockerfile e script do serviço de teste local; CORS e política de provedor em `infra/<provedor>-<tema>.json` | nunca produção (`tooling.md` §8.3) |
| `backend/.adonisjs/` | versionado, menos `server/routes.json` | a doc manda commitar (_doc-lib/adonisjs.md#folder-structure). O `routes.json` fica no `.gitignore`: o `AppProvider` de `@adonisjs/core` 7.6.0 o grava a cada boot fora de produção só para entregar as rotas ao dev server do assembler, que o lê e apaga; o boot de `node ace test` ou de um comando o deixa para trás. A doc não o cita, e o comentário do código diz que ele não é contrato (`DECISIONS.md` #388) |
| `backend/tmp/` | ignorada, sem `.gitkeep` | a doc manda ignorar (§3.2) |
| `app/core/<tema>.<unit\|e2e>.spec.ts` | `app/core/` | spec de configuração ou de recurso sem arquivo-casa; nome pelo tema |
| spec ao lado do código | junto do coberto | em pasta de papel (`domain/<e>/`, `services/<n>/`, `repositories/<e>/`) o spec leva o nome da pasta (`storage.unit.spec.ts`, nunca `storage.service.unit.spec.ts`); em pasta plana, o nome do arquivo coberto; assunto vira `group` dentro do spec, não arquivo novo (`DECISIONS.md` #342) |
| `scripts/openapi/errors.ts` | `backend/scripts/openapi/` | componentes de erro compartilhados do gerador estático (`openapi.md` #erros-do-use-case). Quando o kernel registra os componentes em runtime (`addSchema` do Fastify), eles moram em `app/core/openapi/`: `app/` não importa de `scripts/` (`DECISIONS.md` #264) |
| `shared/src/merge.ts` | `shared/src/` | o utilitário `Merge` (`typescript.md` §8), exportado pelo `index.ts` |
| `shared/src/plain-object.ts` | `shared/src/` | `PlainObject.is`/`field`/`omit`: a guarda de objeto e a cópia sem chaves que backend, frontend e scripts do kit usam; sai pelo `validator.ts`, que a usa (`DECISIONS.md` #959) |
| `shared/src/validators/client/<nome>.validator.ts` | `shared/src/validators/client/` | schema de dado que nasce e fica no navegador (`localStorage`, retomada de upload), sem recurso par no backend; vale o resto de §9 |
| `shared/src/<tema>-fixtures.ts` | `shared/src/`, fora do `tsconfig.build.json` | helper de teste usado por 2+ specs; mesmo molde de `tests/<tema>-fixtures.ts` do backend |
| `frontend/project.inlang/paraglide.config.ts` | `project.inlang/` | opções do compilador, lidas pelo plugin do Vite e pela CLI: uma config só para as duas não divergirem (_doc-lib/paraglide.md#/vite, https://paraglidejs.com/vite, aberta em 2026-10-31) |
| `frontend/e2e/support/<tema>.md` | `e2e/support/` | dado que a suíte do e2e lê (roteiro de fluxos com ids, inventário de cobertura que uma trava confere): fica ao lado da suíte; `docs/TEST-PLAN.md` aponta para ele e não copia, porque `docs/` é conjunto fechado (`documentation.md` §1) (`DECISIONS.md` #261) |
| `frontend/e2e/baseline/` | `e2e/baseline/` | linha de base de migração (config próprio, contrato gravado, specs `<fluxo>.spec.ts` e as variáveis dela em `e2e/baseline/.env.baseline.example`, fora do catálogo do `.env.e2e.example`) que compara o site novo com o antigo; só enquanto a migração durar, sai no último PR dela, quando o kit e o `pages.spec` passam; os projetos do `playwright.config.ts` do kit a ignoram |
| `frontend/src/vite-env.d.ts` | `src/` | tipa as `VITE_*` de `import.meta.env`; sem ele `env.ts` lê `any` |
| `frontend/src/integrations/theme/` | `integrations/theme/get-theme.ts` | cookie de tema lido no servidor (`frontend.md` §6) |
| `frontend/src/integrations/tanstack-query/devtools.tsx` | ao lado do cliente HTTP | as devtools, carregadas só em desenvolvimento |

## 4. Árvore do frontend

```
frontend/
├── package.json  tsconfig.json  eslint.config.js  prettier.config.js  .prettierignore
├── vite.config.ts  vite.project.ts  vitest.config.ts  vitest.setup.ts  components.json  Dockerfile-production
├── .env.example  .env.production  .env.e2e.example   # .env.production versionado, só VITE_* de produção (tooling.md §8.2)
├── public/                          # só nome estável: favicon, manifest (frontend.md §9.6)
├── project.inlang/{settings.json, paraglide.config.ts}   # i18n.md, §3.4
├── messages/{pt-BR,es,en}.json      # chaves kit_* fundidas pelo sync (DECISIONS #343)
├── scripts/{check-chunk-cycles.mjs, check-chunk-cycles.test.ts}   # kit
├── scripts/{check-i18n-compile.mjs, check-i18n-compile.test.ts}   # kit: exit 1 se o plugin do inlang não carregou (frontend.md §9.11)
├── scripts/{check-ui-patches.mjs, check-ui-patches.test.ts, ui-patches.json}   # kit: cobrança dos patches // casa: de ui/ (frontend.md §6)
├── scripts/{check-ui-components.mjs, check-ui-components.test.ts, ui-components.json}   # kit: o registry inteiro em ui/ (frontend.md §6, #806)
├── scripts/eslint-raw-interactive.test.ts   # kit: onde a proibição do elemento cru vale e o que acusa (frontend.md §6.5, #806)
├── scripts/ui-accessible-name.test.ts   # kit: nome acessível de radio, checkbox e switch no HTML do servidor (frontend.md §6, #800)
├── e2e/                             # árvore abaixo
└── src/
    ├── router.tsx            # getRouter(); getContext() por chamada; declare module Register { router }
    ├── start.ts              # createStart: requestMiddleware [csrf, requestScope] (frontend.md §3.1, DECISIONS #336)
    ├── server.ts             # paraglideMiddleware + cabeçalhos de segurança + X-Robots-Tag fora de produção (i18n.md §2)
    ├── env.ts                # VITE_* uma vez, Zod, throw sem VITE_API_URL, sem default de rede (DECISIONS #335)
    ├── vite-env.d.ts  styles.css
    ├── routeTree.gen.ts      # gerado, commitado
    ├── paraglide/            # gerado, não versionado
    ├── assets/brand/{mark,horizontal}.svg   # imagem e fonte importadas (frontend.md §9.6)
    ├── test/<nome>.setup.ts  # setupFiles do Vitest: stub que precisa existir antes de todo teste
    ├── extensions/           # opcional: tela de extensão (§3.1)
    ├── routes/
    │   ├── __root.tsx  health-check.ts  sitemap[.]xml.ts  robots[.]txt.ts   # frontend.md §9.7
    │   ├── _public/{layout.tsx, $.tsx, index.tsx, index.lazy.tsx, -components/, <área>/…}
    │   ├── _authentication/{layout.tsx, sign-in/, sign-up/, forgot-password/, reset-password/}{index,index.lazy}.tsx   # [painel] layout e sign-in são do kit; as outras telas são do projeto, montadas em AuthShell; -auth-aside.tsx é ponto de extensão (#906)
    │   ├── _setup/{layout.tsx, <etapa>/…}  # opcional: instalação (lowcodejs) (DECISIONS #356)
    │   └── _private/
    │       ├── layout.tsx  -use-session-expiry-redirect.ts  profile/{index,index.lazy}.tsx   # [painel] portão único: sessão (esqueleto do projeto, monta PanelShell); perfil e hook do kit
    │       └── <área>/
    │           ├── layout.tsx              # guard da área: SessionGuard.requireArea({ context }, AREAS.<área>)
    │           └── <recurso>/
    │               ├── layout.tsx          # opcional: só quando não há área e o papel muda por recurso (DECISIONS #356)
    │               ├── index.tsx  index.lazy.tsx  -search.ts   # -search.ts: validateSearch e to<Recurso>Params (nunca inline)
    │               ├── new.tsx  new.lazy.tsx                   # new.tsx só com loader (frontend.md §1.2)
    │               ├── $id/{index.tsx, index.lazy.tsx, edit.tsx, edit.lazy.tsx}
    │               ├── -use-<nome>.ts  -<tema>.ts (+ -<tema>.test.ts)   # de uma rota só (frontend.md §1.1)
    │               └── -components/{table,columns,filters,row-actions,bulk-actions,detail,form-fields,form-create,form-edit}.tsx
    ├── components/
    │   ├── ui/<shadcn>.tsx                 # registry inteiro, Base UI; só variante cva e rótulo, marcados // casa:
    │   └── common/
    │       ├── <peça-do-kit>/{<peça>.tsx, <peça>-<parte>.tsx, <peça>-context.ts, use-<peça>-<parte>.ts, <peça>.test.tsx}   # kit, sem index.ts
    │       │   # [painel] panel-shell/ consumer-shell/ account-menu/ auth-shell/ sign-in-form/ account-profile-form/ tenant-switcher/ plain-form/
    │       │   # [site] site-shell/ (+ lib/site-menu.ts, lib/site.ts)   # a casca de routes/_public/ (frontend.md §1.1, #1216)
    │       ├── <recurso>/{form-fields.tsx, combobox.tsx, …}     # peça de domínio que serve 2+ rotas
    │       └── <peça-de-domínio>/…
    ├── hooks/
    │   ├── use-mutation-form.ts  use-resource-form.ts  use-read-paginated-infinite.ts  use-multipart-upload.ts   # kit
    │   ├── use-async-combobox-source.ts  use-selected-options.ts  use-items-by-id.ts  use-is-below.ts   # kit: AsyncCombobox (frontend.md §2.1)
    │   ├── use-upload-queue.ts  use-file-drop.ts  use-is-overflowing.ts  use-shortcut-modifier.ts   # kit: MultiFileUpload, TruncatedText, GlobalSearch (frontend.md §8)
    │   ├── use-home-account.ts   # [painel] kit: a conta com os vínculos que decidem a casa (frontend.md §3.4, #855)
    │   ├── use-permission.ts   # [painel] kit: `usePermission(PERMISSION.X)` sobre `capabilities` do perfil (frontend.md §3.4, #1201)
    │   │   # [groups] kit, fora de hooks/: `routes/_private/administration/groups/` (a tela de grupos), `components/common/{permission-checklist,user-groups-form}/`,
    │   │   # `integrations/tanstack-query/{queries,mutations}/permission-groups.ts`, `lib/permission-labels.ts` e o ponto de extensão `lib/permission-labels.project.ts` (frontend.md §3.4, #1226 a #1228)
    │   ├── use-filter-draft.ts   # kit: rascunho do painel de filtro do ListShell (frontend.md §2.1)
    │   ├── use-search-draft.ts   # kit: rascunho da busca, do TableSearchInput e do ListPageSearch (#1255)
    │   ├── use-geolocation.ts  use-locate-city.ts   # kit: posição só no clique, e a cidade mais próxima (frontend.md §3.5)
    │   ├── use-required-context.ts   # kit: o `use` + `throw` de todo contexto de compound (frontend.md §6.1, #905)
    │   ├── use-<recurso>-permission.ts  use-<nome>.ts (+ .test.ts)
    │   ├── use-channel.ts                  # opcional: SSE (DECISIONS #351)
    │   └── tanstack-query/_query-keys.ts
    ├── integrations/
    │   ├── tanstack-query/{http.ts, http.server.ts, query-context.ts, query-key-factory.ts, invalidate.ts, devtools.tsx,
    │   │                   queries/<módulo>.ts, mutations/<módulo>.ts} (+ .test.ts)   # [painel] queries/account.ts, mutations/account.ts
    │   ├── react-hook-form/{app-field.tsx, app-field-context.ts, app-field.test.tsx}   # kit
    │   ├── tenant/tenant-context.tsx       # kit: TenantProvider, useCity, useTenant (frontend.md §3.5)
    │   └── theme/get-theme.ts
    └── lib/
        ├── cn.ts clock-format.ts labels.ts i18n.ts form-errors.ts form-a11y.ts list-search.ts filter-draft.ts grid-navigation.ts fit-columns.ts scroll-frame.ts redirect-search.ts page-head.ts pressed-pointer.ts
        ├── sitemap.ts load-or-not-found.ts local-store.ts bulk.ts chunking.ts multipart-upload.ts upload-transport.ts upload-resume.ts dropped-files.ts accept-files.ts csv-export.ts storage-download.ts
        ├── server-env.ts security-headers.ts mask.ts city-path.ts city-guard.ts city-cookie.ts geolocation.ts nearest-city.ts
        ├── city-entry.ts                   # [city] kit: a entrada em `/` sem escolher cidade (frontend.md §3.5)
        ├── vitrine-search.ts legacy-city-redirect.ts   # [vitrine] kit (frontend.md §3.5)
        ├── area-capability.ts session-guard.ts home-binding.ts breadcrumbs.ts panel-menu.ts account-name.ts static-data.d.ts   # [painel] kit
        ├── areas.ts panel.ts home-bindings.ts   # [painel] do projeto: AREAS e homeOf; PANEL_MENU; HOME_BINDINGS (vínculos que decidem a casa, #855) (nenhum arquivo `menu` em _private/-components)
        ├── messages.test.ts                # meta-teste das mensagens
        └── <tema>.ts (+ <tema>.test.ts)    # cada um com teste ao lado
```

```
frontend/e2e/
├── playwright.config.ts            # projeto setup (+ teardown cleanup); mobile, tablet, desktop; sem globalSetup
├── auth.setup.ts  cleanup.teardown.ts
├── pages.spec.ts  responsive.spec.ts  touch-targets.spec.ts  a11y.spec.ts  locale.spec.ts
├── support.spec.ts                 # a rede de erros e os helpers do kit provados no navegador
├── session.spec.ts  panel-shell.spec.ts  panel-pages.spec.ts   # bloco `painel`
├── <fluxo>.spec.ts
└── support/{test.ts, env.ts, client-address.ts, sign-in-retry.ts, session.ts, <tema>.ts, <tema>.md}
```

O `.env.e2e.example` lista as variáveis da suíte sem valor (DECISIONS #350). E2E do backend é a suíte
`functional` (§8), não uma pasta.

Fora da árvore e portanto desvio: `lib/{utils,entity,interfaces,model,constant,validator,validator-messages,
query-retry,query-client,api,handle-api-error,async-handler}.ts`, `stores/`, `locales/`, `src/validators/`,
`register.d.ts`, `router-register.d.ts`, `query-register.d.ts`, `integrations/tanstack-router.d.ts`,
`integrations/response.ts`, `hooks/tanstack-query/_mutation-props.ts`, `routes/**/-components/use-*.ts`,
`components/common/*/index.ts`, `components/common/<arquivo>.tsx` solto (inclusive `uploading-context`, que é
`components/common/uploading-context/`, DECISIONS #344), `components/common/CLAUDE.md` e `lib/dialog-handle.ts`
(vira `confirm-dialog/confirm-dialog-handle.ts`).

Hook de uma peça do kit mora na pasta da peça (`use-<peça>-<parte>.ts`), não em `hooks/` (DECISIONS #343).
O campo com máscara é `components/common/field/field-mask.tsx`, sob `AppField`; `lib/mask.ts` guarda os
aliases (DECISIONS #325).

Validators (Zod), enums, value objects e tipos de resposta **não** existem no frontend: vêm de
`@<projeto>/shared` (§9), também em projeto Adonis. A regra completa de cada pasta está em `frontend.md`.
Projeto só frontend também tem `shared/` mínimo: o que o kit importa e os schemas da API consumida
(`DECISIONS.md` #361).

## 5. Adaptadores por tecnologia

O que muda por framework, e só isto:

| Ponto | AdonisJS | Fastify + fastify-decorators |
|---|---|---|
| Registro de rota | `start/routes.ts` ou módulo de rotas importado por ele (§3.2), apontando para o controller da ação | decorator no controller (`@Controller`, `@POST`), bootstrap por diretório `app/features` |
| DI | `@inject()` + container; contrato ligado em provider | `@Service()` + registry de contratos |
| Model | Lucid (`models/<entidade>.ts` estende o schema gerado) | driver `mongodb` tipado |
| Repository | `<entidade>.lucid.repository.ts` | `<entidade>.mongo.repository.ts` |
| Transação | `db.transaction()` dentro da implementação (`domain.md`) | sessão do driver `mongodb` dentro da implementação |
| Policy | `BasePolicy` + `ctx.bouncer` | classe injetável *(opinião da casa)* |
| Teste | Japa: suítes `unit` e `functional` (§8) | Vitest: configs `unit` e `e2e` (§8) |
| Env | `Env.create` em `start/env.ts` | leitor síncrono em `start/env.ts` |
| i18n | `@adonisjs/i18n` | service injetado (`i18n.md`) |
| Erro → HTTP | `exceptions/handler.ts` | `setErrorHandler` em `exceptions/handler.ts` |
| Health check | `router.get('/health-check', …)` → `#features/health-check.controller` | `@GET('/health-check')` em `features/health-check.controller.ts` |

Tecnologia nova entra na casa adicionando **uma coluna** nesta tabela, não uma árvore nova.

## 6. Como verificar

- `pattern:check` cobra a árvore inteira (raiz, `shared/`, backend, frontend): pasta ou sufixo fora
  deste documento, ação fora de pasta, feature importando outra feature, classe/código/tag que
  não derivam do caminho, import de `zod` nos validators fora de `shared/src/validator.ts`, import de `@vinejs/vine` fora de `core/validator.ts` e `app/validators/` do Adonis, validator do Adonis sem par no `shared/`.
- A **direção das camadas** (§2) é cobrada por regra de import: `features/` não importa `models/`
  nem implementação concreta de repository/service; `domain/` não importa nada além de `core/` e
  `shared/`; `models/` só é importado por `repositories/`. *(opinião da casa; ferramenta:
  `pattern:check` ou dependency-cruiser)*
- Exceção da regra fica em `scripts/pattern-check.config.ts`, cada uma com `reason`; exceção sem
  uso reprova o check.
- Projeto atual que diverge migra; o roteiro está em `MIGRATIONS.md`.

## 7. Health check — obrigatório e independente em `/health-check` *(opinião da casa)*

**Obrigatório nos dois apps.** Todo backend e todo frontend da casa expõem **cada um o seu**
`GET /health-check`, com esse nome exato. Não há alias: `/health`, `/healthz`, `/status`, `/ping`
ou `/` como sonda são desvio, e a rota antiga sai no mesmo commit que troca o probe. Nenhum consulta
o outro para responder: o do frontend não chama a API, o do backend não chama o frontend.
**Por quê**: os dois sobem e caem sozinhos; probe que depende do vizinho reinicia um app saudável
porque o outro caiu. Probe em `/` do frontend mede "o SSR e a API responderam a tempo" e tira do ar
um frontend vivo quando a API está lenta.

Quem aponta para a rota, sempre o mesmo path:

- `HEALTHCHECK` do `Dockerfile-production` e `healthcheck:` do compose de produção (`tooling.md` §8);
- healthcheck do painel da plataforma (Coolify): o `HEALTHCHECK` da imagem é o que vale, e o do
  painel só entra quando a imagem não tem um (_doc-lib/coolify.md#applications/configuration/health-checks,
  `DECISIONS.md` #328). O campo do painel fica vazio, e isso se anota em `docs/ARCHITECTURE.md`
  (seção de produção) do projeto;
- conferência do agente depois do deploy, `curl -fsS <endereço>/health-check` (`tooling.md` §8.3).

Cobrança: o `pattern:check` reprova backend sem `router.get('/health-check', …)` (Adonis) ou
`@GET('/health-check')` (Fastify), frontend sem `src/routes/health-check.ts`, e qualquer rota,
`HEALTHCHECK` ou `healthcheck:` de compose com outro path de sonda. O `.e2e.spec.ts` do controller
confere `200`, `Cache-Control: no-store` e o corpo.

- Resposta: `200`, `Cache-Control: no-store`, corpo mínimo `{ "status": "ok" }`. Sem auth, sem
  detalhe de infraestrutura (versão, banco, memória).
- **O frontend também responde o commit do build**: `/revision.txt` (ou campo no health), lido de
  `GIT_COMMIT` no build, como o `GET /version` da API. A conferência de produção lê o **corpo** e compara
  com o SHA do merge; status `200` sozinho não prova a troca do container (`tooling.md` §8.3). No kit é a
  rota de servidor `frontend/src/routes/revision[.]txt.ts`, com o corpo em `lib/revision.ts`: uma linha com o
  commit, `text/plain` e `no-store`; sem `GIT_COMMIT` responde 404, nunca 200 com marcador
  (`DECISIONS.md` #1146).
- É **liveness**. Checagem detalhada (no Adonis, `HealthChecks` com `DbCheck`/`MemoryHeapCheck`) é
  opcional e, quando existe, vai para outra rota **protegida** — a resposta expõe infraestrutura
  interna. _doc-lib/adonisjs.md#guides/digging-deeper/health-checks.
- Backend: controller solto em `app/features/health-check.controller.ts` (sem módulo, infra pura);
  registro por framework na tabela do §5.
- Frontend (TanStack Start): `src/routes/health-check.ts` com `server.handlers.GET` devolvendo
  `Response` crua, sem componente nem hidratação. _doc-lib/tanstack-start.md#guide/server-routes.

```ts
// frontend: src/routes/health-check.ts
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/health-check')({
  server: {
    handlers: {
      GET: () =>
        Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } }),
    },
  },
})
```

O path diverge do `/health` dos exemplos da doc (Adonis, Nitro) de propósito: um nome só em todo
projeto, igual nos dois lados (`DECISIONS.md` #102).

## 8. Testes por camada — unitário e E2E *(opinião da casa)*

Toda camada tem teste, escrito antes do código (TDD: `domain.md` §6). **Unitário** roda sem
banco, sem HTTP e sem container de serviço; **E2E** sobe a aplicação de verdade e fala com banco
e serviços reais em container. Um não substitui o outro: o unitário pega a regra (ramo, limite,
cálculo) rápido; o E2E pega a costura (rota, middleware, policy, banco, serialização). Na sessão que
executa um plano, o unitário acompanha cada fase e o E2E roda só na fase final (`tooling.md` §10.1).

| Perfil | Unitário | E2E | Base |
|---|---|---|---|
| Backend AdonisJS | **Japa**, suíte `unit`: `<x>.unit.spec.ts` | **Japa**, suíte `functional`: `<x>.e2e.spec.ts` com `@japa/api-client` | _doc-lib/adonisjs.md#guides/testing/introduction, #guides/testing/api-tests |
| Backend Fastify | **Vitest**, config `unit`: `<x>.unit.spec.ts` | **Vitest**, config `e2e`: `<x>.e2e.spec.ts` | _doc-lib/vitest.md#guide |
| `shared/` | **Vitest**: `<x>.test.ts` ao lado | — | _doc-lib/vitest.md#guide |
| Frontend | **Vitest**: `<x>.test.ts(x)` ao lado | **Playwright**: `e2e/<fluxo>.spec.ts`, contra o backend real em container | _doc-lib/vitest.md#guide; _doc-lib/playwright.md#docs/intro |

O sufixo separa o runner: a suíte E2E nunca pega `*.unit.spec.ts`, e a unitária nunca sobe banco.

**No Adonis, o glob de cada suíte é o sufixo, e a suíte se escolhe pela posição** (`DECISIONS.md`
#303, #330; esta é a fonte única dos globs). Em `adonisrc.ts`, a `unit` lista
`{app,database,scripts,tests,commands}/**/*.unit.spec.ts`; a `functional`, `{app,scripts,tests,commands}/**/*.e2e.spec.ts`
(`database/` fica fora: o Lucid carrega todo script de `database/seeders/` como seeder, #380). Nunca `*.spec.ts` solto, nunca `tests/functional/`. Glob largo como
`app/**/*.spec.ts` também casa `*.unit.spec.ts`, e o unitário roda duas vezes, a segunda dentro da
suíte que sobe o servidor. O `test:unit` do backend é `node ace test unit`, com o nome da suíte
como argumento (_doc-lib/adonisjs.md#guides/testing/introduction,
https://docs.adonisjs.com/guides/testing/introduction, "Running tests", aberta; o mesmo filtro em
_doc-lib/japa.md#docs/filtering-tests, https://japa.dev/docs/filtering-tests, "Using suites",
aberta). `node ace test --suites unit` não é a forma da doc e não filtra nada: roda a suíte
inteira e sai verde (no academy, 765 testes contra o Postgres no lugar dos 31 unitários).

**O `<x>.e2e.spec.ts` do backend é teste de integração de API**: banco real, rota chamada por
`supertest`/`inject`/`@japa/api-client`, sem navegador. É a rede principal de "nada quebrou" e cobre
toda rota. E2E de navegador é só o Playwright do frontend, e só nas jornadas críticas. Como a suíte
fica rápida e quem roda a suíte inteira: `tooling.md` §10.6 (`DECISIONS.md` #253).

**Banco sobe uma vez, cada processo no seu.** O Japa roda os testes em série num processo, com a
aplicação de pé uma vez só; suíte em paralelo (`concurrently`) junta a `unit`, que não abre banco, a
uma `functional` (_doc-lib/japa.md#docs/test-suites). No Vitest, o banco e a migration sobem no
`globalSetup`, uma vez (_doc-lib/vitest.md#config/globalsetup), e cada worker recebe um banco próprio
clonado da base semeada; nunca banco criado nem kernel subido por arquivo. `--shard` divide a suíte
em processos, cada um com o próprio banco (_doc-lib/japa.md#docs/filtering-tests,
_doc-lib/vitest.md#improving-performance).

**O que cada camada leva:**

| Camada | Unitário | E2E |
|---|---|---|
| entidade e value object | toda transição e invariante, sem dublê nenhum | — |
| use-case | cada ramo do `Either`, com memory repository e fakes dos services | a ação pela rota: sucesso, 401, 403, 404, 409, 422 (`backend.md` §7) |
| repository | — | **teste de contrato**: a mesma suíte roda na implementação real e na de memória |
| controller | — (controller é fino) | coberto pelo E2E da ação |
| validator (`shared/`; no Adonis também o VineJS do backend, e o spec de paridade) | regra, mensagem nos três idiomas, teto de tamanho | 422 com o campo, no E2E da ação |
| policy | matriz papel × ação | 403/404 no E2E da ação |
| service de I/O | implementação contra dublê do cliente externo | contra o serviço real em container (MinIO, Redis, SMTP de teste) |
| model, migration | — | contra o banco real, via teste do repository |
| middleware | lógica pura, se houver | `<nome>.middleware.e2e.spec.ts` (cookie, CORS, papéis, idioma) |
| `_shared`, `core/`, `lib/` puros | sempre | — |
| script de guard-rail (`pattern:check`, `authz:check`) | `scripts/<nome>.unit.spec.ts` | — |
| frontend hook e componente de `common/` | comportamento, com Testing Library | — |
| frontend rota e fluxo de `USER-FLOWS.md` | — | um spec por fluxo crítico (`documentation.md`) |

"—" quer dizer que a outra coluna já cobre aquela camada, não que ela fica sem teste.

## 9. Raiz do repositório e `shared/`

Um repositório por produto, monorepo com **pnpm workspace** (`DECISIONS.md` #110).

```
<projeto>/
├── AGENTS.md  CLAUDE.md             # documentation.md §3
├── README.md                        # opcional, pt-BR
├── package.json                     # scripts de topo (`check`, `doclib:check`) + devDeps de repositório (commitlint, husky)
├── pnpm-workspace.yaml              # packages: backend, frontend, shared
├── pnpm-lock.yaml                   # um lockfile, na raiz
├── .commitlintrc.json  .gitignore  .editorconfig  .gitleaks.toml   # §3.4
├── .husky/{pre-commit,commit-msg}   # um hook para o repositório inteiro (tooling.md)
├── scripts/doclib-check.mjs         # kit: decisões da _doc-lib cobráveis por texto (tooling.md §11)
├── .github/dependabot.yml          # tooling.md §9; sem workflows/: nada roda no Actions (tooling.md §8.1)
├── docs/{PRD,ARCHITECTURE,RULES,DESIGN,USER-FLOWS,TASKS,MEMORY,ENV,CHANGELOG,DECISIONS,SECURITY,TEST-PLAN}.md
├── .specs/features/<feature>/       # tlc-spec-driven, durante a feature
├── _standards/  _doc-lib/  _doc-lib.md  SKILLS-MAP.md  .claude/skills/   # cópia da régua, não se edita
├── shared/                          # @<projeto>/shared
├── backend/                         # §3
└── frontend/                        # §4
```

```
shared/
├── package.json                     # "@<projeto>/shared", "private": true, exports e files em dist/ (tooling.md §1); dependência: zod (+ @tiptap/* do texto rico)
├── tsconfig.json  tsconfig.build.json  vitest.config.ts   # build: src/ → dist/ (.js + .d.ts), dist/ no .gitignore
└── src/
    ├── index.ts                     # o que o pacote exporta, e só isto
    ├── either.ts                    # Either<L, R>, left, right: usado por value objects, domínio e use-case
    ├── merge.ts                     # Merge<A, B> (typescript.md §8)
    ├── plain-object.ts              # PlainObject: guarda de objeto lido de `unknown` e `omit` tipado, para os dois lados e os scripts (DECISIONS #959)
    ├── <tema>-fixtures.ts           # helper de teste de 2+ specs; fora de dist/ (§3.4)
    ├── validator.ts                 # z configurado (z.config + locale) + regras compartilhadas + mensagens das regras (pt-BR/es/en)
    ├── validators/client/<nome>.validator.ts   # dado só do navegador, sem par no backend (§3.4)
    ├── validators/<módulo>/<recurso>.validator.ts   # um arquivo por recurso, schema Zod usado pelos dois lados (Adonis: só pelo frontend; o backend tem o par em app/validators/)
    ├── validators/<módulo>/_shared.<tema>.ts   # regra de domínio de 2+ recursos do mesmo módulo; só função pura em classe static (typescript.md §6)
    ├── validators/_shared.<tema>.ts   # a mesma regra entre módulos diferentes: sobe para a raiz de validators/, nunca importa `_shared` de outro módulo
    ├── enums/<nome>.ts              # POST_STATUS / PostStatus / POST_STATUSES
    ├── enums/permission.ts  enums/permission.project.ts   # catálogo de permissões: KIT_PERMISSION + PERMISSION/PERMISSIONS + PermissionCatalog (kit); PROJECT_PERMISSION e PROJECT_PERMISSION_AREAS (ponto de extensão) (backend.md §4.14, DECISIONS #1050)
    ├── enums/storage-mimetype.ts  enums/storage-signature.ts  enums/storage-mimetype.project.ts   # allowlist do upload: KIT_STORAGE_TYPES (extensão + assinatura), STORAGE_MIMETYPES e StorageTypeCatalog (kit); Signature e STORAGE_SIGNATURE_FAMILY; PROJECT_STORAGE_TYPES (ponto de extensão, vazio) (backend.md §5.4, DECISIONS #1106)
    ├── value-objects/<nome>.ts      # Cpf, Cnpj, Email, Phone, Money: create() devolve Either; formatação pura; CsvCell, a célula CSV dos dois lados, e CsvFile, o `Content-Disposition` dos dois kits (DECISIONS #961)
    ├── records/<contexto>.ts        # tipo de registro e constante que os dois lados leem (Table, Row, User); sem schema
    ├── rich-text-schema.ts          # [opc] com @tiptap/core (bloco opcional do sync): lista única de extensões do Tiptap + conversão HTML/Markdown → JSON (editor e migration)
    └── responses/<módulo>/<recurso>.response.ts     # schemas Zod de resposta + tipos (§10)
```

- **Onde mora cada mensagem** (`i18n.md` §3): mensagens de regra Zod ficam em
  `shared/src/validator.ts`, nos três idiomas, e valem igual nos dois lados (no Adonis, as do VineJS
  ficam no backend, em `resources/lang/{pt-BR,es,en}/validator.json`, e a regra própria do projeto em
  `resources/lang/{pt-BR,es,en}/validator/shared/messages.json`); mensagens de erro de
  negócio do backend (`HTTPException.message`) ficam em `resources/lang/{pt-BR,es,en}/` e saem pelo
  i18n do backend.
- **Entra em `shared/` só o que é puro e roda igual nos dois lados.** Entidade com comportamento,
  model, repository e service ficam no backend: dependem de banco ou de API externa e nunca vão
  para o navegador.
- Backend e frontend dependem de `"@<projeto>/shared": "workspace:*"`. Cada app continua com o
  próprio build e o próprio deploy; o Dockerfile de cada um constrói a partir da raiz para enxergar
  `shared/`.
- **`shared/` nunca se publica** (npm, registry ou imagem Docker própria): vai compilado dentro da
  imagem de cada app pelo `pnpm deploy` (`tooling.md` §1 e §8.2, `DECISIONS.md` #224).
- Fora da árvore (desvio): `.idea/`, `.vscode/`, `.claude/worktrees/` versionados; relatórios de
  rodada e pastas de resultado na raiz; docs soltos (`*-MAP.md`, `MIGRACAO-*.md`, `_doc-*.md`), que
  viram `docs/`; pacote de teste separado na raiz (`backend-test/`, `frontend-test/`).

## 10. Contrato de endpoint — request e response tipados uma vez *(opinião da casa)*

Toda rota do frontend e todo formulário falam com um endpoint do backend. O **contrato** desse
endpoint (o que entra e o que sai) é definido **uma vez**, em `shared/`, e os dois lados usam o
mesmo tipo. Tipo de request ou de response redigitado à mão, no front ou no back, é desvio.

| Parte | Onde | Forma |
|---|---|---|
| request (body, params, query) | `shared/src/validators/<módulo>/<recurso>.validator.ts` | schema Zod `<Módulo><Recurso><Ação>Validator` + `type <Módulo><Recurso><Ação>Payload = z.infer<typeof …>` (Adonis: o backend valida com o par VineJS de `app/validators/`, mesmo caminho e nome) |
| response | `shared/src/responses/<módulo>/<recurso>.response.ts` | schema Zod `<Módulo><Recurso><Ação>Response` + `type … = z.infer<typeof …>` |
| envelope de erro e paginação | `shared/src/responses/envelope.ts` | `ErrorEnvelope`, `Paginated<T>` |

```ts
// shared/src/responses/administrator/posts.response.ts
export const AdministratorPostShowResponse = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(POST_STATUSES),
  archivedAt: z.string().nullable(),
})
export type AdministratorPostShowResponse = z.infer<typeof AdministratorPostShowResponse>
```

- **Paridade Adonis (VineJS x Zod):** o validator do backend e o do `shared/` têm o mesmo caminho
  (`app/validators/…` espelha `shared/src/validators/…`) e o mesmo nome. Um spec de paridade
  (`validators:check`) reprova validator sem par, de caminho ou de nome, e campo, tipo ou teto que
  divergem entre os dois. No Fastify não há par: o schema é um só.
- **Backend:** o controller valida o request com o validator; o use-case devolve
  `Either<HTTPException, AdministratorPostShowResponse>`; o registro de resposta do OpenAPI aponta
  o mesmo schema (`openapi.md`). Quem monta a resposta a partir da entidade é um *presenter* do
  recurso (`<recurso>.presenter.ts` na pasta do recurso), um método por forma de resposta.
- **Frontend:** `queryOptions`/mutation tipam pelo mesmo tipo; o formulário usa o validator Zod do `shared/`
  (`frontend.md` §4). O corpo da resposta vira tipo num **único ponto**, em
  `integrations/tanstack-query/http.ts`, nunca `as` espalhado (`typescript.md` §2).
- **Dado dinâmico** (campos definidos pelo usuário, como as tabelas e as rows do lowcodejs): o tipo
  continua controlado, porque o esquema é montado em tempo de execução **a partir da definição dos
  campos, que é conhecida**. Não há desculpa para `any`, `Record<string, unknown>` solto ou
  `typeof` sobre o valor (`typescript.md` §2.1). A forma:

```ts
// shared/src/dynamic/field.ts — o vocabulário fechado de tipos de campo
export const FIELD_TYPE = { TEXT: 'TEXT', NUMBER: 'NUMBER', DATE: 'DATE', BOOLEAN: 'BOOLEAN', RELATION: 'RELATION' } as const
export type FieldType = (typeof FIELD_TYPE)[keyof typeof FIELD_TYPE]

// cada tipo de campo diz exatamente que valor aceita
export type FieldValueMap = {
  TEXT: string
  NUMBER: number
  DATE: string            // ISO 8601
  BOOLEAN: boolean
  RELATION: readonly string[]
}

export type FieldDefinition = { readonly slug: string; readonly type: FieldType; readonly required: boolean }

// valor de célula: união discriminada pelo tipo do campo (o switch sobre `type` é o tipo declarado)
export type FieldValue = { [T in FieldType]: { readonly type: T; readonly value: FieldValueMap[T] | null } }[FieldType]

// linha: slug do campo → valor tipado
export type Row = { readonly id: string; readonly values: Readonly<Record<string, FieldValue>> }
```

```ts
// shared/src/dynamic/row-schema.ts — um construtor de schema, o mesmo nos dois lados
export class RowSchemaBuilder {
  private static readonly RULES = {
    TEXT: () => z.string().trim(),
    NUMBER: () => z.number(),
    DATE: () => z.iso.datetime(),
    BOOLEAN: () => z.boolean(),
    RELATION: () => z.array(z.string()),
  } satisfies Record<FieldType, () => z.ZodType>

  static build(fields: readonly FieldDefinition[]) {
    // regra por tipo vem do lookup; obrigatoriedade vem da definição
    return z.object(Object.fromEntries(fields.map((field) => [field.slug, RowSchemaBuilder.rule(field)])))
  }

  private static rule(field: FieldDefinition) {
    const rule = RowSchemaBuilder.RULES[field.type]()
    if (field.required) return rule
    return rule.optional()
  }
}
```

  - A **definição da tabela** (`FieldDefinition[]`) é dado tipado como qualquer outro: vem do banco
    pelo repository, validada por schema próprio.
  - O **payload de criar/editar row** é validado pelo schema que `RowSchemaBuilder.build(fields)`
    monta para aquela tabela, no backend e no formulário do frontend. No projeto Adonis o backend monta o par em VineJS (`vine.object` a partir da mesma definição, em `app/validators/`) e o spec de paridade cobre os dois construtores. Depois da validação, o valor é
    `FieldValue`, e quem precisa do valor de um campo faz `switch` em `value.type`.
  - O **driver** (Mongo ou Postgres) converte `FieldValue` ↔ coluna/documento dentro do repository
    da row, num lookup por `FieldType`. Tipo de campo novo entra no `FIELD_TYPE`, no `FieldValueMap`,
    no `RULES` do builder e no lookup do driver; o `satisfies Record<FieldType, …>` faz o compilador
    apontar cada lugar que faltou.

## 11. Service as Software (serviço executado por software) *(opinião da casa, `DECISIONS.md` #854)*

Modelo das aplicações da casa: o cliente compra o **resultado** de um serviço executado por software
com IA, sob a marca do prestador, por assinatura; não compra a ferramenta para operar. É a evolução
do SaaS (Sequoia, "Services: The New Software", 2025). A regra vale para **todo projeto que tiver
serviço com IA**; nenhum projeto ganha IA à força. Projeto novo nasce com use-case chamável como
tool (§2, `domain.md` §7), mesmo sem agente ainda. Produto de referência: ERS 6.0 do Maiyu
Commerce, §20 a §29.

- **Core determinístico.** Regra de negócio, preço, estoque e dinheiro moram no domínio e nos
  use-cases. Modelo de IA não decide regra.
- **O agente nunca escreve no banco nem chama repository.** Age só por **use-case exposto como
  tool**, com schema de entrada e saída em Zod no `shared/` (§10), tenant, autorização (policy) e
  idempotência (`Idempotency-Key`, bloco `idempotency` do kit, `backend.md` §4.11). A tool é a
  mesma porta que o controller usa, sem atalho.
- **Autonomia por serviço e por ação:** manual, assistida, supervisionada, semiautônoma, autônoma.
  Ação sensível (dinheiro, dado pessoal, envio externo, compra) exige **aprovação humana**
  vinculada ao conteúdo exato da ação e com validade; mudou o conteúdo ou venceu, pede de novo.
  Nenhuma configuração elimina controle legal nem a autorização do servidor.
- **Toda execução é auditável** (bloco `audit`, `backend.md` §4.17): quem pediu, qual tool, entrada,
  resultado, id e versão do agente.
- **Desligamento por serviço**, sem derrubar a operação manual: PDV, painel e API seguem sem IA.
- **Entrada externa é dado não confiável.** Mensagem, documento ou resposta de terceiro nunca é
  instrução nem autorização; entra na tool como dado validado pelo schema.
- **Nenhuma credencial no contexto do modelo.** Segredo fica no backend, atrás da tool.
- **Resultado faturável exige evidência e chave única.** Tentativa não conta como sucesso; só o
  efeito confirmado, uma vez por chave, entra na cobrança.
- **Efeito assíncrono por outbox e workflow persistido**, com retries limitados e reconciliação ou
  compensação quando a ação é externa.
