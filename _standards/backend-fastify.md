# Padrão de backend — perfil Fastify

Complementa `_standards/backend.md`. Vale só o que **difere** dele: camadas
(`architecture.md` §2), domínio e persistência (`domain.md`), nomenclatura, convenções de
escrita, ENV e commits já estão lá e não se repetem aqui. Entidades de exemplo: `User`, `Team`,
`Post`, nunca um domínio real.

Stack do perfil: Fastify + `fastify-decorators` (DI por decorator) + driver `mongodb` oficial
**sem ODM** (sem Mongoose, sem Prisma) + Vitest. Driver e servidor MongoDB ficam **sempre na
última major**, ajustando o código à API nova (`tooling.md` §0, `DECISIONS.md` #121).

---

## 1. Organização

A árvore do perfil está em `architecture.md` §3 (comum) e §3.3 (só no Fastify); este arquivo
não a repete. O que a árvore não explica:

- **Alias por subpath imports** do `package.json` (`architecture.md` §3), nativo do Node, não
  `paths` do `tsconfig`. *(opinião da casa)*: um mecanismo só para runtime, transpilador e teste.
- O bootstrap do `fastify-decorators` carrega controllers por diretório a partir de
  `app/features` (`architecture.md` §5). _doc-lib/fastify-decorators.md#Bootstrapping. A varredura
  é a do kit, `ControllerLoader.loadControllers()` (`app/core/controllers.ts`): o `export default`
  de cada `*.controller.ts` de `app/features` e `app/extensions`, spec fora, arquivo sem default
  avisado e pulado; o kernel passa a lista em `bootstrap({ controllers })`. No mesmo arquivo mora
  `PUBLIC_ROUTE`, a única marca de rota pública (§11, `DECISIONS.md` #971, #980).
- Cabeçalho de valor único se lê por `RequestHeaders.text(request, nome)` (`app/core/request-headers.ts`):
  o Node entrega `string | string[] | undefined`, e a narrowing mora num lugar só (`DECISIONS.md` #980).
- Build pelo `tsdown.config.ts` do kit (`unbundle`, ESM `.js`, `deps.neverBundle: true`, cópia de
  `package.json` e `resources/lang/` por `copy`); o que o projeto soma (entrada fora do build,
  template, manifest, passo de `build:done`) vai no `tsdown.project.ts`, ponto de extensão. Nada de
  `onSuccess` copiando arquivo à mão. _doc-lib/tsdown.md#options/copy, #options/unbundle,
  #options/dependencies, #advanced/hooks (`DECISIONS.md` #983).
- **Middleware: classe + adaptador estático** *(opinião da casa; mecanismo do
  `fastify-decorators`, sem entrada de `_doc-lib` que o descreva)*. O argumento do decorator de
  rota (`onRequest: [...]`) é avaliado na decoração da classe, antes de existir instância para
  injetar por construtor. Por isso `<nome>.middleware.ts` declara a classe `@Service()` com a
  lógica (dependências pelo construtor) e um método estático `hook(options)` que devolve o
  `RequestHook` e resolve a instância com `getInstanceByToken` **na chamada**. Sem contrato
  próprio: o middleware não faz I/O, quem faz é o repository ou o service que ele recebe (§3).

---

## 2. Controller com decorator + schema

```ts
@Controller()
export default class AdministratorUserCreateController {
  private readonly http = getInstanceByToken(HttpResponseService)

  constructor(private readonly useCase: AdministratorUserCreateUseCase) {}

  @POST({
    url: '/administrator/users',
    options: {
      onRequest: [AuthenticationMiddleware.hook({ optional: false })],
      schema: SCHEMAS['POST /administrator/users'],
    },
  })
  async handle(request: FastifyRequest, reply: FastifyReply): Promise<void> { /* … */ }
}
```

- Controller **não** é `@Service`, mas o container do `fastify-decorators` instancia do mesmo
  jeito e resolve cada parâmetro do construtor por `design:paramtypes`. Tipo de parâmetro sem
  token registrado estoura `TypeError: Invalid argument provided in <Class>'s constructor` no
  boot, e toda spec `.e2e.spec.ts` boota o kernel: a suíte reprova antes da primeira asserção
  (`backend.md` §10). _doc-lib/fastify-decorators.md#Controllers.
- **Controller é singleton.** Campo de classe nunca guarda dado de requisição (usuário, idioma,
  corpo): vaza entre usuários. Tudo que é da requisição vive em variável local do método.
- `HttpResponseService` como field initializer é a única exceção a construtor injection: linha
  idêntica em todo controller, nunca `getInstanceByToken` inline dentro de um método.
- Schema da rota (`options.schema`) valida e documenta ao mesmo tempo, com os schemas Zod de
  `shared/` (`body`, `querystring`, `params`, `response`) lidos pelo type provider
  `fastify-type-provider-zod`: `app.setValidatorCompiler(validatorCompiler)` e
  `app.setSerializerCompiler(serializerCompiler)` no kernel, e o `request` já sai tipado pelo
  schema. Ele **não** é escrito à mão: sai do gerador, indexado por `"MÉTODO /caminho"`
  (`openapi.md` #rota-nova), que só monta o objeto com os schemas do `shared/`.
  _doc-lib/fastify-plugins.md#fastify-type-provider-zod,
  _doc-lib/fastify.md#Reference/Validation-and-Serialization (`DECISIONS.md` #241). Com o
  serializer do Zod, a resposta já sai pelo schema publicado, e `openapi:verify` não tem o que
  verificar: o script sai (`DECISIONS.md` #360).
- Entrada lida uma vez, pelo validator Zod de `shared/` (`architecture.md` §10): o use-case recebe a
  saída do validator, nunca `request.body` cru nem espalhado (`backend.md` §4.1).

---

## 3. DI: registry por convenção, contrato só para I/O externo

Nada de lista manual de bindings. Um registry (`app/core/di-registry.ts`) varre o filesystem e
chama `injectablesHolder.injectService(Contrato, Implementação)` para cada par que encontra:

| Pasta | Contrato | Implementação |
|---|---|---|
| `app/services/<nome>/` | `<nome>.contract.ts` | `<nome>.service.ts` |
| `app/repositories/<entidade>/` | `<entidade>.repository.ts` | `<entidade>.mongo.repository.ts` |
| `app/hooks/<nome>/` (opcional, `architecture.md` §3.1) | `<nome>.contract.ts` | `<nome>.service.ts` |

**Por quê**: lista manual é o tipo de arquivo que ninguém atualiza, e dependência registrada
"depois" falha em runtime, não no boot.

**O registry só pareia quem tem contrato, e contrato só existe para I/O externo** (`solid.md` §2,
`DECISIONS.md` #113, C20). Service sem I/O (slug, montagem de busca, construtor de schema), policy
e middleware são `@Service()` concretos, injetados pela própria classe; o registry não cria
contrato para eles. Contrato sem I/O é cerimônia: uma classe a mais e nenhuma troca possível.
Quando um service cresce demais, o critério de corte é o de `solid.md` §2, "Quando partir um
service".

Para adicionar uma integração externa, zero edição no registry:

1. `<nome>.contract.ts` com a `abstract class <Nome>Contract` (export nomeado).
2. `<nome>.service.ts` com `@Service() export default class` da implementação.
3. `<nome>.fake.ts` com o dublê em memória para o unitário (`architecture.md` §3).
4. Consumir via construtor, tipo = contrato. O default `= getInstanceByToken(Impl)` no parâmetro
   é opcional; o container sempre injeta.

**Importar o contrato pelo caminho direto do módulo, nunca por barrel `index.ts`.** O SWC elide o
tipo do parâmetro em re-export de barrel, e a injeção vira `undefined` em silêncio: sem erro, sem
log. _doc-lib/fastify-decorators.md#Services%20and%20dependency%20injection.

**Contrato escolhido pelo nome do arquivo, nunca pela ordem de export.** O scanner deriva o nome
esperado do *basename*, não do primeiro export que casa: a ordem de emissão de um transpilador
(SWC, Vite/oxc) não é estável entre builds, e "o primeiro que casa" já quebrou specs sem nenhum
guard acusar. Vale para qualquer scanner por convenção deste perfil.

**`new X()` nunca** em código de produção, para `X` terminado em `Service`, `UseCase`, `Policy`,
`Controller`, `Repository` ou `Seeder` (`backend.md` §2.1; regra de ESLint em `tooling.md` §4).
Composition root de verdade (`start/kernel.ts`, `bin/server.ts`, o boot de um worker de fila) é a
exceção nomeada, nunca um callback de request. `*.unit.spec.ts` monta o service por
`configureServiceTest` e só usa `new` em classe sem dependência (§8).

**Autorização** *(opinião da casa)*. Fastify não tem biblioteca oficial de autorização, nada
equivalente ao Bouncer do AdonisJS. A `Policy` é classe `@Service()` concreta, chamada no
use-case com `(actor, target | null)`; o método é síncrono e devolve `AuthorizationDecision`
(`{ allowed: true } | { allowed: false; status: 403 | 404; code }`), e o use-case traduz a recusa
pela tabela de refusal (`DECISIONS.md` #358). A regra (incluindo 404 uniforme para registro de outro
dono) é a de `backend.md` §4.6.

**`actor` vem do token, validado pelo schema** (`backend.md` §4.3, `DECISIONS.md` #115). O
middleware de autenticação verifica o JWT, valida as claims contra o `ActorSchema` de `shared/`
e deixa o `actor` na requisição; o controller o repassa no payload. Sem consulta extra por rota:
`roles`, `teamId` e `locale` vêm nas claims, e a mudança de papel revoga a sessão (§11). O que o
use-case precisar além disso pede ao repository. O nome é `actor` também aqui, pela regra de
`backend.md` §4.3; `request.user.sub` não se repassa cru.

---

## 4. Repository sobre o driver `mongodb` (sem ODM)

O use-case injeta o **contrato** do repository (`domain.md` §5); a implementação
`<entidade>.mongo.repository.ts` fala com a collection escopada pelo driver e converte documento ↔
entidade em métodos privados (`toEntity`/`toDocument`, `domain.md` §5.2). O use-case nunca vê
`collection()`, `ObjectId` nem filtro do driver (`DECISIONS.md` #111). O antigo store exposto
(`services/<entidade>/store/`, `ModelStore<T>`) sai: o que ele fazia é detalhe da implementação.
Quando duas ou mais implementações repetem a mesma mecânica (cast de `_id`, paginação, escopo de
tenant), ela sobe para uma classe base `<nome>.base.ts` em `app/repositories/` (`backend.md` §3,
linha "classe base de template method").

- **Métodos por intenção, não CRUD genérico** (`domain.md` §5.1): nada de `find(where)` que deixa
  o filtro do Mongo vazar para o use-case.
- **Filtro montado campo a campo a partir do validado.** Nunca `collection.find(request.body)`,
  `{ ...request.query }` nem critério repassado inteiro ao driver: abre `$ne`, `$where`, `$regex`
  vindos de fora. O critério do contrato é tipado (`domain.md` §5.1) e a implementação traduz cada
  campo. _doc-lib/fastify.md#Guides/Prototype-Poisoning (mesma família de ataque).
- **`_id` é `ObjectId` no banco, string na fronteira.** Toda migration, índice e contrato de API
  assume isso; a conversão acontece no mapper, nunca no use-case.
  _doc-lib/mongodb.md#crud/query/query-document.
- **Relação por `$in` em loader, não `$lookup`.** O lado referenciado passa pela própria
  collection escopada (pode estar em outro database, em outro tenant, e leva projeção própria,
  nunca o hash de senha de um `User` completo). `$lookup` não cobre nenhuma das três.
  _doc-lib/mongodb.md#crud/query/project.
- **Validação de schema não é do banco.** Sem ODM, `required`/`enum` da definição do model não
  impedem gravação; a validação de entrada é o Zod na borda (`architecture.md` §9). Quem espera
  o banco rejeitar um campo fora do enum está enganado: ele grava.
- **`ignoreUndefined: true` no client** se o projeto migrou de um ODM que descartava chave
  `undefined` em update; sem a opção o driver grava `null` em vez de não tocar no campo.
  _doc-lib/mongodb.md#data-formats/bson/undefined-values.
- **Idempotência por claim atômico.** Finalizar upload, confirmar pagamento e webhook tratam a
  segunda chamada como sucesso, com `findOneAndUpdate` condicional ou índice único, nunca `find`
  seguido de `update` (perde a corrida). _doc-lib/mongodb.md#crud/compound-operations.
- **Transação** pelo `UnitOfWork` (`domain.md` §6) com sessão e `withTransaction`, que exige replica set
  (_doc-lib/mongodb.md#crud/transactions). A régua não manda replica set no compose (`DECISIONS.md` #1034):
  sem ele, `UnitOfWork.run` só executa, e o use-case de duas escritas escreve a **compensação** no JSDoc
  (escreve A, tenta B, desfaz A em `left` ou exceção; operação destrutiva reexecutável apaga a raiz por
  último, para a segunda execução achar o que faltou) e o contrato diz o que não garante (`solid.md` §2)
  *(opinião da casa)*.
- **Página Mongo** ordena por `{ <coluna>: d, _id: d }` (o desempate por `_id` impede item repetido ou
  pulado entre páginas), com critério `page`/`perPage` (nunca `skip`/`limit` no contrato) e texto pela
  collation do idioma base. A peça é `MongoMapping.page(collection, filter, criteria, toItem)` do kit
  (`app/repositories/shared/mongo-mapping.ts`, com spec), que devolve `{ total, data }`; coluna do model que
  não é texto entra em `natural` (`DECISIONS.md` #1180).
- **`$regex` só recebe `SearchPattern.escape(...)` ou `SearchPattern.normalize(...)`**, nunca o texto do
  usuário cru. `SearchPattern` vem do kit (`shared/src/records/search-pattern.ts`, bloco `mongo`) e o
  `pattern:check` reprova o resto em `app/`, no `$regex` e no `new RegExp(`, inclusive o literal somado a
  texto cru (regra `regex-unescaped`, `DECISIONS.md` #1178).
- **Único repetido é fato do repository**: `MongoMapping.unlessDuplicate(work, key?)`, espelho do
  `unlessUnique` do Lucid, devolve `left(UNIQUE_CONFLICT)`; com `key`, só o índice sobre aquele campo é o
  fato (`error.keyPattern`, _doc-lib/mongodb.md#reference/error-handling). `11000`, `23505` e
  `isDuplicateKey` fora de `repositories/` reprovam (`domain.md` §5.1; `pattern:check`, regra
  `driver-code-outside-repository`, `DECISIONS.md` #1178, #1180). O item 4 de §6 fica para o 11000 que
  escapou, que é bug: `app/exceptions/` é a única outra casa do código.
- **Índice único que falha no boot** (duplicata no banco) vira `degraded` no `/health`, além do log; banco
  sem o índice em silêncio é o que o `ensureIndexes` que só loga deixa (spec; peça de kit prevista: lote M2b).
- **A camada Mongo vem do kit**: `MongoMapping` e `SearchPattern` já vieram (`DECISIONS.md` #1180);
  `define-model`, `ModelIndexes` e `MigrationRunner`, portados do lowcodejs com os specs, ficam para o lote
  seguinte (peça de kit prevista: lote M2b). A `ScopedCollection` não sobe: o que ela escopa é o
  workspace, e o tenant saiu do kit (`DECISIONS.md` #1182).
- **Recusa de service é fato, não `HTTPException`.** Service de I/O devolve `Either<Fato, T>` e
  nunca importa `HTTPException`; a tradução fato → HTTP é a de `domain.md` §2
  (`_shared.<entidade>-refusal.ts` quando várias ações a repetem).
- **Lixeira no Mongo é `deletedAt`**, como em `backend.md` §4.8, em projeto novo. `trashed`/`trashedAt` é
  legado do lowcodejs (`DECISIONS.md` #354), que migra pelo critério `trashed` (`MIGRATIONS.md`).

---

## 5. Encapsulamento de plugin

Cada plugin do Fastify (`@fastify/mongodb`, `@fastify/jwt`, `@fastify/cors`, …) é registrado
**uma vez**, no kernel (`start/kernel.ts`), nunca dentro de um controller ou feature. **Por quê**:
decorator de plugin (`fastify.mongo`, `fastify.jwt`) só existe na instância em que foi
registrado e nas suas filhas; registrar um plugin dentro de um `register()` encapsulado o esconde
do resto da app, e o sintoma é `decorator 'mongo' not present` numa rota que devia ver o mesmo
banco. _doc-lib/fastify.md#Reference/Encapsulation.

Plugin que **precisa** vazar decorator para fora do escopo em que foi registrado usa
`fastify-plugin` (`fp()`) explicitamente: é a válvula de escape documentada, não um acidente de
ordem de registro. _doc-lib/fastify.md#Reference/Plugins.

A ordem e a configuração dos plugins de segurança estão na §11.

---

## 6. Error handling

`HTTPException` com fábricas por status (`backend.md` §4.2). Handler global único no kernel, nesta
ordem de reconhecimento:

1. `HTTPException` → status/code/message/`errors` direto.
2. Erro de validação do Zod (`hasZodFastifySchemaValidationErrors(error)`, com os `issues` em `error.validation`, quando passou pelo `validatorCompiler` do type provider; `ZodError` direto, em `safeParse` manual) → achata em `Record<campo, mensagem>` (`z.flattenError`), **422**. Resposta que não bate com o schema (`ResponseSerializationError`, `code` `FST_ERR_RESPONSE_SERIALIZATION`, `issues` em `error.cause.issues`) é bug nosso: **500**, sem os `issues` no corpo. Reconhecida pelo `code` num `Error`, nunca pelo `isResponseSerializationError` do provider, que é `'method' in value`: lança `TypeError` com `throw 'x'` ou `throw null` e toma qualquer objeto com `method` por erro de serialização.
3. `BSONError` (ObjectId malformado) → **400**.
4. `MongoServerError` com código `11000` (índice único) → **409**.
   _doc-lib/mongodb.md#classes/MongoServerError.
5. Erro 4xx nativo do Fastify ou de plugin (`statusCode` de 400 a 499: corpo vazio, content-type sem
   parser, corpo acima do `bodyLimit`, `FST_JWT_*` 401, `FST_ERR_RATE_LIMIT` 429) → a fábrica do
   status com `code` estável (401 `AUTHENTICATION_REQUIRED`, 403 `ACCESS_DENIED`, 404, 409, 413, 415,
   429 `TOO_MANY_REQUESTS`); outro 4xx mantém o status, com `CLIENT_ERROR` (`HTTPException.ClientError`),
   nunca vira 400 nem 500. Vale também para o `Error` com `statusCode` e sem `code` (estilo
   `http-errors`).
6. Fallback → **500** (também o valor lançado que não é `Error`: `throw 'x'`, `null`, objeto solto, sem
   o valor no corpo), mensagem genérica e `code` derivado do caminho (`architecture.md` §3); o
   detalhe vai para o log.

O handler é a base do kit, `ExceptionHandlerBase` (`app/exceptions/handler.base.ts`), nesta ordem
e com estas chaves (`common.*`, `http.*`). O `app/exceptions/handler.ts` do projeto é o `@Service()`
que a estende e o kernel chama em `setErrorHandler((error, request, reply) =>
handler.handle(error, request, reply, i18n.translator(request.locale)))`; o erro que só o projeto
conhece (recusa tipada do driver, fato de extensão) entra no `projectException`, logo depois do
`HTTPException` e antes do mapeamento genérico. Fato de domínio não se traduz ali: o use-case
traduz (`DECISIONS.md` #982). _doc-lib/fastify-plugins.md#fastify-type-provider-zod
(`hasZodFastifySchemaValidationErrors`, `isResponseSerializationError`).

**Por quê centralizado**: sem handler único, cada controller decide o status de um `BSONError` do
jeito que lembrar. Produção nunca devolve stack, consulta, caminho de arquivo nem mensagem de
exceção desconhecida. _doc-lib/fastify.md#Reference/Errors.

A mensagem sai no idioma da requisição (§12, `i18n.md` §3); o `code` é string estável, comparada
pelo frontend, nunca o texto da `message`. Envio via `this.http.sendError(reply, exception)` do
`HttpResponseService`, nunca `reply.code(...).send(...)` espalhado por controller.

Log pelo logger do Fastify (`request.log`, ou o logger injetado no service), nunca `console.*`,
nunca o corpo inteiro da requisição. O handler global loga o erro desconhecido pelo `request.log`,
com o `reqId` que `genReqId` dá (`backend.md` §5.6 item 4, `DECISIONS.md` #1017).
_doc-lib/fastify.md#Reference/Logging.

`uncaughtException` registrado no `bin/server.ts`: loga o erro e sai com código 1, sem tentar
seguir servindo com estado desconhecido (`DECISIONS.md` #360). Quem registra é o `ServerLifecycle`
do kit (`start/server.base.ts`, `install()`), que também ouve `SIGTERM` e `SIGINT` e para os passos
que o `bin/server.ts` somou com `onShutdown`, na ordem: workers, `app.close()` (para de aceitar
conexão, drena as requisições em voo e roda o `onClose`), banco, Redis. Passo que falha é logado e
o próximo roda; o prazo (25 s, abaixo dos 30 s do Docker) força a saída 1; segundo sinal espera o
mesmo desligamento. A imagem (`Dockerfile-production`) sobe com o `ENTRYPOINT`
`scripts/docker-entrypoint.sh` do kit: root só para `chown -R node:node "$STORAGE_VOLUME_DIR"`
(`/app/_storage`, caminho da imagem, fora do catálogo de ENV), e `exec su-exec node` no servidor
(`tooling.md` §8.2, "Imagem com volume persistente gravável", `DECISIONS.md` #985). O
`STORAGE_VOLUME_DIR` só vale abaixo de `/app/` (nunca `/app`, a raiz nem `..`): o entrypoint recusa
o resto antes do `chown`. Sem `USER node`, o `docker exec` também entra como root, então o
*Post-deployment command* do Coolify (migration, seed) vai prefixado `su-exec node <comando>`; o
`HEALTHCHECK` roda como root, mas é só `curl` na porta local. Sem ouvinte de `unhandledRejection`: o Node a converte em exceção não tratada.
_doc-lib/fastify.md#Reference/Server (`close`), _doc-lib/nodejs.md#api/process (`DECISIONS.md` #984).

---

## 7. Leitor de ENV

O `start/env.ts` é ponto de extensão; o modelo do kit (`_templates/code/backend.fastify/start/env.ts`)
declara só o que o kit lê (`NODE_ENV`, `PORT`, `LOG_LEVEL`, `COOKIE_SECRET`, `GIT_COMMIT`, `BUILD_TIME`) e o sync o
cria em projeto novo. Antes do `DECISIONS.md` #985 o perfil não tinha esse modelo e o sync não criava o
arquivo, embora ele esteja em `EXTENSION_POINTS`. O catálogo do perfil é
`_templates/backend.fastify/.env.example` (`DECISIONS.md` #1144, #1179): as mesmas seis chaves, na mesma ordem, e o
`--check` do sync cobra `env-diverge:` contra ele. Chave que o kit Fastify ainda não lê (banco, JWT, Redis,
storage) não está no catálogo: entra com a peça do kit que a lê.

`start/env.ts` valida o `.env` com Zod, de forma **síncrona**, num módulo avaliado no import, antes do
kernel e do container de DI. O que manda é o `safeParse`: o `validate()` do VineJS devolve Promise e a
checagem precisa rodar antes de qualquer `await` possível no bootstrap, e foi por isso que o leitor
era manual. `safeParse` é síncrono e acumula todas as falhas, que saem listadas de uma vez
(`z.prettifyError`), sem parar na primeira (_doc-lib/zod.md#basics, #error-formatting). A mesma
exigência de sincronismo está documentada para o frontend em `_doc-lib/vitejs.md#env-and-mode`.
Blocos e regras das chaves: `backend.md` §6.

```ts
// start/env.ts
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().positive(),
  DATABASE_URL: z.url(),
})

const result = schema.safeParse(process.env)
if (!result.success) throw new Error(`ENV inválido:\n${z.prettifyError(result.error)}`)

export const env = result.data
```

As formas que se repetem (texto obrigatório, segredo, inteiro com faixa, booleano, lista, `TRUSTED_PROXIES`)
e a falha do boot são do kit, em `start/env.base.ts` (`EnvReader`, `EnvSecrets`, `EnvBoot.parse`, que o
sync sobrescreve); o `start/env.ts` do projeto só declara as chaves com elas. Os segredos do boot seguem o
#880 do Adonis: `EnvReader.secret()` só exige a chave presente (o catálogo a traz vazia, e vazio é ausente);
em produção, e só nela, segredo com menos de 32 caracteres derruba o boot (`EnvBoot.parse` confere todo campo
declarado com `secret()`, sem lista a manter),
como `REDIS_URL` sem senha (`redisUrl`); duas chaves de assinatura iguais derrubam em todo ambiente
(`distinct`) (`DECISIONS.md` #973).

`.env` cobre só **infraestrutura** (banco, JWT, Redis, cookie, CORS, proxy confiável). Config de
**domínio** (branding, paginação, provedor de storage) vive num documento de configuração no
próprio banco, editável em runtime: reiniciar o processo não deveria ser o único jeito de mudar o
nome da aplicação.

**`process.env` fora do leitor de ENV é sempre desvio, mesmo para `NODE_ENV`** *(opinião da
casa)*: um service que decide comportamento com `process.env.NODE_ENV !== 'production'` direto
escapa do contrato espelhado. Exponha um getter (`Env.isProduction()`, ou uma flag dedicada) no
mesmo módulo síncrono e injete/importe esse getter.

---

## 8. Testes

Matriz por camada em `architecture.md` §8; ciclo e dublês em `domain.md` §10. O que é só deste
perfil:

| | Unit | E2E |
|---|---|---|
| Arquivo | `<x>.unit.spec.ts`, ao lado do que cobre | `<x>.e2e.spec.ts`, ao lado do que cobre |
| Config | `vitest.unit.config.ts` | `vitest.e2e.config.ts` |
| Sobe banco/kernel? | Não | Sim: MongoDB real em container, um database por suíte |
| Como obtém o objeto | `configureServiceTest({ service, mocks: [provide(Contract, fake)] })`, com a implementação em memória do repository e o `.fake.ts` do service, como _doc-lib/fastify-decorators.md#Testing impõe; `new` só para classe sem dependência (`DECISIONS.md` #331) | do container: `fromContainer(Impl)` / `getInstanceByToken(Impl)`, nunca `new` |
| Runner | `forks`, paralelo | `forks`, paralelo: um par de databases e um namespace de Redis por worker; arquivo que não divide o cache de módulos entra em `ISOLATED`, com o motivo (a lista é código; peça de kit prevista: lote M2b) |

_doc-lib/vitest.md#config/pool, #config/maxworkers.

**Por quê separar**: `*.unit.spec.ts` que sobe Mongo é lento e esconde a regressão de regra atrás de
setup de banco. No E2E, `new` deixaria o teste passar com um objeto meio construído quando o
construtor ganha uma dependência; o container quebra na hora. No unitário a doc do
fastify-decorators manda `configureServiceTest`, que monta o service pelo container com os mocks
declarados, e o que faltar quebra ali mesmo.

**Teste de contrato do repository** (`<entidade>.repository.e2e.spec.ts`): os mesmos casos na
implementação Mongo e na de memória, com `describe.each` (`domain.md` §5.4).

**Dublê de I/O externo no E2E** *(opinião da casa)*: `provide(Contract, impl)` e
`fromContainer(Impl)` em `tests/di-fixtures.ts`; `provide` devolve um `Proxy` sem `as` que satisfaz
o tipo do contrato. Só para integração sem container de teste (gateway de pagamento, API de
terceiro); MinIO, Redis e SMTP de teste sobem de verdade. Subclasse completa do contrato só quando
ele tem método concreto. Classe nossa nunca é mockada (`domain.md` §10).
_doc-lib/fastify-decorators.md#Testing.

Transpilação de decorator em teste precisa do mesmo SWC do dev (`@swc-node/register` ou o plugin
SWC do Vitest), porque `fastify-decorators` depende de `emitDecoratorMetadata`; `tsx` ou
`ts-node` sem o plugin quebram a injeção em silêncio.
_doc-lib/fastify-decorators.md#Testing, _doc-lib/vitest.md#guide.

**Gate de cobertura explícito**: `coverage.thresholds` no config do Vitest, com o piso único da casa
(`tooling.md` §7), para a suíte falhar por regressão de cobertura e não só reportar.
_doc-lib/vitest.md#config/coverage.

**Payload com `actor`** é declarado no próprio use-case (`Merge<z.infer<typeof X>, WithActor>`), nunca num
`*.validator.ts` dentro de `features/` (`pattern:check` Fastify).

Migration standalone, spec de script de guard-rail e suíte E2E sequencial: `backend.md` §7 (regra
única para os dois perfis).

---

## 9. Onde entram Socket.IO, BullMQ e isolated-vm

- **Socket.IO**: um service próprio em `app/services/<nome>/`, ligado no entry point
  (`bin/server.ts`), nunca dentro do kernel HTTP do Fastify: são dois servidores sobre o mesmo
  `http.Server`. Autenticação do socket reusa o **mesmo** cookie JWT do HTTP; mensagem recebida
  passa por validator antes de chegar ao use-case (`typescript.md` §2).
  _doc-lib/socket-io.md#server-initialization. Namespace e nome de sala por feature: `backend.md`
  §3 (linha "socket").
- **BullMQ**: fila sobre Redis + worker **in-process**, iniciado junto do servidor principal
  (processo separado só se o volume justificar). Job persiste no Redis: restart do worker retoma
  sozinho, sem lógica de retomada escrita à mão. _doc-lib/bullmq.md#guide/architecture. O
  produtor liga `enableOfflineQueue: false`, para a requisição falhar rápido quando o Redis cai em
  vez de esperar (_doc-lib/bullmq.md#patterns/failing-fast-when-redis-is-down).
- **Payload de job tem validator.** O dado do job trafega como JSON e chega ao worker como
  `unknown` na prática: instância de classe vira objeto puro, `undefined` some
  (_doc-lib/bullmq.md#guide/jobs/job-data). O contrato da fila
  (`app/services/<fila>/<fila>.contract.ts`) declara o schema Zod do payload (via
  `shared/` ou `#core/validator`) e o tipo `z.infer`; quem enfileira passa o tipo, e o worker abre o job por
  `QueueWorker.payloadOf(Validator, job)`, método estático da base `queue-worker.base.ts`
  (`backend.md` §3). Payload inválido falha o job sem retry, com log da tag do worker. As bases são do kit,
  em `app/services/queue/` (bloco `queue-bullmq`, liga com `bullmq` no `package.json`): `QueueProducer`
  (`queue-producer.base.ts`: fila preguiçosa, `QueueProducer.jobId` com `-`, retenção limitada) recusa o
  cliente sem `enableOfflineQueue: false`, e `QueueWorker` (`queue-worker.base.ts`) recusa o cliente sem
  `maxRetriesPerRequest: null` (_doc-lib/bullmq.md#guide/going-to-production, `DECISIONS.md` #973).
- **isolated-vm**: só para executar código fornecido por usuário (script de automação, fórmula),
  nunca para isolar lógica interna da própria aplicação. Timeout curto (segundos, não minutos) e
  heap limitado são obrigatórios; sem os dois, um script do usuário é negação de serviço contra o
  próprio processo. _doc-lib/isolated-vm.md#security.

---

### 9.1 Comando de CLI

Comando de operação (o que o cron do orquestrador repete, `backend.md` §4.12) é
`commands/<recurso>-<verbo>.command.ts`: módulo Node com uma classe de `static run(argv)`, que lê as
flags por `parseArgs` (`node:util`), resolve o use-case pelo `DiRegistry` (nunca `new`) e fecha a
conexão do banco no `finally`, dê certo ou não. O comando roda do build
(`node build/commands/<x>.command.js`); script com loader de TS é só de dev, e a *Scheduled Task* cita o do
build.

**Evento de domínio**: `DomainEventsService` do kit (`app/services/domain-events/domain-events.service.ts`,
com spec), com o mapa tipado de eventos do projeto no ponto de extensão `app/core/domain-events.ts` e nome
com `:` (`post:archived`, `backend.md` §3): chave sem `:` não é nome de evento, e `on`/`publish` a recusam
em compilação. O payload leva ids, nunca texto ou e-mail; o assinante roda em série, e a falha dele vai ao
log com o nome do evento, sem o payload (`DECISIONS.md` #1181). `--dry-run` segue a regra de `backend.md` §4.12
(`DECISIONS.md` #348).

---

## 10. Segredo em repouso

Credencial de terceiro em documento de configuração (chave de storage, senha de SMTP, token de API
externa) é **cifrada em repouso**, não texto puro, mesmo que "quem lê o Mongo já tem o
`process.env`" pareça fechar o caso. **Por quê**: o caminho comum de exposição é um dump de backup,
uma réplica de leitura ou um snapshot de volume, e nenhum carrega `process.env`. Cifra usa
derivação de chave de verdade (HKDF, não hash cru) com dado associado por campo (AAD), para um
ciphertext copiado de um campo para outro não decifrar no destino. Formato versionado (`enc:v1`,
`enc:v2`): versão antiga continua **lida**, escrita nova é sempre a corrente; migração de segredo
existente é idempotente. A troca de chave segue o roteiro de rotação de `docs/SECURITY.md` do
projeto. HKDF é `RFC 5869` (datatracker.ietf.org/doc/html/rfc5869); a implementação em Node é
`crypto.hkdf`/`hkdfSync` (nodejs.org/api/crypto.html#cryptohkdfdigest-ikm-salt-info-keylen-callback).
Não há `_doc-lib` de criptografia nesta casa, então a citação é direta à RFC e à doc do runtime.

---

## 11. Borda HTTP e segurança

A regra geral (sessão, CSRF, limite, cabeçalhos) é de `backend.md`; aqui fica o mecanismo do
Fastify. Tudo registrado **uma vez**, no kernel (§5), nesta ordem *(opinião da casa sobre a ordem)*.
As linhas 1 a 9 são do kit: `HttpEdge` (`start/kernel.base.ts`, que o sync sobrescreve) monta a fábrica
com `HttpEdge.serverOptions(...)` e registra o resto com `await HttpEdge.register(kernel, config)`; o
`start/kernel.ts` do projeto só passa a configuração lida do `start/env.ts` e segue com banco, OpenAPI,
hooks próprios, handler de erro e controllers (`DECISIONS.md` #940):

| # | Peça | Configuração da casa | Doc |
|---|---|---|---|
| 1 | fábrica `Fastify({ … })` | `trustProxy` com a sub-rede do proxy real (`TRUSTED_PROXIES` no ENV, IP/CIDR ou lista), nunca `true` às cegas nem número de saltos, que o Fastify desativou porque não valida o vizinho imediato (_doc-lib/fastify.md#Reference/Server); `bodyLimit` explícito; logger com `redact` de `password`, `*.password`, `token`, `*.token`, `refreshToken`, `req.headers.authorization`, `req.headers.cookie`, `res.headers["set-cookie"]` e documento (CPF/CNPJ) | _doc-lib/fastify.md#Reference/Server, #Reference/Logging |
| 2 | `@fastify/helmet` | na raiz; API que só serve JSON fica no default. HSTS no default, sem `preload` nem `includeSubDomains` sem decisão registrada | _doc-lib/fastify-plugins.md#@fastify/helmet |
| 3 | `@fastify/cors` | origens explícitas do ENV e `credentials: true`; nunca `origin: '*'` nem refletir `Origin` sem conferir; métodos e `exposedHeaders` só os usados | _doc-lib/fastify-plugins.md#@fastify/cors |
| 4 | `@fastify/rate-limit` | o plugin é o motor, sem limitador próprio (`DECISIONS.md` #939, que encerra a exceção do #360): `global: false`, store Redis com mais de uma réplica e `skipOnError: false`. A rota cita a política com `RateLimitMiddleware.hook(...)` (`createRateLimit()` da doc, "Manual Rate Limit"); as do kit em `start/limiter.base.ts`, as do projeto em `start/limiter.ts`. Login conta só a tentativa que falha por consumir-e-devolver (`{ refund: true }`), `failClosed` dá 503 `RATE_LIMITER_UNAVAILABLE` com o Redis fora; limite por rota em toda escrita sem sessão (login, cadastro, recuperação de senha, reenvio de e-mail, upload anônimo); login com chave IP + e-mail normalizado; contador em Redis com mais de uma instância; 429 com `code` estável no envelope, pelo `errorResponseBuilder` (o padrão do plugin é `{ statusCode, error, message }`, `backend.md` §4.5) | _doc-lib/fastify-plugins.md#@fastify/rate-limit |
| 5 | `@fastify/cookie` | atributos lidos dos getters de `start/env.ts` por `services/session/`, com prefixo `__Secure-` quando há `COOKIE_DOMAIN` (`DECISIONS.md` #339): `httpOnly`, `sameSite` (`backend.md` §4.10), `path: '/'`, `secure` pelo getter de ENV (§7), `domain` de `COOKIE_DOMAIN`, nome com prefixo `__Host-` (host-only) ou `__Secure-` (com `Domain`) (`backend.md` §4.10) | _doc-lib/fastify-plugins.md#@fastify/cookie |
| 6 | `@fastify/jwt` | RS256 com chave privada e pública do ENV, sem default; verificação fixa o algoritmo em `verify: { algorithms: ['RS256'] }`, porque sem ele o `@fastify/jwt` aceita qualquer algoritmo (_doc-lib/fastify-plugins.md, `@fastify/jwt`); access token curto, refresh com estado no banco, apagado em logout, troca de senha e mudança de papel | _doc-lib/fastify-plugins.md#@fastify/jwt |
| 7 | `@fastify/multipart` | `limits` de tamanho, quantidade de arquivos e de campos; processamento por stream | _doc-lib/fastify-plugins.md#@fastify/multipart |
| 8 | hook `onRequest` de idioma | §12. Antes da origem: a recusa da linha 9 já sai no idioma da requisição (`DECISIONS.md` #941) | `i18n.md` §3 |
| 9 | hook `onRequest` de origem (`OriginMiddleware`) | CSRF por `Origin` (ou `Sec-Fetch-Site` `same-origin`/`none`) contra a mesma allowlist do CORS em todo método que não é `GET`/`HEAD`/`OPTIONS`, 403 `ORIGIN_NOT_ALLOWED`; sem rastro de navegador e sem cookie de sessão passa (não há credencial ambiente), com o cookie só a rota de servidor declarada (`serverRoutes`: renovação da sessão pelo SSR, webhook assinado); nenhum `GET` altera estado | _doc-lib/fastify-plugins.md#@fastify/csrf-protection (o `SameSite=Lax` cobre a maior parte; a checagem de origem cobre subdomínio irmão) |

Depois do `HttpEdge.register`, o `start/kernel.ts` do projeto registra as três guardas globais do kit,
cada uma `app/middleware/<n>.middleware.ts` com `static hook()` (`DECISIONS.md` #971, #972):

| # | Peça | Configuração da casa |
|---|---|---|
| 10 | `onRequest` da documentação (`DocsGuardMiddleware.hook()`) | `/openapi.json` e `/documentation/*` pelo padrão casado (`routeOptions.url`), 404 `ROUTE_NOT_FOUND` para quem não administra, nunca 403. Quem administra decide o `DocsAccessContract` (`app/services/docs-access/`); o `.service.ts` é ponto de extensão, fechado no esqueleto. A rota de documentação leva a guarda no próprio `onRequest` (a do `openapi.json`, e a página de referência pelo `hooks.onRequest` do `@scalar/fastify-api-reference` ou pelo `uiHooks.onRequest` do `@fastify/swagger-ui`): só assim a linha 12 a deixa sem sessão |
| 11 | `onSend` de cache privado (`PrivateCacheMiddleware.hook({ sessionCookies })`) | `Cache-Control: private, no-store` com cookie de sessão ou `Authorization` na requisição, ou cookie de sessão gravado na resposta; o `Cache-Control` da rota fica (`backend.md` §5.7 item 8) |
| 12 | `onRoute` + `preParsing` de sessão (`SessionRequiredMiddleware.onRoute`, `SessionRequiredMiddleware.hook()`) | 401 `AUTHENTICATION_REQUIRED` antes do corpo para a rota sem `PUBLIC_ROUTE` e sem `request.actor`; ganham a marca no `onRoute` só a rota `OPTIONS *` do `@fastify/cors` (o preflight, que o plugin responde no `onRequest`) e a rota de documentação com o `DocsGuardMiddleware` no próprio `onRequest` (`DocsGuardMiddleware.guards`); `OPTIONS` do projeto e caminho `/documentation/*` sem a guarda ficam atrás da sessão |

Depois da cadeia global vêm, por rota: autenticação → papel → policy (no use-case) → validator →
use-case. **Negar por padrão**: toda rota exige sessão, exceto as declaradas públicas num lugar só
(opção `public` da rota, `config: PUBLIC_ROUTE` de `#core/controllers`, lida pelo `authz:check` e, em
runtime, pela linha 12). Rota que não pode rodar duas vezes espalha `...IdempotencyMiddleware.hooks({ required: true })`
nas `options` (bloco `idempotency`, `backend.md` §4.11, `DECISIONS.md` #974). Webhook com corpo cru só na rota que verifica a
assinatura, com parser próprio registrado no escopo dela (_doc-lib/fastify.md#Reference/ContentTypeParser).

---

## 12. Internacionalização

Regra em `i18n.md`. No Fastify não há `_doc-lib` de i18n (não coberto) *(opinião da casa)*:

- Os textos ficam em `resources/lang/{pt-BR,es,en}/*.json`, lidos no boot por um `@Service()`
  concreto (`app/services/i18n/i18n.service.ts`; sem contrato, porque não faz I/O em runtime), com o
  `I18nFake` ao lado para o spec que confere a chave. Os tipos (`Locale`, `MessageKey`, `Message`,
  `Translate`, `I18nText`) são do kit em `app/core/i18n.ts`, com a lista de idiomas do
  `shared/src/enums/locale.ts`; os módulos de mensagem do projeto entram no `Catalog` de
  `app/core/i18n.catalog.ts`, ponto de extensão. `common.json` e `http.json` também são pontos de
  extensão: o modelo traz as chaves que o kit traduz, e o projeto soma as dele no mesmo arquivo
  (`DECISIONS.md` #981). O `i18n-messages.unit.spec.ts` cobra as mesmas chaves e variáveis nos três
  idiomas.
- O idioma é resolvido num hook `onRequest` registrado no kernel, a partir de `Accept-Language`,
  restrito à lista de `i18n.md` §1 com fallback `pt-BR`, e guardado na requisição por
  `decorateRequest` (_doc-lib/fastify.md#Reference/Decorators). O `actor.locale` prevalece quando
  há sessão.
- Use-case recebe o `locale` no payload junto do `actor` e monta a mensagem pela chave
  (`t('posts.not_found')`); o `code` nunca é traduzido.
- Mensagens de validação do Zod saem de `shared/src/validator.ts` (`architecture.md` §9), pelo
  locale do Zod (`z.config` com `z.locales.*`) e pelo mapa de mensagens da casa
  (_doc-lib/zod.md#error-customization). `z.config` é global ao processo e não troca por
  requisição: o idioma da requisição entra pelo `error` passado ao `parse`, montado do mapa do
  idioma, nunca por um provider por controller.
- E-mail e job usam o idioma salvo no usuário, não o da requisição que disparou o envio.

---

## 13. Segurança por classe de ataque, no Fastify *(opinião da casa sobre a skill `security-audit`)*

Completa `backend.md` §5.7 com o que só existe neste perfil. `DECISIONS.md` #230.

1. **Socket.IO** (§9). `cors.origin` = `CORS_ORIGINS`, e `allowRequest` confere o `Origin` contra a
   mesma lista: o CORS só vale para navegador e para o long-polling, não para a conexão WebSocket
   (_doc-lib/socket-io.md#handling-cors, #server-options); entrar na sala de um recurso exige a policy do
   actor sobre o id dela; logout e troca de papel chamam `disconnectSockets()` na sala do usuário,
   porque o middleware de handshake roda uma vez só. *(CLIENT-SIDE.md, Cross-site WebSocket;
   PROTOCOLS-RPC-AND-MESSAGING.md, Streaming authorization.)*
2. **isolated-vm** (§9), além de timeout e teto de memória: nunca pôr `Reference`, `ExternalCopy` nem
   o módulo `ivm` no global do isolate; argumento sempre copiado; `isolate.dispose()` no `finally`;
   isolate fora do processo do servidor HTTP; Node em dia (_doc-lib/isolated-vm.md, seção de
   segurança). *(ATTACK-CLASSES.md; RESOURCE-EXHAUSTION-AND-AVAILABILITY.md, Reachable fatal error.)*
3. **LLM e MCP como agente com crachá alheio** (§9). Todo handler de ferramenta do chat ou do MCP
   recebe o `actor` da sessão e passa pela mesma policy e pelo mesmo repository escopado da rota HTTP
   equivalente; nenhuma credencial de serviço; argumento do modelo passa por Zod. *(AI-AND-LLM.md,
   Excessive agency; Tool-argument injection.)*
4. **Contexto do LLM** (§9). O que entra no prompt sai do repository escopado do actor; histórico e
   cache de prompt têm chave com tenant e usuário; texto recuperado nunca entra como mensagem de
   sistema. *(AI-AND-LLM.md, Cross-tenant context bleed; Prompt role confusion.)*
5. **JWT** (§11, linha 6). A verificação fixa `iss` e `aud` e exige `exp`; access e refresh têm `typ`
   ou `aud` distintos, e refresh apresentado como access dá 401, com E2E. *(WEB-PROTOCOL-AND-AUTH.md,
   JWT claim binding.)*
6. **Busca que vira `$regex`** (§4). Texto escapado (metacaractere literal) e limitado por
   `maxLength`; regex escrita pelo usuário nunca roda no processo web. *(RESOURCE-EXHAUSTION-AND-AVAILABILITY.md,
   Superlinear matching.)*
