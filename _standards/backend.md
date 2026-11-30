# Padrão de backend

A régua de todo backend da casa, qualquer que seja o framework. A árvore, as camadas e os nomes
estão em [`architecture.md`](architecture.md); a forma de entidade, repository, presenter e
transação está em [`domain.md`](domain.md); este arquivo diz **como** cada camada da borda
(controller, use-case, policy, middleware, service, model) se escreve e por quê. O que só vale
para um framework aparece como **nota de adaptador** *(Adonis)* ou *(Fastify)*; o perfil Fastify
completo está em [`backend-fastify.md`](backend-fastify.md).

Este repositório é o **upstream**: projetos recebem `_standards/`, `_doc-lib/` e as skills por
`node scripts/sync-to-project.mjs <dir>`, rodado à mão a partir daqui. Nada do projeto
busca nem consulta este repositório (§11).

---

## 0. A hierarquia de autoridade

Quando duas fontes discordam, esta é a ordem:

1. **`_doc-lib/`** e a página oficial que a entrada cita: o contrato. A entrada é índice; a
   decisão lê a página (`DECISIONS.md` #114).
2. **O tipo instalado** (`node_modules/<pkg>/**/*.d.ts`), quando a doc não cobre o ponto. É
   prova, não opinião.
3. **Este documento** (e `architecture.md`, `domain.md`).
4. **O código existente.**

Se o código contradiz a doc oficial, o código está errado, mesmo que esteja assim em todo
projeto. Quando nem a doc nem o tipo instalado cobrem o assunto, diga "não coberto" e decida com o
critério declarado aqui. Não invente prescrição de doc. Regra desta página que depende de página
oficial que não pôde ser aberta sai marcada *página oficial não conferida*.

---

## 1. Organização

### 1.1 `app/`

A árvore fechada (o que entra em `core/`, `domain/`, `repositories/`, `services/`, `policies/`,
`middleware/`, `exceptions/`, `features/`) é a de
[`architecture.md` §3](architecture.md#3-árvore-do-backend), com as camadas opcionais de §3.1 e as
pastas de framework de §3.2/§3.3. Este arquivo não a repete. Três pontos dela que mudam como se
escreve:

- **`Either` vem de `shared/`** (`shared/src/either.ts`, `DECISIONS.md` #117), não de `core/`.
- **`exceptions/` é fechado** em `http.exception.ts` e `handler.ts`. Tradução de fato de domínio
  ou de service para HTTP não abre arquivo ali: mora em
  `features/<módulo>/<recurso>/_shared.<entidade>-refusal.ts` (`domain.md` §2, C6).
- **`services/` é só I/O externo**, sempre com contrato (`<nome>.contract.ts`, `<nome>.service.ts`,
  `<nome>.fake.ts`; §5.3, `solid.md` §2, C20). Piso da casa: `storage` (inclui o upload
  multipart, §5.4); `mail` entra no piso com o primeiro e-mail do produto (`DECISIONS.md` #351). Persistência é repository (`domain.md` §5); função pura é entidade,
  value object ou `_shared` (§4.9). Atributo de cookie é configuração (§4.10); normalizar slug é o
  value object `Slug`.

*(Adonis)* `app/abilities/main.ts` sempre presente: `node ace add @adonisjs/bouncer` cria o
arquivo e registra o middleware que dá `ctx.bouncer` em todo controller. O guard de sessão por
cookie mora em `app/guards/cookie-access-tokens.guard.ts`. `app/jobs/` nasce com
`@adonisjs/queue`.

**A policy usa o mecanismo que a doc do framework documenta.** *(Adonis)* `@adonisjs/bouncer` é
dependência de baseline, não condicional, porque `app/policies/` é obrigatório e a doc oficial
resolve autorização por registro exatamente com esse pacote
(`_doc-lib/adonisjs.md#guides/auth/authorization`). Ver §4.6.

**Regra de criação:** diretório transversal nasce *vazio-mas-presente* quando o mecanismo é
transversal (`policies/`, `repositories/`, `domain/`); nasce *junto com a dependência* quando o
mecanismo é opcional (`jobs/`, config de e-mail, config de fila). O `pattern:check` cobra a
primeira lista e ignora a segunda.

### 1.2 Fatia vertical, uma pasta por ação

Uma operação HTTP é **uma pasta**: `app/features/<módulo>/<recurso>/<ação>/`, com
`<ação>.controller.ts`, `<ação>.use-case.ts`, `<ação>.unit.spec.ts` e `<ação>.e2e.spec.ts`. Ação é
pasta sempre, inclusive a trivial: é onde os testes dela moram e onde quem procura "arquivar post"
encontra tudo *(opinião da casa)*. Sempre três níveis, nenhum módulo sem recurso, nenhum
`.service.ts` dentro da ação (`architecture.md` §3).

O use-case fala com o **repository** (contrato) e com a **entidade** de domínio, nunca com o model
(`domain.md` §7). A pasta não define a rota: o prefixo vem do registro de rotas do framework
(`architecture.md` §5).

### 1.3 Dependência entre camadas

A tabela de quem importa quem está em `architecture.md` §2. Três consequências que se escrevem no
código desta camada:

- **Uma tabela, um escritor.** Só o repository da entidade dona grava na tabela dela. Feature que
  precisa mudar dado de outro agregado chama o repository (e a entidade) dele, nunca
  `db.from('posts').update(...)` nem `PostModel.query().update(...)` fora de
  `repositories/post/` *(opinião da casa)*. Escritor espalhado é invariante que ninguém garante.
- **Sem import circular**, em camada nenhuma: no Fastify, ciclo faz a injeção chegar `undefined`
  (`domain.md` §8).
- Uma feature não importa outra; o compartilhado sobe para `_shared.<tema>`, domínio ou service.

Cobrado por dependency-cruiser e `pattern:check` (`domain.md` §8).

---

## 2. Convenções de escrita

Valem para todo `.ts` do repositório, incluindo `database/`, `config/`, `tests/`. São a fonte das
regras de estilo que `typescript.md` cita sem repetir. As cinco primeiras são cobradas por ESLint
(`tooling.md` §4); as demais, por `pattern:check` ou revisão.

1. **Sem ternário** de atribuição ou controle de fluxo → `if` clássico. `??`, `?.` e o
   short-circuit `&&` com booleano continuam válidos.
2. **Sem `any`** → `unknown` mais narrowing na fronteira (`typescript.md` §2.1). Lib com tipo
   errado é cast de fronteira registrado (`typescript.md` §1), nunca `any`.
3. **Sem `as`** → `satisfies`, ou corrigir o tipo na origem. `as const` é permitido. Cast de
   fronteira real leva `eslint-disable-next-line` com justificativa em inglês (`typescript.md` §12).
4. **Sem `!` non-null** → guard no topo (`typescript.md` §1).
5. **Sempre `type`, nunca `interface`** *(opinião da casa)*, exceto em `declare module`, onde o
   TypeScript exige `interface` para o declaration merging (tipagem de eventos, `ctx.actor`,
   _doc-lib/typescript.md#docs/handbook/declaration-merging). A doc **permite** e **não recomenda**:
   o Handbook diz que, na maior parte dos casos, a escolha é de preferência, mas a heurística dele é
   a oposta ("use interface until you need to use features from type") e registra que `interface`
   com `extends` costuma ser mais rápida para o compilador que interseção
   (_doc-lib/typescript.md#docs/handbook/2/everyday-types, "Differences Between Type Aliases and
   Interfaces"). A casa fica com `type` para ter uma forma só, que também cobre união, tupla e tipo
   mapeado, e aceita o custo de compilação; tipo que fica lento se quebra em tipos nomeados
   (`typescript.md` §8).
6. **`Merge<A, B>` no lugar de `A & B`** para tipos objeto *(opinião da casa, `typescript.md` §8)*.
   Onde `&` continua certo (`Array<T>`, união discriminada): `typescript.md` §8.
7. **Lookup object** no lugar de cadeia de `if/else if` com 3+ casos que mapeia um discriminante
   para valor ou handler, `satisfies Record<União, V>` e sem `??` de fallback quando a chave é
   união fechada *(opinião da casa)*. Lógica booleana arbitrária continua `if`.
8. **`async/await`, nunca cadeia `.then/.catch/.finally`** *(opinião da casa)*. Combinadores
   seguem válidos com `await Promise.all([...])`.
9. **Logger do framework, nunca `console.*`** em `app/`, `commands/`, `start/` e `config/`
   (`_doc-lib/adonisjs.md#guides/digging-deeper/logger`; `_doc-lib/fastify.md#Reference/Logging`).
   `console` só em `scripts/`. Lint `no-console`.
10. **`export default class`** em controller, use-case, implementação de service, policy, middleware,
   model, comando, provider e seeder (o que o framework carrega pelo `default`); **export nomeado** em
   todo o resto: entidade, `*.errors.ts`, value object, contrato, fake, presenter, refusal, `_shared` e
   `core/` (`pattern:check` por sufixo; peça de kit prevista: lote U2).
11. **Tamanho é sinal de regra fora de casa**: `*.use-case.ts` acima de 300 linhas ou `*.controller.ts`
   acima de 100 reprova; a regra sobe para entidade, `_shared.<tema>.base.ts` ou repository (lint
   `max-lines` por glob; peça de kit prevista: lote U2, hoje o `max-lines` do kit é aviso de 1000 linhas,
   `tooling.md` §4.1).

### 2.1 DI sempre, `new Classe()` nunca

Injeção por construtor em todo código de produção **e em teste E2E**.

`new X()` onde `X` termina em `Service`, `UseCase`, `Policy`, `Controller`, `Repository` ou
`Seeder` é recusado por `eslint.config.js` **em todo arquivo**, sem isenção por diretório.
Isenção por diretório (`start/`, `config/`, `providers/`, `commands/`, middlewares, na tese de
que ali é o composition root) é exatamente por onde passa o defeito: um callback de evento faz
`new XService()` tendo o contexto em mãos para pedir ao container. O composition root de
verdade instancia classes que não casam com o seletor (`Guard`, `Provider`, `Bouncer`); o que
precisar de exceção entra na allowlist do `eslint.config.js`, por símbolo. As isenções são
nomeadas e fechadas:

| Isenção | Por quê |
|---|---|
| `new CookieAccessTokensGuard(context)` *(Adonis)* | factory que `config/auth.ts` exige; o guard recebe o `HttpContext` da requisição, não do container |
| `new Bouncer(() => ctx.actor, ...)` *(Adonis)* | API pública do `@adonisjs/bouncer`, só no middleware que o inicializa (§4.6) |
| `*.unit.spec.ts` (os dois perfis) | o unitário instancia o use-case com a implementação em memória do contrato (`<entidade>.memory.repository.ts`, `<nome>.fake.ts`); a implementação real só aparece no E2E (`DECISIONS.md` #116) |
| `database/{migrations,seeders,remodels}/**` *(Fastify)* | migration/seeder/remodel não sobe kernel nem container por desenho; o guard real é revisão, não lint |

**Teste E2E pede o objeto ao container (`app.container.make(X)` no Adonis), nunca
`new X()`.** Com `new`, o teste não quebra quando o construtor ganha uma dependência: passa
testando um objeto meio construído. No unitário o risco não existe: o construtor recebe tudo
explícito, e o compilador acusa a dependência que faltar.

- **Factory que dá `new` em colaborador e singleton fora do container** são proibidos; a regra, o
  porquê e a forma no lugar (lookup no composition root, `singleton` no provider) estão em
  `domain.md` §11.1 (Strategy com I/O) e §11.2.

---

## 3. Nomenclatura

Todo nome de arquivo é **kebab-case com sufixo de papel** (lista fechada em `architecture.md`
§3). Gerador de framework que produza outro formato (snake_case) é renomeado na hora, exceto
migration. Identificador, rota e comentário em inglês; texto que o usuário vê por chave i18n
(`typescript.md` §12, `i18n.md`).

**Rota em inglês, sem alias nem redirect** (`DECISIONS.md` #383), na API e no frontend: o caminho
é inglês (`/courses`, `/sign-in`, `/administrator/users`), e a rota renomeada morre no nome antigo, que
passa a responder 404. Não há segundo caminho para o mesmo recurso, nem 301/302/307 de caminho antigo
para novo, nem rota que só repassa. Quem consome o caminho antigo (link, painel do Coolify, cliente) muda
no mesmo PR ou antes do merge. O prefixo de idioma do frontend é *rewrite* do Paraglide (`i18n.md`),
não alias: `/es/courses` e `/pt-br/courses` são a mesma rota. A URL sem prefixo redirecionar para
`/pt-br` é a única exceção (#384).
Não são alias: a guarda de sessão e de papel (`/sign-in?redirect=`), o download que responde com a URL
assinada do bucket e o índice de um layout que leva à primeira aba (`/$company` para
`/$company/dashboard`), desde que o índice nunca tenha sido uma página própria.

**Tudo que nomeia a ação deriva do caminho** `features/<módulo>/<recurso>/<ação>/` (C1, C11),
e o `pattern:check` gera cada nome do caminho e compara:

| Coisa | Forma | Exemplo (`features/administrator/posts/archive/`) |
|---|---|---|
| classe de controller | `<Módulo><Recurso><Ação>Controller`, recurso no singular | `AdministratorPostArchiveController` |
| classe de use-case | `<Módulo><Recurso><Ação>UseCase` | `AdministratorPostArchiveUseCase` |
| export de validator (request) | `<Módulo><Recurso><Ação>Validator` + `type <…>Payload` | `AdministratorPostArchiveValidator` |
| schema de resposta | `<Módulo><Recurso><Ação>Response` (`architecture.md` §10) | `AdministratorPostShowResponse` |
| código de 500 | `<MÓDULO>_<RECURSO>_<AÇÃO>_ERROR`, sempre com o módulo | `ADMINISTRATOR_POST_ARCHIVE_ERROR` |
| tag de log do use-case | `[<módulo>/<recurso> > <ação>][error]`, recurso como a pasta; passo intermediário num colchete próprio | `[administrator/posts > archive][error]`, `[account/storages > create][abort][error]` |

O módulo vai **sempre**: "só quando o recurso existe em dois módulos" muda de resposta no dia em
que nasce o segundo módulo, e as tags e códigos sem prefixo colidem (administrator × storefront).

| Coisa | Forma |
|---|---|
| pasta de ação | `<ação>/`, verbo em kebab-case (`archive/`, `sign-in/`); ciclo de vida com o vocabulário de §4.8 |
| arquivos da ação | `<ação>.controller.ts`, `<ação>.use-case.ts`, `<ação>.unit.spec.ts`, `<ação>.e2e.spec.ts` |
| validator | Adonis: `app/validators/<módulo>/<recurso>.validator.ts` (VineJS) e o par Zod em `shared/src/validators/` com o mesmo caminho e nome (`architecture.md` §9, `DECISIONS.md` #241, #326); Fastify: só o Zod do `shared/` |
| resposta | `shared/src/responses/<módulo>/<recurso>.response.ts`, um arquivo por recurso (`architecture.md` §10) |
| entidade, fato, value object | `domain/<entidade>/<entidade>.entity.ts`, `<entidade>.errors.ts`; `<nome>.value-object.ts` (`domain.md` §1–§3) |
| repository | contrato `<Entidade>Repository` em `<entidade>.repository.ts`; `<Entidade>LucidRepository`/`MongoRepository`/`MemoryRepository` (`domain.md` §5) |
| presenter | `<Entidade>Presenter` em `features/<módulo>/<recurso>/<recurso>.presenter.ts`, um método por forma de resposta (`architecture.md` §10) |
| tradutor de recusa | `features/<módulo>/<recurso>/_shared.<entidade>-refusal.ts`, entidade no singular, classe `<Módulo><Entidade>Refusal extends RefusalBase` (`domain.md` §2); o `pattern:check` confere o nome contra `domain/` |
| service de I/O | `services/<nome>/<nome>.contract.ts` (`abstract class <Nome>Contract`), `<nome>.service.ts`, `<nome>.fake.ts` |
| arquivo de model | `models/<entidade>.ts` em kebab-case (`team-member.ts`, nunca `team_member.ts`) |
| middleware | `<nome>.middleware.ts` (`auth.middleware.ts`) |
| policy | `<entidade>.policy.ts`; base comum `session-scoped-policy.base.ts` (§4.6) |
| classe base de template method | `abstract class` com o algoritmo, subclasse preenche o passo, **um nível** de herança. Em `services/` e `policies/`, `<nome>.base.ts`; entre recursos de um módulo, `_shared.<tema>.base.ts` (`architecture.md` §3). Não é contrato: o contrato é fronteira de I/O trocável em teste, a base não se troca |
| comando de CLI | `commands/<recurso>-<verbo>.command.ts`, invocado como `<recurso>:<verbo>`; mutante aceita `--dry-run` (§4.12). _doc-lib/adonisjs.md#guides/ace/creating-commands |
| evento | `<recurso>:<particípio>` (`post:archived`), como a doc (`_doc-lib/adonisjs.md#guides/digging-deeper/emitter`) |
| seeder | `database/seeders/<nome>.seed.ts`: o sufixo é o contrato de descoberta do boot/`db:seed`. Seed manual (dado de demo, carga pontual) fica em `database/seeders/dev/` sem o sufixo, com o motivo no topo, e roda por script nomeado. O seeder do dono e o da demonstração (`demo.seed.ts`, lógica em `database/demo/`) ligam pela chave e não restringem ambiente (§6); só o conteúdo de exemplo de `dev/` declara `static environment = ['development']` (_doc-lib/lucid.md#seeders, `DECISIONS.md` #329) |
| factory | `database/factories/<entidade>.factory.ts`, uma por entidade viva, usada só por spec; espelha o model, sem regra de negócio, nasce com o papel menos privilegiado (§7). _doc-lib/lucid.md#model-factories |
| provider | um por contrato, `providers/<contrato>.provider.ts`, mais `repository.provider.ts` e `i18n.provider.ts`, com import estático (`DECISIONS.md` #340): `register()` liga contrato → implementação, `shutdown()` libera pool/conexão; `singleton` quando o cliente guarda conexão, `bind` quando é sem estado, comentário do porquê. _doc-lib/adonisjs.md#guides/concepts/service-providers |
| socket | por feature, no contrato do service do socket: `<FEATURE>_NAMESPACE` (constante) e `<feature>Room(scopeId)` (única função que monta o nome da sala): quem entra e quem emite montam a mesma string. _doc-lib/socket-io.md#namespaces, #rooms |
| migration | **exceção ao kebab**: o nome é o que o framework ordena e registra. Adonis: o gerado por `make:migration` (`<timestamp>_<verbo>_<entidade>.ts`), nunca renomeado (a tabela de controle guarda o nome, renomear reexecuta; _doc-lib/lucid.md#migrations). Script standalone (Fastify): `<sequencial>-migrate-<descrição>.ts` (§7) |
| código de erro de negócio | literal, em inglês maiúsculo, no `HTTPException` (`'POST_NOT_FOUND'`), nunca constante importada: o `openapi:generate` só lê literal (`openapi.md` #erros-do-use-case). Um código por conflito: a mesma recusa tem o mesmo código no pré-check e no `catch` da corrida (§4.4) |
| mensagem de erro | chave i18n, nunca literal (`i18n.md` §3); o `code` é o contrato e não se traduz |
| lógica pura compartilhada | `features/<módulo>/_shared.<tema>.ts`; entre módulos, `features/_shared.<tema>.ts` (§4.9) |
| alias de import do irmão | o nome da classe, sempre (`import AdministratorUserPaginateUseCase from './paginate.use-case.ts'`) |
| import que é só tipo | `import type` (`HttpContext` em controller, `Actor` em `Payload`) |
| alias de import | subpath imports do `package.json` (`#core/*`, `#domain/*`, …, `architecture.md` §3), nativo do Node; o pacote compartilhado entra como `@<projeto>/shared` |

---

## 4. Camadas

### 4.1 Controller

Não contém regra de negócio. Faz: validar, autorizar quando há regra por registro (§4.6), chamar
o use-case, escolher o status.

```ts
// app/features/administrator/posts/update/update.controller.ts  (Adonis)
@inject()
export default class AdministratorPostUpdateController {
  static docs = OpenApiDocs.defineDocs({ /* summary when the action is not derivable */ })

  constructor(private readonly useCase: AdministratorPostUpdateUseCase) {}

  async handle(context: HttpContext) {
    const { params, ...body } = await context.request.validateUsing(AdministratorPostUpdateValidator)
    const result = await this.useCase.execute({ ...body, postId: params.id, actor: context.actor })
    if (result.isLeft()) throw result.value
    return context.response.ok(result.value)
  }
}
```

- **Uma forma de ler a entrada.** Um `validateUsing(<Validator>)` por ação, com o parâmetro de rota no
  bloco `params: vine.object({ id: ... })` do próprio schema, que o `validateUsing` extrai sozinho
  (_doc-lib/adonisjs.md#guides/basics/validation, "Validating query strings, params, headers, and cookies",
  conferida em 2026-11-09). O gerador do Tuyau lê esse bloco como `params` da rota: com o
  `IdentifierValidator` passado por `{ data: context.params }` ele trata o `id` como query obrigatória e o
  cliente do frontend não compila (`DECISIONS.md` #375, que substitui a forma da #126). O campo do erro
  segue o caminho no schema: o 422 de um `:id` malformado aponta `params.id` em `errors`, nunca `id`. Nunca
  `request.input()`, `request.body()`, `request.all()` nem `V.validate(request.body())`.

**`HTTPException`** (`exceptions/http.exception.ts`): construtor `protected`; criação só pelas
fábricas estáticas por status, com argumentos posicionais `(message, code, errors?)`, sem default em
nenhum argumento (cobrado pelo `pattern:check`, regra `http-exception-default`; `DECISIONS.md` #352)
(`HTTPException.NotFound(t('posts.not_found'), 'POST_NOT_FOUND')`); chamada com um argumento só reprova.
A regra ainda não está no script e o kit ainda tem default de `code` nas fábricas (peça de kit prevista:
lote U, que tira o default e passa `AUTHENTICATION_REQUIRED` no `auth.middleware`); `handle()` próprio que
devolve o envelope de §4.5 (`_doc-lib/adonisjs.md#guides/basics/exception-handling`). O `code` é
literal no ponto de uso: embrulhar a fábrica numa função (`slugConflict({...})`) tira o código do
contrato, porque o gerador lê o texto. O que se compartilha é a pergunta (`emailTaken`), não a
resposta.

### 4.2 Use-case

A forma inteira (carregar pelo repository, chamar a entidade, gravar, traduzir o fato, devolver
pelo presenter) está em `domain.md` §7. O esqueleto que o `pattern:check` cobra:

```ts
type Payload = Merge<AdministratorPostUpdatePayload, { actor: Actor; postId: string }>
type Response = Either<HTTPException, AdministratorPostShowResponse>

@inject()
export default class AdministratorPostUpdateUseCase {
  constructor(
    private readonly posts: PostRepository,
    private readonly i18n: I18n,
  ) {}

  async execute(payload: Payload): Promise<Response> {
    try {
      // repository, entity, presenter: domain.md §7
    } catch (error) {
      HttpContext.getOrFail().logger.error({ err: error }, '[administrator/posts > update][error]')
      return left(HTTPException.InternalServerError(this.i18n.t('errors.internal'), 'ADMINISTRATOR_POST_UPDATE_ERROR'))
    }
  }
}
```

- **Tradutor injetado** (`DECISIONS.md` #346): no Adonis, `I18n` no construtor e `this.i18n.t('<módulo>.<fato_snake>')`
  (chave em minúsculo; maiúscula na chave reprova no `pattern:check`);
  no Fastify, `locale` no payload e `translator(locale)`. Fora da requisição, o `I18n` vem de
  `providers/i18n.provider.ts` (`i18n.md` §3).
- **Log do use-case sai pelo logger da requisição (`ctx.logger`)**, que já carrega o id da
  requisição (§5.6, item 4): `HttpContext.getOrFail().logger`, com `useAsyncLocalStorage: true`
  (_doc-lib/adonisjs.md#guides/basics/http-context). Use-case chamado por job ou comando, que não
  tem `HttpContext`, recebe do chamador o logger filho com o id do job (`DECISIONS.md` #314).
  O logger entra pelo payload, como campo opcional (`Merge<Payload, { logger?: Logger }>`), e o
  use-case usa `payload.logger ?? HttpContext.getOrFail().logger`; o comando passa
  `logger.child({ ... })` (`storages/files/delete` e `storages:prune` no kit). Repository não
  loga: devolve `null` ou lança, e quem loga é o use-case (`pattern:check`, regra
  `request-logger`, cobre `app/features` e `app/repositories`). Unit spec de use-case que loga
  roda dentro de `insideHttpContext(group)` (`tests/http-context-fixtures.ts`); o que não loga
  não chama o fixture.
  Logger da requisição injetado no construtor (`Logger` por `bindValue`) fica para um spike (`DECISIONS.md`
  #1039): até lá vale esta forma.
- **Falha de negócio é `left`, nunca `throw`.** Quem transforma em resposta é o controller.
  Método `*OrFail()` do ORM conta como `throw` (cai no `catch` global e vira 500 onde deveria
  haver 404) e não aparece nem na implementação do repository: o contrato devolve `null` e o
  use-case decide. Cobrado por `pattern:check` (regra `or-fail`), que deixa passar
  `HttpContext.getOrFail()`: não é método do ORM, é a entrada do logger da requisição do item acima.
- **`try/catch` global obrigatório**, começando antes da primeira ida ao repository, com a tag de
  log e o código de 500 derivados do caminho (§3). O 500 sai com mensagem genérica; o detalhe só
  no log (§5.5).
- **Nunca engolir erro.** `catch` que só loga e devolve `false`/`null`/lista vazia é proibido: ou
  traduz para `left`, ou registra a falha durável no próprio registro (`failedAt`,
  `failureCode`, consultável e reprocessável), ou relança. A exceção é o efeito colateral que
  tolera perda, e esse sai do fluxo por evento ou fila (§4.12).
- **Mais de uma escrita, uma unidade de trabalho**: `UnitOfWork.run` (`domain.md` §6), com
  `commit` em `right` e `rollback` em `left`. A saída da transação é `Either`, nunca sentinela
  (`'CONFLICT'` devolvido como string para o chamador interpretar). Bloqueio de linha-pai
  (`forUpdate()`) é método por intenção do repository (`findByIdForUpdate`), não query no
  use-case.
- **Ordem fixa do corpo**: ler; a entidade decide; conferir a referência estrangeira (o id que aponta para
  outro agregado existe e é anexável); gravar, com duas escritas ou auditoria dentro de `unitOfWork.run` e o
  `auditLogs.append` depois da escrita, no mesmo `run`; evento **depois** do `run` e só no ramo que ganhou;
  `right(Presenter…)`. `auditLogs.append` fora do `run` e `emitter.emit`/`publish` dentro dele reprovam
  (`pattern:check`; peça de kit prevista: lote U).
- **Escopo de sessão nunca vem do body.** `actor` e o que dele deriva (dono, tenant) entram pelo
  tipo, a partir da sessão autenticada (§4.3).
- **Idempotência** em toda operação atrás de rede não confiável: §4.11.
- **Template method para ações quase idênticas** *(opinião da casa)*: quando dois use-cases
  diferem só num passo (`archive`/`unarchive`, `bulk-archive`/`bulk-unarchive`), uma base
  `abstract` com o fluxo (`try/catch`, log, tradução) e passos `protected abstract`
  (`logTag`, `notFound`, `failure`) em `_shared.<tema>.ts` do módulo. **Obrigatória** quando três
  ou mais recursos do módulo repetem o mesmo molde: a terceira cópia é onde o bug corrigido em
  uma segue vivo nas outras.

### 4.3 `actor` vai no payload, tipado por schema *(opinião da casa)*

O use-case recebe quem age no próprio payload, como `actor` (`DECISIONS.md` #115). O tipo nasce
de um schema Zod em `shared/`, nunca de `type` redigitado nem do model do ORM:

```ts
// shared/src/validators/authentication/actor.validator.ts
export const ActorSchema = z.object({
  id: z.string(),
  roles: z.array(z.enum(ROLES)),
  teamId: z.string().nullable(),
  locale: z.enum(LOCALES),
})
export type Actor = z.infer<typeof ActorSchema>

// features/administrator/posts/archive/archive.use-case.ts
type Payload = { actor: Actor; postId: string }
```

- **Quem monta é o middleware de autenticação.** Ele autentica (guard do framework), valida o
  usuário contra o `ActorSchema` e deixa o `actor` no contexto (`ctx.actor`, tipado por
  `declare module`); o controller só o repassa. Use-case não importa model (`architecture.md`
  §2), por isso o `actor` não é o `User` do Lucid.
- A policy recebe `(actor, target)`. `actor.roles` e `actor.teamId` resolvem a checagem comum sem
  nova consulta; o que exigir mais dado pede ao repository.
- **E chama-se `actor`.** `user`, `userId`, `createdBy` e `ownerId` no `Payload` são o mesmo dado
  com outro nome, e escapam da policy `(actor, target)`. Cobrado por `pattern:check`. A própria
  conta (`/account`) também é o `actor`.

### 4.4 Validator

**O servidor valida sempre**, mesmo quando o formulário já validou: a validação do frontend é
experiência de uso e se contorna com uma requisição direta. Toda entrada (body, params, query,
cabeçalho que vira dado) passa pelo validator no controller antes do use-case, e o use-case confere
de novo o que é regra de negócio (existência, unicidade, posse).

**O body parser não apara strings** (`trimWhitespaces: false`, `DECISIONS.md` #402): todo `vine.string()` de texto leva `.trim()` na própria regra, e o `pattern:check` (`vine-string-trim`) reprova o que esquecer. A senha e o documento rich-text vão como digitados.

**Validator de cadastro público pede só o mínimo** (nome, e-mail, senha e aceites; mais o nome do
negócio e a cidade quando o cadastro cria um negócio): nada de documento, telefone, endereço, Pix ou
dado pessoal, que se completam depois do login (§4.16, `DECISIONS.md` #799).

O validator de request é **Zod e mora em `shared/`**, um arquivo por recurso
(`shared/src/validators/<módulo>/<recurso>.validator.ts`), com um export por ação e o tipo ao
lado; o schema de resposta mora em `shared/src/responses/` (`architecture.md` §9, §10). O backend
Fastify os importa de `@<projeto>/shared`; `app/core/validator.ts` reexporta o `z` configurado e
guarda só regra que depende do backend (`architecture.md` §3). **No backend Adonis o validator de
request é VineJS** (nativo do framework), em `app/validators/<módulo>/<recurso>.validator.ts`, com o
mesmo caminho e o mesmo nome do Zod do `shared/`, que o frontend usa; o spec de paridade
(`validators:check`) reprova par faltando e campo, tipo ou teto divergente (`architecture.md` §10;
`DECISIONS.md` #241).

```ts
// shared/src/validators/administrator/posts.validator.ts (Zod; Fastify e frontend)
const postFields = () => ({
  title: z.string().trim().max(160),
  body: z.string().trim().max(20_000),
})

export const AdministratorPostCreateValidator = z.object(postFields())
export type AdministratorPostCreatePayload = z.infer<typeof AdministratorPostCreateValidator>

export const AdministratorPostUpdateValidator = Rule.partial(postFields())
```

```ts
// backend/app/validators/administrator/posts.validator.ts (VineJS; só Adonis)
const postFields = () => ({
  title: vine.string().trim().maxLength(160),
  body: vine.string().trim().maxLength(20_000),
})

export const AdministratorPostCreateValidator = vine.create(vine.object(postFields()))

export const AdministratorPostUpdateValidator = vine.create(Rule.partial(postFields()))
```

- **Ninguém importa `zod` direto nos validators** nem `@vinejs/vine`, nem os subpaths
  (`@vinejs/vine/types`). O `z` configurado sai de `shared/src/validator.ts`; no Adonis, o `vine`
  configurado e o `Infer` saem de `#core/validator`. É por eles que as mensagens e as regras da casa
  valem em todo schema. O sensor do `pattern:check` casa `@vinejs/vine` e `@vinejs/vine/*`; o
  ESLint barra `@vinejs/vine` fora do Adonis (`tooling.md` §0.1, §4.1).
- **Todo dado de fora passa pelo validator (Zod; VineJS no Adonis) antes da regra**: params, query, body, cabeçalho usado em
  decisão, payload de webhook, mensagem de socket, payload de job, resposta de API externa
  (`typescript.md` §2). Query é tratada como possivelmente array ou objeto até o schema dizer o
  contrário.
- **Validator é forma e formato.** Unicidade e existência são do use-case via repository (409 e
  404), não da regra `unique()`/`exists()` do ORM: a mensagem por campo e o 409 com `code`
  estável são o contrato do cliente, e a regra do ORM devolveria um 422 genérico (divergência
  deliberada de `_doc-lib/lucid.md#validation`).
- **A invariante dura mora no banco também.** Toda unicidade tem índice único; todo obrigatório,
  `NOT NULL`; todo domínio fechado, `check` ou FK. O validator dá a mensagem, o índice garante.
  A corrida entre o pré-check e o INSERT cai no `catch` do repository, que reconhece a violação de
  unicidade e devolve o **mesmo** fato do pré-check (um código por conflito). Unicidade sem
  índice único é defeito.
- **Bloco reusável é função**, não constante: no VineJS, nó de schema compartilhado vaza
  `.optional()` entre validators; o Zod é imutável e não vaza, mas a casa mantém a função nos dois
  lados para os pares ficarem iguais. A casa dela é a classe `Rule`, com o mesmo nome de método nos
  dois lados: `Rule` de `shared/src/validator.ts` no Zod e `Rule` de `app/core/validator.ts` no
  VineJS (`Rule.pageFields()`, `Rule.paginationFields()`, `Rule.trashedField()`,
  `Rule.sortFields(tupla)`, `Rule.partial(campos)`, `Rule.notNull()`, `Rule.password()`,
  `Rule.email()`, `Rule.identifierParams()`), nunca `export function` solta
  (`typescript.md` §6). Bloco usado por um recurso só fica no arquivo dele.
- **`Update` não repete o `Create` campo a campo**: os campos nascem de uma função do recurso e o
  update é `Rule.partial(<recurso>Fields())` nos dois lados (exemplos acima, `DECISIONS.md` #386). No
  VineJS ele usa o `.partial()` do objeto e põe `Rule.notNull()` em todo campo que não é
  `.nullable()`: o `.optional()` do VineJS aceita `null` como ausente, e o `convertEmptyStringsToNull`
  do `vine` configurado do Adonis já transformou `''` em `null`, então sem a regra `{ title: null }`
  apaga a coluna obrigatória e volta 200. No Zod ele é o `.partial()` do objeto com `''` lido como
  `null` antes dos campos, para o formulário recusar o campo obrigatório apagado com a mesma
  mensagem `required` da API. Campo escrito à mão no update usa `.optional().use(Rule.notNull())` no
  VineJS e `Rule.notNull(schema)` no Zod (_doc-lib/vinejs.md#extend/custom_rules, regra implícita,
  https://vinejs.dev/docs/extend/custom_rules; `VineObject.partial()` pelo tipo instalado da 4.4,
  `build/src/schema/object/main.d.ts`, que a página `#types/object` não cobre; Zod:
  _doc-lib/zod.md#api, https://zod.dev/api#partial).
- Validator final é constante: `export const <X>Validator = z.object(...)` ou, no Adonis,
  `vine.create(...)`, criado fora do handler. `vine.compile()` está `@deprecated` desde a 4.x.
- **Data declara os formatos que os clientes mandam** (`DECISIONS.md` #307). Sem `formats`, o
  `vine.date()` aceita só `YYYY-MM-DD` e `YYYY-MM-DD HH:mm:ss`; o `JSON.stringify` de um `Date` do
  formulário sai em ISO 8601 (`2026-03-07T00:00:00.000Z`) e volta 422 "data inválida" no campo
  preenchido certo. O campo lista as formas de verdade numa constante do recurso, como
  `vine.date({ formats: ['YYYY-MM-DD', 'iso8601'] })` (_doc-lib/vinejs.md#types/date,
  https://vinejs.dev/docs/types/date, aberta), e o E2E do painel prova pela tela
  (`frontend.md` §11.2).
- **Todo texto tem teto** (`maxLength`). Cobrança estática no `pattern:check`, regra
  `unbounded-string` (`DECISIONS.md` #929): todo `vine.string()` de `app/validators/` e de
  `core/validator.ts` leva `.maxLength()`, ou um teto pela própria forma (`.fixedLength()`, `.uuid()`,
  `.ulid()`, `.email()`, `.in()`, `.regex()`, ou `.parse()` com a regra de documento em `.use()`:
  `cepRule()`, `cpfRule()`, `cnpjRule()`), sempre método da própria cadeia (o de dentro de um callback
  não conta); só a senha e o rich text ficam de fora. **Quem não filtra por `search` não o aceita**:
  parâmetro aceito e ignorado promete no OpenAPI um filtro que não existe. A listagem sem busca usa
  `Rule.pageFields()` (`page`, `perPage`) e o global `PageValidator`; `Rule.paginationFields()` é ele
  mais `search`. Os tetos (`perPage` de 1 a 100, `page` de 1 a 10.000, inteiros) têm spec de borda na
  listagem do kit (`GET /storages`: acima, abaixo e fracionário dá 422 no campo; no teto, 200)
  (`DECISIONS.md` #770).
- **Regra que serve a mais de um campo tem nome próprio** (`cpfLength`, `phone`): a chave do
  provider é `campo.regra`, e `cpf.fixedLength` não é chave de campo nenhum. Regra que valida
  formato de value object chama o predicado do VO (`Email.isValid`, `domain.md` §3).
- **Meta-spec dos validators** (`core/validator.unit.spec.ts`, `architecture.md` §3; o mesmo no
  `shared/`) varre todo export `*Validator` e reprova: mensagem que escapou sem tradução, campo de
  texto sem teto, campo sem rótulo, rótulo órfão. Os schemas `*Response` ficam fora dela pelo
  sufixo (C7). Onde moram as mensagens e os rótulos nos três idiomas: `architecture.md` §9 e
  `i18n.md` §3–§4.
- **Schema definido em runtime** (campo que o usuário configura) não cabe em validator fixo: o
  construtor de schema mora em `shared/` (Zod) e monta da definição salva; o Adonis monta o par
  VineJS em `app/validators/` (`architecture.md` §10).

### 4.5 Response e paginação

Envelope de erro único: `{ message, status, code, errors? }` (`shared/src/responses/envelope.ts`,
`architecture.md` §10). `code` é o identificador estável que o cliente compara; `message` é texto
no idioma da requisição e nunca é comparado; `errors` é `campo → mensagem`, com a chave `root`
para o formulário inteiro. Validação reprovada é 422 com `errors`.

**Erro de pacote sai no mesmo envelope** (`DECISIONS.md` #293). Cada pacote que responde com formato
próprio é traduzido em `app/exceptions/handler.ts`, um `instanceof` por pacote: VineJS
(`E_VALIDATION_ERROR`, 422), auth (`E_UNAUTHORIZED_ACCESS`, 401), Bouncer
(`E_AUTHORIZATION_FAILURE`, 403) e o limiter. O `@adonisjs/limiter` responde
`{ errors: [{ message, retryAfter }] }`, e o cliente que lê `errors` como `campo → mensagem` mostra
"[object Object]" na tela de login bloqueada. O handler devolve
`{ message, status: 429, code: 'TOO_MANY_REQUESTS' }` e copia os cabeçalhos de
`error.getDefaultHeaders()` (`Retry-After` e os `X-RateLimit-*`), como no exemplo de tratamento global
da página (_doc-lib/adonisjs.md#guides/security/rate-limiting,
https://docs.adonisjs.com/guides/security/rate-limiting, "Handling the exception globally"). A mensagem
sai da tradução, nunca do pacote. *(Fastify)* o mesmo vale para o `errorResponseBuilder` do
`@fastify/rate-limit` (`backend-fastify.md`, tabela da borda).

**Erro esperado não vai para o log de erro** (`DECISIONS.md` #352). O handler declara
`protected ignoreStatuses = [401, 403, 404, 422, 429]` e `ignoreCodes` com os códigos esperados
(`_doc-lib/adonisjs.md`, "Decisões que a doc impõe", `#guides/basics/exception-handling`). O 401 de sessão sai sempre com
`code: 'AUTHENTICATION_REQUIRED'`, venha do guard, do middleware ou do refresh; credencial errada no
sign-in é `INVALID_CREDENTIALS`, também 401, e só o primeiro dispara o refresh no cliente (`DECISIONS.md`
#376).

**Toda resposta passa por schema**, inclusive 201 e 204: o `http.ts` serializa pelo schema de
`shared/src/responses/` e o que não está nele não sai. Resposta montada à mão (`response.created(model)`,
spread de registro) é como o hash de senha e o token chegam ao cliente.

**O que sai do use-case é contrato, nunca modelo.** O tipo de `shared/src/responses/`, montado
pelo presenter a partir da entidade, ou devolvido direto pela consulta de leitura do repository
(`domain.md` §5.1). Entidade, model Lucid ou documento Mongo cru na resposta é acoplamento ao
modelo interno: renomear coluna quebra o frontend. Projeção é por allowlist (o presenter escolhe
cada campo), nunca "tudo menos a senha".

**`deletedAt` na resposta.** `ResponseRule.timestamps()` declara `createdAt`, `updatedAt` e `deletedAt`, e a
lixeira do painel precisa da data em que a linha foi arquivada. O `response-leak.e2e.spec.ts` proíbe
`deletedAt` na leitura sem sessão (a vitrine pública nunca mostra linha apagada, então vê-la ali é o
registro arquivado chegando à rua) e o aceita na leitura de uma sessão, onde é o contrato do painel; os
segredos (`password`, `token`, `hash`...) continuam proibidos para todos (`DECISIONS.md` #438).

**Paginação devolve `Paginated<T>`**, montado pela implementação do repository a partir do
paginator do ORM:

```ts
// app/repositories/post/post.lucid.repository.ts
async paginate(criteria: PostListCriteria): Promise<Paginated<PostListItem>> {
  const page = await PostModel.query({ client: this.transaction.client() })
    .withScopes((scopes) => scopes.trashed(criteria.trashed))
    .where((builder) => this.applySearch(builder, criteria.search))
    .orderBy(criteria.sort, criteria.direction)
    .orderBy('id', criteria.direction)
    .paginate(criteria.page, criteria.perPage)

  return { meta: page.getMeta(), data: page.all().map((row) => this.toListItem(row)) }
}
```

*(Adonis)* A doc do Lucid (`_doc-lib/lucid.md#pagination`) mostra `.serialize()`, que devolve o
mesmo envelope. A montagem à mão é decisão da casa: `toJSON()` devolve `{ meta: any; data:
ModelObject[] }`, perdendo o tipo do item; `all()` mantém `T[]`, e o `any` do `getMeta()` morre
na fronteira do `Paginated<T>` declarado.

- **Filtro, ordenação e paginação na consulta**, nunca em memória depois do `find`. Toda listagem
  é paginada.
- **Desempate por `id`** depois da coluna pedida: sem ele, linhas com o mesmo valor trocam de página
  entre uma consulta e a próxima (`DECISIONS.md` #347).
- **Escape de `%` e `_` no `whereILike`**: o termo do cliente entra como texto, nunca como padrão.
  `whereILike`/`orWhereILike`/`whereLike` só recebem `LucidMapping.contains(...)` ou literal; template com
  `%` e interpolação em `repositories/` reprova (`pattern:check` `like-escape`; peça de kit prevista: lote U).
- **A coluna da ordem sai de uma tabela no repository**: `satisfies Record<OrderParam<Payload>, coluna>`,
  com o desempate por id; nunca função `sortOrder()` nem a string do cliente no `orderBy`.
- **Um `PaginationMeta` nos dois backends**: `total`, `perPage`, `currentPage`, `lastPage` e `firstPage`
  obrigatórios, os `*PageUrl` opcionais (teste de contrato do `shared/`). `page` no lugar de `currentPage` é
  desvio.
- **Cursor só quando o cliente sincroniza** (`?since=`) ou o feed é infinito; listagem do painel é sempre
  `page`/`perPage`.
- **`OR` de busca dentro de `where((builder) => …)`**: solto, o `OR` escapa do filtro de lixeira e
  de posse e devolve linha que não deveria.
- **Ordenação por tupla fechada**: `<RECURSO>_SORT_COLUMNS` (`as const`) no arquivo do validator do
  recurso, lida por `Rule.sortFields(tupla)`; a coluna nunca é string livre do cliente.
- **Campo ausente que vale um default** é `.optional()` nos dois lados e o default mora no use-case (`payload.x ?? false`): o `validators:check` lê o `.default()` do Zod como obrigatório (`io: 'output'`) e o VineJS `.optional()` como opcional, e reprova o par.
- **Filtro de sim ou não** é `Rule.queryBoolean()` no `shared/` e `vine.boolean().optional()` no
  backend: aceita o booleano do router e o texto da query string, com as mesmas grafias do VineJS
  (`DECISIONS.md` #766). Ex.: `available: Rule.queryBoolean()` /
  `available: vine.boolean().optional()`.
- O default (`PAGINATION`) mora junto de `Rule.paginationFields()` em `shared/src/validator.ts`; não há
  `const PAGE`/`PER_PAGE` por caso de uso.

**Data no fio e no payload** *(Adonis, `DECISIONS.md` #964)*: o presenter devolve instante por
`WireDate.iso`/`isoOrNull` e dia de calendário (`AAAA-MM-DD`, coluna `date`) por `WireDate.day`/`dayOrNull`,
no fuso do processo; o use-case lê a data do payload validado (o `DateTime` do `vine.date()` ou o texto
ISO de um campo `z.iso.*`) por `WireDate.fromPayload` (o `Date` da entidade) ou `WireDate.payloadDay`
(o dia que a coluna guarda), todos em `core/response.ts`. `valor ? DateTime.fromISO(valor) : null` e
`toISODate()` soltos por use-case são desvio.

**Resposta de arquivo** (exportar CSV) sai de um helper único de resposta (`sendCsv`), que põe
`Content-Type: text/csv`, `Content-Disposition: attachment` e `Cache-Control: no-store`, nunca os
três cabeçalhos à mão por rota *(opinião da casa)*. No kit Adonis é `CsvResponse.send(response, nome,
stream)` de `core/response.ts` (`filename` em ASCII e `filename*` em UTF-8, RFC 6266, pelo `CsvFile.disposition` do `shared/`, o mesmo nos dois kits); no Fastify,
`ResponseEnvelope.sendCsv(reply, nome, stream)` (`DECISIONS.md` #961).

**Exportação CSV do servidor** *(`DECISIONS.md` #961)*: o conjunto filtrado inteiro, não a página que o
navegador tem, sai de `services/csv-export/csv-export.service.ts` (`CsvExportService`), nunca de
montagem à mão no use-case. O use-case conta com os mesmos filtros da listagem e, acima de
`CsvExportService.LIMIT` (100 000 linhas), recusa **antes de abrir o stream** com
`CsvExportRefusal.limitExceeded` (`422 EXPORT_LIMIT_EXCEEDED`, `features/_shared.csv-export-refusal.ts`):
depois do primeiro byte o status já é `200`. Só então entrega ao controller
`csv.stream(colunas, csv.pages(ler))`: páginas de 1000 pela listagem do repository, uma linha por
registro, BOM UTF-8 e cabeçalho primeiro, cada célula (o cabeçalho também) por `CsvCell` do `shared/`,
que neutraliza fórmula (`=`, `+`, `-`, `@`, TAB, CR, mesmo atrás de espaço, com apóstrofo; número de
verdade fica) e aspeia pelo RFC 4180. É a **mesma regra** do CSV que o navegador monta
(`frontend/src/lib/csv-export.ts`): uma cópia só, no `shared/`. O teto também vale no meio do stream
(`CsvExportLimitError`), para o conjunto que cresceu entre a contagem e a última página. Coluna é tabela
de `{ label, read }` (§5.2), e o nome do arquivo é `csv.filename(prefixo)` (`<prefixo>-AAAA-MM-DD.csv`).
**Paginação por offset tem limite:** uma linha criada ou apagada durante a exportação desloca as
páginas seguintes, e o arquivo pode repetir ou pular linha. O kit aceita isso (exportação é retrato
aproximado); o recurso que precisa de retrato exato ordena por coluna estável (`createdAt`, `id`) e
pagina por cursor (`where id > último`) no `read` que passa a `csv.pages`.
_doc-lib/adonisjs.md#guides/basics/response (https://docs.adonisjs.com/guides/basics/response,
"Streaming responses": o AdonisJS só lê o stream depois do handler e trata a contrapressão),
_doc-lib/nodejs.md#api/stream (`stream.Readable.from(iterable)`).

### 4.6 Autorização

Quatro barreiras que compõem, e cada regra mora numa só:

| Barreira | Onde | Cobre | Nega com |
|---|---|---|---|
| Sessão | middleware de autenticação; negar por padrão (§4.10) | quem não está logado | 401 |
| Alcance de rota | middleware no grupo: `can(PERMISSION.X)` ou `owner()` (§4.14, #1050; `role()` sai com o tenant, no lote 7) | conta sem a permissão nem entra | 403 |
| Forma do payload | validator | campo que aquele papel não pode enviar | 422 |
| Recurso dono | dono como parâmetro obrigatório do repositório e `member()` na rota (§4.14); o `TenantScoped`/`CustomerScoped` de hoje sai no lote 7 (#1050) | registro de outro cliente, linha de outro cliente final | 404 |
| Registro | escopo de posse na consulta, ou **policy** (`app/policies/<entidade>.policy.ts`) | "só o dono vê", "editor não apaga", "ninguém rebaixa a si mesmo" | 404 ou 403 (abaixo) |

A permissão (ou o papel) na rota é sempre a constante de `shared/src/enums/` (`PERMISSION.USERS_MANAGE`,
`ROLE.ADMINISTRATOR`), nunca o literal: literal não quebra o build quando o slug muda de nome.

**404 uniforme quando a existência é segredo** (C4, reescreve `DECISIONS.md` #28). Registro de
outro dono, de outro tenant ou conta oculta responde **exatamente** como registro inexistente:
mesmo status 404, mesmo `code`, mesma mensagem. Responder 403 para "existe mas não é seu" e 404
para "não existe" é o que vaza a existência, e permite enumerar ids. 403 fica para quem **vê** o
registro e não pode agir sobre ele, e para papel errado no alcance de rota, onde não há registro a
revelar. Dois mecanismos, nesta ordem de preferência:

1. **Escopo de posse dentro da consulta** quando a regra é só posse. O contrato do repository tem
   o método por intenção que já filtra: `findOwned(input: { readonly id: string; readonly ownerId:
   string }): Promise<Order | null>` (contrato por intenção, `domain.md` §5.1). Id alheio volta `null` e vira o 404 do próprio use-case; não
   existe leitura cruzada que depois é negada. É o padrão para recurso do `actor` (`/account`).
2. **Policy que recebe `Entidade | null`** quando a regra é mais que posse (papel, tenant, conta
   oculta). Nega com status 404 o que for segredo e com 403 o resto.

*(Adonis)* A policy segue a doc: estende `BasePolicy`, é gerada por `node ace make:policy` (e
renomeada para `<entidade>.policy.ts`), e a checagem passa por `ctx.bouncer`, nunca por chamada
direta de método (`_doc-lib/adonisjs.md#guides/auth/authorization`). O Bouncer é inicializado com
o `actor` do contexto, não com o model (§2.1), lido na hora da checagem e `null` quando não há
`actor` (visitante em rota `silentAuth()`): o Bouncer só trata `null` como visitante e nega sem rodar a
policy; `undefined` chegava à policy como ator e virava 500 (_doc-lib/adonisjs.md#guides/auth/authorization,
"Handling guest users", `DECISIONS.md` #882). A policy só importa `core/`, `domain/` e
`shared/`. A base `session-scoped-policy.base.ts` concentra o "nulo ou de outro tenant nega com 404" (a regra aqui é tenant + papel; se fosse só posse, o mecanismo 1 bastaria). A base expõe `hidden(code, key)` (404) e `forbidden(code, key)` (403): a policy passa o `code` estável e a chave i18n (`<módulo>.<fato_snake>`, #334), nunca texto traduzido, e quem traduz é o handler (`DECISIONS.md` #346, #358, #387). A chave vai no `.t()` do `AuthorizationResponse`, que a doc reserva para isso, e o `code` na mensagem, que a doc faz de reserva quando falta a tradução (_doc-lib/adonisjs.md#guides/auth/authorization, "When your application uses @adonisjs/i18n"):

```ts
// app/policies/session-scoped-policy.base.ts
export default abstract class SessionScopedPolicy extends BasePolicy {
  // missing and foreign answer the same 404, so the response never reveals existence
  protected hidden(code: string, key: string): AuthorizationResponse {
    return AuthorizationResponse.deny(code, 404).t(key)
  }

  protected forbidden(code: string, key: string): AuthorizationResponse {
    return AuthorizationResponse.deny(code, 403).t(key)
  }
}

// app/policies/post.policy.ts
export default class PostPolicy extends SessionScopedPolicy {
  update(actor: Actor, post: Post | null): true | AuthorizationResponse {
    if (!post || post.snapshot().teamId !== actor.teamId) return this.hidden('POST_NOT_FOUND', 'posts.not_found')
    if (!actor.roles.includes(ROLE.EDITOR)) return this.forbidden('POST_FORBIDDEN', 'posts.forbidden')   // seen but not allowed
    return true
  }
}
```

O `*.policy.unit.spec.ts` chama a policy direto, sem rota nem Bouncer
(`_doc-lib/adonisjs.md`, "Decisões que a doc impõe", policy testada direto).

```ts
// app/features/account/posts/update/update.controller.ts
async handle(context: HttpContext) {
  const { params, ...body } = await context.request.validateUsing(AccountPostUpdateValidator)
  const post = await this.posts.findById(params.id)          // repository contract; never *OrFail
  await context.bouncer.with(PostPolicy).authorize('update', post)

  const result = await this.useCase.execute({ ...body, postId: params.id, actor: context.actor })
  if (result.isLeft()) throw result.value
  return context.response.ok(result.value)
}
```

`bouncer.with(Policy).authorize(acao, registro)` lança `AuthorizationException` quando nega,
com o status que a resposta declarou; `app/exceptions/handler.ts` a converte no envelope com o `code` e a chave traduzida que a base
passou; a negação 404 usa o mesmo `code` e a mesma chave do "não encontrado" do use-case, para a
resposta ser idêntica à do inexistente. `allows`/`denies` servem para quando a negação não deve interromper o fluxo;
`execute` devolve `AuthorizationResponse` para quando mensagem e código variam por regra. Não
existe quinto caminho: nenhum código de produção chama `PostPolicy.update` direto (só o spec da policy). O status no `deny` é da
doc: `AuthorizationResponse.deny('Post not found', 404)`, "útil para esconder a existência do
recurso" (`_doc-lib/adonisjs.md#guides/auth/authorization`, conferida em 2026-10-14).

**Onde a doc e o formato do use-case se encontram.** A doc carrega o registro e autoriza no
controller, porque é lá que existe `ctx`; o AdonisJS não tem conceito de use-case. A casa segue
esse formato em vez de reimplementar o mapeamento para HTTP dentro do use-case. O preço é a
segunda leitura (o controller carrega para autorizar, o use-case carrega para a regra), e vale
pagá-lo; quando a regra é só posse, o mecanismo 1 dispensa a leitura no controller.

- `ctx.bouncer` **é obrigatório** em toda rota com regra por registro que não seja só posse. A
  lista dessas rotas é dado do projeto, em `scripts/pattern-check.config.ts`
  (`BOUNCER_REQUIRED`: `{ file, reason }`, caminho a partir da raiz do repositório), e o
  `pattern:check` a cobra (regra `bouncer-required`): controller da lista sem
  `ctx.bouncer.with(...)`/`bouncer.authorize(...)` reprova, e entrada sem arquivo reprova também
  (`bouncer-required-without-controller`). Os controllers do kit com policy (storage, cobrança) já
  entram na regra sem lista, onde o bloco existe (`DECISIONS.md` #987).
- **Leitura escopada por papel é fail-closed** *(opinião da casa)*: lookup
  `SCOPES[role] ?? NOTHING`, onde `NOTHING` devolve nenhuma linha (`whereRaw('1 = 0')` dentro da
  implementação do repository). Papel novo sem escopo vê nada, não tudo.
- Policy serve a qualquer entidade com dono (`TeamPolicy`, `PostPolicy`), não só a `User`.
- **Todo grupo `administrator/*` tem `role()`** na rota; o `authz:check` reprova o grupo sem ele
  (`DECISIONS.md` #358).
- **Compor guard + sanitização num só objeto de decisão** *(opinião da casa)*: quando a
  autorização de escrita e o corte de campos que só certos papéis podem setar vêm da mesma regra,
  uma função devolve `{ decision, reason }` em vez de duas chamadas booleanas que o use-case
  combina.
- Autorização no frontend é UX; quem barra é a API, e o E2E de cada policy prova a negação pela
  rota, sem passar pela tela.
- *(Fastify)* A policy é classe injetável com a mesma assinatura `(actor, target | null)`
  (`backend-fastify.md` §3).

### 4.7 Model

O model só é importado por `repositories/` (`architecture.md` §2): ele descreve a tabela, e a
regra de negócio mora na entidade (`domain.md` §1).

*(Adonis)* O model estende a classe gerada em `database/schema.ts`, que é **reescrita a cada
`migration:run`**. Só estas coisas entram no arquivo do model, porque só elas sobrevivem:

1. Relações.
2. Estreitamento de enum, **com `@column()`**; sem o decorator o Lucid não hidrata.
3. `prepare`/`consume` de coluna `jsonb` ou `bigint`, compartilhados em `app/core/column.ts`
   (`architecture.md` §3.2), recebendo o valor do banco como `unknown` e convertendo pelo schema.
4. Query scopes (§4.8).
5. Hook só de mecânica de persistência: `@beforeCreate` para id, `@beforeSave` para hash de senha
   (`_doc-lib/lucid.md#model-hooks`). Invariante de negócio é da entidade: hook não dispara em
   update em massa, e a doc o chama de "invariante do model", isto é, da linha *(opinião da casa
   sobre a doc)*.

O model de autenticação é a exceção declarada: `withAuthFinder` e `accessTokens` são exigência do
`@adonisjs/auth`. Redeclarar o tipo de uma coluna que o gerador já declara certo é ruído; correção
de tipo que o gerador erra (inclusive o tipo de `jsonb`) vai para `database/schema_rules.ts`
(nome do framework, não se renomeia). `serializeAs: null` para credencial (hash de senha, hash de
token, token de convite) também vive ali, como defesa em profundidade: a resposta já sai pelo
presenter. Toda coluna de credencial (`password`, `hash`, `token`, ou nome que termina em `_password`,
`_hash`, `_token`, `_digest`; `DECISIONS.md` #1113) tem a linha; `tests/schema-credentials.unit.spec.ts`
do kit lê as classes de `database/schema.ts` e reprova a que falta.

**Modelagem do Postgres** (o nome e o tipo de cada coluna):

- Tabela em inglês, `snake_case`, plural; pivô `<a>_<b>` no singular em ordem alfabética; FK
  `<entidade>_id`; instante `<verbo>_at`; booleano `is_`/`has_`.
- Chave primária `uuid` com `gen_random_uuid()`; nem `increments` nem `uuid-ossp` em migration nova.
- Instante é `timestamptz` (nunca `useTz: false`); dia sem hora é `date` e trafega `yyyy-LL-dd` (§4.5,
  `WireDate.day`); `updated_at` é gravado pela entidade.
- Enum é `table.enum` com valores literais, e o CHECK que ele cria tem nome `<tabela>_<coluna>_check`.
  Migration não importa de `@<projeto>/shared` (o enum muda e a migration antiga roda de novo); a exceção
  é o ponto de extensão do kit.
- `jsonb` só para valor lido e gravado inteiro; o que se filtra ou ordena é coluna. `json` nunca.
- Dinheiro é `integer` (ou `bigInteger`) com sufixo `_in_cents` e `check` de sinal; nunca `decimal`/`float`.
- Toda coluna `string` declara o tamanho, e o `max` do Zod e do VineJS é o mesmo número; o `COLUMN_LIMITS`
  repete o da coluna que vira parâmetro de rota: a chave nomeia a coluna em toda tabela (`SLUG` é cada
  `slug`) e o valor é o `varchar(N)` da mais longa. O `app/core/column-limits.e2e.spec.ts` do kit lê o
  tamanho no `information_schema.columns` do banco migrado (o `schema.ts` gerado não o traz) e reprova o
  teto menor, o maior e a coluna sem tamanho (`DECISIONS.md` #1111).
- Coluna `NOT NULL` só leva `DEFAULT` quando o valor é o estado inicial (status, contador, lista vazia).
  Papel, categoria, dono e tipo nunca têm default: quem cria diz qual.
- **Ordem escolhida pelo usuário** é `position integer NOT NULL` com índice `(<pai>, position)`, mudada por
  `PATCH /reorder` com a lista inteira (422 para id ausente, repetido ou de outro pai) e lida com
  desempate `position, id`. As peças do kit (`DECISIONS.md` #1102): o use-case estende
  `ReorderUseCaseBase` (`features/_shared.reorder.base.ts`), o corpo é o `ReorderValidator` (`ids`, até 500),
  a lista passa pelo value object `Ordering` (`domain/shared/`), a recusa sai por `OrderingRefusal`
  (`ORDERING_REPEATED`, `ORDERING_FOREIGN`, `ORDERING_MISSING`, no campo `ids`) e o repositório grava com
  `Positions.reorder` dentro da transação, com `Positions.lock` tomado antes de ler os filhos (leitura e gravação sob a mesma trava do pai), e lista por `Positions.ORDER` (`repositories/shared/positions.ts`;
  E2E em `positions.e2e.spec.ts`).

Cobrança: `pattern:check` (`table.json(`, `defaultTo` em `*_role`/`type`/`category`, `increments(`,
`uuid_generate_v4`, `useTz: false`, `decimal`/`float` de dinheiro); peça de kit prevista: lote U.

Dentro da implementação do repository:

- **`refresh()` depois de `create`** quando a coluna tem `DEFAULT` do banco: `Model.create()` grava a
  linha mas não traz para o objeto em memória o valor que o banco gerou, e a entidade reidratada sai
  com o campo vazio (_doc-lib/lucid.md#models, https://lucid.adonisjs.com/docs/models, "Runtime
  customization", `refresh`: "useful after a write that triggered database-side defaults"). O
  sintoma não é erro, é dado errado em silêncio: no academy o `locale` do convite tinha `DEFAULT` no
  banco, o objeto voltava sem ele e o e-mail saía no idioma de quem convidou, não no do convidado.
  Vale para todo `DEFAULT` que a regra lê logo depois de criar (idioma, status, contador).
- **Relação lida em laço é carregada antes** (`preload`) para não gerar N+1
  (`_doc-lib/lucid.md#relationships`: `query().preload('posts')`, conferida em 2026-10-14).
- **Listagem tem índice no que filtra e ordena** (`deleted_at`, coluna de busca, **toda** coluna que o
  usuário pode escolher como `sort`, a FK do escopo, e a lixeira `trashed=only` com índice parcial próprio
  `deleted_at is not null`, porque o parcial dos ativos não a atende). Índice composto que já começa
  pela coluna e dá Index Scan com volume conta como índice dela. `trashed=with` (ativos e arquivados
  juntos) não pede índice cheio redundante: a medida com volume vai no PR e basta, e o número de queries por rota é fixo: um teste e2e trava a contagem, e a medida com
  volume (`generate_series` e `EXPLAIN ANALYZE`) entra no PR que mexe na listagem (`DECISIONS.md` #382).
  A contagem usa `QueryCount.assert` de `tests/query-count-fixtures.ts` (kit), que escuta o evento
  `db:query`; ele só dispara com `debug` na conexão, e o `config/database.ts` do kit liga `debug` em
  dev e teste (_doc-lib/lucid.md#debugging); sem nenhuma query registrada ele reprova, em vez de passar com 0.
  Lentidão em produção se separa antes de corrigir: `pg_stat_statements`, contagem da tabela e tempo
  da rota na API contra o do proxy.
  Coluna `jsonb` localizada (nome e título nos três idiomas) de catálogo pequeno (dezenas a poucos
  milhares de linhas) não leva índice de expressão nem trigram por idioma: o Seq Scan cabe na página e
  a medida com volume no PR prova. Com volume que a medida mostre lento, um índice de expressão só do
  idioma base (`(name->>'pt-BR')`) (relato do academy).
  Armadilhas medidas nos projetos (interclasse, 51 mil linhas):
  - filtro "pertence a" com `OR EXISTS` estoura o custo estimado e liga o JIT (213 ms); escreva
    `whereIn(col, sub).orWhereIn(outra, sub)` com índice (12 ms) (_doc-lib/postgresql.md#jit-decision);
  - índice parcial só serve com o predicado literal na consulta (`whereNull`/`whereNotNull` do Lucid
    não geram binding) (_doc-lib/postgresql.md#indexes-partial);
  - índice entra sem `CONCURRENTLY`: o Lucid exige `disableTransactions` para ele e a falha deixa índice
    inválido (_doc-lib/lucid.md#migrations); tabela grande o bastante para precisar é decisão do dono;
  - escrita em lote: `createMany` do Lucid faz um `INSERT` por linha; lote grande vai por
    `client.table(...).multiInsert(...)` (_doc-lib/lucid.md), e `updateOrCreate` em laço é N+1 de escrita.
- **SQL só pelo query builder ou `db.rawQuery(sql, bindings)`.** Template literal com valor de fora
  dentro de `rawQuery` é injeção (`_doc-lib/lucid.md#raw-query-builder`); cobrável por
  `no-restricted-syntax`.
- Coluna qualificada pela tabela (`posts.id`) em todo join: a coluna ambígua só falha em runtime.

*(Fastify)* `models/<entidade>.ts` exporta o tipo do documento e o acesso à coleção; a consulta
Mongo se monta campo a campo a partir do validado, nunca `find(request.body)`
(`backend-fastify.md` §4).

### 4.8 Soft delete e ciclo de vida

*Correção sobre a doc: `_doc-lib/lucid.md#model-query-scopes`.*

```ts
export default class PostModel extends PostSchema {
  static trashed = scope((query, mode?: TrashedMode) => {
    if (mode === TRASHED_MODE.WITH) return
    if (mode === TRASHED_MODE.ONLY) {
      query.whereNotNull('deletedAt')
      return
    }
    query.whereNull('deletedAt')
  })
}
```

Um scope de lixeira só por model, `trashed(mode?)`, igual ao do kit (`models/user.ts`); par
`notDeleted`/`onlyDeleted` é desvio e sai na migração.

O filtro de lixeira é scope no model, aplicado **só dentro da implementação do repository**. A
doc define o gatilho: assim que o mesmo filtro aparece pela terceira vez, vira scope, sobretudo
filtro de segurança. O scope vive no arquivo do model, que não é regerado. Descartados:
`@beforeFetch()` (a doc avisa que hook não dispara em update ou delete em massa) e scope global
(não existe no Lucid). Listagem que mostra a lixeira recebe o modo no critério tipado do contrato
(`trashed: TrashedMode`, de `shared/src/enums/`), e a implementação escolhe o scope.
`whereNull('deletedAt')`/`whereNotNull('deletedAt')` fora do model é cobrado por `pattern:check`
(sensor qualificado, que pega também `posts.deleted_at`). `database/migrations/` fica fora do
sensor, porque migration não pode usar scope do model (regra `trash-filter`). Outra exceção legítima
entra em `PATTERN_EXCEPTIONS` de `scripts/pattern-check.config.ts`, com `rule: 'trash-filter'`, o
arquivo e o `reason` (§10).

**Vocabulário único do ciclo de vida** (C5):

| Ação | Faz | Recusa |
|---|---|---|
| `archive` | grava `deletedAt` (transição da entidade) | já arquivado: 409 `<RECURSO>_ALREADY_ARCHIVED` |
| `unarchive` | limpa `deletedAt` | não arquivado: 409 |
| `delete` | apaga de vez, **só o arquivado** | não arquivado: 409 `<RECURSO>_NOT_ARCHIVED` |
| `bulk-archive`, `bulk-unarchive`, `bulk-delete` | o mesmo em lote | o mesmo, por item |
| `purge` | esvazia a lixeira | — |

**Rota de cada ação** (`DECISIONS.md` #345): nome `<módulo>.<recurso>.<ação>`, igual à pasta, e sem
prefixo de versão (`/v1`). Rota estática antes de `:id`.

| Ação | Verbo e caminho | Status |
|---|---|---|
| `paginate` | `GET /` | 200 |
| `create` | `POST /` | 201 |
| `show` | `GET :id` | 200 |
| `update` | `PUT :id` | 200 |
| `archive`, `unarchive` | `PATCH :id/archive`, `PATCH :id/unarchive` | 200 com o recurso |
| `delete` | `DELETE :id` (só arquivado) | 204 |
| `purge` | `DELETE /trash` | 204 |
| `bulk-archive`, `bulk-unarchive` | `PATCH /bulk-archive`, `PATCH /bulk-unarchive` (ids por `Rule.bulkIds()`) | 200 `{ modified }` |
| `bulk-update` | `PATCH /bulk-update` (ids por `Rule.bulkIds()` + os campos) | 200 `{ modified }` |
| `bulk-delete` | `DELETE /bulk-delete` (só os arquivados) | 200 `{ modified }` |
| `export` | `GET /export` (CSV, §4.5) | 200 `text/csv` |
| `lookup` | `GET /lookup/<recurso>` (opções de seletor, módulo `lookup`) | 200 |

As rotas estáticas (`bulk-*`, `export`, `trash`) vêm antes de `:id`. Toda rota tem `.as()` com o nome
completo; rota sem nome reprova no `pattern:check`. Os grupos são por quem entra e levam o middleware
(`architecture.md` §3, catálogo de módulos): rota nova nasce protegida pelo grupo onde foi posta. Permissão mais
estreita numa rota de grupo aberto é o `can()` da própria rota (`can.middleware.ts`, §4.14), e o
`authz:check` lê `can(<slug>)` e `owner()` (`scripts/authz-check.ts`, sobre o `x-permissions` e o `x-owner`
que o `scripts/openapi/emit.ts` publica; `DECISIONS.md` #1050, #1235).

**Lote nunca recusa por inteiro por causa de um item**: pula o item que a regra recusaria (inclusive o
próprio actor) e devolve `{ modified }` com o que mudou (E2E).

**A jornada do ciclo de vida** (criar, arquivar, listar a lixeira, restaurar, arquivar, excluir) mora no
`delete.e2e.spec.ts` do recurso; recurso com `delete/` sem `archive` no e2e reprova no `pattern:check`.

`delete` e `purge` ficam restritos por papel no grupo de rotas. Nomes como `send-to-trash`,
`remove-from-trash` e `permanent-delete` migram para estes (a rota pública pode manter o caminho
antigo por compatibilidade, com `ponytail:`, §5.1).

**Peça do kit** (`DECISIONS.md` #932): a entidade guarda o estado da lixeira num `Trash`
(`app/domain/shared/trash.value-object.ts`: `archive(at)`, `unarchive()`, `deletable()`, cada uma
com o fato recusado em `left`) e renomeia o fato para o código do recurso. As três ações herdam de
`TrashUseCaseBase` (`app/features/_shared.trash.base.ts`, template method de um nível): a subclasse
injeta repository, `ClockContract` e `I18n`, diz a `action` e escreve `notFound()`, `conflict()`,
`failure()` com argumentos literais e `output()` (presenter, ou `null` no `delete`). O repository
entrega `findWritable(id, trashed)` (nunca `findById`: o tenant pai lê os filhos e não os grava,
§4.14), `delete` que diz se a linha saiu (`Promise<boolean>`) e um `save` tipado (`Promise<void>` ou
`Promise<Either<Fato, void>>`): `left` do `save` é 500 e `delete` sem linha é 404, nunca 200/204 sem
gravar. A subclasse do recurso com chave natural única entre os vivos sobrescreve `refused(fato)`, que
recebe o `left` do `save`, para o 409 `<RECURSO>_<COL>_TAKEN` do `unarchive` (#1166). Papel e policy
ficam no controller e no grupo de rotas, fora da base.

**Chave natural de recurso arquivável é única entre os vivos**: índice parcial `WHERE deleted_at IS NULL`,
nome `<tabela>_<col>_alive_key`. `unarchive` e lote recusam com 409 `<RECURSO>_<COL>_TAKEN` quando um vivo
já ocupa a chave (E2E).

**Revive-on-create** *(opinião da casa)* vale **só para a identidade da conta** (e-mail do usuário):
quando a linha que ocupa a chave está arquivada, `create` reaproveita a linha (desarquiva e sobrescreve)
em vez de responder 409 por um registro que o usuário não vê. Para o resto, o índice parcial acima.

### 4.9 Onde mora a lógica *(opinião da casa)*

| A lógica | Mora em |
|---|---|
| invariante, transição, cálculo do agregado | entidade ou value object (`domain.md` §1, §3) |
| consulta, recorte de linhas ou de colunas, "quem usa este arquivo" | método por intenção do repository (`domain.md` §5) |
| falar com o mundo de fora (SMTP, bucket, gateway, API de terceiro) | service com contrato (§5.3) |
| função pura sobre dado já em mãos, usada por 2+ ações | `_shared.<tema>.ts` do módulo; entre módulos, `features/_shared.<tema>.ts` |
| traduzir fato para `HTTPException` em 2+ ações do recurso | `_shared.<entidade>-refusal.ts` (`domain.md` §2) |
| montar a resposta a partir da entidade | presenter do recurso (`architecture.md` §10) |

- **`_shared` é só função pura**: não importa model, `db`, `drive`, repository concreto nem
  service. Função que passou a precisar de dependência migra para a casa dela. O `pattern:check`
  recusa `_shared` que importa model, `db` ou `drive` como valor.
- **Política que constrói a consulta é do repository.** "Posts publicados" (`paginatePublished`)
  é método por intenção, não service sem dependência que monta `Post.query()`, nem `_shared`
  que modifica uma query recebida (a feature não vê query).
- **Recorte de linha e recorte de coluna são perguntas diferentes**: quais registros aparecem é
  critério do repository; quais campos aparecem é o presenter.
- **Referência cruzada de FK é tabela declarativa** dentro da implementação do repository
  (`REFERENCES` coluna → tabela, §5.2), nunca arrays paralelos.
- **Teste de deleção**: se apagar o arquivo só move três linhas para o chamador, ele era
  passagem e não devia existir (`solid.md` §2).

### 4.10 Sessão e borda HTTP

**Autenticação nega por padrão.** Toda rota exige sessão, exceto as declaradas públicas **num
lugar só** (`middleware.public()` na rota ou no grupo do registro de rotas do Adonis; marca pública no
decorator do Fastify). O `authz:check` reprova rota nova que não está em nenhum dos dois, e em runtime a
rota sem porta responde 401 ("Negar por padrão no router", abaixo; no Fastify, `backend-fastify.md` §11).

**Sessão opcional é uma terceira classe.** Rota que responde a qualquer um e personaliza para quem
tem sessão (carrinho, vitrine com "meu pedido") leva `middleware.silentAuth()` e **não** leva
`auth()`. O `silent-auth.middleware.ts` já roda global (a checagem acontece em toda requisição);
o nome `silentAuth` no `router.named` é a marca declarativa que o gerador lê. No `openapi.json` a
rota sai com `security: [{ cookieAuth: [] }, {}]` (a alternativa vazia é o jeito do OpenAPI de dizer
"sessão opcional"), e o `authz:check` a classifica como `optional`, distinta de `anonymous` e de
`authenticated`. Precedência quando a cadeia tem mais de um: papéis, depois `auth()` (`authenticated`,
em qualquer ordem dos dois middlewares), depois `silentAuth()` (`optional`), depois nada (`anonymous`).
Rota que **exige** sessão nunca usa `silentAuth()`: o 401 é do `auth()`.
Fonte: `_doc-lib/adonisjs.md#guides/auth/session-guard` (página aberta: "Silent authentication", o
`silent_auth` não lança exceção e deixa `auth.user` disponível quando há sessão).

**Sessão por cookie.** *(Adonis)* Par de access tokens opacos (acesso curto, refresh longo) em
cookie `httpOnly`, emitidos pelo guard `cookie-access-tokens`; o refresh é **rotativo**: usar um
refresh apaga-o e emite outro, e o `DELETE` do token antigo é a seção crítica (dois refresh
concorrentes com o mesmo token: um ganha, o outro recebe 401) (`_doc-lib/adonisjs.md#guides/auth/access-tokens-guard`).
Refresh já consumido que volta é reuso: revoga a família inteira da sessão (detecção de reuso, RFC 6819,
opinião da casa fora da `_doc-lib`). A exceção é a corrida entre abas: o cookie de refresh é por origem, não
por aba, e o consumido que volta até `REUSE_GRACE_SECONDS` (10 s) depois da rotação recebe o mesmo 401 de
quem perde a corrida, sem revogar nada; passado isso, é reuso (`DECISIONS.md` #881). O limite do refresh conta pelo hash do token, não pelo usuário
(`DECISIONS.md` #363). O spec do refresh cobre, além da rotação e do reuso, o mesmo 401 para refresh
expirado, refresh depois do sign-out, access token no cookie de refresh (recusado pelo nome do token na
leitura e de novo no `DELETE` do consumo, sem gastar a sessão) e token forjado com formato válido (sem
revogar a família: forjar não é reuso) (`DECISIONS.md` #770).
*(Fastify)* JWT assinado com RS256 e `algorithms: ['RS256']` fixo na verificação, refresh como
registro revogável no banco (`backend-fastify.md`).

**Duração da sessão por mecanismo**, com os números no config (spec do config): Adonis (token opaco),
access 1 dia e refresh 7 dias; Fastify (JWT), access 15 min, refresh 7 dias e `sessionVersion` conferida a
cada requisição, porque o JWT não se apaga no servidor.

**"Lembrar de mim" e "sair de todos os aparelhos"** (`DECISIONS.md` #1030). O sign-in recebe `remember`:
sem ele, o cookie de refresh é de sessão do navegador (sem `Max-Age`) e morre ao fechar; com ele, dura o
refresh do config. `DELETE /authentication/sessions` (`authentication.sessions.revoke-all`) chama
`revokeAll` da conta e responde 204. A revogação total acontece também, sem pedido, na troca de senha,
de e-mail e de status; a troca de grupo ou de permissão não revoga, porque a capacidade é lida do banco a cada
requisição e vale na seguinte (§4.14, `DECISIONS.md` #1050, #1070: o `auth()` lê `PermissionRepository.slugsOf`). Peça de kit prevista: lote AB (autenticação).

- **Nome do cookie de sessão com prefixo**: `__Host-` quando o cookie é host-only (sem
  `COOKIE_DOMAIN`), `__Secure-` quando leva `Domain`, porque `__Host-` recusa `Domain`; nos dois o
  navegador exige `secure` e o `__Host-` exige `path: '/'`. O prefixo impede que um subdomínio
  plante o cookie (cookie tossing), e é o que o README do `@fastify/cookie` manda
  (_doc-lib/fastify-plugins.md#@fastify/cookie, `DECISIONS.md` #320). Em desenvolvimento sem HTTPS
  (`secure` falso) o cookie sai sem prefixo, que o navegador recusaria.
- **Atributos do cookie num lugar só**: em `config/session-token.ts` no Adonis (configuração, não
  service); no Fastify, em getters de `start/env.ts` lidos por `services/session/` (`DECISIONS.md` #339): `httpOnly`,
  `sameSite: 'lax'`, `path: '/'`, `secure` pelo getter de ambiente do leitor de ENV (nunca
  `process.env.NODE_ENV` solto), `domain` só com `COOKIE_DOMAIN` quando app e API ficam em hosts
  irmãos do mesmo domínio-pai. Sem `COOKIE_DOMAIN`, o cookie nasce host-only e o SSR do frontend
  nunca o recebe. `sameSite` é `'lax'`; vira `'none'` (sempre com `secure: true`) só quando o
  deploy põe app e API em **sites diferentes** (domínio registrável distinto, como o domínio
  próprio de cada cliente), decidido no boot por `SameSite.between` (`core/same-site.ts`), que
  compara o domínio registrável das URLs obrigatórias do app e da API e devolve `lax` para entrada
  ausente ou inválida (`DECISIONS.md` #363), nunca derivado de ENV ausente: configuração faltando cai em `lax`, porque `none` por engano
  manda o cookie em toda requisição de outro site. Com `none`, a checagem de origem (CSRF, abaixo)
  é a única barreira e é obrigatória (`_doc-lib/fastify-plugins.md#@fastify/cookie`).
- **Sessão morre no servidor**: logout, troca de senha e mudança de papel apagam os tokens da
  conta. Token que só expira não é logout.
- **Token de sessão nunca no corpo da resposta nem em `localStorage`**: o cookie viaja sozinho. O token de uso único de um rascunho (#367) sai no corpo, porque não é sessão.
- **Sem enumeração de conta.** Login, recuperação de senha, reenvio de confirmação e convite
  respondem igual (status, `code`, mensagem e tempo aproximado) para conta que existe e que não
  existe. "E-mail não cadastrado" é um oráculo de contas. Vale para o **cadastro**: e-mail já em
  uso não devolve 409 a quem não tem sessão; a resposta é a mesma do sucesso e o aviso vai para a
  caixa do dono do e-mail. Cobrança no `pattern:check`, regra `signup-conflict` (`DECISIONS.md` #930):
  controller e use-case em pasta `sign-up*/`, `register/`, `registration/` ou `registrations/`, em
  qualquer módulo, que importam `#repositories/user/` ou `#domain/user/` (a pasta escolhe o
  candidato; sem o usuário não é ação de conta, como a inscrição em evento), não chamam `HTTPException.Conflict`, não põem `status(409)`, não citam código
  `*_ALREADY_EXISTS`, `*_IN_USE` ou `*_TAKEN` (literal ou constante), não chamam `X.<campo>Taken()` e
  não chamam método do `features/_shared.*.ts` importado que devolva conflito (a recusa mora lá). Login com conta inexistente ainda roda a verificação de hash contra um
  hash fixo, para o tempo de resposta não separar os dois casos.
- **Link compartilhável é token opaco** (pedido, certificado, convite, recuperação): gerado com
  `randomBytes`, guardado como hash, com expiração; nunca o id interno na URL. Link de e-mail que
  **concede** algo (confirmar, recuperar, convite) é token aleatório de **uso único** guardado por digest,
  com validade; URL assinada (`signedUrlFor`) só para o que se reabre sem efeito.
- **Recuperação de senha por código de 8 dígitos** (`DECISIONS.md` #1029):
  `authentication/passwords/{request,validate,reset}`. O código é guardado em hash, um ativo por conta (o
  novo invalida o anterior), com tentativas contadas por conta; o `reset` faz claim atômico do código e
  chama `revokeAll`; a resposta do `request` é igual com e sem conta (E2E de enumeração). Peça de kit
  prevista: lote AB. Id público de
  registro é UUID ou ObjectId, nunca inteiro sequencial.

**CSRF** *(opinião da casa sobre a doc)*. Com sessão em cookie, `SameSite=Lax` é o mínimo e não
basta: um subdomínio irmão comprometido é *same-site* e envia o cookie. Por isso
`app/middleware/origin.middleware.ts` aceita `Origin` na mesma allowlist do CORS, ou `Sec-Fetch-Site`
em `same-origin` ou `none`, em todo método que não é `GET`/`HEAD`, **antes do bodyparser**, e nenhum
`GET` altera estado. Sem os dois, 403. Não há bypass em desenvolvimento, e `same-site` é recusado,
porque reabre a porta do subdomínio irmão (`DECISIONS.md` #353). O middleware lança `HTTPException`:
não é regra de negócio, e o `Either` não chega ali. A checagem não olha `Content-Type` nem presença de corpo: `text/plain`,
`multipart/form-data` e `POST` vazio passam pelo navegador sem preflight e são justamente o vetor.
Requisição de escrita sem `Origin` e sem `Sec-Fetch-Site` é recusada (403 com `code`); cliente
servidor a servidor legítimo (webhook, integração) entra por rota própria com assinatura (§4.11),
declarada pelo nome em `signedRoutes` de `config/cors.project.ts` (ponto de extensão): o middleware
a deixa passar só sem rastro de navegador (sem `Origin`, `Sec-Fetch-Site`, cookie nem
`Authorization`), e a assinatura é conferida no use-case. Nunca por subclasse do middleware nem por
`app.config.set('cors', ...)` em runtime; cabeçalho a mais do preflight entra em `headers` do mesmo
arquivo (`DECISIONS.md` #864). O exemplo da doc desliga o CSRF do Shield pensando em token em cabeçalho
(`_doc-lib/adonisjs.md#guides/security/securing-ssr-applications`); a casa também o desliga, porque
a checagem de origem cobre o caso do cookie sem token de formulário. Token CSRF só entra se houver
formulário HTML servido por outro site do mesmo domínio-pai.

Nenhuma rota fica isenta da checagem de origem **por nome**, nem o refresh: quem chama sem navegador e não
é assinado (o SSR do frontend) manda `Origin` igual à URL do site. O `origin.middleware.e2e.spec.ts` do kit
percorre `router.toJSON()`, manda a cada rota de escrita (as do projeto incluídas) uma origem fora da lista
e reprova a que não responde 403 `ORIGIN_NOT_ALLOWED` (`DECISIONS.md` #1118). Na cadeia do kernel nenhum passo
antes da origem faz I/O; o `start/kernel-order.unit.spec.ts` do kit confere a ordem (subsequência, e só o
que não faz I/O antes da origem).

**Negar por padrão no router** *(Adonis)*: o middleware de router `session-required`
(`app/middleware/session-required.middleware.ts`), depois do `route-params` e **antes do bodyparser**,
responde 401 `AUTHENTICATION_REQUIRED` a toda rota cuja cadeia não nomeia uma porta: `auth()`,
`silentAuth()`, a marca pública `middleware.public()` (`public.middleware.ts`, que não faz nada na
requisição) ou `documentation()`, que é a própria guarda (404). A decisão lê só os nomes da cadeia da rota
casada, nunca a sessão: o `silent-auth` global preenche a sessão em toda rota, e "tem sessão" deixaria
qualquer conta entrar na rota que esqueceu o `auth()`; por isso o 401 vale também para quem está logado e
não precisa esperar o corpo. Papel sozinho (`platform()`, `staff()`, `role()`) não é porta. Toda rota pública
do `start/routes.ts` leva `middleware.public()` (login, refresh, health, versão, vitrine, webhook assinado).
O `session-required.middleware.unit.spec.ts` percorre `router.toJSON()` e reprova a rota sem porta e a que é
pública e de sessão ao mesmo tempo; o `e2e` prova o 401 pelo kernel real, com sessão e com corpo acima do
limite; o `authz:check` continua sendo o par estático (`DECISIONS.md` #1112). O kernel é arquivo do kit e o
`start/routes.ts` é do projeto: o `sync-to-project.mjs` lê o `routes.ts` e acusa `rota-sem-porta:` (sai 1, e o
`--check` reprova) enquanto houver rota sem porta escrita na rota ou no grupo (`DECISIONS.md` #1119).

**CORS** com lista explícita de origens vinda do ENV e `credentials: true`; nunca `*`, nunca
refletir `Origin` sem conferir; métodos e `exposeHeaders` só os usados
(`_doc-lib/adonisjs.md#guides/security/cors`).

**Rate limit nomeado**, um `limiter.define` por política, citado na rota
(`_doc-lib/adonisjs.md#guides/security/rate-limiting`; *(Fastify)* `@fastify/rate-limit`, §5 de
`backend-fastify.md`). As políticas das rotas do kit moram em `start/limiter.base.ts`, que o sync
sobrescreve; `start/limiter.ts` só acrescenta as do projeto e nunca redefine uma do kit, e a rota
importa cada política do arquivo que a declara:

- Obrigatório em toda rota que aceita escrita sem sessão: sign-in, sign-up, recuperação de senha,
  reenvio de e-mail, código de verificação (OTP), upload anônimo (onde existir, §5.4).
- Obrigatório também em rota **cara** ou **sensível**, mesmo autenticada: chamada a IA, envio de
  e-mail ou SMS, exportação, geração de relatório, criação de cobrança (pagamento), refresh de
  sessão e troca de e-mail ou senha (`PUT /account`). Limite por usuário, para um usuário não esgotar a cota de todos.
- **Toda porta que confere senha gasta o mesmo balde da conta, e só no erro** (`DECISIONS.md` #989).
  O controller de `PUT /account/profile` roda o use-case dentro de `PasswordAttempts.penalize`: só a
  `currentPassword` errada (`CURRENT_PASSWORD_INVALID`) consome um do balde em que o login cai para a
  conta (`LimiterKey.passwordCheck`, `signInAccount_signin-user:<id>`, com as opções de
  `ThrottleRule.ACCOUNT_BUDGET`, as mesmas do `signInAccountThrottle`), e com o balde esgotado a troca
  responde 429 sem conferir. Pedido sem `currentPassword` não passa pelo balde: quem só sabe o e-mail e
  esgotou o login não trava as outras edições do dono. Senha certa não gasta e limpa a contagem, como o `penalize` da página
  (_doc-lib/adonisjs.md#guides/security/rate-limiting, https://docs.adonisjs.com/guides/security/rate-limiting,
  "Preventing brute-force login attacks"). Um teto que contasse toda edição travaria o login depois de
  20 edições; um teto próprio daria ao cookie roubado um segundo orçamento (CWE-307). O
  `accountThrottle` fica para a escrita da conta que não confere senha (a confirmação da troca de e-mail).
- Política pronta do kit para cada caso, antes de escrever uma em `start/limiter.ts` (`DECISIONS.md` #926):
  fluxo da conta (sign-up, recuperação, reenvio) → `signUpThrottle`; outra escrita sem sessão (formulário
  público, contato, registro anônimo, denúncia) → `anonymousWriteThrottle`, por IP com `blockFor`, ou por
  usuário quando a rota lê a sessão (só com `silentAuth()` antes do throttle na rota; depois dele conta
  sempre por IP); rota cara autenticada (IA, exportação, importação,
  gateway de pagamento, teste de conexão) → `costlyThrottle`, por usuário, um balde para todas, ou
  `CostlyThrottle.define('<escopo>')` declarado em `start/limiter.ts` (escopo `shared` é reservado e o
  `define` o recusa) quando a cota daquela porta não pode
  se misturar com as outras (o chat de IA não come a exportação). Teto diferente do kit é política própria
  do projeto, com nome próprio.
- **Chave de limite por endereço agrupa IPv6 em /64** e desfaz o IPv4 mapeado (`::ffff:`); chave por conta
  é digest, nunca o login em claro (spec do `limiter.base.ts` do kit).
- Sign-in com chave dupla: IP **e** conta (e-mail normalizado), com `blockFor`. Só por IP, quem tem
  muitos IPs passa; só por e-mail, dá para trancar a conta de alguém de propósito.
- Mais de uma réplica: contador em Redis.
- Excedeu: 429 com `code` estável, no envelope de §4.5, e o bloqueio vai para o log com a tag da rota e a chave do
  limite (sem o e-mail em claro, §5.5). Pico de 429 é sinal de ataque e entra no alerta do projeto
  (`docs/SECURITY.md`).
- **`trustProxy` para a topologia real** (sub-rede do proxy, `TRUSTED_PROXIES` no ENV), nunca
  `true` às cegas nem número de saltos, que o Fastify desativou por não validar o vizinho imediato
  (_doc-lib/fastify.md#Reference/Server): sem ele o limite conta o IP do proxy e vira global; com `true`
  exposto, o cliente forja `X-Forwarded-For`.

**Cabeçalhos de segurança na raiz**: Shield (`csp`, `xFrame`, `contentTypeSniffing`) no Adonis,
`@fastify/helmet` no Fastify. HSTS fica no default, sem `preload`; `preload` só com decisão
registrada.

**Ordem da cadeia** *(opinião da casa)*: id de requisição e logger → cabeçalhos de segurança →
CORS → origem (CSRF) → parâmetro de rota sem byte de controle (404, `route-params.middleware.ts`,
`DECISIONS.md` #967) → rota sem porta (401, `session-required.middleware.ts`, #1112) → limite global, se
houver → parser de corpo com teto → autenticação →
papel (grupo) → limite da rota → policy (controller) → validator → use-case. Cada middleware faz
uma coisa e termina em `await next()`, a forma de todos os exemplos da página
(`_doc-lib/adonisjs.md#guides/basics/middleware`, https://docs.adonisjs.com/guides/basics/middleware).
A saída cedo vira `if` em volta do `throw`, nunca `return next()`: o `NextFn` é
`() => Promise<any> | any` (`@poppinss/middleware` 3.2.7, reexportado por `@adonisjs/core` 7.6.0), e
devolver o resultado dele cai no `no-unsafe-return` do lint do kit; sem `await` no corpo, o
`require-await` reprova o `async`. O parser de corpo tem teto explícito por grupo; corpo cru só na
rota de webhook que confere assinatura (§4.11).

### 4.11 Webhook, idempotência e transação

**Idempotência explícita** em operação atrás de rede não confiável *(opinião da casa)*: finalizar
upload, confirmar pagamento, processar webhook, aceitar convite. A segunda chamada com o mesmo
identificador é sucesso que devolve o mesmo resultado, nunca erro (`complete` duas vezes devolve
o mesmo registro; cancelar um `PENDING` já cancelado não falha).

- **Claim atômico**, nunca "ler e depois gravar": a transição é um `UPDATE … WHERE status =
  'PENDING'` (ou `findOneAndUpdate` condicional no Mongo) num método por intenção do repository
  (`claimPending`), e o número de linhas afetadas diz quem ganhou
  (`_doc-lib/mongodb.md#crud/compound-operations`). `find` antes do `insert` perde a corrida.
- A garantia final é o **índice único** no banco: a violação vira sucesso idempotente, não 500.

**Webhook de entrada** *(opinião da casa; página do provedor não conferida)*:

1. **Assinatura antes de tudo.** HMAC sobre o **corpo cru**, comparado em tempo constante
   (`timingSafeEqual`), com janela de timestamp, antes de qualquer leitura de banco. Assinatura
   inválida: 401, sem tocar em nada. A peça é do kit: `WebhookSignature` (`app/core/webhook-signature.ts`),
   modo `hmac` (SHA-256 do corpo cru, `<timestamp>.<corpo>` com janela de 300 s) e modo `token` (o
   segredo devolvido num cabeçalho, como o Asaas); o adapter do provedor diz os nomes dos cabeçalhos.
   Corpo cru é `request.raw()`, que o bodyparser guarda também para JSON; reserializar o corpo lido
   muda espaço e ordem e quebra a assinatura (`_doc-lib/adonisjs.md#guides/basics/body-parser`,
   `DECISIONS.md` #978).
2. **Inbox de chave única.** O evento é gravado numa tabela-inbox com índice único na chave natural
   do provedor (id do evento) **antes** do efeito; reentrega bate no índice e é no-op 2xx.
3. **Resposta rápida.** 2xx assim que o evento está gravado; o efeito roda fora da requisição
   (fila, §4.12). Falha ao gravar responde 5xx para o provedor reenviar.
4. **Fora de ordem é normal.** Antes de aplicar, o handler compara um watermark (`eventAt` contra
   o último aplicado) ou busca o estado atual na API do provedor; evento velho não desfaz estado
   novo.

**Recurso limitado: corrida resolvida no banco** *(opinião da casa; `DECISIONS.md` #242)*. Todo fluxo
que lê, decide e grava sobre algo finito (estoque, cupom, saldo, crédito, vaga, convite, horário de
agenda, contador) assume que duas requisições iguais chegam no mesmo milissegundo. A proteção mora no
banco, nesta ordem de preferência:

1. **índice único** que impede o registro duplicado (reserva por horário, cupom por usuário);
2. **escrita condicional atômica** num método por intenção do repository
   (`UPDATE stock SET qty = qty - 1 WHERE id = ? AND qty > 0`, ou `findOneAndUpdate` com o filtro no
   Mongo), e o número de linhas afetadas decide: zero vira `left` 409;
3. **transação com lock da linha** (`forUpdate()`, `findByIdForUpdate`) quando a regra precisa ler
   mais de um valor antes de decidir.

Contrato: `forUpdate()` no select query builder e a transação gerenciada do Lucid
(`_doc-lib/lucid.md#select-query-builder`, `#transactions`); no Mongo, operação composta atômica
(`_doc-lib/mongodb.md#crud/compound-operations`: "combine read and write operations in a single atomic
statement") e índice único (`#indexes`).

Redis, fila, lock em memória, mutex no processo e leitura de cache **não** protegem: o lock em memória
não vale com duas réplicas, e o lock com expiração solta antes de a escrita acabar. Só entra se o
banco não resolve, com o motivo em `docs/DECISIONS.md`. Desabilitar o botão no frontend é conforto
de quem clica, não proteção (`frontend.md` §4). Toda escrita dessas tem o E2E de duas requisições
simultâneas (§7).

**Chave de idempotência de entrada** *(DECISIONS.md #844)*: rota que cria pedido, cobrança ou pagamento
aceita o cabeçalho `Idempotency-Key` (UUID gerado pelo cliente uma vez por intenção de compra,
reaproveitado no retry) e devolve a mesma resposta quando ele se repete. Chave nunca é dado pessoal
(e-mail, CPF). A chave de saída para o gateway é a de §5.3. É o bloco opcional `idempotency` do kit
(`--com=idempotency`): sem a escolha o sync não leva a tabela, o repository, o middleware nem o comando,
e o `--check` não cobra nada dele; a chave `IDEMPOTENCY_TTL_HOURS` é do catálogo de todo projeto (§6.2).
**Chave natural do domínio vence o cabeçalho**: quando a operação já tem id próprio (o id do lote, o id do
pedido), a unicidade dele resolve, e o middleware fica para quando não há chave natural. No frontend, a
chave nasce uma vez por intenção (`frontend.md` §4, `DECISIONS.md` #1026).

- **Onde liga.** Middleware nomeado, na rota, depois de `auth` e do tenant (a chave pertence à conta e ao tenant
  que eles resolvem): `.use(middleware.idempotency({ required: true }))`. O kit não o põe em rota nenhuma; cada
  projeto escolhe as suas. `required: false` deixa a rota rodar sem a chave e só protege quem a manda.
- **Quem ganha, o banco decide.** `IdempotencyRepository.claim` é **um** `INSERT ... ON CONFLICT (tenant_id, key)
  DO UPDATE ... WHERE expires_at < now() RETURNING id` sobre `UNIQUE NULLS NOT DISTINCT (tenant_id, key)`
  (migration `1700000000100`): chave livre é inserida, chave vencida é retomada na mesma instrução, chave viva
  torna o `WHERE` falso e nada volta, e só então o repository lê quem a tem. Sem leitura antes da escrita, duas
  requisições do mesmo milissegundo têm exatamente um vencedor; o `NULLS NOT DISTINCT` faz a chave sem tenant
  (a da plataforma) colidir como as outras, o que um índice único comum deixaria passar (PostgreSQL 15+). Sem
  entrada na `_doc-lib` (não coberto), páginas oficiais lidas:
  https://www.postgresql.org/docs/16/sql-insert.html, "ON CONFLICT Clause" (`DO UPDATE` garante o resultado
  atômico de inserir ou atualizar, mesmo sob concorrência), e
  https://www.postgresql.org/docs/16/sql-createtable.html, `UNIQUE` com `NULLS NOT DISTINCT`.
- **As duas fases do middleware.** Antes de `next()` ele toma a chave; na volta de `next()` lê o que a rota
  respondeu e guarda (`complete`) ou solta a chave (`release`)
  (`_doc-lib/adonisjs.md#guides/basics/middleware`, https://docs.adonisjs.com/guides/basics/middleware,
  "downstream" e "upstream"). "Mesma requisição" é o SHA-256 de rota + URL + `request.raw()` (o corpo cru que o
  bodyparser guarda; conferido no tipo instalado de `@adonisjs/http-server`, a página do guia não o descreve); em
  `multipart` não há corpo cru e valem os campos já lidos, sem os arquivos.
- **Códigos.** Sem o cabeçalho com `required`: 400 `IDEMPOTENCY_KEY_REQUIRED`. Cabeçalho que não é UUID: 400
  `IDEMPOTENCY_KEY_INVALID`. Chave já usada em outra rota, outro corpo ou **outra conta**: 422
  `IDEMPOTENCY_KEY_MISMATCH` (erro do cliente; a resposta guardada nunca vai para quem não a pediu). Chave em
  `PROCESSING`: 409 `IDEMPOTENCY_IN_PROGRESS` com `Retry-After: 1`. Chave `COMPLETED` com a mesma requisição:
  o status e o corpo da primeira vez, com `Idempotent-Replayed: true`.
- **O que fica e o que solta.** Resposta abaixo de 500 (inclusive recusa de negócio, 4xx lançada como
  `HTTPException`) é o resultado da requisição e se repete igual. 5xx, ou erro que ninguém tratou, solta a chave
  para o retry rodar. **Falha segura:** processo que morre no meio deixa a chave `PROCESSING` até `expires_at`
  (`IDEMPOTENCY_TTL_HOURS`, padrão 24); nesse tempo o retry recebe 409 em vez de um segundo efeito. Corpo que não é
  dado simples (stream, buffer) não se guarda: o replay devolve o status com corpo vazio.
- **Retenção.** `node ace idempotency:purge` apaga o que passou de `expires_at`. Só mantém a tabela pequena: o
  `claim` já retoma a chave vencida sozinho, então a varredura atrasada não afeta a correção. O ambiente a repete
  (cron do host), como o `audit:purge`.

**Transação**: mais de uma escrita, uma unidade de trabalho (`domain.md` §6; neste arquivo, §4.2). Efeito
externo (e-mail, cobrança) nunca fica dentro da transação do banco: ou vai depois do commit, por
evento ou fila, ou o fluxo é idempotente para poder repetir.

### 4.12 Fora da requisição: evento, fila e comando

- **Evento de domínio** é valor que a entidade devolve; o despacho é pelo emitter do framework
  (`emitter.emit('post:archived', { postId })`), **só para efeito colateral que tolera perda**
  (e-mail de boas-vindas, aviso)
  (`_doc-lib/adonisjs.md#guides/digging-deeper/emitter`). Payload só de ids e primitivos, nunca
  entidade nem model; listener idempotente; teste com `emitter.fake()` + `assertEmitted`. Evento
  não é canal entre features: o que uma ação precisa de outra sobe para domínio, repository ou
  service. A doc avisa: evento demais deixa o fluxo impossível de seguir.
- **Efeito que não pode se perder** (cobrança, estoque, entrega de webhook de saída) vai por
  **fila** (`app/jobs/`), nunca por emitter em memória. Payload de job só de ids, validado por
  schema (Zod; VineJS no Adonis) no consumidor (`typescript.md` §2; *(Fastify)* `backend-fastify.md` §9). Falha final do
  job é registrada no registro (`failedAt`, `failureCode`) para reprocessar.
- **Fila só com o worker no ar** (`DECISIONS.md` #295 e #856). Com SMTP configurado,
  `mail.sendLater()` usa Redis quando `REDIS_URL` tem valor e PostgreSQL quando fica vazio.
  O banco recebe `queue_jobs` e `queue_schedules` via migrations do bloco de e-mail. A fila só
  vale junto com o processo
  `node ace queue:work` rodando como serviço próprio; sem ele o job é gravado e ninguém o consome.
  A página manda subir o worker como processo separado do servidor web, mantido pelo orquestrador
  (_doc-lib/adonisjs.md#guides/digging-deeper/queues, https://docs.adonisjs.com/guides/digging-deeper/queues,
  aviso de "Running the worker"); o messenger em memória do mail perde o e-mail no restart e não serve
  em produção (_doc-lib/adonisjs.md#guides/digging-deeper/mail,
  https://docs.adonisjs.com/guides/digging-deeper/mail, "Queueing emails"). No Coolify, o worker é
  um recurso a mais (`tooling.md` §8.3).
- **Imagem enviada vira versão web por fila** (bloco `image-processing`, `DECISIONS.md` #968 e #969). O
  `complete` do upload emite `storage:uploaded` (`start/events.ts`, payload só do id); o listener do bloco
  despacha o `OptimizeImageJob`, que relê a linha e chama `StoragesFileOptimizeUseCase`: teto de 50 MP
  (bomba de pixels) e de 30 MB lidos, `autoOrient`, redução a 2048 px, WebP sem metadado (EXIF/GPS), escrita
  numa chave nova, `claimOptimization` condicional e só então o original sai do bucket. Arquivo de cliente final
  (comprovante Pix, #400) não se otimiza: o SHA-256 dos bytes é o que o amarra a uma cobrança. Sem coluna: a chave
  `<original>.web.webp` é o estado, e dela sai a chave do original que a retentativa apaga de novo se o
  primeiro `discard` falhou. Imagem animada (WebP com mais de um quadro, APNG) fica como veio. O listener
  não espera o job: o `complete` responde na hora, e uma falha do despacho só vai para o log. Com o
  adaptador `sync` (sem Redis nem SMTP) o job roda no processo da API, sem retentativa (o `sync` do
  `@boringnode/queue` 0.9 repete em laço com espera), sob a catraca de dois decodes; ali uma falha do
  `discard` do original depois do claim não se repete e o original pode ficar no bucket, e quem o
  recolhe é uma nova execução do job para o arquivo (`replacedPath` o apaga em qualquer execução). O kit
  ainda não varre o bucket por prefixo atrás de objeto sem linha: o `storages:prune` só lê linhas
  (_doc-lib/sharp.md, "Decisões que a doc impõe").
- O mensageiro do e-mail cifra a mensagem compilada com `APP_KEY` e um propósito próprio antes de
  enfileirar. API e worker usam a mesma chave. O worker consegue consumir mensagens antigas do Redis
  durante a atualização e omite a resposta do SMTP dos erros registrados, pois ela pode conter o
  destinatário.
- **Corpo do e-mail só pelo layout comum** (`DECISIONS.md` #947, #948). Todo e-mail do bloco `mail` sai
  de `MailLayout.render()` (`app/services/mail/mail-layout.ts`): o chamador passa assunto, parágrafos,
  código e link como texto, nunca HTML; o layout escapa todo valor interpolado, recusa link fora de
  `http:`/`https:` (sobra só o rótulo) e escreve a alternativa em texto puro, os dois corpos inline que a
  página documenta (_doc-lib/adonisjs.md#guides/digging-deeper/mail,
  https://docs.adonisjs.com/guides/digging-deeper/mail, "Email contents"). Os textos fixos são chave de
  `resources/lang/<l>/email.json`; a marca (nome no rodapé, cores) é `config/mail.project.ts`, ponto de
  extensão do projeto, neutro no kit.
- **Redis fora do ar segura a requisição.** Com `REDIS_URL` apontando para um Redis inacessível, o
  `sendLater` de uma ação fica dezenas de segundos em novas tentativas de conexão (o
  `maxRetriesPerRequest` de 20 do ioredis), o frontend desiste antes pelo próprio teto de tempo e
  mostra falha de conexão, e o registro já foi gravado mesmo assim. Fazer o enfileiramento falhar rápido quando o Redis
  cai ainda não tem regra nem doc conferida: pendência registrada em `CHECKLIST.md`.
- **Fila**: o adaptador `database` liga quando qualquer bloco que enfileira está ligado (mail,
  image-processing), não só o SMTP (`QueueMode.adapters(redisUrl, { mail, imageProcessing })`,
  `DECISIONS.md` #1024). Falha final de job que muda um registro marca o registro (`failedAt`,
  `failureCode`); a exceção escrita é o `optimize-image`, cujo original continua servido (`DECISIONS.md`
  #1036). Payload de job que não valida não se repete: sai sem retentar e loga uma linha. `jobId` vem do
  `IdGeneratorContract` ou da chave natural, nunca de `Math.random` (`pattern:check` em `services/**` e
  `jobs/**`; peça de kit prevista: lote U).
- **Comando de CLI** reusa o use-case pelo container (nunca regra própria), com a dependência por
  `@inject()` no método `run`, como a página documenta ("Using dependency injection"). A exceção é o
  import no topo que carregaria o app antes do boot, escrita no comando com o motivo (`DECISIONS.md`
  #1031); o kit ainda não usa `@inject()` nos comandos e migra. Aceita
  `--dry-run` quando grava dado (só loga o que faria): default `false` no que o cron roda, `true` em
  remodelagem manual. Segredo de operador entra por `prompt.secure`, nunca por flag (`DECISIONS.md`
  #348). É repetido pelo **cron do orquestrador**: no Coolify, a *Scheduled Task* do recurso da API,
  com a lista gerada por `scripts/scheduled-tasks.mjs` (`tooling.md` §8.3, `DECISIONS.md` #949). Nada de
  `setInterval` no processo web: morre no primeiro deploy e roda N vezes com N réplicas
  (`_doc-lib/adonisjs.md#guides/ace/creating-commands`, `#guides/ace/flags`).

### 4.13 Migration de banco *(opinião da casa)*

- **Mudança em produção em dois passos (expandir e contrair).** Coluna nova nasce anulável; backfill
  em lote; `NOT NULL` numa migration seguinte. Coluna removida só sai depois do deploy que parou de
  lê-la. Renomear é adicionar, copiar, trocar a leitura, remover.
- **Perda de dado é explícita**: migration que apaga dado é autorizada à parte, nunca contração
  implícita, e o `down` dela não tem efeito, com um comentário dizendo que o dado não volta. Não
  lança: o teardown de `testUtils.db().migrate()` roda `migration:reset` e chama todo `down`, e um
  `down` que lança quebra a suíte. Em produção o rollback já recusa (`DECISIONS.md` #291, #377).
- **Migration não importa model**: lê e escreve por `this.db.from(...)`/`this.schema` cru. O model
  muda depois (coluna, scope, hook) e a migration antiga, que roda de novo em banco novo, quebra ou
  faz outra coisa (achado do academy, 2026-11-09).
- **Tabela criada na branch tem a forma inteira numa migration só**: antes do merge, corrige-se a
  migration da branch em vez de empilhar migrations corretivas da mesma tabela.
- **A virada é o primeiro dado real** (`DECISIONS.md` #297). Enquanto nenhum banco guarda dado que
  alguém precisa manter, só existem migrations de `create`, uma por tabela com a forma inteira, e
  achatar as que já existem é permitido (`migration:fresh` em cada ambiente depois). Do primeiro
  dado real em diante, toda mudança de schema é migration nova de alteração, em expandir e contrair
  (o primeiro item desta lista, em dois deploys), e migration que já rodou nunca se edita: o Lucid
  registra cada arquivo em `adonis_schema` e roda cada um uma vez só por banco, então a edição não
  chega a banco nenhum que já a aplicou e o schema de produção diverge do de quem sobe do zero
  (_doc-lib/lucid.md#migrations, https://lucid.adonisjs.com/docs/migrations, "Overview"). O projeto
  marca a virada com data numa linha do próprio `docs/DECISIONS.md`.
- **Achatar se prova pelo schema** (`DECISIONS.md` #309). Antes de apagar as migrations de
  alteração, `pg_dump --schema-only` do banco migrado pela série antiga; depois, o mesmo dump do
  banco migrado do zero pela série nova. O `diff` dos dois não mostra nada além das linhas
  `\restrict` e `\unrestrict`, que o pg_dump recente escreve com um token aleatório a cada
  execução: ordem, nomes de índice e de restrição batem. O `database/schema.ts` regenerado também
  sai idêntico. O PR traz o comando e o resultado, e avisa que cada ambiente precisa de um
  `migration:fresh` à mão, uma vez, porque as migrations registradas lá deixaram de existir.
  *(Página do `pg_dump` não conferida: postgresql.org recusado pelo proxy desta sessão; sem entrada
  em `_doc-lib`.)*
- **Migration nova sai do `node ace make:migration`** com o nome gerado; o timestamp é único e maior que o
  último do kit; a que rodou não se renomeia (`pattern:check` `migration-name`; peça de kit prevista: lote U).
- **Depois da virada, migration que não é `create_*_table` só entra com a linha da virada** em
  `docs/DECISIONS.md`; sem ela, a mudança de tabela vai para a migration de criação (achatar).
- **Migração de dado que dá direito** (papel, capacidade, permissão) roda uma vez por banco e nunca de
  novo: rodar de novo devolve o direito que alguém tirou depois.
- **SQL cru tem nome explícito**: `check`, índice parcial, de expressão, função e trigger levam
  `<tabela>_<coluna|regra>_<sufixo>` (`_check`, `_key`, `_index`, `_alive_index`); o `down` remove pelo
  nome com `if exists`; função é `create or replace`; trigger só para garantia, nunca regra de negócio
  (`pattern:check`; peça de kit prevista: lote U).
- **Migration do kit nunca se edita no projeto**: o projeto com dado escreve a equivalente com timestamp
  posterior e confirma no sync com `--ack-extension`.
- **Migration que lê ou escreve dado tem spec** em `tests/migrations/<nome>.e2e.spec.ts`: estado antes,
  `up`, estado depois, e `up` de novo não muda nada (`DECISIONS.md` #380). Migration com `this.defer` ou
  `this.db` sem spec reprova no `pattern:check`. O molde é `tests/migrations/data-migration.e2e.spec.ts`
  do kit, com os quatro passos sobre uma tabela de rascunho, e o `up` roda por
  `MigrationFixtures.up(<Migration>)` (`tests/migration-fixtures.ts`): a migração de dado mora em arquivo
  próprio, só com `this.defer`, e por isso roda de novo sobre o banco já migrado da suíte
  (`DECISIONS.md` #1117).
- **Migration que cria único sobre dado existente** lista as duplicatas e falha; não apaga nem renomeia
  sozinha.
- Invariante no banco (índice único, `NOT NULL`, FK, `check`): §4.4.
- O comando de deploy da plataforma roda `migration:run --force` (no Coolify, o
  *Post-deployment command*); o `Dockerfile-production` não tem `ENTRYPOINT` que migra
  (`tooling.md` §8.2).
- **Em produção a migration só anda para frente** (`DECISIONS.md` #291). `config/database.ts` liga
  `migrations.disableRollbacksInProduction: true` em toda conexão: com `NODE_ENV=production`,
  `migration:rollback`, `migration:reset` e `migration:refresh` recusam rodar, mesmo com `--force`.
  Desfazer uma migration já aplicada é escrever outra que a reverte
  (_doc-lib/lucid.md#migrations, https://lucid.adonisjs.com/docs/migrations, "Disable rollback in
  production"). O comando de deploy é só `migration:run`; `refresh`, `reset` e `fresh` nunca entram
  nele, porque rodariam a cada merge na `main`. O `migration:fresh` não chama `down` (apaga as
  tabelas e migra de novo) e por isso escapa da trava: limpar o banco de propósito é `fresh`, uma
  vez, à mão, pelo terminal do container. Um `refresh` no *Post-deployment* reverte toda migration
  a cada deploy, e cada `down` de criação é um `DROP TABLE`.
- *(Fastify)* A migration é script standalone (§7), sem comando de rollback nem de refresh; trava
  equivalente à do Lucid: não coberto. O script de deploy só aplica as pendentes.
- **Multi-tenant em projeto que já tem dado** (`DECISIONS.md` #390, #394). As migrations do kit
  (`cities`, `tenants`, `tenant_memberships`, `tenant_id` em `storages`, `platform_role` e
  `active_tenant_id` em `users`) só chegam a projeto novo; o projeto existente escreve as dele, de
  alteração, nesta ordem e em dois deploys:
  1. **Expandir** (deploy 1): cria `cities`, `tenants` e `tenant_memberships` como no kit, com
     timestamp **depois** do da migration que cria `users` no projeto (a FK de `tenant_memberships`
     aponta para ela; as datas `1700000000005`/`6` do kit só servem a projeto novo, relato do
     adacaibs); em toda
     tabela de tenant (a lista do projeto em `docs/ARCHITECTURE.md`), `tenant_id` **anulável** com FK
     para `tenants` e `onDelete('RESTRICT')`; em `users`, `platform_role` anulável e
     `active_tenant_id`. O código desse deploy já grava `tenant_id` em toda escrita.
  2. **Backfill**, na ordem do *Post-deployment* `migration:run` → `db:seed` → backfill: o backfill
     precisa do tenant que o seed cria, então não é migration que roda no mesmo `migration:run` antes
     do seed; é um comando `ace` do projeto (`node ace tenant:backfill`, idempotente) chamado depois
     do seed, ou uma migration de dado que entra só no deploy seguinte (relatos do curupira e do
     adacaibs). O seeder de cidades e o de tenant rodam com o `TENANT_PROJECT.seed` do
     `config/tenant.project.ts` (nome, slug, cidade `benjamin-constant` e tipo), `null` por padrão e
     **sem default no kit** (#329: um nome escrito no kit semearia o cliente errado em todo projeto;
     não é chave de ENV, #782); o backfill copia o id
     desse tenant para toda linha com `tenant_id` nulo, em lote, cria um vínculo por
     conta com o papel que a conta tinha em `users.role` e põe `OWNER` em `platform_role` só da
     conta do dono. Lê e escreve por `this.db`, nunca por model.
  3. **Contrair** (deploy 2): `tenant_id` e `platform_role` `NOT NULL`; `users.role` sai; todo índice
     e toda unicidade de tabela de tenant passam a começar por `tenant_id` (`unique(['tenant_id',
     'slug'])` no lugar de `unique('slug')`, índice parcial e trigram com `tenant_id` na frente),
     porque toda consulta corta por ele primeiro. O índice de uma FK de coluna única segue a mesma
     regra quando a listagem filtra por ela dentro do tenant (`index(['tenant_id', 'team_id'])`);
     FK usada só por join e por `onDelete` fica com o índice só na coluna (relato do interclasse).
     Arquivo já no bucket não muda de chave: o prefixo
     do tenant (§4.14) vale para o que sobe depois do deploy 1.

- **Identidade por celular em projeto que já tem dado** (`DECISIONS.md` #396). A migration do kit
  (`email` anulável, `phone` anulável e único, os dois `check`) só chega a projeto novo; o projeto
  existente escreve a dele, de alteração, em dois deploys:
  1. **Expandir** (deploy 1): `users.phone` anulável e único (`varchar(14)`); `users.email` perde o
     `NOT NULL`; os `check` `users_phone_e164` e `users_contact_required` (`email is not null or
     phone is not null`), que já vale para toda linha existente, porque nenhuma tem e-mail nulo
     (confira com `select count(*) from users where email is null and phone is null`). O código desse deploy já lê e grava os dois, e
     `POST /authentication/sign-in` aceita `login` **e** o `email` antigo por um período (o
     formulário do deploy 1 ainda pode mandar `email`), para o deploy não derrubar quem está com a
     página aberta.
  2. **Contrair** (deploy 2): o código deixa de aceitar o `email` antigo no sign-in.
  Para a conta que já existe, o celular entra pelo perfil dela (ou por backfill do dono): o formato é
  E.164 e `Rule.normalizePhone` do `shared` é a função que o produz. Quem não tem e-mail não recupera a
  senha sozinho: a equipe redefine, e não há rota nem SMS no kit.

### 4.14 Permissões, dono do registro e recurso dono *(DECISIONS.md #1050, que revê a #390, a #394, a #397 e a #794)*

O acesso é **permissão por grupo**, e não há escopo global mágico. Três eixos, cada um com uma peça,
e nenhum use-case decide acesso por `if` de papel:

| Eixo | Responde | Onde mora |
|---|---|---|
| permissão | **o que** a conta faz (`PRODUCTS_MANAGE`) | catálogo no `shared/`, grupos no banco, `middleware.can()` na rota |
| dono do registro | **qual** registro ela alcança com a permissão `_OWN` | coluna `created_by` (e colaboradores) na tabela do recurso, regra na entidade |
| recurso dono | **onde** ela trabalha, quando vários clientes dividem o deploy | entidade do projeto (`stores`, `schools`) com tabela de membros, dono como parâmetro do repositório |

**Catálogo.** A permissão é um slug do código, nunca do banco nem da tela. O kit tem os dele em
`shared/src/enums/permission.ts` (`KIT_PERMISSION`: `USERS_MANAGE`, `GROUPS_MANAGE`, `AUDIT_LOGS_READ`,
`STORAGES_MANAGE`), e o projeto, os do produto no ponto de extensão `shared/src/enums/permission.project.ts`
(`PROJECT_PERMISSION` e `PROJECT_PERMISSION_AREAS`, a ordem e o agrupamento da tela de grupos), que o
sync cria se faltar e nunca reescreve. O kit junta os dois em `PERMISSION`/`PERMISSIONS`/`Permission`
(a trinca de `typescript.md` §4) e em `PermissionCatalog`: `duplicates` (slug repetido entre kit e
projeto, que o teste do kit reprova), `isPermission` (narrowing de texto de fora) e `areas` (as áreas
na ordem, com "Outras" para o slug sem área, que nunca some da tela). Convenção do slug:
`<RECURSO>_<AÇÃO>` em maiúsculas, valor igual à chave; `_OWN` no fim quando a permissão vale só para o
registro próprio (`NOTICES_MANAGE_OWN`). Bloco opcional que traz permissão (`CHARGES_REVIEW` no `pix`)
a declara dentro do bloco. Rótulo e descrição são i18n (`kit_permission_<slug>` e
`permission_<slug>`, `i18n.md`), nunca coluna. Spec do kit não cita membro de `PROJECT_PERMISSION`
(mesma regra do `USER_ROLE`, #416): lê `PERMISSIONS` ou `KIT_PERMISSION`.

**Grupos e capacidade.** O grupo é dado do cliente: `permission_groups` (`slug` único vivo, `name`,
`system` para os do seed, que não se apagam nem trocam slug, `granted_by_default`),
`permission_group_permissions` e `user_groups` (a conta pode estar em vários grupos; vale a união). A
capacidade da conta (`ActorSchema.permissions`, `shared/src/validators/authentication/actor.validator.ts`)
sai do banco a cada requisição, no `auth()`, nunca do token: mudar grupo ou permissão vale na
requisição seguinte sem revogar sessão. O seed sincroniza o catálogo por slug e cria os grupos padrão
do projeto (`database/data/permission-groups.project.ts`); permissão padrão nova chega uma vez aos
grupos que existem, e a que o cliente revogou não volta no seed seguinte (`granted_by_default`, como o
lowcodejs). Sem hierarquia entre grupos e sem grupo principal: um conjunto só.

**Papel de plataforma.** Só `OWNER`, o dono da casa: vem do seed ou de comando (`node ace owner:grant <email>`,
`commands/owner-grant.command.ts`, que só promove conta viva que já existe), nunca da tela, tem o catálogo inteiro (o `auth()` o entrega cheio, para o resto do código não ter
atalho) e é o único bypass, igual no servidor e no cliente. Todo o resto é grupo: o administrador da
plataforma é o grupo de sistema `administrator` (`PLATFORM_ROLE.ADMINISTRATOR` e `PLATFORM_ROLE_RANK` saem
no lote 7). Ninguém concede permissão que não tem (teto de
concessão, na entidade do grupo) nem tira de si `GROUPS_MANAGE` ou `USERS_MANAGE` (auto-bloqueio);
a ação em lote (`bulk-*`, §4.8) pula o item recusado.

**Guarda e policy.** A rota exige a permissão com `middleware.can(PERMISSION.X)`, depois do `auth()`;
uma permissão por chamada, e a exceção mais restrita (o `DELETE`) leva o próprio `can` na rota.
`middleware.owner()` fica para o que é só do dono da casa. A regra por registro mora na entidade
(`domain.md`), e a policy Bouncer só traduz o `left` em 404 (`hidden`) ou 403 (`forbidden`), sobre a
base `PermissionPolicy` (`allows(actor, permission)`): a policy recebe o usuário já ligado à
requisição e devolve booleano ou `AuthorizationResponse`
(_doc-lib/adonisjs.md#guides/auth/authorization, https://docs.adonisjs.com/guides/auth/authorization).
Registro que o ator não alcança por nenhum caminho responde o 404 do inexistente (§4.6).

**Dono do registro** (bloco `ownership`, peça de kit prevista: lote 10). Recurso com autor e colaboradores tem
`created_by uuid null references users on delete set null` e, quando há colaborador,
`<recurso>_collaborators`. A regra é interseção:
`allows(actor, X_MANAGE) || (allows(actor, X_MANAGE_OWN) && ownership.reaches(actor.id))`, pelo value
object `Ownership` do kit; ser colaborador não dá nada sem a permissão `_OWN`. A listagem "só os meus" é
parâmetro explícito do repositório (`paginate({ ...query, reachableBy: actorId })`), escolhido pelo
use-case conforme a permissão. O cliente final (quem compra) é dono do próprio pedido pela mesma regra.

**Recurso dono** (bloco `owner-resource`, peça de kit prevista: lote 11, com `member()` e
`OwnerResourceFixtures`). Quando vários clientes dividem o deploy (lojas do Commerce,
escolas da rede no academy), o cliente é **entidade do domínio do projeto**, nunca tabela genérica do
kit: `stores` + `store_members (store_id, user_id, role)`. O papel do membro é enum fixo do projeto
(`STORE_ROLE = OWNER | ATTENDANT`), em interseção com a permissão global: o grupo diz o que a conta faz,
o vínculo diz onde. O recurso ativo vai **na URL** (`/store/:storeId/...`), não na sessão; o
`middleware.member()` lê o vínculo a cada requisição, e sem vínculo responde o 404 do inexistente.
Todo método de tabela filha recebe o dono como **primeiro parâmetro obrigatório**
(`paginate(storeId, query)`, `findInStore(storeId, id)`); leitura entre donos é método com o nome que
diz isso (`paginateAcrossStores`), chamado só atrás de permissão `*_ANY` ou de comando e job. Nenhum
`AsyncLocalStorage`, nenhum filtro implícito. A prova é o par A×B por rota
(`OwnerResourceFixtures.isolatedPair()`, sem `OWNER` e sem grupo `*_ANY`): membro de A no recurso de B
responde 404 igual ao inexistente, sem a permissão 403, com ela 2xx. Produto de um cliente por deploy
(curupira por prefeitura, interclasse por escola, adacaibs) não tem recurso dono: só grupos.

**Peças do kit (lotes 1 e 2, #1070).** O catálogo do `shared/`; as quatro tabelas (`permissions`,
`permission_groups` com o único vivo `permission_groups_slug_alive_key`, `permission_group_permissions`
com a FK `restrict` para o catálogo, `user_groups`, migrations `1700000000170` a `..200`); o
`permission.seed.ts` (catálogo e grupos de sistema numa passada só, porque o `db:seed` roda os arquivos
na ordem do sistema de arquivos, com a lógica em `database/permissions/permission-seed.ts`, #380) e o
ponto de extensão `database/data/permission-groups.project.ts` (`PROJECT_PERMISSION_GROUPS`: `slug`,
`name`, `permissions` ou `'all'`; o modelo só traz `administrator` com o catálogo inteiro; e
`SIGN_UP_GROUP`, o grupo de quem se cadastra pela rota pública, `null` no modelo); `PermissionRepository`
(`slugsOf`, uma consulta por requisição; contrato, Lucid e memória); o `auth()` preenchendo `ActorSchema.permissions`
(`OWNER` recebe o catálogo sem consulta); `middleware.can(PERMISSION.X)` e `middleware.owner()`
(`403 ACCESS_DENIED`, igual ao `role()`); `permission-policy.base.ts`, que o `session-scoped-policy.base.ts`
estende até o lote 7; e o `node ace owner:grant <email>`. Catálogo que perde um slug ainda concedido para o
seed com erro que pede migration, nunca apaga em silêncio. Grupo vivo com o slug do seed que não é de
sistema fica como está, com aviso no log. Grupo arquivado não segura o slug (o único é só entre os vivos):
o seed cria o grupo de sistema vivo e não escreve no arquivado. **Cadastro público:** o use-case de
sign-up, que é do projeto, chama `PermissionRepository.joinSignUpGroup(conta.id)` na transação que cria a
conta. O método **não recebe slug**: o grupo é o `SIGN_UP_GROUP` do projeto, que o repositório recebe por
injeção (`SignUpGroupConfig`, `database/data/permission-groups.ts`), então nenhuma chamada põe a conta
em outro grupo, `administrator` incluído. `null` é cadastro sem grupo. A regra é uma só, na entidade
(`PermissionGroup.signUpSlug`): `SIGN_UP_GROUP` fora da lista do projeto ou de um grupo `'all'` lança.
Ela vale no seed, que para o deploy, e no repositório, a cada cadastro, porque o seed roda com o
container novo já servindo. O grupo que recebe a conta é o **de sistema** vivo com esse slug: sem ele
(seed que não rodou, grupo arquivado, ou grupo criado pelo cliente com o mesmo slug, que o seed pula com
aviso) o repositório lança `Error`, por ser defeito de deploy e não recusa de negócio (§4.2), e a conta
não nasce sem o grupo. Vêm depois: perfil e frontend (4), tela de grupos (5),
verificações e rotas do kit por `can()` (6). Até o lote 7 o código de tenant do kit continua lá, descrito
abaixo, e `ActorSchema.permissions` segue opcional.

**Administração de grupos (lote 3, #1165).** `administration/permission-groups` (`paginate`, `show`,
`create`, `update`, `archive`, `unarchive`, `delete`, `bulk-archive`) e `administration/permissions`
(`list`: o catálogo nas áreas da tela, com `grantable` por permissão) ficam atrás de `auth()` e
`can(GROUPS_MANAGE)`; os grupos de uma conta (`GET` e `PUT /administration/users/:id/groups`, pasta
`administration/user-groups`), atrás de `can(USERS_MANAGE)`, a mesma guarda do seletor de grupos
(`GET /lookup/permission-groups`, pasta `lookup/permission-groups`, #1225): os grupos vivos por nome,
cada um com `assignable`, para quem atribui grupos sem gerir grupos. As duas regras moram em `PermissionGroup`
(`app/domain/permission-group/permission-group.entity.ts`), uma vez, e quem as lê é a
`PermissionGroupPolicy` no controller, o use-case que troca os grupos de uma conta e o lote.
**Teto de concessão** (`creatableBy`, `grantableBy`, `editableBy`, `archivableBy`, `assignableBy`):
ninguém cria, edita, arquiva, restaura, apaga, dá ou tira grupo com permissão que não tem; na
atribuição só o grupo que entra ou sai é conferido, o que fica onde está não. **Auto-bloqueio**:
ninguém fica sem `GROUPS_MANAGE` nem `USERS_MANAGE` na própria conta, editando ou arquivando um grupo
em que está ou trocando os próprios grupos; a conta é a união dos grupos que sobram, então sair de um
grupo passa quando outro concede o mesmo. O `OWNER` é o único bypass, porque o catálogo dele não vem
de grupo. **Grupo de sistema nunca é arquivado** (`403`), na regra e na transição `archive()`:
arquivado, renasceria no deploy seguinte com outro `id`, sem membros e com as permissões revogadas de
volta (#1070). O slug é fixo depois do nascimento e único entre os vivos: `409
PERMISSION_GROUP_SLUG_TAKEN` no campo ao criar, e ao restaurar um grupo cujo slug foi ocupado
enquanto estava na lixeira. O `bulk-archive` julga na ordem de `ids`, cada grupo contra os grupos da
sessão que sobraram, e pula o que o `archive` recusaria. Nenhuma sessão cai: a mudança vale na
requisição seguinte, e o use-case grava `permissions_changed` (§5.5). O agregado tem repositório
próprio (`PermissionGroupRepository`, `app/repositories/permission-group/`, contrato, Lucid e
memória), que nunca toca `granted_by_default`: a permissão tirada na tela continua tirada no deploy
seguinte. Os códigos das recusas são `ADMINISTRATION_PERMISSION_GROUP_CEILING`, `_SELF_LOCK`,
`_SYSTEM`, `_SIGN_UP` e `_NOT_FOUND`. **Grupo de cadastro (#1168).** O grupo em que nasce quem se
cadastra pela rota pública (`SIGN_UP_GROUP`) não recebe `GROUPS_MANAGE` nem `USERS_MANAGE` pelas
rotas, nem do `OWNER`: nem ao criar um grupo com esse slug, nem ao editar; o que o seed do projeto já
deu a ele fica, e qualquer outra permissão entra, dentro do teto. É padrão seguro, que o dono pode
rever: a porta consciente é o `permission-groups.project.ts`. **Trava da mudança de permissão (#1169).** Quem muda o que uma conta pode
fazer (`update`, `archive`, `bulk-archive`, `user-groups/save`) abre a unidade de trabalho, chama
`PermissionGroupRepository.lockForChange()`, e só então lê os grupos, pergunta a
regra à entidade e grava, tudo na mesma transação. A trava é uma só para toda mudança de permissão:
um `pg_advisory_xact_lock` de chave fixa, pelo cliente da transação, solto sozinho no fim dela
(#1170); fora de uma transação ela lança. Trava por conta não basta: dois gestores que limpam o
grupo um do outro não tocam a mesma conta nem o mesmo grupo, e trava nas linhas dos grupos, na
ordem de cada pedido, dá deadlock entre dois lotes. A policy do controller continua respondendo primeiro, sobre uma leitura sem trava, e o
use-case pergunta de novo sobre as linhas travadas, com os mesmos 403 (`PermissionGroupRefusal`). A
capacidade de quem julga é a dos grupos lidos sob a trava (`PermissionGroup.capability`), não a que o
`auth()` leu antes dela: duas mudanças simultâneas, da mesma conta ou de gestores diferentes, são
julgadas uma depois da outra, cada uma sobre o que a anterior deixou. Quem perdeu a gestão na primeira
é recusado na segunda pelo teto, então sempre sobra um gestor além do `OWNER`. **Sem escopo de tenant.** `administration/users/:id/groups`
alcança conta de qualquer tenant, como as rotas de contas do kit hoje: enquanto o lote 7 não tira o
tenant, quem tem `USERS_MANAGE` troca os grupos de qualquer conta, dentro do teto. **OpenAPI.** O
gerador deduz o `403 ACCESS_DENIED` do `can()` e do `owner()` da cadeia (#1235); o controller declara em
`docs.errors` só os códigos da policy. O `ACCESS_DENIED` que os controllers destas rotas ainda listam à
mão é redundante e não muda o documento.

**Perfil (lote 4, #1200).** `GET` e `PUT /account/profile` devolvem `capabilities` (o
`actor.permissions` da requisição, as mesmas permissões que o `can()` lê) e `isPlatformOwner` (o teste
do `owner()`: conta com o catálogo inteiro por grupo não é dona), pelo `ProfilePresenter`, que recebe o
`actor`. É o que o frontend lê para a guarda de área, o menu e o `usePermission` (`frontend.md` §3.4);
`platformRole` e `tenant` seguem na resposta até o lote 7.

**Cobrança por script e troca das guardas (lote 6, #1235 a #1237).** Três scripts leem a permissão da
própria rota. O gerador (`scripts/openapi/emit.ts`, `readProtection`) guarda cada `can(<slug>)` da
cadeia e a marca do `owner()`, publica `x-permissions` (todas exigidas, porque a cadeia é interseção)
e `x-owner` na operação e deduz sozinho o `403 ACCESS_DENIED` de rota por permissão, por dona ou por
papel. O `authz:check` (`scripts/authz-check.ts`) classifica a rota como `owner`, `can(<slug>)` ou os
papéis, juntos com ` & ` quando há mais de um: tirar o `can()` do grupo muda a linha do baseline. O
`pattern:check` ganha `permission-required` e `permission-catalog-labels`
(`scripts/pattern-check.permission-rules.ts`): rota atrás de `auth()` sem `can()` nem `owner()` na
cadeia reprova, a menos que esteja em `ANY_ACCOUNT_ROUTES` do `scripts/pattern-check.config.ts`, pelo
nome do `.as()` e com o motivo (as do kit que qualquer conta chama já estão na regra, em
`KIT_ANY_ACCOUNT_ROUTES`); e, com a tela de grupos (bloco `groups`, que traz o `lib/permission-labels.ts`),
todo slug do catálogo tem rótulo em cada `frontend/messages/<locale>.json`
(`kit_permission_<slug>` para os do kit, que vêm com as mensagens do kit, e `permission_<slug>` para os
do projeto, em minúsculas); sem a tela ninguém lê o rótulo, e o sync poda as chaves (`DECISIONS.md` #1295). A regra lê `router.<verbo>()`, `router.route()` e `router.resource()`, e a
guarda tem de estar escrita na cadeia: `.use()` com variável ou spread é acusado, porque o texto não
mostra o que ela traz. `role()`, `staff()`, `platform()` e `customer()` ainda contam como guarda
na `permission-required` enquanto o projeto migra as rotas dele; deixam de contar quando saírem do kit,
com o tenant (lote 7).

**Equivalência das rotas do kit** (papel de antes, guarda de agora e quem entra). A troca de uma
guarda só entra quando a equivalência é exata: quem entrava continua entrando depois do deploy e do
seed, sem ninguém clicar em nada, e quem não entrava não passa a entrar. O
`tests/kit-routes-access.e2e.spec.ts` prova as linhas de plataforma e de contas rota por rota, para
cada papel que a conta tinha.

| Rotas do kit | Antes | Agora | Quem entrava e entra | Grupo padrão | Situação |
|---|---|---|---|---|---|
| `health-check`, `version`, `authentication/sign-in` e `refresh`, `storefront/*`, `webhooks/asaas` | `public()` | igual | qualquer um | nenhum | não muda |
| `openapi.json`, `documentation` | `documentation()` | igual | quem o middleware de documentação deixa | nenhum | não muda |
| `authentication/sign-out`, `account/profile`, `account/email/confirm`, `authentication/tenants`, `lookup/users`, `storages/*`, `payments/charges/*` | `auth()` | igual | qualquer conta; o registro é da policy | nenhum | não muda; estão em `KIT_ANY_ACCOUNT_ROUTES` |
| `platform/*` (cidades, visão geral, tenants, membros) | `platform()` | `owner()` | só a dona da plataforma | nenhum: `owner()` não é permissão | **trocada**, exata (#1237) |
| `administration/users/:id/groups`, `administration/permission-groups/*`, `administration/permissions` | `can()` desde o lote 3 | igual | quem tem `USERS_MANAGE` ou `GROUPS_MANAGE` | o que o projeto declarar | não muda |
| `administration/users/*` (as oito de conta) | `platform({ roles: PLATFORM_STAFF_ROLES })` | igual | a dona e o administrador de plataforma | seria `administrator`, com `USERS_MANAGE` | **não trocada**: sem equivalência exata (abaixo) |
| `administration/audit-logs/*` (bloco `audit`) | `staff({ roles: STAFF_USER_ROLES })` | igual | a equipe do tenant ativo e a equipe da plataforma | seria um grupo com `AUDIT_LOGS_READ` | **não trocada**: sem equivalência exata (abaixo) |

Duas linhas ficaram por papel porque a troca muda quem acessa, e isso é decisão do dono (#1237):
(1) **contas** por `can(USERS_MANAGE)` pede que cada administrador de plataforma entre no grupo
`administrator`, que nasce com o catálogo inteiro: ele passaria a gerir grupos (`GROUPS_MANAGE`) e a ter
toda permissão do projeto, que o papel não dava; e a conta promovida depois pelo campo de papel da tela
de contas teria o papel sem o grupo, e a rebaixada, o grupo sem o papel. (2) **auditoria** por
`can(AUDIT_LOGS_READ)` não tem grupo que diga "equipe do tenant ativo": o grupo vale na plataforma
inteira, então quem é equipe de um tenant e membro comum de outro leria a trilha dos dois. As duas
trocam junto com a saída do papel de plataforma e do tenant (lote 7), quando o papel deixa de existir e
a migração de dado do papel para o grupo é uma só.

#### Escopo de tenant *(sai no lote 7, DECISIONS.md #1050; era #390, #394)*

O texto desta subseção, até "Escopo de cidade", descreve o código de tenant que o kit ainda tem e sai
com ele no lote 7. Feature nova não o usa: usa permissão, dono do registro ou recurso dono, acima.

O tenant é o cliente dentro de uma cidade; a cidade é dado global (`cities`), nunca constante. A
regra mora no kit, em três peças, e nenhum use-case escreve `where tenant_id` à mão:

- **`TenantScope`** (`app/core/tenant-scope.ts`) diz o que a requisição lê e escreve: `tenantId` (onde
  escreve) e `readable` (o que lê a mais). A rota privada tira o tenant da sessão
  (`auth.middleware.ts`: o vínculo escolhido em `PUT /authentication/tenants/active`, ou o único);
  a rota pública, do segmento `:city` e, quando o produto é por cliente, `:tenant`
  (`public-tenant.middleware.ts`, 404 para cidade ou cliente que não existe). Sem tenant, a
  requisição não lê nem escreve nada; só o dono da plataforma fora de um tenant alcança as linhas
  da plataforma (`tenant_id` nulo), e a rota pública nunca as lê.
- **Fora de requisição o escopo é declarado, nunca suposto (#1010).** Comando `ace`, job, listener e
  seeder dizem onde trabalham: `TenantScope.system(fn)` para varrer todos os tenants de propósito
  (`storages:prune`, `charges:expire`, `audit:purge`, `demo:purge`, seeders), `TenantScope.of(tenantId,
  fn)` para um tenant (o `OptimizeImageJob`, com o tenant da linha no payload; `null` é a plataforma),
  como a equipe dele: lê e escreve as linhas do tenant e as dos clientes dele, nada de outro. Sem
  requisição e sem declaração, `TenantScope.current()` lança `TenantScopeMissingError` (erro de
  programação, não `left`): esquecer o tenant quebra o processo em vez de entregar dado de todos os
  clientes sem sintoma. A declaração vive num `AsyncLocalStorage.run` (nunca `enterWith`) e a mais
  interna vence. Dentro de uma requisição nada alarga o escopo (#1012): `system` lança
  `TenantScopeDeclarationError`, e `of` só aceita o tenant da própria sessão e mantém o escopo dela
  (cliente segue cliente, membro não vira equipe). **Modelo de ameaça:** o alvo é o erro de quem
  escreve feature (esquecer o tenant, chamar `system` de uma rota, passar o tenant do corpo), não
  código hostil dentro do processo: esse já lê o banco cru, e nenhuma peça o segura. Toda
  requisição roda dentro da marca do próprio contexto de tenant, aberta pelo primeiro middleware de
  servidor (`tenant-request.middleware.ts`, `TenantScope.markRequest`); por ser a marca do contexto
  de tenant e não o `HttpContext`, sair do contexto do framework de dentro da requisição
  (`HttpContext.runOutsideContext`, `AsyncLocalStorage.snapshot` tirado ali, timer disparado dali)
  não a apaga, e `system` continua lançando. O contexto capturado **antes** da requisição é outro
  caso: um `AsyncLocalStorage.snapshot()` ou um `AsyncResource`/`EventEmitterAsyncResource` criado
  no topo do módulo, no boot, e chamado depois de dentro da requisição devolve o contexto do boot,
  sem marca, e ali `system` roda. A peça não segura isso; quem segura é o lint
  (`async-context-outside-core`, abaixo) e a revisão. A
  única saída declarada é o despacho de job, `JobDispatch.outsideRequest` (#1013): o job que o
  adapter `sync` roda dentro da requisição sai dela no `enqueue` e declara um `of` com o tenant da
  linha, nunca do corpo, como no worker. O
  primeiro `of` de um despacho fixa o tenant dele, e um `of` seguinte do mesmo despacho, aninhado
  ou em sequência, só roda com o mesmo tenant; um `JobDispatch.outsideRequest` disparado de dentro
  de outro é o mesmo despacho e herda o tenant fixado. O `dispatcher` do job é privado, e o spec o
  troca só por `OptimizeImageJob.dispatchingWith(...)`, que o devolve no fim; fora de spec e de
  `tests/` o `pattern:check` reprova `dispatchingWith` (`spec-seam-outside-spec`). Limites da regra,
  que lê o texto: o acesso por índice com string (`OptimizeImageJob['dispatchingWith']`) escapa,
  porque string de uma linha conta como texto; e um template literal de várias linhas que só cita o
  nome dá falso positivo (reescreva a mensagem). O `pattern:check` cobra
  duas regras fora das pastas de processo:
  `tenant-scope-declaration` (só `commands/`, `database/`, `app/jobs/` e testes declaram
  `TenantScope.system`/`of`, com genérico, espaço, quebra de linha ou `.call`, e `JobDispatch`; fora
  deles reprova também `TenantScope[...]`, a desestruturação, o apelido e o import renomeado de
  `TenantScope`; texto de string ou template não conta) e `async-context-outside-core` (fora de
  `core/`, nada de `runOutsideContext`, `AsyncLocalStorage`, `AsyncResource`,
  `EventEmitterAsyncResource` nem `Reflect.` sobre
  `TenantScope`/`JobDispatch`). Limites aceitos, porque erro de feature não se escreve assim: o lint
  lê o texto e não segue chamada (um helper em pasta permitida chamado de rota passa por ele), nem
  `helper(TenantScope)` nem import dinâmico com apelido; o que segura esses casos é a peça (dentro de
  requisição `system` lança e `of` não sai do tenant da sessão) e a revisão. Tudo
  que nasce dentro de `system` herda "todos os tenants": `setTimeout`, promise sem `await`, listener
  de evento emitido ali; então não emita evento nem agende trabalho de tenant dentro de `system`
  (use `of` por tenant, ou um job com o tenant no payload). Evento que um listener leva para fora da
  requisição carrega o tenant junto com o id (`storage:uploaded`). Spec unitário que roda
  use-case de memória sem requisição declara o mesmo (`asSystemProcess(group)` de
  `tests/http-context-fixtures.ts`); o spec do próprio escopo não o usa
  (_doc-lib/nodejs.md#api/async_context, https://nodejs.org/docs/latest-v24.x/api/async_context.html;
  _doc-lib/adonisjs.md#guides/basics/http-context, https://docs.adonisjs.com/guides/basics/http-context).
- **Repositório base** (`app/repositories/shared/tenant-scoped.ts`): toda consulta de tabela de
  tenant passa por `TenantScoped.readable()` ou `TenantScoped.writable()`. Registro de outro tenant
  não é achado, e o use-case responde o mesmo 404 de id inexistente (§4.6). Leitura e escrita são
  métodos distintos no contrato (`findById` e `findWritable`): o tenant pai **lê** os filhos (um
  nível, `childIds` do vínculo) e nunca escreve neles. O repositório em memória filtra pelo mesmo
  `TenantScope.reads()`/`writes()`.
- **Policy base** (`session-scoped-policy.base.ts`): `readsTenant`, `writesTenant` e `isStaffOf`
  conferem o tenant do `actor` pela mesma regra. O papel dentro do tenant é do vínculo
  (`actor.tenant.role`), e `role.middleware.ts` lê dali; acima dos tenants, `platform.middleware.ts`
  deixa entrar só o dono da plataforma (`actor.platformRole`), ou os papéis que a rota lista:
  `middleware.platform({ roles: PLATFORM_STAFF_ROLES })` admite também o `ADMINISTRATOR` da plataforma
  (#404), para o painel da equipe; sem `roles` o comportamento é o de sempre, só o dono (#797).
- **Cliente global (#797).** Produto de vitrine única, sem tenant na URL (o comprador monta carrinho e
  pedidos de várias lojas), protege a rota do comprador com `middleware.auth()` e `middleware.customer()`
  (`customer.middleware.ts`): passa **qualquer conta autenticada** (#846, que revê a #797): quem
  vende também compra, igual à área do cliente do frontend (`AreaRule.customer`, `frontend.md` §3.4);
  anônimo segue `401`. O escopo é sempre o da própria conta: o guard troca o `TenantScope` da sessão por
  `TenantScope.ofCustomer(actor.id, null)`, então o dono ou atendente da loja e a equipe da plataforma
  leem e alteram aí só as linhas de que são donos (`CustomerScoped`, coluna `customer_id`), nunca as da
  loja nem os pedidos dos clientes dela. Não define tenant, e `customerTarget()` segue `null` sem tenant. O tenant da loja
  de um pedido novo vem do dado já validado (o produto, a loja), nunca do escopo da requisição.

**Cliente único (#399).** Produto que por natureza tem um cliente só liga `TENANT_PROJECT.singleSlug`
(`config/tenant.project.ts`, lido só em `config/tenant.ts`, `null` por padrão e fora do ENV, #782): o `public-tenant.middleware.ts` resolve esse tenant sem segmento
na URL, com o mesmo `TenantScope.ofPublic`, só leitura, e 404 se ele não existe ou está inativo.
Slug de cidade e de tenant não iguala rota fixa do frontend: `Rule.RESERVED_SLUGS` do `shared`.

**Credencial pública que acha o tenant (#583).** O código da turma que o aluno digita, o código da sala ao
vivo, o token de convite e o protocolo da matrícula chegam sem cidade nem tenant na URL: o
`credential-tenant.middleware.ts` resolve o tenant e o alvo só pela credencial e dá à rota o mesmo
escopo público de leitura (ou a escrita declarada, `{ access: 'insert' }`). O projeto declara cada tipo
como uma classe que estende `CredentialSource` (`core/credential.ts`, só `find(locator)` sobre a tabela
dele) e a nomeia na rota: `middleware.credentialTenant({ source: ClassCodeSource, from: 'code' })`, com
`secret: true` para o token (`<localizador>.<segredo>`, guardado só como SHA-256 e comparado em tempo
constante, `CredentialSecret`). Credencial inexistente, expirada, com segredo errado ou de tenant
inativo ou apagado é **uma resposta só**, o 404 de endereço desconhecido, com o mesmo `code` e a mesma
mensagem, e **um custo só**: todo caminho busca a credencial, compara o segredo (contra um valor de
reserva se não há o que comparar) e busca o tenant antes de decidir. Código curto digitado é
adivinhável, então há dois tetos. O **por IP** (`credentialThrottle`, `start/limiter.base.ts`) a rota
põe antes do middleware e conta todo pedido. O **por credencial** conta só a **falha**: o projeto
declara `new CredentialAttempts('classCode')` e o passa à rota em `attempts`; o middleware roda a busca
dentro do `penalize` do limiter (o 404 conta um, o acerto zera, o teto cheio responde o 429 sem
buscar), porque um código dividido por trinta alunos não pode travar no décimo primeiro acerto nem
ser bloqueado por quem erra. A chave é o localizador, nunca o segredo do token, e vai em hash. Fonte
(página aberta, "Preventing brute-force login attacks": `penalize` consome só quando o callback
falha): `_doc-lib/adonisjs.md#guides/security/rate-limiting`,
https://docs.adonisjs.com/guides/security/rate-limiting.

**Cliente final e escrita pública (#397).** Conta sem vínculo é o cliente final (o morador que pede
no Delivery): `TenantScope.ofAccess` a trata como `ofCustomer`, e ela não alcança nenhuma tabela de
tenant. Tabela **de cliente** (pedido, comprovante, o arquivo que o cliente envia) se declara pelo
repositório: usa `CustomerScoped.readable()`/`writable()` (`app/repositories/shared/customer-scoped.ts`)
no lugar de `TenantScoped`, com a coluna de dono `customer_id`. Nela o dono lê e altera as próprias
linhas em qualquer tenant; linha de cliente alcança, além do dono, só a equipe (`STAFF_USER_ROLES`) do
próprio tenant, nunca membro comum, tenant pai ou público. Quem tem vínculo nunca é cliente: com
vários e sem escolha, escopo nenhum. Linha nova de tabela de cliente sai de
`TenantScope.customerTargetOf()`, a de tabela de tenant de `tenantTargetOf()`, que recusa cliente e
escrita pública: o tenant do vínculo para a equipe, o
tenant da URL para o cliente (rota depois de `middleware.auth()` com
`middleware.publicTenant({ access: 'customer' })`) e para a escrita pública declarada
(`{ access: 'insert' }`, que também entra em `PROJECT_ANONYMOUS_WRITES`); sem tenant na URL, o
cliente não cria nada. A escrita pública só cria linha de tabela de cliente, nunca altera linha
existente. A policy base confere com `ownsRow` e `reachesCustomerRow`. O storage é a tabela de cliente do kit
(`POST /storages/cities/:city/tenants/:tenant`). O arquivo que uma rota pública serve sai só de
`StorageRepository.findPublic` (confirmado, de tenant, sem dono): a linha de `tenant_id` nulo é da
plataforma, a rota pública nunca a lê, e a capa do catálogo global não é servida ao visitante por
id (`DECISIONS.md` #582). Mudar senha, e-mail, celular ou status, e tirar
acesso de um vínculo (papel menor, vínculo removido, vínculo desativado), derruba as sessões da conta
na mesma transação (`UserRepository.save`, `TenantRepository.saveMember` e `removeMember`); criar o
vínculo ou subir o papel não derruba, porque quem acabou de entrar (o aluno que usa o código da turma)
estaria logado e sairia na hora. Quem decide é `MembershipAccess.reduces` (`core/membership-access.ts`),
com a ordem de acesso que o kit conhece, a equipe (`STAFF_USER_ROLES`); mudança que ele não sabe
ordenar (dois papéis do mesmo lado) conta como redução (`DECISIONS.md` #581).

**Equipe da plataforma e recorte de status em tabela de cliente (#511).** `CustomerScoped.readable(query, options)`
tem duas opções tipadas, ambas opcionais. `platform: true` é a tabela declarando que a equipe da
plataforma (`TenantScope.platformStaff`: `OWNER` e `ADMINISTRATOR`, a única regra de quem é equipe)
lê toda linha dela em todo tenant, como a fila de conferência do Pix (#404); sem a declaração nada
alarga, e `USER`, cliente, tenant pai e público continuam sem ler. `tenantStatuses: { column, allowed }`
limita os status que a equipe do próprio tenant lê nas linhas dos clientes (a loja só vê o pedido a
partir de `CONFIRMED`) e recorta só esse ramo. O `writable` não tem ramo de plataforma: a equipe da
plataforma escreve em linha de cliente só por use case de plataforma com policy de `PLATFORM_ROLE`
(rota sob `/platform/...`), por método explícito e nomeado do repositório (ex.: buscar por `number` em
`AWAITING_REVIEW`), nunca por escopo "sem filtro", e a transição leva guarda de status no `WHERE`
(só sai do status de origem), como o `claim` da cobrança. O use case é dono da autorização; o
repositório só aplica o `WHERE`.

Usuário é global (e-mail único); o acesso é vínculo usuário x tenant x papel (`tenant_memberships`).
A chave de um novo arquivo no storage começa por `<slug>/<id>/` (`platform/` sem tenant).
O slug agrupa os objetos no painel do bucket. O ID separa tenants com o mesmo slug,
inclusive quando um slug muda de dono. Leitura, retomada e exclusão usam o caminho
persistido na linha, inclusive se ele foi gerado antes de o slug entrar na chave.
A prova de escopo é `app/core/tenant-scope.e2e.spec.ts`: dado de outro tenant responde 404 em toda rota que o alcança
por id e não aparece em lista; recurso novo que passa pelo repositório base herda essa prova, e o
projeto repete o teste no recurso dele.

---

**Anexo: da conta ou do tenant (#721).** O `StorageRepository` tem dois portões, e a escolha é de
quem é o dono do que se anexa. `areAttachable(ids, uploadedBy)`: o arquivo é da **conta** (foto do
perfil, #442), só o que ela mesma enviou. `areAttachableByTenant(ids)`: o arquivo é do **tenant**, de
quem a loja é dona e não quem subiu (foto de produto, logo): `UPLOADED`, vivo, do tenant que a sessão
escreve (nunca de filho) e com `customer_id` nulo. Linha de cliente (o comprovante Pix que o morador
enviou) nunca passa, mesmo no mesmo tenant: compor `findWritable` com `isUploaded` aceitava esse
arquivo e o tornava foto pública do produto. Use caso novo de anexo chama um dos dois, nunca monta a
regra à mão; o `customer_id` nulo tem o teste que o derruba em Lucid e em memória
(`storage.repository.e2e.spec.ts`).

#### Escopo de cidade *(DECISIONS.md #794, #795; passa ao bloco `city` no lote 9, #1050)*

Dois modelos, e cada produto usa um (#794): o **tenant por cliente** (`TenantScope`, acima) e a
**plataforma única** que lista itens por cidade (aporta, delivery, vitrine do matiscraft). No segundo
o item não tem tenant: tem **cidade obrigatória**, e o visitante entra por `/pt-br/<cidade>/...` já
filtrado (o cookie só pré-marca o seletor). A regra mora no bloco opcional `city` do kit
(`--com=city`, `OPTIONAL_CODE` em `kit-manifest.mjs`), em quatro peças, e nenhum use-case escreve
`where city_id` à mão:

- **`CityScope`** (`app/core/city-scope.ts`), o gêmeo do `TenantScope` para a cidade: `ofCity(cityId,
  { accountId })` lê só a cidade da URL; só a conta logada (`accountId`) escreve, e só nela. A
  linha nova sai de `CityScope.cityTargetOf()`. Fora de requisição não há escopo e o repositório não
  filtra, como no `TenantScope`.
- **`CityScoped`** (`app/repositories/shared/city-scoped.ts`): `readable()` e `writable()` filtram
  `city_id`, a coluna de mesmo nome em toda tabela de cidade. Linha de outra cidade não é achada, e
  o use-case responde o 404 de id inexistente (§4.6). Helper estático, não *model query scope*: o
  *scope* do Lucid só roda quando a consulta lembra de `withScopes`/`apply`, e a cidade não pode
  depender disso (_doc-lib/lucid.md#model-query-scopes,
  https://lucid.adonisjs.com/docs/model-query-scopes).
- **`public-city.middleware.ts`**: lê `:city` (`CityParamsValidator`, a `Rule.slug()` do `shared`),
  responde 404 `RESOURCE_NOT_FOUND` se a cidade não existe (`CityRepository.findBySlug`, do núcleo) e
  grava `ctx.cityScope`. Depois de `middleware.auth()`, a conta da sessão é quem escreve.
- **A tabela** declara `city_id uuid not null references cities(id) on delete restrict` e um índice
  em `city_id` (ou composto, com a ordenação da listagem): cidade com itens não se remove, e a
  listagem por cidade não varre a tabela. A migration, a policy e a coluna de dono (o anunciante) são
  do projeto.

A cidade padrão do projeto é dado, não constante (`DECISIONS.md` #845): `cities.is_default` (booleano,
`false` por padrão, índice único parcial `where is_default`, no máximo uma). O dono a marca no CRUD
(`isDefault` opcional em `CitiesCreateValidator` e `CitiesUpdateValidator`, o `CityPresenter` o devolve em
`GET /storefront/cities`); o use-case que marca uma nova chama `CityRepository.clearDefault` antes de
salvar, e o índice é a segunda trava. A entrada do frontend (`CityEntry`, `frontend.md` §3.5) a usa quando
há mais de uma cidade e o visitante ainda não escolheu.

A rota pública do item é
`router.group(...).prefix('cities/:city').use(middleware.publicCity())`, e a privada de quem anuncia
repete o grupo com `middleware.auth()` antes. Produto com tenant por cliente continua em
`middleware.publicTenant()`; os dois não se misturam numa mesma tabela. O papel que modera itens de
todas as cidades (o moderador do aporta) é papel global do projeto, sem escopo de cidade no kit.

#### Vitrine global *(DECISIONS.md #823; sai no lote 9, #1050)*

O produto de tenant por cliente cuja vitrine pública junta **todas as cidades** (Toru, Simple Hub) não
tem `:city` na URL: o filtro de cidade é opcional, `?city=<slug>`. É o escopo `public` sem tenant que o
`TenantScope.ofPublic(null, ids)` já tinha, e o `public-tenant.middleware.ts` o liga por
`middleware.publicTenant({ scope: 'global' })` (`TenantRepository.resolveGlobal`, núcleo), sem segundo
caminho: a lista de ids sai dos tenants **ativos e não demo**, e passa pelo **mesmo** `PublicTenantFilter`
e pela mesma prévia de membro e equipe (§4.16, #812) de qualquer rota pública, então tenant não
liberado não vaza e quem tem prévia o vê.

- **`?city=`** é o slug de `Rule.slug()`; vazio é ausente. Malformado, repetido ou de cidade que não existe
  é `404 RESOURCE_NOT_FOUND`, igual ao `:city` desconhecido: nunca vira leitura sem filtro.
- **Só leitura**, por tipo: `scope: 'global'` não se combina com `access: 'insert' | 'customer'`, que pedem o
  tenant que a URL nomeia. Os parâmetros de rota são ignorados.
- **Cliente único** (`TENANT_PROJECT.singleSlug`, #399): vence o global. A rota global devolve o único tenant
  configurado, sem ler `?city=`, como toda rota pública nesse modo.
- **A listagem do projeto** (produtos, lojas) lê pelo `TenantScoped` como em qualquer rota pública e herda o
  escopo; nenhum caso de uso escreve `where tenant_id` nem `where city_id` à mão. A cidade do filtro não
  é coluna do item: é a cidade do tenant, já resolvida em `cityTenantIds`.
- **O bloco `vitrine`** (`--com=vitrine`, `OPTIONAL_CODE`) traz a rota `GET /storefront/tenants` (região
  `vitrine` de `start/routes.ts`, a lista de clientes global, mesmo controller da lista por cidade) e o
  spec A×B; o resto do modo global é do núcleo, e o frontend está em `frontend.md` §3.5. Rota global nova
  entra no `authz-baseline.json` como as outras públicas. **Custo:** a lista de ids cresce com o número
  de tenants e a leitura dos itens vira `tenant_id IN (...)`; o cache do filtro é do projeto (#812).

### 4.15 Perfil da conta: foto e troca do próprio e-mail *(DECISIONS.md #442)*

- **Foto.** `PUT /account/profile` aceita `avatarId`, o id de um arquivo `UPLOADED` e vivo que a
  própria conta enviou, no tenant da requisição (`StorageRepository.areAttachable(ids, uploadedBy)`:
  `uploaded_by` é a conta e o escopo é o do tenant da sessão). Arquivo de outra conta, da própria conta
  em outro tenant, ainda não confirmado, apagado, ou id que não existe, é `422 AVATAR_INVALID` no
  campo `avatarId`. `GET` e `PUT` devolvem
  `avatar` com a URL assinada (`StorageContract.withOptionalUrl`), `null` sem foto; `users.avatar_id` já
  estava em `STORAGE_REFERENCES`, então o `storages:prune` não apaga a foto em uso. `avatarId: null` remove a foto: o VineJS lê `null` como
  campo ausente, então o "ao menos um campo" e o `currentPassword` obrigatório são regras implícitas
  (`Rule.atLeastOneOf`, `Rule.requiredIfAnyOf`) que contam `null` como presente.
- **E-mail.** `email` no corpo é um pedido, não uma troca, e exige a senha atual. O núcleo depende de
  `EmailChangeContract` (`services/email-change/`): `isAvailable()` é o portão único, e `deliver()` manda o
  token. Sem o bloco `mail`, ou com o bloco e `SMTP_HOST` vazio, o contrato é `EmailChangeUnavailable` ou
  o serviço do bloco com `isConfigured()` falso, e a resposta é `422 EMAIL_CHANGE_UNAVAILABLE` no campo
  `email`: só o administrador troca o e-mail de outra pessoa, no CRUD de usuários, e ninguém troca o
  próprio. Disponível, o caso de uso grava o pedido pendente (`EmailChangeRepository`, tabela
  `email_changes`, uma linha por conta, só o sha256 do token) e o serviço do bloco manda o token de 256
  bits, de uso único e 60 minutos, ao **endereço novo**. A resposta traz `pendingEmail`; o `email` do perfil
  continua o antigo. O mesmo e-mail da conta é `422 EMAIL_SAME_AS_CURRENT` e o de outra conta
  `422 EMAIL_TAKEN`.
- **Confirmação.** `POST /account/email/confirm` (sessão, `accountThrottle`, parte do bloco `mail`) lê o
  token e o consome com um único `DELETE ... RETURNING` da linha da própria conta
  (_doc-lib/lucid.md#update-and-delete-queries, https://lucid.adonisjs.com/docs/update-and-delete-queries):
  token de outra conta, usado, vencido ou inventado é o mesmo `422 EMAIL_TOKEN_INVALID` em `token`, e de
  duas confirmações simultâneas uma vence. A claim, a troca do e-mail e a sessão nova são uma unidade de
  trabalho: `UserRepository.save` derruba todas as sessões da conta (o e-mail é campo de sessão, §4.2), e o
  caso de uso emite um par novo para a sessão que confirmou, então as outras caem e esta segue.
  Endereço que outra conta tomou no meio-tempo é `422 EMAIL_TAKEN` e a claim é desfeita.
- **Onde mora.** Do núcleo: `EmailChangeContract`, `EmailChangeUnavailable`, `EmailChangeFake`,
  `EmailToken`, `EmailChangeRepository` (contrato, Lucid, memória) e a migration. Do bloco `mail`
  (`kit-manifest.mjs`): `services/email-confirmation/` (o serviço que manda o e-mail), `features/account/email/`,
  o validator da confirmação, as mensagens `email.json` e, dentro de arquivos comuns, os trechos
  `optional: mail` (rota, provider do contrato, providers de e-mail e fila no `adonisrc.ts`). O `shared/`
  tem `AccountProfileUpdateResponse` e `AccountEmailConfirmValidator`. O kit não tem peça de perfil no
  frontend: só o contrato e a API; a página de perfil é do projeto até o kit ganhar a peça.

### 4.16 Cadastro público mínimo e função travada por perfil incompleto *(DECISIONS.md #799)*

Vale para todo projeto. Toda rota **sem login que cria conta ou negócio** pede só o mínimo:

- **Pessoa:** nome, e-mail, senha (com a confirmação, que o `Rule.password()` já lê) e os aceites de
  termos e LGPD quando existirem.
- **Negócio** (loja, restaurante, instituição, associação): além disso, o nome do negócio e a cidade
  (se o projeto tem o bloco `city`).
- **Fora do cadastro público**, sempre: telefone, CPF/CNPJ/documento, endereço, chave Pix, dado
  bancário, nascimento, filiação, foto e qualquer outro dado. A única exceção é o telefone como
  identificador de login: o kit aceita e-mail ou telefone desde a #396 (`users.phone`,
  `uids: ['email','phone']`, sign-in com `login`), então o cadastro público pode pedir `phone`, sozinho ou
  junto com o `email`, com pelo menos um dos dois. `whatsapp`, telefone de dono e os demais seguem
  fora.

O resto se completa **depois do login**, na página de perfil (`frontend.md` §3.6), em qualquer nível
de acesso. Perfil incompleto não barra a conta: ela entra e usa o painel, e só a **função** que
depende do dado fica travada até ele ser preenchido (o restaurante sem Pix não aparece na vitrine
nem recebe pedido).

**O gate é do kit, a regra é do projeto.** O projeto declara que campos cada função exige; o kit dá
duas peças, sem regra de produto:

- `ProfileGate.missing(fields)` (`app/core/profile-gate.ts`): dado um objeto `campo → valor`, devolve
  os campos vazios (`null`, `undefined`, texto em branco, lista vazia; `0` e `false` são valor).
- `ProfileGateRefusal.check(fields, i18n)` (`features/_shared.profile-gate-refusal.ts`): a recusa
  única, `409` com `code: 'PROFILE_INCOMPLETE'` e, em `errors`, uma chave por campo que falta (o
  nome do campo; o texto diz onde preencher). É falha de negócio, então o use-case a devolve como
  `left`, nunca `throw` (§4.2):

  ```ts
  const refusal = ProfileGateRefusal.check({ pixKey: store.pixKey }, this.i18n)
  if (refusal) return left(refusal)
  ```

  `409` e não `422`: a requisição é válida, é o estado da conta que ainda não permite, e a mesma
  requisição passa quando o dado é preenchido. O `code` é literal na recusa, como o das outras.

**"Some da vitrine" é contrato** (`DECISIONS.md` #812): o kit pergunta ao `PublicTenantFilter`
(`abstract class` em `app/core/public-tenant-filter.ts`, porque a resposta do projeto lê banco) quais
tenants o público vê; o kit liga `AllPublicTenantFilter` (libera todos) em `providers/repository.provider.ts`,
e o projeto que trava por perfil escreve a implementação (o subconjunto de `ids` que o
`ProfileGate.missing` deixa passar) e troca a ligação. É perguntado onde a requisição pública ganha escopo:
`public-tenant.middleware.ts` (toda leitura de vitrine, lista e busca incluídas, só alcança tenant liberado;
a URL de um não liberado é 404) e `credential-tenant.middleware.ts` (credencial de tenant não liberado é o
mesmo 404 de uma errada). Quem é da plataforma (staff) ou membro daquele tenant o alcança, para ver a própria página
antes de liberada (lido de `ctx.auth.user`, o que o `silent-auth` já checou; uma consulta de vínculo, só quando há conta e tenant não liberado); visitante e conta de outro tenant, não. A leitura da plataforma (`overview`, CRUD) não
pergunta. Custo: uma chamada por requisição pública; cache é do projeto, dentro da implementação.

**Cobrança** (`pattern:check`, regra `public-signup-minimum`): o projeto lista os validators dos seus
cadastros públicos em `PUBLIC_SIGNUP_VALIDATORS` (`scripts/pattern-check.config.ts`, ponto de
extensão), pelo nome exportado (`AuthenticationSignUpValidator`). O check não adivinha qual rota é
cadastro: lê o `vine.create` (backend) ou o `z.object` (`shared/src/validators`, `DECISIONS.md` #809) de cada nome listado e reprova campo cujo nome tem uma das palavras de
`PatternRules.SENSITIVE_SIGNUP_WORDS` (cpf, cnpj, document, tax, phone, whatsapp, pix, bank, address,
birth, mother, father, photo...), em qualquer profundidade do schema. O nome é lido por palavras
(`pixKey` é `pix` + `key`, `emailAddress` é `email` + `address`), e um campo legítimo que a lista
pegar é exceção com `reason` em `PATTERN_EXCEPTIONS`, como as outras. Nome listado que nenhum
validator declara reprova (`unknown-signup-validator`): lista que não confere não pode checar nada
calada. Sem a lista, não há regra. **Exceção do telefone** (#396): o campo chamado exatamente `phone` passa, sozinho ou junto com
`email`, porque o login é e-mail e/ou telefone (pelo menos um dos dois); o check não exige `email` ao
lado. `ownerPhone`, `whatsapp`, CPF e o resto reprovam. Não há chave no config. O achado cita o
nome do campo além da linha. *(Fastify)* o `pattern:check` do kit é do Adonis: ali o
cadastro mínimo é conferido na revisão (`tooling.md` §10.2).

### 4.17 Trilha de auditoria *(DECISIONS.md #840)*

Quem fez o quê, em qual registro e em qual requisição, guardado onde nenhum caminho de código o
reescreve. É o bloco opcional `audit` do kit (`--com=audit`, `OPTIONAL_CODE`): sem a escolha o sync não leva
a tabela, o repository, a rota nem o comando, e o `--check` não cobra nada dele. O savepoint do
`UnitOfWork` aninhado, o `LogRedact.isSecretKey`, a chave `AUDIT_RETENTION_DAYS` e os rótulos dos filtros são
do núcleo e chegam a todo projeto.

- **A tabela só recebe, e quem diz é o banco.** `audit_logs` (migration `1700000000090`) tem um gatilho
  `BEFORE UPDATE OR DELETE` que lança `audit_logs is append only`; um caminho de código que esqueceu a regra, um
  console e um `psql` com o papel da aplicação param no mesmo lugar. A única saída é o `DELETE` da retenção,
  que se declara na transação com `set_config('audit.purge', 'on', true)` e o gatilho lê com
  `current_setting('audit.purge', true)`; o valor vale até o fim daquela transação e `UPDATE` nunca passa
  (sem entrada na `_doc-lib`: não coberto, páginas oficiais lidas:
  https://www.postgresql.org/docs/16/functions-admin.html, `set_config` e `current_setting`;
  https://www.postgresql.org/docs/16/plpgsql-trigger.html, gatilho `BEFORE` por linha).
  `TRUNCATE` não dispara gatilho de linha: é como a suíte esvazia a tabela entre testes, e nenhum use-case o usa.
  Sem chave estrangeira de propósito: a trilha sobrevive à conta, ao tenant e ao registro que cita.
- **A entrada entra na transação da operação.** `AuditLogRepository.append(draft)` grava pelo cliente da
  transação aberta (`TransactionContext.open()`) e **lança** fora de uma: uma entrada que sobrevive a uma mudança que
  não aconteceu, ou o contrário, é mentira na trilha. O use-case chama dentro do `unitOfWork.run`, depois da
  escrita que registra, e o `left` desfaz as duas (`domain.md` §6):

  ```ts
  const saved = await this.unitOfWork.run(async () => {
    await this.charges.claim(confirmed, expected)
    await this.auditLogs.append({
      action: 'CHARGE_CONFIRMED',
      resource: 'charge',
      resourceId: charge.id,
      changes: AuditChangeSet.diff(before, after),
    })
    return right(confirmed)
  })
  ```

  O use-case diz a ação, o registro e o resumo; **quem e onde** (conta, tenant, id da requisição, #218) vêm de
  `core/audit-context.ts`, lido do `HttpContext` num ponto só como o `city-scope.ts`. Fora de uma requisição
  (comando, job) a entrada é do sistema, com os três `null`. `tenantId` no draft diz o tenant do registro quando não
  é o da sessão (a equipe da plataforma agindo na loja); `null`, a entrada da plataforma.
- **Leitura de dado pessoal de terceiro pela equipe também entra na trilha** (`DECISIONS.md` #1023, LGPD art.
  37): abrir a ficha de um usuário, o comprovante de outra pessoa ou exportar dado pessoal grava
  `<RECURSO>_VIEWED` ou `<RECURSO>_EXPORTED`, com o id e sem o conteúdo. Leitura comum (listagem, detalhe
  de conteúdo) não grava. Spec do use-case.
- **O resumo é pequeno e não vaza.** `core/audit-changes.ts` (`AuditChangeSet`): `diff(antes, depois, campos)` recebe
  a allowlist de campos da ação, e chave fora dela não entra (`DECISIONS.md` #1066); `diff` dá
  `<campo>.before` e `<campo>.after` só do que mudou, `of(valores)` o estado de uma criação ou exclusão. Só escalar
  (`string | number | boolean | null`, `Date` vira ISO), no máximo 20 campos (passar disso **lança**: o use-case escolhe o
  que importa, e o teste dele pega antes da produção), texto cortado em 200 caracteres, e **nenhuma chave que o log
  esconde** (`LogRedact.SECRET_KEYS`: `password`, `token`, `cpf`...) **nem dado pessoal** (`LogRedact.PERSONAL_KEYS`:
  `email`, `phone`, `telefone`, `name`, `nome`, `address`, `endereco`, `street`, `zip`, `cep`, `document`, `birth`,
  `secret`, `receipt`, `comprovante`, `ip` e `*Url`/`*_url`), em qualquer caixa e estilo (`camelCase`, `snake_case`),
  como prefixo ou sufixo (`userEmail`, `birth_date`) e em qualquer parte de um nome com ponto
  (`LogRedact.isSensitiveKey`, uma lista só, que o log e a trilha leem): a trilha que guardasse o que o log esconde
  seria o vazamento (§5.5, LGPD art. 6º, III). Audita-se o id de quem ou do quê, nunca o dado da pessoa. Próximo passo:
  allowlist por ação (o `append` só aceitaria as chaves declaradas para a ação), que fecha o que a denylist não nomeia.
- **A leitura é a tabela de tenant.** `GET /administration/audit-logs` (`features/administration/audit-logs/paginate/`;
  a régua é `administrator` e o kit renomeia no lote U2, `architecture.md` §3)
  atrás de `middleware.auth()` e `middleware.staff({ roles: STAFF_USER_ROLES })` (`DECISIONS.md` #850), com `?resource`,
  `?resourceId`, `?actorId` e `?action`, mais nova primeiro. Quem passa: a equipe do tenant (papel em `roles` no tenant
  ativo), que lê a trilha dele, e a equipe da plataforma (`PLATFORM_STAFF_ROLES`: dono e administrador, sem papel de
  tenant), que lê as entradas da própria plataforma (`tenant_id` nulo, `TenantScoped.readable(query, { platformOwn: true })`).
  O `TenantScoped.readable` esconde a trilha de outro tenant de todos. `staff` existe porque `role` e `platform`
  se somam por interseção na mesma rota (`emit.ts`, `readProtection`): para "um ou outro" é um guard só, e o
  `x-roles` publica a união. Não há rota que escreva, altere ou apague uma entrada. No mesmo grupo e com o
  mesmo alcance, `GET /administration/audit-logs/:id` (`show/`, `AuditLogRepository.findById`; a de outro tenant é
  o `404 AUDIT_LOG_NOT_FOUND` de id inexistente) e `GET /administration/audit-logs/stats` (`stats/`: `total`,
  `today` desde a meia-noite do `TZ` pelo `ClockContract`, e `byAction`, três `count` no banco), e a listagem e as
  contagens aceitam o período `?from`/`?to` (dias `AAAA-MM-DD`, os dois incluídos), que `AuditLogFilters.of`
  (`audit-logs/_shared.filter.ts`) transforma em `[início de from, início do dia seguinte a to)`, um filtro só para
  os cartões e a lista contarem as mesmas entradas (`DECISIONS.md` #962).
- **Retenção.** `node ace audit:purge` apaga o que passa de `AUDIT_RETENTION_DAYS`, em lotes de 1000 (uma transação
  por lote, a mais antiga primeiro), `--dry-run` só conta e `--batch` muda o lote. Chave vazia guarda para sempre e o
  comando diz isso sem tocar em nada; zero ou negativo é recusado (poria o corte em agora e apagaria a trilha toda). Quem repete é o
  ambiente (cron do host): não há agendador dentro da aplicação (§4.12).
- **Como o projeto liga.** `--com=audit` leva os arquivos; o trecho nos esqueletos (a rota em `start/routes.ts`, o `bind` e
  os imports do `repository.provider.ts`, a classe do `database/schema.ts`, a tag do `config/openapi.ts`, a entrada do
  `core/openapi/response.ts` e os exports do `shared/src/index.ts`) está entre `// --- optional: audit ---` e
  `// --- end optional ---` no modelo, e o ponto de extensão do projeto o recebe pelo `extension-stale`, que lista as
  linhas do modelo que ele não tem (`backend.md` §5.4.1). Projeto sem o bloco liga à mão a mesma linha. O kit não grava
  entrada nenhuma: cada use-case do projeto que muda um registro auditado chama o `append`.

## 5. Módulos de infraestrutura

Os arquivos de `core/`, `exceptions/*`, os services do piso (`storage`, e `mail` quando o produto manda e-mail) e os middlewares
transversais têm **a mesma API pública e a mesma estrutura** em todo projeto da casa; o conteúdo
de domínio varia *(opinião da casa)*. Quem abre um projeto novo já sabe o que `left`,
`HTTPException.NotFound` e `Paginated<T>` fazem.

**Código curto que humano lê ou digita** (convite, lote, passaporte) sai de um gerador com
alfabeto fixo sem caracteres ambíguos (`O`/`0`, `I`/`1`) e um laço de `N` tentativas contra
unicidade, nunca UUID nem sequência crua na tela *(opinião da casa)*. Link que não se digita usa
token opaco (§4.10).

### 5.1 Comentário em módulo de infraestrutura é genérico

O módulo tem a mesma forma em todo projeto, então o texto dentro dele também. Num módulo de
infraestrutura, um comentário **não** cita:

- **instalação, domínio ou cliente**: não "o caso desta instalação, `api.cliente.com` com
  `cliente.com`", e sim "onde os dois estão sob o mesmo domínio-pai";
- **identificador de requisito** (`RN-09`, `AD-010`, `RF-*`): esses vivem no documento de
  requisitos de **um** projeto, e a referência não resolve nos outros. Diga a regra, não o número;
- **contagem que depende do domínio**: "a contagem de uma das dez consultas" vira mentira no
  projeto que tem cinco.

O comentário (em inglês, `typescript.md` §12) explica o mecanismo e o defeito que a regra evita.
Quando o texto só faz sentido num projeto, ou ele é reescrito de forma genérica, ou o código não é
infraestrutura.

**Divergência temporária** *(opinião da casa)*: migração em andamento (troca de biblioteca,
mudança de árvore pela `MIGRATIONS.md`) que deixa código antigo e novo convivendo ganha um
comentário `ponytail: <what is temporary> — <when to remove>`, nomeando o prazo de vida da
divergência.

### 5.2 Tabela declarativa, não arrays paralelos

Onde uma lista de tabelas ou colunas alimenta uma varredura, use **uma tabela de objetos**, nunca
dois arrays casados por índice:

```ts
// wrong: inserting in the middle of one shifts every label after it, and the compiler can't tell
const counts = await Promise.all([q1, q2, q3, q4, q5])
const labels = ['a', 'b', 'c', 'd']

// right
const REFERENCES = [
  { table: 'users', column: 'avatar_id', label: 'user avatar' },
  // ...
] as const
```

Não é preferência estética: a variante com arrays paralelos já produziu um `undefined` numa
resposta 409 de produção. Mais de três parâmetros posicionais vira objeto nomeado pelo mesmo motivo.

### 5.3 Service de I/O externo: adapter

O service é o **adapter** (anticorrupção) entre a aplicação e o fornecedor (`solid.md` §2):

```ts
// app/services/payment-gateway/payment-gateway.contract.ts
export type PaymentGatewayError =
  | { readonly code: 'PAYMENT_GATEWAY_UNAVAILABLE' }
  | { readonly code: 'PAYMENT_GATEWAY_REFUSED'; readonly status: number; readonly reason: string }

export abstract class PaymentGatewayContract {
  abstract createCharge(input: { readonly orderId: string; readonly amountInCents: number }):
    Promise<Either<PaymentGatewayError, { readonly chargeId: string; readonly checkoutUrl: string }>>
}
// never: createCharge(input: Stripe.CheckoutSessionCreateParams): Promise<Stripe.Checkout.Session>
```

- **O contrato fala a língua da aplicação**: capacidade (`createCharge`, `upload`, `lookupCnpj`),
  nunca a forma da API do fornecedor. **Tipo do SDK não sai de `<nome>.service.ts`**: nem na
  assinatura do contrato, nem em `features/`, nem em `domain/`. Trocar de fornecedor é escrever
  outro `.service.ts`.
- **Falha esperada é fato da aplicação em `Either`**, declarado no contrato como união de
  `{ code }` (sem prefixo `E_`). O service nunca importa `HTTPException`; o use-case traduz pela
  tabela de `domain.md` §2.
- **Erro do fornecedor carrega status e motivo** do corpo da resposta; "Request failed" sozinho
  não serve para diagnóstico.
- **Resposta do fornecedor é `unknown` até passar por schema Zod** (`typescript.md` §2).
- **Toda chamada de saída tem teto de tempo**: `AbortSignal.timeout(ms)` (stdlib), estouro vira
  `left`. Exceção nomeada: o storage (§5.4), onde falha de infraestrutura do bucket (timeout, rede,
  credencial) **rejeita a Promise** e o `try/catch` do use-case a converte em 500; o `Either` do storage
  fica para o fato esperado (tamanho, assinatura, arquivo em uso). Sem timeout, um fornecedor lento segura a requisição e o pool até cair. Cliente de SDK
  compartilhado leva o teto na própria config, não num `signal` por chamada: o S3 do kit tem
  `requestHandler: { connectionTimeout: 5 s, requestTimeout: 120 s, throwOnRequestTimeout: true }` no
  `clientConfig` de `config/drive.ts`, que a FlyDrive e o `MultipartService` usam (§5.4, `DECISIONS.md`
  #986).
- **Retry só em operação idempotente** (leitura, ou escrita com chave de idempotência
  `idempotency_key = order.id`), numa camada só, com backoff exponencial e jitter. **HTTP de saída não
  repete dentro da requisição**: repetir é da fila (job com backoff), só com verbo idempotente ou chave de
  idempotência do provedor. Disjuntor
  (circuit breaker) só depois que um fornecedor instável já derrubou um fluxo.
- **URL vinda do usuário** (webhook de teste, importação por URL, prévia) passa por allowlist de
  esquema `https:` e bloqueio de IP privado, loopback e metadata (SSRF), com timeout. A peça é do
  kit: `HttpOutboundContract` (`app/services/http-outbound/`), sobre `node:http`/`node:https` sem
  dependência, confere esquema, porta e todo endereço resolvido a cada salto, segue o redirect à mão
  (no máximo 3), conecta só ao IP aprovado, na troca de origem só deixa passar `accept`,
  `accept-language`, `content-type` e `user-agent`, e corta o corpo em `maxBytes`; o teto de tempo
  cobre o DNS. Recusa é `left({ code: 'OUTBOUND_*' })`; o use-case traduz. `fetch` cru fora de
  `services/http-outbound/` é desvio (`pattern:check`; peça de kit prevista: lote U), e `assertOutboundUrl` sozinho não protege o SDK que conecta depois
  (TOCTOU) (`DECISIONS.md` #885).
- **Processo externo sem shell**: `spawn(binary, [args], { shell: false })`, valor de usuário
  depois de `--`.
- O `.fake.ts` honra o mesmo `Either` da implementação real (`domain.md` §9, L) e é o que o
  unitário do use-case usa; a implementação real tem unitário contra o cliente dublado e E2E
  contra o serviço em container (`architecture.md` §8).
- **Segredo de terceiro guardado no banco é cifrado em repouso** (chave de API de uma loja num
  provedor, token de integração por tenant): `SecretCryptoContract` (`app/services/secret-crypto/`),
  sobre o `encryption` do Adonis com `purpose` obrigatório que nomeia a coluna e, de preferência, a
  linha (`payment_accounts.api_key:<tenantId>`), para o valor copiado para outra coluna ou loja não
  abrir. `decrypt` devolve `Secret<string> | null` (`null` é chave trocada, outro `purpose` ou dado
  adulterado, nunca exceção) e o texto só sai por `release()` na chamada ao provedor. A coluna leva
  `SEALED_SECRET_COLUMN` (`serializeAs: null`, `core/column.ts`) e o presenter não a mapeia: nunca vai
  à resposta nem ao log. Rotação de chave é a lista `keys` de `config/encryption.ts`; a antiga só
  sai depois de recifrar (`_doc-lib/adonisjs.md#guides/security/encryption`, `DECISIONS.md` #977).
  Senha não entra aqui: senha é hash.

### 5.4 Upload e storage

- **Binário nunca atravessa a API.** Upload em três passos (`create`, `parts`, `complete`) com URL
  pré-assinada multipart, dentro de `services/storage/`; o registro nasce `PENDING` e não é anexável
  até o `complete`; o `storages:prune` limpa o pendente abandonado e o órfão `UPLOADED` que nenhum
  registro anexou. **Toda chamada ao bucket tem teto de tempo** (`DECISIONS.md` #986): o padrão do
  SDK é sem timeout (`connectionTimeout` e `requestTimeout` 0 no `NodeHttpHandlerOptions`), e um bucket
  pendurado segura a requisição e o pool de sockets. O `clientConfig` leva a forma curta do
  `requestHandler` (_doc-lib/aws-sdk-s3.md#supplemental-docs/CLIENTS,
  https://github.com/aws/aws-sdk-js-v3/blob/main/supplemental-docs/CLIENTS.md, "Node.js
  `requestHandler`"): 5 s para conectar, 120 s do pedido até os cabeçalhos da resposta, com o envio do corpo dentro (no
  `@smithy/node-http-handler` o timer some quando a resposta chega; a leitura do corpo da resposta, o
  stream do `GetObject`, fica fora), porque a cópia de objeto grande no servidor só responde ao fim, e
  `throwOnRequestTimeout: true`, sem o qual estourar o `requestTimeout` só gera aviso e a chamada
  continua esperando; com ele, rejeita com `TimeoutError`. O servidor devolve os `headers` de cada parte junto da URL, e o cliente só os
  repete. O `complete` passa por `claimCompletion`: de dois `complete` simultâneos, um marca e o
  outro devolve o mesmo resultado. A URL de escrita de **parte única vale 5 min** e a de parte do
**multipart, 1 h** (`DECISIONS.md` #1033); o prune por prefixo fica para depois. No R2, `supportsACL: false` no disco
  (`DECISIONS.md` #349).
- **Tamanho e extensão no validator** antes de assinar; a URL de escrita prende **tipo e tamanho** na
  assinatura com `signableHeaders: new Set(['content-type', 'content-length'])` no `getSignedUrl` do
  `@aws-sdk/s3-request-presigner`, e o cliente manda o `Content-Type` do arquivo no `PUT` (no navegador,
  `file.slice(início, fim, file.type)`: `Blob` sem tipo sai sem o header e o S3 recusa). A URL de cada
  parte do multipart prende **só o tamanho** (`new Set(['content-length'])`): o `UploadPart` não tem
  tipo e a parte sobe sem `Content-Type`, então assinar `content-type` ali declara um header ausente e o
  S3 de verdade recusa com "headers present in the request which were not signed" (o moto aceita e
  esconde o erro). Sem isso o storage aceita qualquer tipo: o padrão do SDK não assina `content-type`, e a
  FlyDrive 2.2 (`getSignedUploadUrl` do driver S3) chama o `getSignedUrl` sem `signableHeaders`; com
  ela, a assinatura passa pelo `urlBuilder.generateSignedUploadURL` do disco. Provado no MinIO de teste
  em 2026-10-14: sem a opção, `PUT` de SVG numa URL emitida para PNG deu 200; com ela, tipo errado e
  tamanho errado deram 403 (`_doc-lib/adonisjs.md#guides/basics/file-uploads`, `_doc-lib/flydrive.md`). No multipart cada parte
  tem a própria URL, então a assinatura **não** limita o tamanho total: ele é provado no `complete`,
  lendo o tamanho real do objeto gravado (`getMetaData().contentLength`) e apagando o que passar do
  teto.
- **Conteúdo conferido no `complete`**: magic bytes (ou o `Content-Type` do objeto gravado) contra
  a allowlist, não só a extensão declarada.
- **O que se confere é o que se guarda** (`DECISIONS.md` #951). A URL de parte única continua gravável
  até expirar, e ela prende tipo e tamanho, não conteúdo: conferir na chave dela e servir dela deixa
  trocar o arquivo já aprovado (PNG conferido, HTML por cima). O `complete` de parte única copia o
  objeto para uma chave nova na mesma pasta (`StorageContract.seal`, `copy` da FlyDrive dentro do
  bucket), confere a cópia, grava a chave nova no mesmo `claimCompletion` e apaga a original; quem
  perde a corrida apaga a própria cópia, e erro antes do claim também. O multipart não copia: o
  `CompleteMultipartUpload` encerra o `uploadId` e, com ele, toda URL de parte.
- **Chave do objeto gerada no servidor** (`randomUUID()`); nome original só como metadado. Nunca
  caminho montado com entrada do usuário (path traversal).
- **Tipo ativo (HTML, SVG, XML) nunca servido inline da origem do app**: fora da allowlist, ou
  servido com `Content-Disposition: attachment` de bucket ou domínio separado.
- **Bucket privado por padrão**; leitura por URL assinada de expiração curta (`getSignedUrl`).
  Público só o prefixo de mídia de vitrine, declarado. Credencial do bucket com escopo mínimo e
  CORS do bucket com `ETag` exposto ficam em `docs/SECURITY.md` e `docs/ENV.md` do projeto.
- **CORS do bucket R2: modelo `backend/infra/r2-cors.json`** (ponto de extensão do kit, nasce se faltar
  e o projeto troca `https://example.com` pelo domínio do site). O dono aplica o JSON no bucket, pelo
  painel do R2 ou por `wrangler r2 bucket cors set <bucket> --file backend/infra/r2-cors.json`. Sem
  `ExposeHeaders: ["ETag"]` o navegador não lê o `ETag` de cada parte e o multipart não completa
  (`DECISIONS.md` #793).
- **Quem alcança o arquivo por id** (`GET /storages/:id`, `DELETE /storages/:id`, `GET /storages/:id/parts`,
  `POST /storages/:id/complete`, `GET /storages/:id/download`): a
  `StoragePolicy`, sempre, nunca só o filtro de tenant do repositório (`findWritable` não autoriza). Detalhar, apagar, retomar e fechar o envio é de quem
  enviou (`uploaded_by`) e da equipe do tenant. Arquivo de cliente final: lê o cliente e a equipe do
  próprio tenant (o comprovante), escreve (`upload`, `delete`) só o cliente. Arquivo da plataforma
  (`tenant_id` nulo): lê a equipe da plataforma, escreve o dono; arquivo de tenant fica fora do alcance
  dela. Negação é 404, igual a arquivo inexistente. A listagem (`GET /storages`) aplica a mesma regra no
  repositório: a equipe do tenant lista tudo, qualquer outra conta só o que enviou (mais os arquivos da
  plataforma, para a equipe dela) (`DECISIONS.md` #803).
- Upload anônimo não existe: todo arquivo tem dono desde o `create`. Quem não tem conta (a denúncia
  do curupira) envia preso a um rascunho, por um token de uso único e curto que só existe como hash no
  banco; sem token válido o upload responde 404, e rascunho vencido sai com os arquivos pelo
  `storages:prune` (`DECISIONS.md` #367, que substitui a exceção da #363).
- **Disco por `DRIVE_DISK`**: `drive.fake()` no unitário, MinIO no e2e e em desenvolvimento
  (_doc-lib/adonisjs.md#guides/digging-deeper/drive, _doc-lib/flydrive.md#drive_manager).
- **Autor do arquivo**: `uploaded_by` nasce preenchido no `create` (a entidade recusa sem autor) e só vira
  nulo quando a conta é apagada (`SET NULL`).
- **Arquivo em rota pública sai pela projeção pública**: `StoragesFilePublicResponse` do `shared`
  (`id`, `originalName`, `mimetype`, `size`, `url`), montada por `FilePresenter.public` e
  `FilePresenter.publicList` (`features/_shared.file.presenter.ts`). Allowlist campo a campo: `path`,
  `filename`, `status` e dado de multipart nunca saem para o visitante, e nenhum presenter de recurso
  público escreve a própria redução (`DECISIONS.md` #1105).
- **Id de arquivo no payload de outro recurso** (`coverId`, `imageIds`): o use-case pergunta ao
  `StorageRepository.areAttachable` (ou `areAttachableByTenant`) e, no `false`, devolve
  `FileRefusal.notAttachable(i18n, '<campo>')` (`features/_shared.file-refusal.ts`): `422
  STORAGE_NOT_ATTACHABLE` no campo que mandou o id, uma resposta só para inexistente, apagado, `PENDING` e
  fora de alcance. Nenhum recurso escreve a própria tradução; o perfil mantém o `AVATAR_INVALID` que já
  publicou (§4.15, `DECISIONS.md` #1104).
- **Toda FK para `storages` está em `STORAGE_REFERENCES`**; um E2E do kit lê `pg_constraint` e reprova a
  coluna ausente (`app/repositories/storage/storage.references.e2e.spec.ts`, que também reprova a entrada
  que não é coluna do schema). Capa é coluna própria `cover_id` com `SET NULL`,
  independente da galeria (`domain.md` §3).
- **Registro arquivado** continua referenciando o arquivo, que segue servido ao painel; o purge do registro
  solta o arquivo e o `storages:prune` o apaga no prazo.
- **A URL de leitura não muda dentro da janela**: assina com a data arredondada à janela (`signingDate` do
  presigner, janela = `URL_TTL`), para o navegador e o CDN reaproveitarem o cache (unitário com relógio
  fixo: `StorageService.signedUrl` e o `storage.unit.spec.ts` do kit; a URL vive até o fim da janela seguinte). Imagem dentro de texto rico guarda o id ou a chave, nunca a URL
  assinada; a leitura re-assina.
- **Imagem enviada que o público vê** (vitrine, perfil, denúncia) liga o bloco `image-processing`; o sync
  avisa quando falta. Uma versão web por imagem; `srcset` só para asset do build, até um projeto pedir
  miniatura (`DECISIONS.md` #1032, `frontend.md` §9.6).
- **A allowlist de tipo é kit + projeto**: `shared/src/enums/storage-mimetype.project.ts` (ponto de extensão,
  vazio; `PROJECT_STORAGE_TYPES`), e todo tipo somado traz a extensão e a assinatura (magic bytes) ou a
  família (`STORAGE_SIGNATURE_FAMILY.ZIP` para `.docx`/`.xlsx`/`.odt`, `.CFB` para `.doc`/`.xls`). Uma tabela
  só por tipo (`KIT_STORAGE_TYPES`, §5.2): a entidade confere o conteúdo pelo `StorageTypeCatalog.signature`
  e a chave do objeto sai de `StorageTypeCatalog.extension`. O `storage-mimetype.test.ts` do kit reprova,
  pelo `StorageTypeCatalog.problems`, o tipo sem assinatura (ou com menos de 2 bytes), o tipo ativo (HTML,
  SVG, XML, JavaScript), o que repete o do kit e o nome ou a extensão malformados, e o próprio módulo
  recusa subir com um deles (`StorageTypeCatalog.assertValid`, ao carregar) (`DECISIONS.md` #1106).
- **Toda regra acima tem teste e2e contra o MinIO local** (`tooling.md` §8.4), e o teste falha se a
  regra quebrar:

  | Regra | Teste |
  |---|---|
  | bucket privado | `GET` anônimo no objeto: 403 |
  | sem upload anônimo | `create` sem sessão: 401 |
  | tamanho e extensão no validator | `create` acima do teto ou fora da allowlist: 422, sem URL gerada |
  | tipo e tamanho na assinatura | `PUT` com `Content-Type` ou tamanho diferente do assinado: 403 do storage |
  | URL expira | `PUT` depois do prazo: 403 |
  | conteúdo conferido | `.png` com bytes de SVG: recusado no `complete` e objeto apagado |
  | cópia selada | `PUT` de HTML na URL de parte única depois do `complete`: o arquivo servido não muda |
  | tamanho total | soma das partes acima do teto: recusada no `complete` |
  | chave do servidor | nome com `../` vira metadado; a chave é UUID |
  | tipo ativo nunca inline | leitura de SVG/HTML com `Content-Disposition: attachment` |
  | escopo mínimo | usuário da app recebe 403 em outro bucket |
  | pendente abandonado | `storages:prune` marca o `PENDING` velho |
  | órfão gravado | `storages:prune` apaga o `UPLOADED` que nenhum registro anexou |
  | `complete` concorrente | dois `complete` ao mesmo tempo: um marca, o outro devolve o mesmo |
  | prazo da escrita | a URL de parte única expira em 5 min; a de parte do multipart, em 1 h |
  | CORS do upload | resposta com `Origin` permitida traz `ETag` em `Access-Control-Expose-Headers` |

  Resultado contra o MinIO de teste (2026-10-14): GET anônimo 403; URL expirada 403; tipo e tamanho
  fora da assinatura 403 (com `signableHeaders`); leitura assinada com `attachment`; usuário da app
  com 403 em outro bucket e ao criar bucket; `ETag` exposto. O tamanho real do multipart sai no
  `HeadObject` do `complete`.

### 5.4.1 Bloco opcional que o projeto liga por escolha: o Pix

- O Pix sem gateway (cobrança, comprovante, conferência; `DECISIONS.md` #400, #404) é peça opcional
  do kit sem dependência própria, então liga por escolha do projeto: `node <upstream>/scripts/sync-to-project.mjs . --com=pix`
  grava `pix` em `blocos` de `.maiyu/kit-extension-points.json`, e `--sem=pix` tira. Sem a escolha, o
  sync não leva o serviço, as rotas, a migration, os specs, as peças do `shared/` nem a peça de
  frontend do Pix, e o `--check` não acusa `migration-missing` nem `extension-stale` por causa dele
  (`DECISIONS.md` #418).
- **Desligar de volta limpa.** `--sem=pix` com os arquivos do bloco no projeto os trata como `sobra:` e o
  sync os remove, com o mesmo guard de importador do resto (`extra-in-use:` em vez de apagar); a migration
  nunca se apaga (a tabela pode existir em produção): vira `migration-orphan:` até o projeto escrever a
  que a remove ou rodar `--ack-extension=<migration>` (`DECISIONS.md` #431).
- **A tabela e a lista do painel** (`components/common/table/` e `list-shell/`) ligam sozinhas pelas quatro
  dependências, e `--sem=table` as desliga mesmo com elas (`desligados` no manifesto; `--com=table` volta):
  sai a pasta e saem as chaves `kit_table_*`, `kit_list_shell_*`, `kit_filters` e `kit_help` (`DECISIONS.md` #432).
- **O painel do frontend** (`painel`: entrada, portão do `_private`, sidebar, cabeçalho, menu de conta,
  perfil e troca de vínculo; `DECISIONS.md` #491) é bloco de flag só de frontend: liga sozinho quando o
  projeto já tem algum caminho dele (todo projeto com painel tem `lib/areas.ts`) e `--sem=painel` o
  desliga, para o site público sem painel (jhollyfer.com.br). Desligado, o que o projeto tiver dele vira
  `sobra:`, saem as chaves `kit_sign_in_*`, `kit_panel_*`, `kit_profile_*` e `kit_tenant_switcher_*`, e o
  `auth.setup.ts` e as contas do E2E continuam no núcleo. O backend da sessão e do perfil é do núcleo nos
  dois casos: `GET /account/profile` devolve o vínculo ativo como `tenant: { id, role } | null`, e é com
  `platformRole` o que a guarda de área lê.
- **Colisão de caminho.** O manifesto guarda em `arquivos` o que o kit já levou ao projeto. Caminho que o kit
  passa a ocupar, que o projeto já tinha com outro conteúdo e que não está na lista, vira `collision:` e não é
  sobrescrito. Para o kit tomar o caminho, o projeto move ou renomeia o arquivo dele e roda o sync;
  `--ack-extension` não resolve colisão, só confirma ponto de extensão (`DECISIONS.md` #433, #471).
- **Costura mínima.** O que o Pix toca fora dos próprios arquivos é pouco, e cada ponto é um trecho entre
  `// --- optional: pix ---` e `// --- end optional ---`: o provider no `adonisrc.ts`, o `bind` e os imports
  do `repository.provider.ts`, o grupo `payments/charges` do `start/routes.ts`, a entrada do
  `core/openapi/response.ts`, a tag do `config/openapi.ts`, `charges.receipt_id` do
  `storage.references.ts`, a classe do `database/schema.ts` e os exports do `shared/src/index.ts`. O trecho sai do
  esqueleto criado e do arquivo comum quando o bloco está desligado; ligado, o ponto de extensão do
  projeto recebe a linha pelo `extension-stale`, que lista as linhas do modelo que o projeto não tem.
- **Fica no núcleo, não é Pix:** o cliente final e `storages.customer_id` (#397), `PLATFORM_ROLE.ADMINISTRATOR`
  e `TenantScope.platformStaff` (#404), os rótulos de campo do `shared/src/validator.ts`.
- O sha de um ponto de extensão é o do modelo sem os trechos de bloco desligado: mudar só o trecho do
  Pix não deixa o projeto sem Pix `extension-stale`.

### 5.4.2 Bloco opcional do gateway de pagamento: o Asaas

- **O que é** (`DECISIONS.md` #921 a #925): o Pix online do checkout com QR e "copia e cola", o split
  para a subconta de cada loja, o estorno pela API e a confirmação **só** pelo webhook autenticado. Liga
  por escolha, `sync-to-project.mjs . --com=asaas`, e por valor de ENV: sem `ASAAS_API_KEY` o adapter
  responde `PAYMENT_GATEWAY_DISABLED` e nenhuma chamada sai. Pede `pix`, `audit` e `idempotency`
  (`BLOCK_REQUIRES` do `kit-manifest.mjs`): sem os três o sync e o `--check` saem 2 sem escrever.
- **Uma cobrança só.** A `Charge` é a do Pix manual: `CHARGE_GATEWAY` diz quem recebe (`MANUAL` ou
  `ASAAS`), `Charge.openAtGateway` guarda o `gateway_id` e o código do gateway, `settle` fecha `PAID`
  pelo aviso (de `PENDING` ou `EXPIRED`), `refund` leva a `REFUNDED`. Cobrança de gateway não aceita
  comprovante nem `confirm`/`reject` (`CHARGE_GATEWAY_MANAGED`); o Pix manual segue igual para quem não liga
  o bloco. O frontend é o mesmo `PixCharge`: com `gateway` diferente de `MANUAL` mostra o QR e o "copia e
  cola" sem comprovante, e o projeto consulta `GET /payments/charges/:id` até `PAID`.
- **Contrato e adapter** (§5.3): `PaymentGatewayContract` (`app/services/payment-gateway/`), adapter
  `AsaasGatewayService` sobre o `HttpOutboundContract` (sem SDK, resposta lida por Zod), dublê
  `PaymentGatewayFake`. Os nomes do Asaas (cabeçalho do token, eventos) moram em `asaas.notices.ts`.
- **O que o projeto chama** (sem rota no kit, porque valor, partes e quem vincula a loja são dele):
  `PaymentsChargeCheckoutUseCase` dentro da rota de checkout com `publicTenant({ access: 'customer' })`
  e `idempotency({ required: true })`; `PaymentsAccountLinkUseCase` depois da policy do projeto, que consulta
  a conta vinculada, a que o Asaas já tem para o documento e só então cria a subconta.
- **Rotas do kit**, no trecho `asaas` do `start/routes.ts`: `POST /webhooks/asaas`
  (`webhooks.asaas.receive`, rota assinada do kit em `config/cors.ts` e escrita anônima do kit no
  `public-routes.unit.spec.ts`, sem tocar os pontos de extensão do projeto) e
  `POST /payments/charges/:id/refund` (`auth` + `idempotency({ required: true })`, `ChargePolicy.review`).
- **Webhook** (§4.11): token antes do corpo, caixa de entrada `payment_events` com único
  `(gateway, event_id)`, efeito e auditoria na mesma transação, fora de ordem respondido com `409` para o
  reenvio, valor do aviso conferido com o da cobrança antes de liquidar, e estorno parcial, chargeback e
  confirmação de cartão auditados para conferência, nunca em silêncio (#922).
- **Estorno com a linha travada:** a cobrança é lida com `FOR UPDATE` antes da chamada ao gateway
  (`findWritableLocked`), então dois estornos simultâneos chamam o Asaas uma vez (#921).
- **Costura**, cada uma entre `// --- optional: asaas ---` e `// --- end optional ---`: `adonisrc.ts`
  (provider), `config/cors.ts`, `providers/repository.provider.ts`, `start/routes.ts`,
  `database/schema.ts`, `config/openapi.ts`, `app/core/openapi/response.ts` e `shared/src/index.ts`. Projeto que liga depois do primeiro sync copia esses trechos à mão pelo
  `extension-stale`, e escreve as migrations 140, 150 e 160 pelo `migration-missing`.
- **Antes de produção:** conferir cada entrada de `_doc-lib/asaas.md` (todas "página oficial não
  conferida", #925) e testar no sandbox.

### 5.4.3 Blocos opcionais previstos: notificação, configuração em tela e importação

Ainda não estão no kit (peça de kit prevista: lote AB, cada um com mapa próprio ou um segundo consumidor
antes). Projeto que precisar antes do kit segue esta forma, para o kit absorver sem migração:

- **Notificação** mora em `features/account/notifications/` (`paginate`, `unread-count`, `mark-as-read`,
  `mark-all-as-read`, `delete`). Lido é `read_at` anulável, nunca booleano `read` ao lado. Quem notifica
  chama o `NotificationService`, não grava na tabela. O destino do clique sai de uma função que devolve
  `null` para destino inseguro (fora do app, esquema que não é `https:`).
- **Configuração**: infraestrutura é ENV, nunca tela (§6). O que o dono do produto edita mora numa linha
  única de `settings` com cache curto; segredo em tela é cifrado (§5.3, `SecretCryptoContract`) e nunca
  volta no presenter (`SETTING_SECRET_FIELDS`); o teste de conexão é `POST …/test-<alvo>`, que não grava.
- **Importação em lote** é sessão persistida (`upload → analyze → preview → commit → run → status`), com a
  escrita em job; linha inválida não aborta o lote e sai num `errors-csv`; há teto de linhas e de bytes.

### 5.5 Log

- **Redação configurada no boot** (`config/logger.ts`, lista em `app/core/log-redact.ts`):
  `password`, `currentPassword`, `passwordConfirmation`, `token`, `accessToken`, `refreshToken`,
  `authorization`, `cookie`, `["set-cookie"]`, `cpf` e `cnpj`, cada uma na raiz e sob um, dois e
  três níveis de qualquer chave (`*.`, `*.*.`, `*.*.*.`): o Pino não tem `**`, e `*.password`
  sozinho deixava `a.b.password` passar. Três níveis alcançam `req.headers.cookie` e
  `res.headers["set-cookie"]`; mais fundo a rede não pega, e por isso se loga o identificador,
  nunca o objeto. Prova em `log-redact.unit.spec.ts`, pelo Pino do logger configurado
  (`_doc-lib/adonisjs.md#guides/digging-deeper/logger`; sintaxe dos caminhos em
  https://github.com/pinojs/pino/blob/main/docs/redaction.md, "Path Syntax"; `DECISIONS.md` #770).
  Nunca o body inteiro. Uma lista `SECRET_KEYS` para os dois kits (com `newPassword`, `secret`, `apiKey`,
  `api_key` e `clientSecret`): `LogRedact.SECRET_KEYS` no Adonis e `SECRET_KEYS` de `core/logger.ts` no
  Fastify, na mesma ordem e com os mesmos quatro níveis, e a spec de paridade do upstream
  (`scripts/kit-secret-keys.test.mjs`) reprova a chave que entra num e não no outro (`DECISIONS.md` #1062).
- **Erro do banco entra no log sem os valores da linha.** `detail`, `where` e `parameters`
  (`LogRedact.DRIVER_ERROR_KEYS` no Adonis, `DRIVER_ERROR_KEYS` de `core/logger.ts` no Fastify)
  estão na mesma redação, nos mesmos níveis: o serializer `err` do Pino copia as propriedades
  próprias do erro, e a violação de único do Postgres traz `Key (email)=(...) already exists` no
  `detail`. Não entram no `isSecretKey`: a trilha de auditoria guarda `detail` como dado comum.
  O caminho vale para qualquer objeto do log, não só o erro: um `detail`, `where` ou `parameters`
  de payload também sai `[redigido]` (`[Redacted]` no Fastify). Perda de depuração aceita: quem
  precisa do campo loga o identificador sob outro nome.
  Prova: o spec loga uma violação no formato do `pg` e não acha o e-mail (LGPD art. 6º, III;
  `DECISIONS.md` #1016).
- **Log registra decisão e resultado com identificadores** (`order=… amount=… reason=…`), não
  narra passo. Nível: `info` resultado normal, `warn` sucesso anômalo ou recusa relevante, `error`
  quebra.
- **Evento de segurança tem linha própria e estável** *(opinião da casa)*: login falho, bloqueio
  por limite, negação de policy, troca de senha ou papel, com tag `[security > <event>]`, id da
  requisição e id do ator, sem PII. No kit Adonis a linha sai de `SecurityEvent.record`
  (`app/core/security-event.ts`), uma vez, onde a decisão é tomada: `sign_in_refused` no caso de uso
  do sign-in (com o motivo que a resposta esconde), `access_denied` no handler para todo 403,
  `origin_refused` no `origin.middleware.ts`, `refresh_reused` no refresh e `rate_limited` no handler
  (o único log do 429). `SecurityEvent.EVENTS` soma `password_changed`, `role_changed`,
  `sessions_revoked` e `email_changed`, gravados pelo use-case que muda, não deduzidos da rota: depois
  da escrita confirmada, ele chama `AccountSecurity.record({ stored, saved })`
  (`app/features/_shared.account-security.ts`), que escreve uma linha por credencial que mudou e uma
  `sessions_revoked` com os motivos (`reasons`) quando a escrita encerrou as sessões; a linha leva o id da
  conta (`userId`) e, no papel, `from` e `to`, nunca o endereço nem o telefone. O spec unitário do
  use-case confere as linhas por `SecurityEventFixtures.capture` (`DECISIONS.md` #1114). A troca de
  permissões (o que um grupo concede, os grupos de uma conta) grava `permissions_changed` por
  `PermissionSecurity` (`app/features/_shared.permission-security.ts`), com o id do grupo ou da conta e o
  motivo (`reason`), sem derrubar sessão, porque a capacidade é lida a cada requisição (#1167). O endereço e o login saem como pseudônimo com chave (prefixo do
  `encryption.blindIndex`, HMAC-SHA256 sob chave derivada do `APP_KEY`; no kit Fastify,
  `LogPseudonym`, HMAC sob chave derivada do `COOKIE_SECRET`), nunca sha256 sem chave, que se
  reverte enumerando IPv4 e e-mails; chave de detalhe que o `LogRedact.isSensitiveKey` nomeia
  (`login`, `remoteAddr` inclusive) sai `[redigido]`, e texto da requisição perde também os
  controles bidirecionais (U+202A a U+202E, U+2066 a U+2069) (`DECISIONS.md` #975).
- **Handler global único**: produção nunca devolve stack, SQL, caminho de arquivo nem mensagem de
  exceção desconhecida; o 500 sai genérico, o detalhe vai para o log
  (`_doc-lib/adonisjs.md#guides/basics/exception-handling`). Só `HTTPException` e erro de validação
  saem com a própria mensagem; qualquer outro erro vira o envelope 500 com `code` fixo **antes** de
  chegar ao `super.handle` ou ao `reply.send`, porque o renderer padrão do framework repassa
  `error.message` cru (mensagem de driver com nome de tabela, coluna e valor). O mesmo vale para
  worker, job e stream (SSE, chat): o que vai para o cliente é `code` + mensagem traduzida, por
  `PublicError.of(error, i18n)` (`app/core/public-error.ts`): `HTTPException` passa com o próprio
  `code`, o resto vira o 500 genérico com `SERVER_ERROR`. `ErrorMessage.of` é o texto cru e só vai
  para o log (`DECISIONS.md` #927).
- **Erro desconhecido loga um `err` só**, no handler, com o id da requisição. Use-case que logou e devolveu
  `left` não chega ao handler; o que chega ao handler sem log é o `throw` do bug (spec).
- **Log técnico e trilha não se confundem**: o log (stdout) é para operar e some na retenção do host; a
  trilha (§4.17) responde quem fez o quê. Nenhum lê o outro: o painel de auditoria não lê log, e o log não
  substitui a entrada da trilha.

### 5.6 Runtime Node *(opinião da casa sobre a doc do Node 24)*

O que o framework não decide e o Node deixa aberto. Contrato: `_doc-lib/nodejs.md`; o roteiro de
uso é a skill `maiyu-node`. Decisões #215 a #223.

1. **Erro relançado leva a causa; decisão é pelo `code`.** Erro de infraestrutura que sobe como
   outro erro nasce com `new Error(mensagem, { cause: erroOriginal })`, nunca concatenando a
   mensagem e nunca perdendo a pilha original. Decisão sobre erro (status, retry, tradução) compara
   `error.code`, nunca `error.message`: a doc diz que `code` é a forma mais estável de identificar o
   erro e que a mensagem pode mudar entre versões. _doc-lib/nodejs.md#api/errors.
2. **Erro que escapou derruba o processo.** O modo padrão de `--unhandled-rejections` (`throw`)
   fica como está. Ouvinte de `uncaughtException` ou `unhandledRejection` só registra no log e sai
   com `process.exitCode = 1`; nunca segue atendendo, porque a doc diz que depois de um
   `uncaughtException` a aplicação está em estado indefinido e não é seguro retomar. Quem sobe de
   novo é o orquestrador. _doc-lib/nodejs.md#api/process.
3. **Stream se encadeia com `pipeline`.** `pipeline` de `node:stream/promises` em todo
   encadeamento (upload, export, descompressão, proxy de arquivo): ele propaga o erro e destrói
   todos os streams quando um falha. `.pipe()` não faz isso e deixa descritor e memória presos; o
   ESLint recusa (`tooling.md` §4, `no-restricted-properties`). _doc-lib/nodejs.md#api/stream,
   #api/stream#streams-promises-api, #learn/modules/backpressuring-in-streams.
4. **Id da requisição chega ao log sem passar de mão em mão.** É o id que a §5.5 exige.
   - **O `X-Request-Id` de fora só vale de proxy de confiança e com forma fixa**
     (`^[A-Za-z0-9._-]{1,64}$`, o tamanho de `audit_logs.request_id`); fora disso o id é um UUID
     gerado. O cabeçalho cru vai ao log, à trilha e ao `SecurityEvent`: sem o filtro, o cliente
     injeta CRLF e, com 65 caracteres, derruba com 500 a escrita auditada. A regra mora em
     `app/core/request-id.ts` (`RequestId`) nos dois kits, com a lista do `TRUSTED_PROXIES` e a
     distância 0 (o socket) (`DECISIONS.md` #1015).
   - **A proteção é a forma, não a origem.** Proxy de confiança que repassa o `X-Request-Id` do
     cliente (Traefik do Coolify, Cloudflare) deixa o cliente escolher o id, dentro da forma. O id
     serve para correlacionar linhas; não prova origem nem é único, e nada (autorização,
     idempotência, deduplicação, chave de limite) depende dele.
   - **Sem `TRUSTED_PROXIES`** o padrão difere: o Adonis confia em `loopback` (`TrustedProxies`,
     §6.2), e o cabeçalho de um processo local vale; o Fastify fica com `trustProxy: false`, e o
     cabeçalho nunca vale.
   - Adonis: `generateRequestId: true` no `http` de `config/app.ts` e `useAsyncLocalStorage: true`;
     o `ctx.logger` já sai marcado com o id, e quem está fora do controller lê o contexto por
     `HttpContext.get()` dentro de um ponto só do `core/`. O framework aceita qualquer
     `X-Request-Id` e cria o logger da requisição antes de todo middleware, então o filtro roda no
     servidor Node: `bin/server.ts` e `tests/bootstrap.ts` passam `RequestId.server` ao `start` do
     ignitor e do `testUtils.httpServer()` (_doc-lib/adonisjs.md, páginas `guides/basics/request`,
     "Reading request ID", e `guides/basics/http-context`).
   - Fastify: `requestIdHeader: false` (a página avisa que o cabeçalho deixa qualquer cliente
     escolher o `reqId`, sem validação) e `genReqId: RequestId.generator(trustProxy)` em
     `HttpEdge.serverOptions`, que lê o cabeçalho com a mesma regra; o handler global loga pelo
     `request.log`, que leva o `reqId` (`DECISIONS.md` #1017). Hoje a correlação é só essa: o que
     recebe a requisição loga por `request.log`; o use-case, que não a recebe, loga pelo logger do
     módulo, sem `reqId`. O `app/core/request-context.ts` (o `request.log` num `AsyncLocalStorage`,
     preenchido no `onRequest`) **não existe no kit ainda** (lote previsto)
     (_doc-lib/fastify.md#Reference/Server, `requestIdHeader` e `genReqId`, #Reference/Logging).
   - Job e comando, que não têm requisição: logger filho com o id do job.
   - `AsyncLocalStorage`, nunca `async_hooks` cru: a doc recomenda o primeiro por desempenho e
     segurança de memória. _doc-lib/nodejs.md#api/async_context.
5. **Desligamento limpo, com teto.** No Adonis o Ignitor ouve o sinal e chama o `shutdown()` dos
   providers; o que a aplicação abre (fila, cliente externo) fecha ali. No Fastify,
   `bin/server.ts`, nesta ordem, ao receber `SIGTERM` ou `SIGINT`:
   1. `app.close()`: para de aceitar conexão, responde 503 ao que chega depois
      (`return503OnClosing`, default `true`) e fecha as conexões ociosas
      (`forceCloseConnections`, default `"idle"`);
   2. fecha os workers de fila, deixando o job em curso terminar;
   3. fecha banco e Redis;
   4. `process.exitCode = 0` e deixa o processo esvaziar, sem `process.exit()`, que corta escrita
      de log pendente.

   Um `setTimeout(...).unref()` arma o teto: estourado, loga e sai com `exitCode = 1`. O teto fica
   abaixo do prazo de parada do orquestrador. `unref` porque o próprio timer não pode segurar o
   processo vivo. _doc-lib/nodejs.md#api/process, #api/timers, #api/http.
6. **Hash de senha é Argon2 (`argon2id`) nos dois backends** (`DECISIONS.md` #314).
   - Adonis: driver `argon` como `default` em `config/hash.ts`, com o pacote `argon2` instalado,
     que é o que a página manda (_doc-lib/adonisjs.md#guides/security/hashing,
     https://docs.adonisjs.com/guides/security/hashing). **Argon2 é o único driver**: `config/hash.ts`
     não lista `scrypt` nem outro, e o `withAuthFinder` do model recebe `hash.use('argon')`; não há
     driver composto nem `LegacyAwareHashDriver` (`DECISIONS.md` #796). O login refaz o hash quando
     `hash.needsReHash` diz que os parâmetros do hash gravado são mais fracos que os do config, no
     use-case do sign-in, depois da credencial e de a conta poder abrir sessão, por método do
     repository com escrita condicional (`WHERE password = <lido>`) que devolve `boolean`; a falha do
     banco sobe e o use-case a captura, loga e não recusa o login (exceção nomeada ao §4.2: é efeito
     que tolera perda). Projeto com senha em outro algoritmo migra os hashes antes de adotar o kit.
   - Fastify: `crypto.argon2` da stdlib (Node 24.7 ou maior), variante `argon2id`, `nonce` de
     `randomBytes(16)` e os parâmetros gravados junto do hash, para poder subir o custo sem
     invalidar senha antiga; comparação por `crypto.timingSafeEqual`; um service injetável
     (`app/services/hash/`), nunca função solta. Biblioteca de hash não entra: a stdlib resolve
     (`ponytail`). _doc-lib/nodejs.md#api/crypto.
7. **Tetos do servidor HTTP.** O `keepAliveTimeout` da API fica **acima** do tempo ocioso do
   proxy na frente: quem fecha a conexão ociosa é o proxy, e não a API no meio de uma requisição
   que o proxy reaproveitou (o sintoma é 502 esporádico). No Fastify, `requestTimeout` diferente de
   zero (o default é `0`, sem limite, e a doc manda definir para não ficar exposto sem proxy). No
   Adonis valem os defaults do Node (`requestTimeout` 300 s, `headersTimeout` 60 s,
   `keepAliveTimeout` 5 s), e o `keepAliveTimeout` sobe em `config/app.ts` (`http.keepAliveTimeout`)
   para acima do tempo ocioso do proxy: a página de deploy dá 55000 contra os 50 s do Nginx
   (_doc-lib/adonisjs.md#deployment). _doc-lib/nodejs.md#api/http,
   _doc-lib/fastify.md#Reference/Server.
8. **Entrada de fora tem teto.** Descompressão de dado que veio de fora (upload `.gz`, corpo
   comprimido, import) passa `maxOutputLength` ao `zlib`; sem ele, um arquivo pequeno vira gigabytes
   em memória. O bloqueio de IP da URL vinda do usuário (§5.3) se faz com `net.BlockList`, sobre o
   endereço **resolvido** pelo `dns`, não sobre o texto da URL: hostname que aponta para
   `127.0.0.1` passa por qualquer filtro de texto. _doc-lib/nodejs.md#api/zlib, #api/net, #api/dns.
9. **Recursos do runtime antes de pacote.**
   - Script de CI ou de manutenção que lê e escreve arquivo roda com `--permission` e só os
     `--allow-fs-*` de que precisa. A doc chama isso de cinto de segurança contra erro de código
     confiável, **não** de proteção contra código malicioso; não substitui o isolamento de
     `isolated-vm`.
   - Observabilidade (tempo de consulta, chamada HTTP de saída) assina `diagnostics_channel`, que é
     estável, em vez de remendar o módulo.
   - Alias de import segue o `"imports"` do `package.json` (`architecture.md` §3). A forma `#/`
     só é aceita a partir da 24.14, e o piso da casa é o 24, então alias novo continua no formato
     `#<nome>/*`.

   _doc-lib/nodejs.md#api/permissions, #api/diagnostics_channel, #api/packages.
10. **Relógio e id só por contrato no código de regra.** `new Date()` sem argumento, `Date.now()`,
   `DateTime.now()` e `randomUUID()` reprovam em `features/`, `domain/`, `jobs/` e `repositories/`: o
   tempo vem do `ClockContract` e o id do `IdGeneratorContract`. O `*.lucid.repository.ts` deixa o banco
   pôr `now()`. Hoje 14 use-cases do kit ainda chamam direto e migram antes da regra entrar
   (`pattern:check` `raw-clock`; peça de kit prevista: lote U).
11. **Cache de dado no processo** tem teto de itens e de tempo e só guarda metadado que não muda de dono
   (a config de uma extensão, nunca a resposta de um usuário). Cache que precisa de invalidação entre
   réplicas não entra sem decisão em `docs/DECISIONS.md`.

### 5.7 Segurança por classe de ataque *(opinião da casa sobre a skill `security-audit`)*

Lacunas que a skill `security-audit` (Cloudflare, `.claude/skills/security-audit/`) aponta para esta
stack e que as seções acima não fechavam. Cada item completa a seção citada, sem repeti-la, e a fonte
é a página da skill entre parênteses. `DECISIONS.md` #230.

**Entrada e dado**

1. **Nome de identificador vindo de fora** (§4.7). Coluna, tabela ou chave de documento criada a
   partir de configuração do usuário tem nome gerado pelo servidor (`f_<uuid>`) ou casa
   `^[a-z][a-z0-9_]{0,62}$` fora de uma lista de reservados (`__proto__`, `constructor`,
   `prototype`, `_id`, prefixo `$`, ponto). Entra no SQL só por binding de identificador do Knex
   (`??`), nunca interpolado. *(ATTACK-CLASSES.md, Injection; segunda ordem.)*
2. **Prototype pollution** (§4.4). Nada de merge recursivo nem atribuição por caminho com chave
   vinda de fora; objeto indexado por chave dinâmica é `Map` ou `Object.create(null)`. *(CLIENT-SIDE.md,
   Prototype pollution.)*
3. **Valor confiado ao cliente** (§4.4, `domain.md` §3). Preço, desconto e total saem do banco
   dentro do use-case, nunca do payload. Dinheiro é inteiro em centavos; quantidade é inteiro `>= 1`
   com teto no validator. Teste com negativo, zero e acima do teto. *(ATTACK-CLASSES.md, Business logic.)*
4. **Fórmula em CSV** (§4.5, `sendCsv`). Célula que começa com `=`, `+`, `-`, `@`, tab ou CR sai
   prefixada com `'`, como já faz o `backend-fastify.md`. *(ATTACK-CLASSES.md, Injection em sistema secundário.)*

**Sessão, conta e borda**

5. **URL absoluta não nasce de cabeçalho** (§4.10). Link de e-mail, recuperação, convite,
   `success_url` de pagamento e sitemap se montam da variável de endereço do site (§6), nunca de
   `request.host()` nem de `X-Forwarded-Host`. E2E com `Host` forjado. *(WEB-PROTOCOL-AND-AUTH.md,
   Host and forwarded-header trust.)*
6. **Token de recuperação e de verificação** (§4.10). Consumo é claim atômico de uso único; o sucesso
   apaga os outros tokens pendentes da conta e encerra as sessões. Reuso responde igual a token
   inválido, com E2E. *(WEB-PROTOCOL-AND-AUTH.md, Password reset.)*
7. **Troca de senha e de e-mail** (§4.10). Exige a senha atual. E-mail novo só vale depois de
   confirmado por link no próprio endereço, com aviso ao antigo e sessões rotacionadas.
   *(WEB-PROTOCOL-AND-AUTH.md, Account linking; Step-up.)*
8. **Resposta autenticada não é cacheável** (§4.10). O `private-cache.middleware.ts`, no `server.use`
   depois do CORS, põe `Cache-Control: private, no-store` em toda resposta com sessão, com E2E
   (`DECISIONS.md` #339, #363). A resposta pública revalida por ETag: `etag: true` no `http` de
   `config/app.ts`, 304 por `If-None-Match`, inócuo com o `no-store` (`DECISIONS.md` #804). Rota que declara
   `Cache-Control` público (`public`, `s-maxage`) não lê sessão: controller atrás de `auth`/`silentAuth`
   com cabeçalho público reprova (`pattern:check`; peça de kit prevista: lote U). Nos dois kits, "com sessão"
   inclui a requisição com `Authorization` não vazio, além do cookie de sessão (`DECISIONS.md` #1062). *(WEB-PROTOCOL-AND-AUTH.md,
   Cache deception.)*
9. **SSRF por redirect e DNS rebinding** (§5.3, §5.6 item 8). Busca de URL do usuário com
   `redirect: 'manual'`, revalidando cada salto, e conexão feita ao IP já conferido (resolve uma
   vez e fixa). *(ATTACK-CLASSES.md, Resource and file handling.)*

**Autorização e ciclo de vida**

10. **Exportação, importação e lote** (§4.6). Export usa o mesmo método escopado da listagem (posse,
    tenant, lixeira); import passa cada linha por validator, policy e use-case; lote autoriza item
    por item, com E2E de id alheio no meio do lote. *(DATA-ISOLATION-AND-LIFECYCLE.md, Export and
    backup scope; Import and restore authority.)*
11. **Reaproveitar linha arquivada** (§4.8). Só quando é do mesmo dono e tenant, zerando relações,
    anexos e campos antigos; fora disso, linha nova. *(DATA-ISOLATION-AND-LIFECYCLE.md, Soft-delete
    bypass; Restore.)*
12. **Purge sem cópia derivada** (§4.8). `delete` definitivo e `purge` apagam o objeto do storage,
    cancelam os jobs pendentes do registro e invalidam o cache, com teste de que nada o recria.
    *(DATA-ISOLATION-AND-LIFECYCLE.md, Retention and queued-work overrun.)*

**Fora da requisição** (§4.12)

13. **Job relê antes de agir.** O worker relê registro e actor na execução e aborta se o registro foi
    arquivado ou se o actor perdeu tenant ou papel. Payload só de ids, sem PII; `removeOnFail` com
    retenção finita. Exceção: `send-email.job.ts`, que carrega a mensagem compilada, como a doc do
    mail manda (_doc-lib/adonisjs.md#guides/digging-deeper/mail); a fila fica em Redis privado, com
    retenção curta (`DECISIONS.md` #351). *(DATA-ISOLATION-AND-LIFECYCLE.md, Stale authorization; PROTOCOLS-RPC-AND-MESSAGING.md,
    Dead-letter.)*
14. **Job idempotente.** Efeito não idempotente leva `jobId` determinístico (`charge-<orderId>`; id próprio nunca leva `:`, que o BullMQ usa como separador da chave no Redis, _doc-lib/bullmq.md#guide/jobs/job-ids),
    `attempts` e `backoff` explícitos, e o efeito usa o claim atômico de §4.11.
    *(PROTOCOLS-RPC-AND-MESSAGING.md, Duplicate delivery.)*
15. **Chave de Redis com namespace.** `prefix` da fila, chave de cache e chave de limite levam projeto
    e ambiente; chave de cache por recurso leva tenant e actor. *(DATA-ISOLATION-AND-LIFECYCLE.md,
    Namespace collision.)*
16. **Canal de tempo real autorizado.** Todo canal privado de SSE (Transmit) tem `authorize` que
    chama a policy do actor sobre o id do canal. O proxy exclui `text/event-stream` do gzip
    (_doc-lib/adonisjs.md#guides/digging-deeper/server-sent-events), e o `pingInterval` do Transmit
    fica abaixo do timeout de conexão ociosa do proxy *(opinião da casa: a página não fala do
    intervalo)*. *(PROTOCOLS-RPC-AND-MESSAGING.md, Streaming authorization.)*

**Segredo** (§6)

17. Credencial guardada em banco no Adonis segue a cifra de `backend-fastify.md` §10 (HKDF, AAD,
    `enc:vN`). *(CLOUD-AND-DEPLOYMENT.md, Secret exposure.)*
18. **Unique de dado pessoal não vaza no log do banco** *(DECISIONS.md #408)*. Violação de `UNIQUE`
    faz o Postgres gravar o valor no `DETAIL` do log (`Key (cpf)=(...) already exists`), e o log
    vive mais que a linha. Em tabela com CPF, telefone, e-mail ou outro dado pessoal sob `UNIQUE`,
    o insert de um valor que o cliente escolhe passa por `LucidMapping.insertUnlessUnique`
    (`ON CONFLICT DO NOTHING RETURNING id`): zero linhas é o fato `UNIQUE_CONFLICT`, e o banco não
    registra erro nenhum. O `unlessUnique` continua para o que não é dado pessoal. Como segunda
    trava, o Postgres de produção sobe com `log_error_verbosity=terse`, que tira o `DETAIL` do
    log. O e-mail é único sobre `lower(email)` (índice de expressão), atrás do `Rule.email()` que
    o grava em minúsculas, e o `findByEmail` compara `lower(email) = lower(?)`, que usa o índice.
    Conta antiga ganha o índice em migration PRÓPRIA do projeto (a do kit só vale para projeto
    novo, #401; o `--check` acusa `migration-changed:`, #415): primeiro detecta duplicata por caixa
    (`select lower(email), count(*) from users group by 1 having count(*) > 1`) e falha com
    mensagem clara se houver, depois `update users set email = lower(email)`, cria o índice
    `users_email_lower_key` e derruba o `unique` antigo. `insertUnlessUnique` leva o alvo do
    conflito, uma entrada fechada de `UNIQUE_TARGET` (`(lower(email))`, `(phone)`): sem ele o `DO NOTHING` engolia a colisão de chave
    primária. Os alvos do projeto (`(tenant_id, document)` de um membro) entram no ponto de extensão
    `repositories/shared/unique-targets.ts` (`PROJECT_UNIQUE_TARGET`, `as const`), que o kit funde em `UNIQUE_TARGET`;
    o tipo continua fechado. O update tem o par `LucidMapping.findUnderUniqueLock(trx, alvo, valor, busca)`:
    `pg_advisory_xact_lock` por alvo e valor, então a busca "o valor está livre?" antes do `update` roda
    serializada e a segunda requisição concorrente a vê ocupada em vez de estourar o `UNIQUE` (o tipo pede uma
    transação: fora dela o lock soltaria na hora) (`DECISIONS.md` #435).

---

## 6. Variáveis de ambiente *(opinião da casa)*

Um só leitor, `start/env.ts` (`Env.create` no Adonis; leitor síncrono no Fastify,
`architecture.md` §5), com blocos nesta ordem: `# Node` · `# App` · `# Session` · `# CORS` ·
`# Database` · `# Storage` · `# Seeding` · `# Mail` · `# Queue` · `# Audit trail` · `# Idempotency keys` · `# WhatsApp Cloud`. Chave da casa tem o mesmo
nome, validador e comentário em todo projeto. **Nome de bloco e comentário do `.env.example` e do `.env.test` são em inglês**
(`typescript.md` §12, `DECISIONS.md` #260); o texto em português é o `docs/ENV.md`.

**O modelo é a fonte.** `_templates/backend/.env.example` e `_templates/frontend/.env.example` são o
mesmo arquivo em todo projeto: mesmas chaves, mesma ordem, mesmos blocos e comentários. Só o valor de
exemplo é do projeto (porta, banco, bucket). **Nenhum bloco sai** (`DECISIONS.md` #417): e-mail e fila
ficam em todo projeto, com valor vazio onde o recurso não existe. O bloco liga pelo valor da
chave gatilho (`SMTP_HOST`; valor só de espaços é desligado, no `EnvBlocks` e no `config/mail.ts`), nunca por flag à parte e nunca pela ausência da chave; ligado, o
resto do bloco é obrigatório e `EnvBlocks.assert` (`app/core/env-blocks.ts`, chamado no fim do
`start/env.ts`) derruba o boot dizendo qual chave está vazia. No schema, a chave de bloco é
`Env.schema.string.optional()` (_doc-lib/adonisjs.md#configuration, https://docs.adonisjs.com/configuration).
O
`sync-to-project.mjs --check` compara a lista de chaves e reprova chave a mais, a menos (a comentada
`# CHAVE=` não conta onde o modelo a tem ativa) ou fora de ordem (`env-diverge:`), também no perfil
`--perfil=codigo`, e reprova o `start/env.ts` do projeto que tira o `EnvBlocks.assert` ou afrouxa para
opcional uma chave que o modelo declara obrigatória.

**Só entra no catálogo a chave que a APLICAÇÃO EM EXECUÇÃO lê em produção ou em staging**
(`config/`, `start/env.ts`, código de `app/`; `DECISIONS.md` #417, emendado pelo #783): chave sem leitor
na aplicação é chave inventada e sai do modelo. Valor só de desenvolvimento ou de teste (credencial de
container local, porta) mora como literal no compose ou no script de setup, nunca no `.env.example`.
**Um prefixo por bloco**: o bloco de e-mail é `SMTP_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`,
`SMTP_PASSWORD`; o de storage, `STORAGE_*`; e assim cada bloco novo. O modelo Fastify (`_templates/code/backend.fastify`) ainda não tem leitor de ENV no kit nem
catálogo próprio; a leva 10 o define (`DECISIONS.md` #417).
 Chave que o modelo não tem não existe: entra
primeiro no catálogo abaixo e no modelo, depois no projeto (`DECISIONS.md` #271).

Regras:

- **Toda chave lida pelo leitor é declarada no schema**, e vice-versa. Cobrado por
  `pattern:check`.
- **Chave morta sai.** Chave declarada que nenhum código lê é removida. O que nunca passa pelo
  leitor fica listado à parte na configuração do `pattern:check`: `PORT` e `HOST` (lidas em
  `process.env` pelo framework), `NODE_ENV` (lida pelo carregador antes de haver serviço de env)
  e `TZ` (lida pelo próprio Node).
- **Chave opcional por instalação** (integração que só um cliente usa) é obrigatória onde a
  funcionalidade existe e opcional onde não existe.
- **Segredo e credencial não têm default.** A aplicação para em vez de subir com um valor que
  ninguém escolheu: `SMTP_FROM`, `SMTP_HOST`, chave de gateway de pagamento, chave de assinatura
  de webhook. A senha de seed também não tem default, mas a ausência dela desliga o seed em vez de
  parar (§6.2, "Seed ligado pela chave").
- **Default inseguro é declarado no comentário**, com o motivo. `DATABASE_SSL` ausente significa
  TLS desligado, e isso está escrito.
- **Chaves de borda da casa**: `CORS_ORIGINS` (lista explícita, nunca `*`), `COOKIE_DOMAIN`
  (opcional, §4.10), `TRUSTED_PROXIES` (bloco `# App`, §4.10).
- **`config/` só exporta valor.** Decisão sobre configuração (ambiente é produção?) é getter do
  leitor de ENV; configuração que vem do banco (preferência da instância) é repository.
- `.env` e variantes de ambiente real **não são versionados**. Versionam-se `.env.example` e
  `.env.test`; o segundo só tem endereço de container local e senha de banco de teste.

### 6.1 Nome da chave

O nome é o mesmo em todo projeto, backend e frontend. Chave nova que não está no catálogo (§6.2)
entra primeiro aqui, por decisão, e só depois no projeto. Fonte da regra: a doc dá o mecanismo (o
`Env.create` declara e valida, `_doc-lib/adonisjs.md#configuration`, https://docs.adonisjs.com/configuration;
`VITE_` decide o que vai ao navegador, `_doc-lib/vitejs.md#env-and-mode`, https://vite.dev/guide/env-and-mode;
`trustProxy` do Fastify aceita string de IP/CIDR separados por vírgula,
`_doc-lib/fastify.md#Reference/Server`, https://fastify.dev/docs/latest/Reference/Server/). Os nomes e
as regras abaixo são *(opinião da casa)*: nenhuma dessas páginas fixa nome de chave.

- `SCREAMING_SNAKE`: letras maiúsculas, dígitos e `_`.
- **Prefixo por domínio**: `DATABASE_`, `STORAGE_`, `MAIL_`, `SEED_`, `E2E_`, `VITE_` (web). A chave de
  um recurso começa pelo nome do recurso, para agrupar no arquivo e no painel da hospedagem.
- **Nada de fornecedor no nome.** `STORAGE_*`, não `R2_*` nem `S3_*`; `DATABASE_URL`, não `NEON_URL`;
  `MAIL_*`, não `MAILTRAP_*`. O código depende do protocolo (S3, Postgres, SMTP), e trocar de
  fornecedor muda o valor, nunca o nome.
- **Lista no plural, separada por vírgula, sem espaço**: `CORS_ORIGINS`, `TRUSTED_PROXIES`.
- **Booleano é `true` ou `false`**, minúsculo. `1`, `yes` e `on` não existem.
- **Tamanho em bytes**, inteiro (`UPLOAD_MAX_SIZE=1073741824`); a unidade não vai no nome nem no valor.
- **URL sem barra final.** O código concatena caminhos que começam com `/`.
- **`VITE_` só para o que pode ir ao navegador** (`frontend.md` §3.3). O que o servidor do frontend lê
  em tempo de execução e não pode ir ao bundle não leva o prefixo (`SERVER_API_URL`).
- **Mesma coisa, mesmo nome.** O teto de upload é `UPLOAD_MAX_SIZE` na API e `VITE_UPLOAD_MAX_SIZE` no
  web (espelho); a conta do semeador é `SEED_OWNER_*`; o E2E não a reusa, cria as dele (#443). Sinônimo
  (`CORS_ORIGIN`, `VITE_API_BASE_URL`, `TRUST_PROXY`) é desvio.
- **Chave removida sai do `.env.example`, do `.env.test`, do `env.ts` e do `docs/ENV.md` no mesmo
  commit.**

### 6.2 Catálogo

Uma tabela por bloco, na ordem em que o `start/env.ts` lê (a do `.env.example`). Colunas: App é quem
lê (`api`, `web`, `e2e`); Obrigatória é o que derruba o boot quando falta; Segredo é o que nunca vai
para o Git. O `docs/ENV.md` do projeto repete as linhas que ele usa, com exemplo e valor de produção;
nome e significado vêm daqui.

**`# Node`**

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `NODE_ENV` | api | sim | não | `development`, `production` ou `test` |
| `PORT` | api | sim | não | porta HTTP |
| `HOST` | api | sim | não | interface de escuta; `0.0.0.0` em container |
| `TZ` | api | não | não | fuso de todo sistema da casa, processo e sessão do banco: `America/Eirunepe` em todo ambiente (`DECISIONS.md` #393) |

**`# App`**

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `LOG_LEVEL` | api | sim | não | nível do logger |
| `APP_KEY` | api | sim | sim | chave de cifra (Adonis); 32 caracteres no mínimo (o que `node ace generate:key` gera) e nunca o placeholder do build: em produção, menos que isso derruba o boot (`core/env-secrets.ts`, `DECISIONS.md` #880) |
| `APP_SERVER_URL` | api | sim | não | endereço público da API |
| `APP_CLIENT_URL` | api | só com app e API em sites diferentes | não | origem pública do web; decide o `sameSite` do cookie (§4.10) |
| `TRUSTED_PROXIES` | api | em produção atrás de proxy | não | proxies cujo `X-Forwarded-For` vale; lista de endereços, CIDR e `loopback`, `linklocal`, `uniquelocal`, `cloudflare`; ausente vale `loopback`; nunca `true` nem contagem de saltos (`1`), que o leitor recusa no boot dizendo o que o número é (`DECISIONS.md` #880) |

O leitor é um só, `app/core/trusted-proxies.ts`, igual em todo projeto e levado pelo sync de
`_templates/code/` (`DECISIONS.md` #280): o `proxy-addr` não divide string por vírgula, e entregar
`loopback,uniquelocal` cru ao `trustProxy` derruba o boot com `invalid IP address` (o 503 do aporta em
2026-11-03). O `start/env.ts` valida com `TrustedProxies.validate` e o `config/app.ts` usa
`TrustedProxies.compile(env.get('TRUSTED_PROXIES'))`; string crua no `trustProxy` é desvio.

`TRUSTED_PROXIES=uniquelocal` é o valor da casa para a rede interna do Coolify/Traefik: cobre as
faixas privadas (10/8, 172.16/12, 192.168/16, fc00::/7) sem listar a rede de cada servidor. Com a
**Cloudflare** na frente do Traefik, o `X-Forwarded-For` chega com o IP da Cloudflare no meio da
cadeia, e `uniquelocal` sozinho para antes dela: o `request.ip()` sai como IP da borda, todo mundo
que passa pela mesma borda divide um balde só do limiter, e uma sala de aula ou um escritório inteiro
fica trancado fora do login pelas senhas erradas de uma pessoa. Nesse caso, com a Cloudflare conectando direto na origem (DNS em proxy apontando para o IP do servidor), o valor é `uniquelocal,cloudflare` (`DECISIONS.md` #294). **Com Cloudflare Tunnel, o desenho da casa** (`cloudflared` em container no Coolify, na rede do Docker), quem conecta no Traefik é o `cloudflared`, de IP privado, e a borda nunca é o par TCP: `uniquelocal` sozinho já chega ao IP do visitante, e o `cloudflare` a mais não muda nada (`DECISIONS.md` #792). **Decisão do dono: `uniquelocal` em todo projeto, sem variação por projeto.** Só se o desenho mudar (o `cloudflared` sair do Docker ou a Cloudflare passar a conectar direto na origem) a régua muda, aqui, e não no projeto. A palavra
`cloudflare` vira, no leitor, as faixas publicadas em https://www.cloudflare.com/ips-v4 e
https://www.cloudflare.com/ips-v6 (conferidas em 2026-11-08). A confiança vai nas faixas, nunca no
cabeçalho `CF-Connecting-IP`: a requisição que chega à origem sem passar pela Cloudflare escreve o
cabeçalho que quiser e escolhe o próprio balde; pela faixa, ela não é confiada.

**`# Build`**

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `GIT_COMMIT` | api, web | não | não | commit do build no ar, respondido por `GET /version` (`features/public/instance/version/`, `DECISIONS.md` #963), a prova do deploy na conferência de produção (`tooling.md` §10.1). Argumento de build do `Dockerfile-production`; no Coolify, `GIT_COMMIT=$SOURCE_COMMIT` nas variáveis do recurso. Vazio responde `null`. Lida só pelo `config/instance.ts` |
| `BUILD_TIME` | api | não | não | hora do build da imagem (ISO 8601, UTC), argumento de build; vazio responde `null`. Lida só pelo `config/instance.ts` |
A página do Adonis mostra a leitura do `CF-Connecting-IP` por `getIp`
(_doc-lib/adonisjs.md#guides/basics/request, https://docs.adonisjs.com/guides/basics/request,
"Custom IP address extraction"); a casa fica com o `trustProxy` por faixa, que a mesma página aceita
*(opinião da casa)*. Faixa nova da Cloudflare só devolve aqueles clientes ao balde da borda, sem
abrir brecha; a lista se atualiza no `_templates/code/` e volta pelo sync.
As palavras `loopback`, `linklocal` e `uniquelocal` são do `proxy-addr` por baixo do Adonis e do Fastify;
a página do Fastify consultada só documenta IP/CIDR, então o uso das palavras é *(opinião da casa)*.

**`# Session`** e **`# CORS`** (a borda do navegador)

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `COOKIE_DOMAIN` | api | em produção com web e API em hosts irmãos | não | `Domain` do cookie de sessão; o domínio pai que cobre os dois hosts (`.exemplo.com.br` para `app.exemplo.com.br` e `api.exemplo.com.br`); sem ela o SSR do frontend não vê a sessão (§4.10) |
| `CORS_ORIGINS` | api | sim, em todo ambiente | não | origens do navegador aceitas, separadas por vírgula, nunca `*`; a barreira de origem recusa escrita de origem fora da lista também em dev (#353), e vazia em produção derruba o boot |

**`# Database`**

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `DATABASE_URL` | api | sim | sim | conexão com o Postgres |
| `DATABASE_SSL` | api | não | não | TLS na conexão; ausente é **desligado**; `true` em banco gerenciado |

**`# Storage`** (bucket S3-compatível, o mesmo em todo ambiente; MinIO no e2e e em dev, `drive.fake()` no
unitário, `DRIVE_DISK` escolhe o disco, `supportsACL: false` no R2; `DECISIONS.md` #349)

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `UPLOAD_MAX_SIZE` | api | sim | não | teto por arquivo, em bytes, sem default |
| `STORAGE_KEY` | api | sim | sim | chave de acesso; no MinIO local, o usuário de escopo mínimo, nunca o root |
| `STORAGE_SECRET` | api | sim | sim | segredo de acesso |
| `STORAGE_BUCKET` | api | sim | não | nome do bucket, privado |
| `DRIVE_DISK` | api | sim | não | disco do `config/drive.ts`: `s3` em produção (R2, S3) e em dev e e2e (MinIO), porque o upload multipart presignado só existe no S3 (o unitário usa `drive.fake()`, §7); `fs` só para rodar sem MinIO, sem upload; sem default, porque um `fs` esquecido em produção grava no container e some no próximo deploy |
| `STORAGE_ENDPOINT` | api | sim | não | endpoint S3-compatível |
| `STORAGE_FORCE_PATH_STYLE` | api | não | não | `true` só para MinIO; em R2, S3 e Spaces fica ausente |

**`# Seeding`**

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `SEED_OWNER_EMAIL` | api | junto com a senha | não | e-mail do primeiro administrador criado pelo seeder; senha sem e-mail para o seeder |
| `SEED_OWNER_PASSWORD` | api | não | sim | **liga** o seed do dono; vazia, o seed do dono é pulado com uma linha de log |
| `SEED_DEMO_PASSWORD` | api | não | sim | **liga** a demonstração (abaixo, `DECISIONS.md` #802): a senha das contas dela, 16 caracteres no mínimo; vazia (ou só espaços), é pulada com uma linha de log |

**O que não é chave de ENV** (`DECISIONS.md` #782): valor que não é segredo e não muda entre ambientes é
configuração do produto e vai versionado, não para o catálogo. O primeiro tenant do seed e o modo cliente
único são o `TENANT_PROJECT` de `config/tenant.project.ts`, ponto de extensão do projeto: `seed`
(nome, slug, cidade, tipo) e `singleSlug`, `null` desligado, lidos só pelo `config/tenant.ts`
(`TenantConfig`) e pelos seeders; o spec troca o `TenantConfig`, não o ENV. A doc manda o ENV para
segredo e para o que muda por ambiente, e o `config/` para o resto
(_doc-lib/adonisjs.md#configuration, https://docs.adonisjs.com/configuration).

**Seed ligado pela chave.** Cada seed liga pela presença do valor da sua chave, em qualquer ambiente,
nunca por flag à parte (`SEED_ENABLED`, `SEED_DEMO=true`) nem pelo `NODE_ENV`: o `static environment`
do seeder não restringe o seed do dono nem a demonstração, e o conteúdo de exemplo de desenvolvimento
(abaixo) é o único que o declara. Dado de referência que o app precisa para funcionar (bairros,
categorias) não tem chave e roda sempre. O mesmo vale para todo recurso do catálogo: valor presente
liga, ausente desliga (`DECISIONS.md` #276).

**O seed roda a cada deploy** (o *Post-deployment* do Coolify, `tooling.md` §8.3), então todo seeder
é idempotente e não desfaz o que o usuário mudou (`DECISIONS.md` #292). O do dono só cria:
`firstOrCreate` com `{ email }` como chave de busca e a senha só no payload de criação. Achando a
linha, o Lucid devolve o registro como está e ignora o segundo payload
(_doc-lib/lucid.md#crud-operations, https://lucid.adonisjs.com/docs/crud-operations, "firstOrCreate").
`updateOrCreate` no dono é desvio: devolveria a senha da variável a cada deploy e desfaria a troca
feita no painel. Sem `SEED_OWNER_PASSWORD`, o seed do dono pula com uma linha de log e nunca lança,
porque a variável só é necessária no primeiro deploy e o erro reprovaria o deploy inteiro. Dado de
referência segue com `updateOrCreate`/`updateOrCreateMany` pela chave natural
(https://lucid.adonisjs.com/docs/seeders, "Idempotent seeders").

**Demonstração: `SEED_DEMO_PASSWORD` (`DECISIONS.md` #802, que revê a #443 e a trava de ambiente da
#292 só para ela).** Com valor, o `db:seed` cria, em qualquer ambiente, produção incluída, a **menor**
demonstração que mostra o produto (`database/seeders/demo.seed.ts`, lógica em `database/demo/`, porque o
Lucid carrega todo `.ts` de `seeders/` como seeder, #380): **uma** conta por papel (cada papel da
plataforma de `PLATFORM_ROLE` menos `USER`; cada `USER_ROLE`, membro de todo tenant demo; e o cliente
final, sem vínculo), **um** tenant demo por `TENANT_TYPE` (slug `demo-<tipo>`, na cidade do
`TENANT_PROJECT.seed` ou na primeira por slug) e, no ponto de extensão `database/demo/demo.project.ts`,
**um** registro de cada entidade do projeto em cada tenant demo, com uma imagem (`DemoImage.of(tenant,
'<rótulo>')`, o `database/data/demo/sample.png` enviado ao bucket pelo storage do kit) para cada registro
que precisa de uma. Nada de lista, lote ou dado aleatório. O e-mail é `<papel>@demo.<host>`, com o host de
`APP_CLIENT_URL` (senão `APP_SERVER_URL`): o domínio sai de uma origem que o projeto já tem, sem chave
nova, e o nome da conta é `Demo <papel>`. Vazia (ou só espaços), pula com uma linha de log; com menos de
16 caracteres, **recusa com log e não lança**, porque o `db:seed` roda a cada deploy e um erro o
reprovaria. Tudo é `firstOrCreate`: rodar de novo não cria nada e a senha trocada não é refeita. O
tenant demo é `tenants.demo = true` e fica fora de toda lista, busca e contagem públicas e do `overview`
da plataforma, e abre pelo slug: `TenantRepository.resolvePublic` o tira do alcance da URL só da cidade
(`cityTenantIds`) e, pelo slug, o lê sozinho, de modo que a tabela do projeto lida pelo escopo
(`TenantScope`) herda a exclusão. O que o kit não exclui, por desenho: o vínculo da conta demo com o
próprio tenant (ela precisa entrar nele); a cidade com tenant demo não se apaga (`hasTenants`); no modo
cliente único (`TENANT_PROJECT.singleSlug`) nenhuma URL nomeia o tenant demo, que só se alcança entrando
com a conta; e o kit não tem lista nem métrica de contas, então a que o projeto criar exclui o domínio
`demo.`. **`node ace demo:purge`** (`commands/demo-purge.command.ts`; `--force` dispensa a pergunta) apaga
o `DemoProject.purge`, os arquivos dos tenants demo (bucket e linhas), as cobranças deles, os tenants e
as contas com `users.demo = true`, e nada além, deixando o banco e o
bucket como estavam antes; idempotente. **A marca é explícita, nunca padrão de texto** (`DECISIONS.md` #807):
o seed grava `users.demo = true` (migration aditiva `1700000000080`) e o purge só lê essa coluna e
`tenants.demo`, então uma conta real com nome `Demo ...` ou e-mail `@demo.` não é tocada, e suas FKs
`SET NULL` não perdem a referência; o seed também não adota conta sob um e-mail de demo que não tenha `demo = true`: é pulada com log, sem exceção. Tabela do projeto que aponta para `tenants` ou `storages` sem
cascade se esvazia no `DemoProject.purge`.

**Violação de constraint não derruba o seed** (`DECISIONS.md` #812): o insert de cada conta e de cada vínculo
é capturado só quando o erro é violação de constraint (SQLSTATE classe 23, como a coluna NOT NULL do projeto
que o kit não preenche, `users.role`): vira `logger.warn` com o motivo e o seed segue; qualquer outro erro é
relançado. **O campo `demo` não sai em resposta pública**: o presenter
escolhe cada campo (allowlist) e o `response-leak.e2e.spec.ts` reprova `demo` na resposta de quem não é a
plataforma; só a rota da plataforma pode emiti-lo.

**Imagem que falha não derruba o seed** (`DECISIONS.md` #807): `DemoImage.of` devolve `Storage | null`; bucket
fora do ar vira `logger.warn` e `null`, e o `DemoProject.seed` cria o registro sem imagem (o campo aceita
ausente na demo). O `db:seed` roda a cada deploy e nunca cai por foto. **Pré-condição do projeto:**
`DemoProject.ready()` (`{ ok: false, reason }` no esqueleto, que tem o `seed` vazio; `{ ok: true }` quando o
projeto escreve o `seed`, `DECISIONS.md` #1115) é consultado antes de tudo;
`ok: false` faz o seeder pular contas, tenants e registros com um `warn` que traz o motivo. **Risco que o dono
assumiu:** a demo com senha conhecida dá acesso às contas demo em produção, inclusive ao `OWNER` da
plataforma, e o projeto é quem garante que conta demo não escreve em tenant real (repositório de domínio sem
escopo por tenant, rota que alcança mais de um tenant): enquanto não garante, o `ready()` responde
`ok: false`. O `demo.project.ts` é ponto de extensão: o modelo mudou, então o projeto fica `extension-stale`
até o merge à mão (o tipo `DemoReadiness` e o `ready`) e o `--ack-extension`. Mecanismo: `_doc-lib/lucid.md#seeders`
(https://lucid.adonisjs.com/docs/seeders, "Idempotent seeders"; o runner carrega todo script de
`seeders/`), `_doc-lib/adonisjs.md#guides/ace/creating-commands` (https://docs.adonisjs.com/guides/ace/creating-commands,
`startApp` e `flags.boolean`) e `#configuration` (ENV para o segredo, o resto no `config/`); o mínimo de 16
caracteres, o domínio e o purge são *(opinião da casa)*.

Conteúdo de exemplo sem conta (anúncio, notícia, partida de mentira) continua dado de desenvolvimento:
seeder em `database/seeders/dev/`, com `static environment = ['development']`, para nunca rodar em
produção nem na suíte funcional, que semeia o banco a cada teste e espera as tabelas do domínio vazias
(_doc-lib/lucid.md#seeders, https://lucid.adonisjs.com/docs/seeders, "Environment-specific seeders").
Conta de demonstração com senha fixa no código continua proibida: a senha vem só da chave.

**A suíte nunca semeia a demonstração.** O `resetDatabase` roda todos os seeders a cada teste e a funcional
espera as tabelas do domínio vazias, então o `runnerHooks.setup` de `tests/bootstrap.ts` chama
`SuiteEnv.quietDemo()` (`tests/suite-env.ts`) e zera `SEED_DEMO_PASSWORD` antes de tudo, mesmo exportada no
shell ou escrita no `.env`; os specs da demonstração ligam a chave por conta própria, em cada teste
(`tests/seeders/suite-env.e2e.spec.ts` prova com a chave exportada).

`OWNER` aqui é "dono da instalação", o primeiro administrador, e o nome não muda com o papel que o
projeto der a ele.

**`# Audit trail`** (em todo projeto, vazia onde não há trilha: a retenção em dias, §4.17) e **`# Mail`** e **`# Queue`** (em todo projeto; vazios onde o recurso não existe, e ligados pelo valor da chave gatilho)

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `SMTP_FROM` | api | onde há e-mail | não | remetente |
| `SMTP_HOST` | api | onde há e-mail | não | servidor SMTP |
| `SMTP_PORT` | api | onde há e-mail | não | porta do servidor SMTP. A porta 465 usa TLS implícito. As demais exigem STARTTLS em produção (`DECISIONS.md` #286) |
| `SMTP_USERNAME` | api | onde o relay pede login | não | usuário do relay autenticado (Resend, SES, Postmark); vazio onde o relay não pede, como o Mailpit local |
| `SMTP_PASSWORD` | api | onde o relay pede login | sim | senha ou chave de API do relay; nunca no repositório |
| `REDIS_URL` | api | não | sim | cache, fila e store do rate limit; ausente usa o banco; em produção, com valor, exige a senha (`redis://:<senha>@host:6379`) ou o boot cai (`core/env-secrets.ts`, `DECISIONS.md` #880) |
| `AUDIT_RETENTION_DAYS` | api | não | não | dias que a trilha de auditoria guarda uma entrada (`DECISIONS.md` #840): `node ace audit:purge` apaga o que passa disso, em lote; vazio guarda para sempre, e `0` ou negativo o comando recusa. Lida só pelo `config/audit.ts` |
| `IDEMPOTENCY_TTL_HOURS` | api | não | não | horas que uma `Idempotency-Key` vale (`DECISIONS.md` #844): dentro da janela a repetição da requisição recebe a primeira resposta, depois a chave volta a ser livre e `node ace idempotency:purge` a apaga; vazio vale 24. Lida só pelo `config/idempotency.ts` |
| `WHATSAPP_CLOUD_CONFIG` | api | não | sim | credenciais JSON da aplicação WhatsApp Cloud. Vazio mantém a integração desabilitada. O consumidor valida os campos antes de habilitar o callback, guarda os valores apenas em runtime e resolve números autorizados separadamente. |
| `ASAAS_API_KEY`, `ASAAS_ENVIRONMENT`, `ASAAS_WEBHOOK_TOKEN`, `ASAAS_PLATFORM_WALLET_ID` | api | não | sim (chave e token) | gateway Asaas do bloco `asaas` (`DECISIONS.md` #921): a chave liga o bloco e o `EnvBlocks` exige as outras três; ambiente `sandbox`/`production`, o token do cabeçalho `asaas-access-token` do webhook e a carteira da plataforma. Lidas só pelo `config/asaas.ts` |

**Web** (`frontend/src/env.ts`, `frontend.md` §3.3)

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `VITE_API_URL` | web | sim no build | não | raiz pública da API no bundle; ausente só vale em dev |
| `SERVER_API_URL` | web | não | não | endereço da API visto pelo SSR (rede interna), lido por requisição, sem `VITE_`; ausente usa `VITE_API_URL` |
| `VITE_SITE_URL` | web | sim no build, se o site tem `sitemap.xml` | não | origem pública do site, para as URLs absolutas do `sitemap.xml` e do `robots.txt` |
| `SITE_ENV` | web | não | não | onde o site roda, lido por requisição, sem `VITE_`; só `production` indexa, o resto responde `noindex` e `Disallow: /` (`frontend.md` §9.7); ausente não é produção |
| `STORAGE_PUBLIC_URL` | web | com upload ou leitura assinada pelo navegador | não | origem de onde o navegador lê a URL assinada: com `STORAGE_FORCE_PATH_STYLE=true` (MinIO), o `STORAGE_ENDPOINT` visto do navegador; sem ela (R2, S3, Spaces), `https://<bucket>.<host do STORAGE_ENDPOINT>`, porque o SDK põe o bucket no subdomínio e o CSP compara a origem inteira (#285), lida por requisição, sem `VITE_`, para abrir `img-src` e `connect-src` do CSP (`frontend.md` §3.3); ausente, o CSP só libera a API |
| `VITE_UPLOAD_MAX_SIZE` | web | não | não | espelho de `UPLOAD_MAX_SIZE`; ausente, o cliente não recusa por tamanho e o `422` do servidor diz o limite |

**E2E** (`e2e/support/env.ts`, Playwright; sem default: falta uma e a execução para dizendo qual)

| Nome | App | Obrigatória | Segredo | Significado |
|---|---|---|---|---|
| `E2E_BASE_URL` | e2e | ao rodar o E2E | não | origem do web sob teste |
| `E2E_API_URL` | e2e | ao rodar o E2E | não | raiz da API, para as fixtures |
| `E2E_CHROMIUM_PATH` | e2e | não | não | binário do Chromium para o Playwright onde o baixado não roda (container da nuvem); ausente, o Playwright usa o dele. Script do projeto que precise de navegador (gerar ícone) lê a mesma chave |

O E2E não tem chave por papel (`E2E_ADMIN_*`, `E2E_ADVISOR_*`) **nem de senha**: as contas por papel
nascem na hora, pelo comando `node ace e2e:accounts` (`commands/e2e-accounts.command.ts`), que o
`e2e/auth.setup.ts` chama. Ele cria uma conta para o dono da plataforma, o administrador da plataforma, o
`staff`, o `nonStaff` (quando o projeto tem papel fora do staff) e o cliente final, lendo os papéis de
`tests/role-fixtures.ts` e sem literal de enum, e põe `staff` e `nonStaff` no tenant que `TENANT_PROJECT.singleSlug` nomeia no modo cliente único (onde a escrita anônima pública grava) e no `cliente-de-teste` no multi-tenant (`DECISIONS.md` #711); sorteia a senha a cada execução, a imprime só na saída do
comando (`E2E_ACCOUNTS=<json>`) e **recusa `NODE_ENV=production`**. As contas de domínio com vínculo (o conselheiro de uma turma, outro da mesma categoria, o representante) são o ponto de extensão `tests/e2e-project-accounts.ts`, que o sync cria vazio e nunca reescreve: `ProjectE2eAccounts.accounts` declara nome e papel de cada conta extra, e `ProjectE2eAccounts.link` recebe as contas criadas (`userOf('<nome>')`) e monta o dado de domínio pelos use cases e repositories do projeto, idempotente. O `link` roda depois de todas as contas e antes da impressão, então falha nele não imprime conta nenhuma, e nome que repete papel do kit (`staff`, `platformOwner`...) é recusado em tipo e em runtime, sem criar conta; `platformRole: OWNER` numa extra é aceito; a saída leva as extras em `project` no mesmo `E2E_ACCOUNTS=` (`DECISIONS.md` #611). Nada disso é chave de ambiente: não há
`E2E_DEMO_PASSWORD` nem senha fixa no código, e as chaves do catálogo são as do `.env.example` do kit (o `--check` imprime a contagem; `DECISIONS.md` #443, #782, #783, #802). **O comando não tem tenant dentro** (`DECISIONS.md` #778): o núcleo (`commands/e2e-accounts.command.ts`, `tests/e2e-guard.ts`, `tests/e2e-identity.ts`) tem a trava de `NODE_ENV` e de host loopback, a senha sorteada, o login `e2e-<papel>-<8 hex>@example.com` com o nome `E2E <papel>`, a linha `E2E_ACCOUNTS=`, a recusa de nome repetido e a ordem do `link`, e **não importa** o tenant, o `role-fixtures` nem a coluna `platformRole` (um spec unitário cobra). O que depende do esqueleto multi-tenant (os papéis do kit, o tenant que `TENANT_PROJECT.singleSlug` nomeia, o `platformRole`, o vínculo de membro) é o ponto de extensão `tests/e2e-skeleton-accounts.ts` (`E2eSkeletonAccounts.create`), cujo modelo é o do esqueleto do kit e que o sync nunca reescreve: projeto sem o esqueleto escreve a sua versão, cria os usuários que tem e devolve `null` para cada papel do mapa que não tem. **O mapa de papéis é do projeto**: `E2eSkeletonAccounts.roleNames` no backend e `PROJECT_E2E_ROLE_NAMES` no frontend (`e2e/support/project-accounts.ts`) listam os mesmos nomes, e o `E2eAccountsStore.create` falha se diferem. O modelo traz os cinco de tenant (`platformOwner`, `platformAdministrator`, `staff`, `nonStaff`, `customer`); projeto só com `ADMINISTRATOR` e `OPERATOR` lista `administrator` e `operator`, e esses nomes passam a ser os reservados no lugar dos cinco. `PROJECT_E2E_OWNER_ACCOUNT` (`e2e/support/project-accounts.ts`) nomeia a conta de quem é a sessão padrão do Playwright quando não há dono da plataforma, e `E2eAccountsStore.accountOf(accounts, '<papel>')` pede a conta de um papel e falha dizendo qual falta. As tabelas do esqueleto que a lista do `e2e:cleanup` não pode citar são `ProjectE2eCleanup.skeletonTables`, para o projeto sem o esqueleto poder ter uma tabela `cities` sua. Senha de E2E em chave de ambiente continua proibida (`DECISIONS.md` #417 e #443): é por isso que o projeto sem tenant usa este comando, e não uma chave `E2E_*` fora do catálogo.
O spec de papel pede a sessão com
`test.use({ storageState: E2eAccountsStore.stateOf('staff') })`, e o de uma conta de domínio pelo nome que o projeto declarou em `frontend/e2e/support/project-accounts.ts` (`stateOf('councilorA')`). Nem porta solta
(`E2E_PORT`): a origem inteira é `E2E_BASE_URL`. Ajuste de execução (workers, matriz) fica no
`playwright.config.ts` e no comando da rodada (`tooling.md` §7), não em chave.

**O que o E2E cria, o E2E apaga** (`node ace e2e:cleanup`, `commands/e2e-cleanup.command.ts`, `DECISIONS.md` #713). O
`teardown` do projeto `setup` do Playwright (`e2e/cleanup.teardown.ts`, projeto `cleanup`) chama o comando, que apaga
as contas de e-mail ou telefone de E2E (`e2e-<rótulo>-<8 hex>@example.com` ou `+55<DDD>90000<4 dígitos>`, só o contato: o nome não é marcador, porque o sign-up copia o nome do formulário; as do `e2e:accounts` e as que um spec cria por `E2eFreshAccount`, `DECISIONS.md` #819), os tenants cujo `name` começa com `E2E-` (tabela do esqueleto, que `markers` não pode citar; o comando a trata sozinho se existir, com `charges` e `storages` deles) e os dados ligados às contas por `ON DELETE CASCADE` (tabela do projeto que aponta para `users` tem a chave em cascata, ou entra em `markers` antes) e,
nas tabelas do projeto, as linhas cuja coluna de marcador começa com `E2E-`, com o hífen (`E2eEnv.marker`; título real que só começa com as letras `E2E` não é marcador): o spec escreve `E2eEnv.marker` no começo
do título ou do nome do que cria, e o projeto declara tabela e coluna em `tests/e2e-project-cleanup.ts`
(`ProjectE2eCleanup.markers`, ponto de extensão que o sync cria vazio e nunca reescreve; filhos antes dos pais quando
a chave estrangeira é `RESTRICT`). Linha sem o marcador nunca se apaga e tabela não declarada nunca se toca. Duas travas, nos dois
comandos (`e2e:accounts` e `e2e:cleanup`, `tests/e2e-guard.ts`, `DECISIONS.md` #732): `NODE_ENV` só `development` ou `test` **e** o host do
`DATABASE_URL` só loopback (`DatabaseGuard.assertLoopback`), porque um contêiner de produção iniciado com
`NODE_ENV=development` passaria só pela primeira; ambas recusam antes de abrir o banco. A lista do projeto recusa tabela do kit
(`users`, sessões, tokens... e, onde há o esqueleto, as de `ProjectE2eCleanup.skeletonTables`: `tenants`, `tenant_memberships`; as contas só saem pela regra de e-mail e nome juntos) e
nome de tabela ou coluna fora de `a-z0-9_` (`public.x`, `x as y`; código `E2E_CLEANUP_INVALID_MARKER`, sem apagar nada), uma transação (a chave estrangeira que
recusa desfaz tudo) e idempotente (a segunda rodada diz zero). Sem chave de ambiente nova.

**Mesmo número de chaves, mesmos nomes.** Todo projeto da casa tem o mesmo `.env.example` chave por
chave e na mesma ordem (backend e frontend); o que muda entre eles é só o valor de exemplo. Não há bloco
opcional: chave que o projeto não usa fica no lugar dela, com valor vazio, nunca apagada (`DECISIONS.md`
#417, que fecha a exceção de `mail`, `queue` e `jwt` do #276). Chave de uso pontual de um projeto (importação
única, flag de funcionalidade só dele) não entra no catálogo: sai do projeto. O `.env.test`, o `.env.e2e.example` e o `.env.production` usam só chaves do catálogo, e o
`sync-to-project.mjs --check` cobra (`DECISIONS.md` #276).

**Fora do leitor de ENV**: `MINIO_ROOT_USER` e `MINIO_ROOT_PASSWORD` não são chave: o MinIO local é só de
desenvolvimento e de teste (produção é S3 ou R2), e os dois valores são literais em `x-minio-root` do
`docker-compose.yml`, que os passa ao servidor e ao `infra/minio/minio-setup.sh` (`DECISIONS.md` #783). As portas do `docker-compose.yml` (`DB_PORT`, `STORAGE_PORT`,
`STORAGE_CONSOLE_PORT`) não são chave do catálogo: o compose é do kit, e o número da porta é o da
linha do projeto em `PROJECT_PORTS`, que o sync escreve no compose e nos `.env.example` que cria
(`tooling.md` §8.4, `DECISIONS.md` #769). A senha do Postgres local também não: é literal no compose. O CORS do MinIO local sai de `CORS_ORIGINS`. **Não existe chave de domínio do projeto**: o que o catálogo não cobre entra primeiro
aqui e no modelo (§6, `DECISIONS.md` #271).

### 6.3 Migração dos nomes antigos

Cada linha vira item em `_findings/<projeto>.md` (seção "Chaves de ambiente") e tarefa no sync do projeto.

| Nome antigo | Nome da casa | Por quê | Onde aparece |
|---|---|---|---|
| `CORS_ORIGIN` | `CORS_ORIGINS` | lista é plural | academy, interclasse, simple-hub |
| `VITE_API_BASE_URL` | `VITE_API_URL` | um nome para o endereço da API no navegador | lowcodejs, matiscraft |
| `TRUST_PROXY` (`'true'`) | `TRUSTED_PROXIES` (lista) | `true` confia em qualquer um e o cliente forja o IP | exemplo de `_doc-lib/fastify.md#Reference/Server`; nenhum projeto o lê hoje |
| `SESSION_DRIVER` | (sai) | sem sessão no servidor a chave é morta | adacaibs, já removida |
| `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | `STORAGE_BUCKET`, `STORAGE_KEY`, `STORAGE_SECRET` | sem fornecedor no nome | exemplo antigo de `tooling.md` §8 (corrigido) |
| `APP_URL` | `APP_SERVER_URL` | a API é o servidor; o web é `APP_CLIENT_URL` | modelo antigo de `_templates/docs/ENV.md` (corrigido) |
| `SEED_OWNER_*` renomeado pelo papel do projeto | `SEED_OWNER_*` | `OWNER` é a conta da instalação, não um papel | interclasse (I5 deixa de valer) |
| `SEED_ADMINISTRATOR_EMAIL`, `SEED_ADMINISTRATOR_PASSWORD` | `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD` | mesmo motivo da linha acima | interclasse |
| `E2E_ADMIN_*`, `E2E_<PAPEL>_*` | (sai) | sem leitor: as contas por papel nascem no `auth.setup.ts`, pelo `e2e:accounts` (#443) | interclasse |
| `E2E_PORT` | `E2E_BASE_URL` | a origem inteira, não só a porta | interclasse |
| `VITE_STORAGE_URL` (build) | `STORAGE_PUBLIC_URL` (runtime) | lida por requisição, a mesma imagem serve qualquer ambiente | interclasse, curupira |
| `CHROMIUM_PATH` | `E2E_CHROMIUM_PATH` | um nome para o mesmo binário | aporta, curupira |
| `VITE_DATA_SOURCE` (`mock`/`api`) | (sai) | o frontend fala só com a API; dado de exemplo é o seeder de desenvolvimento em `database/seeders/dev/` | curupira |
| `E2E_WORKERS`, `E2E_FULL_MATRIX` | (sai) | execução é do `playwright.config.ts` e do comando da rodada | curupira |
| `API_URL`, `APP_URL`, `URL_API`, `UUID_API`, `COOLIFY_*`, `DOCKERHUB_*` no workflow de deploy | (sai) | não há workflow de deploy: o Coolify constrói da `main` (`tooling.md` §8.3, #290) | adacaibs, aporta, interclasse, curupira |
| `CLIENT_URL`, `SERVER_URL` | `APP_CLIENT_URL`, `APP_SERVER_URL` | prefixo `APP_` da origem pública (#417) | matiscraft |
| `ADMINISTRATOR_EMAIL`, `ADMINISTRATOR_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD` | a conta do semeador é uma só (#417) | matiscraft, manganga.api |
| `EMAIL_PROVIDER_HOST`, `_PORT`, `_USER`, `_PASSWORD` | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | protocolo, não fornecedor (#417) | matiscraft |
| `COOKIE_SECRET` | `APP_KEY` | uma só chave de cifra (#417) | matiscraft, manganga.api |
| `JWT_PUBLIC_KEY`, `JWT_PRIVATE_KEY` (Fastify) | pendente | o catálogo Fastify é próprio e fica para a leva 10 (#417); no Adonis não há JWT | matiscraft, manganga.api |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | `DATABASE_URL` | uma URL só (#417) | manganga.api |
| `SITE_INDEXABLE` | `SITE_ENV` | só `production` indexa (#417) | simple-hub |
| `CHECKOUT_ENABLED`, `LEGACY_DATABASE_URL` | (sai) | uso pontual de um projeto não entra no catálogo (#417) | simple-hub, manganga |

---

## 7. Testes

Onde cada teste mora e o que cada camada leva é de `architecture.md` §8; o ciclo TDD, os dublês e
o critério de aceite em EARS são de `domain.md` §10. Japa no Adonis (suítes `unit` e
`functional`), Vitest no Fastify (configs `unit` e `e2e`). Aqui fica o que é próprio da borda
HTTP.

**Matriz mínima do E2E por tipo de ação** *(opinião da casa)*:

| Tipo | Casos |
|---|---|
| leitura pública | 200; 404 |
| leitura privada | 200; 401; 404 para inexistente **e** para alheio, com corpo idêntico (§4.6) |
| criação | 201; 401; 403 de papel; 422 com o campo; 409 de unicidade |
| atualização | 200; 401; 403; 404 (inexistente e alheio); 422; 409 |
| ciclo de vida | 200; 401; 403; 404; 409 de estado (`ALREADY_ARCHIVED`, `NOT_ARCHIVED`) |
| sign-in e afins | 200; 401 uniforme para conta inexistente e senha errada; 429 na N+1-ésima tentativa |
| webhook, job, comando | duas execuções com o mesmo identificador deixam o mesmo estado, em sequência **e** simultâneas (`Promise.all`) |
| recurso limitado e pagamento | duas requisições simultâneas iguais: só uma tem efeito, a outra recebe 409 ou a mesma resposta (`Idempotency-Key`); estoque, saldo e contador nunca ficam negativos (§4.11) |

- **Depois de todo 4xx de escrita, a asserção "não gravou"**: o estado no banco é o de antes.
- **Par recusa + aceita** para toda regra de recusa: só o teste da recusa passa também contra um
  endpoint que recusa tudo.
- **Toda correção de segurança nasce com uma spec que falha antes do fix.**
- **Spec que prova a redação de log**: loga um sign-up e afirma que a senha não aparece.
- **Factory nasce com o papel menos privilegiado**; privilégio é `state` explícito
  (`_doc-lib/lucid.md#model-factories`). Dublê de I/O trocado pelo `swap` do contexto do teste
  (`solid.md` §1, `_doc-lib/adonisjs.md#guides/testing/test-doubles`). **Texto de factory é fixo**; só a chave
  única varia (o teste que falha mostra o mesmo dado a cada rodada).
- **A demonstração prova que existe**: `DemoProject.ready()` devolve `ok: false` enquanto o `seed` não cria
  um registro de cada entidade do produto. O `tests/seeders/demo.project.e2e.spec.ts` do kit roda os
  seeders sem a chave e com ela e reprova o projeto que responde `ok: true` sem que nenhuma tabela fora das
  do kit (contas, tenants, vínculos, imagens) ganhe linha; quais entidades o `seed` cobre é da revisão
  (`DECISIONS.md` #1115).
- **Fixtures por tema em `tests/<tema>-fixtures.ts`** (`session-fixtures.ts`,
  `database-fixtures.ts`), nenhum `helpers.ts` (C12, `typescript.md` §6). Helper usado por uma
  spec fica nela; por duas ou mais, sobe. O mesmo vale para `tests-e2e/support/<tema>.ts`. Esvaziar o
  banco e semear de novo é `DatabaseFixtures.reset()` (`tests/database-fixtures.ts` do kit, classe com
  estático), que devolve o teardown do `truncate()`; o núcleo não tem `truncateAndSeed` solto, e o
  `resetDatabase` de `tests/http-skeleton-fixtures.ts` (ponto de extensão) só embrulha essa chamada com o
  que o projeto arranja em volta (`DECISIONS.md` #1116).
- Objeto real em teste E2E vem do container (§2.1).
- **E2E nunca toca banco de produção.** O bootstrap dos testes chama `tests/database-guard.ts`
  (classe `DatabaseGuard`), que recusa subir se o banco não tiver o sufixo `_test` no nome **e**
  host local (o do compose de teste, §8.4 de `tooling.md`), e sai com erro antes da primeira
  migration (`DECISIONS.md` #350). A doc do Adonis manda banco e storage separados, com `.env.test`, e
  limpeza entre testes por `testUtils.db().truncate()` (`_doc-lib/adonisjs.md#guides/testing/resetting-state-between-tests`);
  no Fastify a guarda mora no `globalSetup` do Vitest (`_doc-lib/vitest.md#config/globalsetup`). Mock só do que é externo (gateway, e-mail, API de terceiro); banco,
  regra e policy rodam de verdade.
- **O `it` é a frase do comportamento**, em inglês (`typescript.md` §12), no formato "when …, …"
  ("when the same event arrives twice, releases the plan once"). Onde o projeto tem requisitos
  numerados, o título começa pelo id: `RF-NN: when …, …` (`DECISIONS.md` #350). O dono lê e aprova
  a frase; o corpo é do agente (`_doc-lib/japa.md#docs/grouping-tests`, `_doc-lib/vitest.md#api/test`).
- Meta: **≥ 2,0 specs de asserção por controller**, medida por relatório *(opinião da casa)*.

**Redes obrigatórias** (meta-specs que cobram o que ninguém lembra), ao lado do que cobrem:

| Spec | Reprova |
|---|---|
| `core/validator.unit.spec.ts` | as quatro checagens de §4.4 |
| `core/openapi/openapi.e2e.spec.ts` | rota fora do documento, operação sem resposta, id duplicado |
| `middleware/<nome>.middleware.e2e.spec.ts` | matriz de papéis, cookie, CORS, origem (CSRF), idioma |
| `middleware/role.middleware.unit.spec.ts` (kit) | papel fora da lista, papel não staff num grupo staff e conta sem tenant ativo que não recebem `403 ACCESS_DENIED` ou chegam ao handler; a matriz de qual grupo admite qual papel continua no `role.middleware.e2e.spec.ts` do projeto, porque as rotas são dele (`DECISIONS.md` #770) |
| `core/response-leak.e2e.spec.ts` | resposta de `GET` (de qualquer status, a de erro incluída) e resposta de erro de sondas fixas (rota inexistente, corpo recusado, senha errada, refresh sem cookie, com lixo e reusado, escrita de origem recusada) que contém chave proibida (`password`, hash de token, `stack`), valor com cara de segredo sob qualquer chave (hash argon2/bcrypt/scrypt, token opaco `oat_`, JWT, `Bearer`, URL com senha, chave privada, os tokens da própria sessão e os segredos do servidor por igualdade: `tests/secret-leak-fixtures.ts`, #976) ou de stack trace, em qualquer nível da árvore, cabeçalho `X-Powered-By`, `Set-Cookie` que emite cookie de sessão fora do sign-in e do refresh (limpar o cookie não conta) ou a chave `demo` fora da sessão da plataforma (#812), para cada papel e sem sessão; as chaves do mapa `errors` da validação são nomes de campo e não contam (`DECISIONS.md` #770) |
| `tests/suite-globs.unit.spec.ts` | spec que nenhuma suíte do `adonisrc.ts` alcança (teste que nunca roda e nunca falha); spec de seeder mora em `tests/seeders/`, nunca em `database/` (#380, #812) |
| coluna qualificada | join com coluna ambígua |
| SDK só no adaptador | import de SDK de fornecedor fora de `services/<nome>/<nome>.service.ts` |
| vitrine só leitura | rota pública que não é `GET` sem estar na lista declarada |
| mensagens i18n | chave faltando ou sobrando em `pt-BR`/`es`/`en` (`i18n.md` §4) |

Piso de specs de ação: autenticação, conta, papéis, cookie, CORS, documentação, mensagens,
storage, validator, limite de login.

- **Migration standalone** (perfil sem runner do framework) *(opinião da casa)*: processo próprio,
  sem subir kernel/container, idempotente, `process.exit(1)` na falha. A spec roda o arquivo por
  `child_process` contra banco isolado, nunca `import` direto, que derruba o runner se falhar.
- **Spec de script de guard-rail** (§10) fica ao lado do script: `scripts/<nome>.unit.spec.ts`,
  sem container (`architecture.md` §8).
- **Suíte E2E sequencial** *(opinião da casa)*: só quando o cenário é caro de montar (tenant,
  extensões, dado dinâmico). Mora em `tests-e2e/`, arquivos com prefixo numérico de ordem
  (`01-<tema>.e2e.spec.ts`) e `zz-` para o que roda por último; estado compartilhado entre
  arquivos é explícito. A spec ao lado da ação continua obrigatória: a sequencial soma.

---

## 8. Documentação

Onde moram `AGENTS.md`, `CLAUDE.md` e `docs/` é de `documentation.md` §3 (raiz com `AGENTS.md` e
`CLAUDE.md` = `@AGENTS.md`); o que cada arquivo de `docs/` guarda, de `documentation.md` §1. Não
existe `CLAUDE.md`/`AGENTS.md` por camada, módulo, recurso ou operação *(opinião da casa)*: a
árvore é a mesma em todo projeto, e a pasta da ação já é autoexplicativa.

**Doc de operação é derivada do OpenAPI, por comando.** Endpoint, auth, permissão, payload e
tabela de erros saem do `openapi.json`, gerado do router de verdade (`openapi.md`). O porquê de uma
regra mora no comentário do use-case, ao lado do código. Tabela redigida à parte envelhece na
primeira mudança. Número que um comando gera (rotas, controllers) não se escreve à mão.

---

## 9. Commits

Formato, idioma, autoria e hooks: `tooling.md` §6. O que é próprio do backend:

- Um commit é uma mudança lógica completa que compila e passa nos testes.
- Todo `fix` leva o teste de regressão escrito antes da correção (`tooling.md` §10.3).
- O tipo reflete o que mudou: correção de bug é `fix`, não `chore`; rearranjo sem mudança de
  comportamento é `refactor`, não `feat`.
- **`refactor` não muda contrato.** Rota, status, `code` de erro, forma de resposta e ordem ficam
  iguais; a prova é o mesmo E2E verde antes e depois e o `openapi:check` sem diff. Uma fronteira
  de dono por commit (mover um recurso, extrair um repository), cada estado intermediário
  compilando e verde *(opinião da casa)*.

```
feat(posts): aceita anexo de imagem na publicacao
fix(files): exige sessao e posse no download
refactor(posts): extrai o repository de post
```

---

## 10. Guard-rails *(opinião da casa)*

A fórmula do `check` de cada app é uma só e mora em `tooling.md` §7 (`DECISIONS.md` #338); a tabela
abaixo diz o que cada script do backend reprova.

| Script | O que reprova |
|---|---|
| `lint` | as regras de §2, `new` fora da allowlist (§2.1), ordem de import e `eslint-disable` sem motivo (bloco comum de `tooling.md` §4.1) |
| `typecheck` | `tsc --noEmit` |
| `openapi:check` | `openapi:generate --check --strict`: documento desatualizado, ou operação sem resposta descrita |
| `pattern:check` | o que o ESLint não alcança porque depende de *onde* o arquivo está: a árvore inteira de `architecture.md` §6; nomes derivados do caminho (§3); camada que importa outra (§1.3); `@vinejs/vine` e subpaths fora do `vine` configurado do Adonis; validator do Adonis sem par no `shared/`; spread de corpo cru em controller (§4.1); `throw` e `*OrFail()` em use-case e repository; `actor` com outro nome ou como id (§4.3); constante de página por ação (§4.5); controller sem rota (§1.2); policy fora do mecanismo do framework e `BOUNCER_REQUIRED` (§4.6); filtro de `deletedAt` fora do model, inclusive qualificado (§4.8); `_shared` com I/O (§4.9); diretórios obrigatórios; as checagens de ENV (§6) |
| `authz:check` | mudança na cadeia de autorização de qualquer rota (`can` e `owner`, `DECISIONS.md` #1235; `role`, `platform` e `customer`, #798), e rota nova fora da lista pública e sem sessão (§4.10), contra `app/core/openapi/authz-baseline.json`; a proteção sai como `anonymous`, `optional` (sessão opcional, `silentAuth()`), `authenticated`, `owner`, `can(<slug>)` ou os papéis, e o `public-routes.unit.spec.ts` lê o mesmo rótulo contra a lista do projeto em `app/core/openapi/public-routes.ts` (escrita anônima por desenho e prefixo público só de leitura) |
| `test:unit` | a suíte `unit`, sem banco |
| `di:check` | constrói todo service, repository e policy pelo container e reprova o que não sobe; **reprova também se encontrar zero alvos** (varredura vazia é guard que não guarda) |

O hook de `pre-commit` é de `tooling.md` §6. `di:check` entra no `check`, antes do `test:unit`: constrói
pelo container sem abrir conexão (`DECISIONS.md` #1061). A suíte E2E fica fora porque boota a aplicação com
banco: a rodada antes do PR a roda com o compose de pé (`tooling.md` §7). *(Fastify)* `di:check` resolve cada registro do registry, e `openapi:verify`
não existe: com o `setSerializerCompiler` do Zod (`backend-fastify.md` §2) a resposta já passa
pelo schema publicado, e o verificador não tem o que verificar (`DECISIONS.md` #360). *(Adonis)* `openapi:verify`
não existe: o `--strict` e a spec de documentação cobrem o caso comum, e ele entra quando um
defeito real passar pelas duas.

`boot:check` não existe: toda spec E2E boota a aplicação, e uma que não sobe reprova a suíte
inteira antes de qualquer asserção.

**Catálogo do `pattern:check`** (`DECISIONS.md` #359): o motor é um só, do kit (`scripts/pattern-check.ts`),
e cada `rule` do catálogo (`scripts/pattern-check.rules.ts`, que mantém os ids do lowcodejs, de onde
veio a base) aponta a seção da régua que cobra. O projeto só tem `pattern-check.config.ts`. As regras
novas:

| `rule` | Seção que cobra |
|---|---|
| `http-exception-default` | §4.1 (fábrica sem default) |
| `request-logger` | §4.2 (log pelo `ctx.logger`) |
| `route-name` | §4.8 (nome `<módulo>.<recurso>.<ação>`) |
| `migration-turning-line`, `rollbacks-in-production` | §4.13 |
| `multipart-content-type` | §5.4 (parte assina só `content-length`) |
| `env-outside-config` | §6 (ENV só em `config/`, `DECISIONS.md` #314) |
| `refusal-name`, `shared-no-vine` | `architecture.md` §3 e §9 |
| `spec-name` | `architecture.md` §3.4 |
| `index-barrel`, `kit-import`, `boolean-layout-prop` | `architecture.md` §4, `frontend.md` §6 |
| `query-exact-version` | `tooling.md` §0.1 |
| `minio-outside-local` | `tooling.md` §8.4 (MinIO só no compose e em `infra/minio/`, `DECISIONS.md` #771) |
| `common-prefix` | `i18n.md` §4 |
| `public-signup-minimum`, `unknown-signup-validator` | §4.16 (cadastro público só com o mínimo, `DECISIONS.md` #799) |
| `required-directory`, `action-in-folder` | §1.1 e §1.2 (`DECISIONS.md` #890) |
| `class-from-path`, `code-500`, `log-tag`, `validator-per-resource` | §3 (nome derivado do caminho; o job valida o próprio payload em `app/jobs/`, §4.12, `DECISIONS.md` #1295) |
| `raw-input-in-controller`, `raw-body-spread` | §4.1 (uma forma de ler a entrada) |
| `use-case-without-response`, `use-case-without-payload`, `throw-in-use-case`, `throw-in-repository` | §4.2 (esqueleto do use-case; o repository "devolve `null` ou lança") |
| `actor-renamed`, `vine-banned`, `policy-outside-use-case`, `trash-filter` | §4.3, §4.4, §4.6, §4.8 |
| `unbounded-string` | §4.4 (todo texto tem teto, `DECISIONS.md` #929) |
| `signup-conflict` | §4.10 (cadastro sem 409 para anônimo, `DECISIONS.md` #930) |
| `controller-without-route` | §1.2 (controller que nenhum arquivo de `start/` referencia pela chave de `#generated/controllers`; `scripts/pattern-check.route-rules.ts`, `DECISIONS.md` #987) |
| `bouncer-required`, `bouncer-required-without-controller` | §4.6 (`BOUNCER_REQUIRED` do projeto e os controllers do kit com policy, `DECISIONS.md` #987) |
| `actor-as-id`, `local-pagination-constant` | §4.3 (`actor` é o `Actor`, nunca o id) e §4.5 (o padrão de página é o `PAGINATION` do `shared/`), `DECISIONS.md` #988 |
| `permission-required`, `any-account-without-route` | §4.14 (rota atrás de `auth()` com `can()` ou `owner()`, ou listada em `ANY_ACCOUNT_ROUTES` com o motivo; `scripts/pattern-check.permission-rules.ts`, `DECISIONS.md` #1236) |
| `permission-catalog-labels` | §4.14 (todo slug do catálogo com rótulo em cada `frontend/messages/<locale>.json`, só com a tela de grupos no projeto, `DECISIONS.md` #1236, #1295) |

**Formato de saída de todo `scripts/<nome>-check.ts`** *(opinião da casa)*: cada achado é
`{ file, line, rule, section, message }` (`section` = seção do `_standards` violada); a saída
agrupa por `section` e o processo sai com código 1 se a lista não for vazia. Exceção de qualquer
check entra em `scripts/pattern-check.config.ts` tipado, cada uma com `reason`; exceção sem uso
reprova (`architecture.md` §6). Os nomes dos campos são inglês por `typescript.md` §12
(`DECISIONS.md` #258).

**Revisão de diff de backend** (o que nenhum guard pega): a lista de segurança comum está em
`tooling.md` §10.2. Próprio do backend: rota pública nova sem limite e resposta que expõe campo fora
do presenter.

---

## 11. Mudar o padrão

Este repositório é o upstream único. Projeto não edita a própria cópia de `_standards/`,
`_doc-lib/` nem das skills da casa: a próxima sincronização sobrescreve.

**Nada do projeto depende deste repositório** *(opinião da casa)*: nenhum hook, script
de `package.json`, Dockerfile ou deploy do projeto clona, baixa ou chama `maiyu-pattern`. A cópia
de `_standards/`/`_doc-lib/`/skills é commitada no projeto e basta para ele construir, testar e
publicar sozinho. A conferência `node scripts/sync-to-project.mjs <dir> --check` roda **à mão,
daqui**, quando a régua muda. **Por quê:** build que depende de outro repositório quebra quando ele
muda, sai do ar ou fecha o acesso, e trava o deploy de um projeto por causa de um documento que
nem afeta o código dele.

1. A necessidade aparece num projeto → a mudança é feita **aqui**, com linha nova em
   `_standards/DECISIONS.md` (o quê, onde, por quê).
2. `node scripts/sync-to-project.mjs <dir-do-projeto>` copia para cada projeto.
3. Um commit por projeto, Conventional (`docs(standards): …`).
4. Código do projeto que passa a divergir migra pelo roteiro de `MIGRATIONS.md`, que tem uma seção
   por projeto (`DECISIONS.md` #362); enquanto convive,
   leva o comentário `ponytail:` da §5.1.

Divergência permanente de projeto não existe: ou a régua muda para todos, ou o projeto migra.

### 11.1 Migrar model direto para repository *(opinião da casa)*

Projeto que usa o model no use-case migra **por módulo, ao mexer** (`DECISIONS.md` #111), por
Branch by Abstraction:

1. **Caracterização**: o E2E da ação existente registra o comportamento atual, bug incluso, sem
   corrigir nada.
2. **Contrato + implementação ORM** que embrulha as consultas atuais, sem mudar o que fazem.
3. **Use-cases trocados um a um** para o contrato, cada troca num commit verde.
4. **Implementação em memória + teste de contrato** nas duas (`domain.md` §5.3–§5.4); o unitário do
   use-case passa a existir.
5. **Remove a exceção** do `pattern-check.config.ts` que permitia o model na feature.

Enquanto convivem, o código antigo leva `ponytail:` (§5.1). Correção de bug achado na caracterização
é um `fix` separado, depois.
