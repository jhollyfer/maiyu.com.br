# Node.js 24

> Conferido em 2026-10-16 contra a tag `v24.22.0`: as páginas de API foram lidas do branch `v24.x`
> do repositório `nodejs/node` (`doc/api/<modulo>.md`, commit `0d10bfe`, `src/node_version.h` em
> `24.22.1-pre`, ou seja, a linha da `v24.22.0` mais as correções ainda não lançadas). Os guias
> Learn foram lidos do repositório `nodejs/learn` (`pages/<caminho>.md`, commit `6eb551e`,
> 2026-10-14), para onde saíram do `nodejs/nodejs.org`.
>
> `nodejs.org` está bloqueado na rede desta conferência: o `[doc]` de cada entrada é a URL pública
> correspondente, não aberta; o `[markdown]` é o fonte que foi aberto e lido. O cabeçalho de entrada
> é o caminho sem o prefixo `docs/latest-v24.x/` (`api/<modulo>`) ou sem `en/` (`learn/<caminho>`),
> para que a âncora citada pela régua fique curta (`_doc-lib/nodejs.md#api/process`).
>
> **Não existe guia Learn de desligamento limpo** (graceful shutdown) no `nodejs/learn` conferido. O
> contrato do assunto está em `api/process` (eventos de sinal, `exit`) e `api/http`
> (`server.close`, `closeAllConnections`); as duas entradas cobrem.

O runtime JavaScript do backend da casa (AdonisJS ou Fastify) e do servidor do frontend (Nitro).
A régua fixa o piso em **Node ≥ 24** (`_standards/tooling.md` §2).

**O que é:** o runtime V8 com a biblioteca padrão `node:*` (arquivo, rede, processo, cripto,
stream, thread) e o laço de eventos da libuv. Na linha 24 já são estáveis: `--env-file`
(24.10), remoção de tipo de TypeScript (type stripping, 24.12), `require(esm)` (24.15),
`import.meta.dirname`/`filename` (24.0), o Permission Model e `util.styleText`.

**Para que serve:** saber o que o framework já faz por cima do runtime e o que continua sendo
responsabilidade de quem escreve o código: erro com `cause`, promessa rejeitada sem dono, timeout
de chamada de saída, stream com contrapressão, contexto por requisição, sinal de término,
comparação em tempo constante, processo filho sem shell.

**Como usar:**

```bash
# engines no package.json e a mesma major na imagem (tooling.md §2, §8.2)
node --version   # v24.x
```

```ts
import { randomUUID } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { createReadStream, createWriteStream } from 'node:fs'
import { createGzip } from 'node:zlib'

// prefixo node: sempre; a API de promessa no lugar do callback
await pipeline(createReadStream(source), createGzip(), createWriteStream(target), {
  signal: AbortSignal.timeout(30_000),
})
const key = randomUUID()
```

**Quando adotar a biblioteca:** não se adota, é o runtime. Antes de instalar um pacote para
UUID, leitura de `.env`, parse de argumento de CLI, cor de terminal, glob, timeout ou
contexto assíncrono, confira a entrada daqui: a stdlib da linha 24 já resolve
(`typescript.md` §6, "e só se o stdlib não resolver").

**O que muda a experiência:**

1. **Promessa rejeitada sem dono derruba o processo.** O modo padrão de
   `--unhandled-rejections` é `throw`: sem ouvinte de `unhandledRejection`, a rejeição vira
   exceção não capturada e o processo sai. Depois de `uncaughtException` o estado é indefinido, e
   a doc diz que não é seguro continuar: limpe de forma síncrona e saia.
2. **`pipe()` não fecha o destino quando a origem falha.** `pipeline` de `node:stream/promises`
   propaga o erro, destrói todos os streams e aceita `signal`.
3. **Ouvir `SIGTERM` tira o comportamento padrão de sair.** Quem instala o ouvinte precisa
   terminar o processo; `process.exit()` corta I/O pendente, então o caminho é fechar servidor,
   fila e banco e deixar o laço esvaziar (`process.exitCode`).
4. **Type stripping não roda o TypeScript da casa.** Parameter property (`constructor(private
   readonly repo: X)`) e decorator exigem transformação; o Node recusa (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`)
   e não lê `tsconfig.json`. O runtime de TS continua sendo o do framework (Adonis) ou o build
   (`tsup`, Fastify).
5. **`--env-file` não valida nada.** Só põe texto em `process.env`, e o valor do ambiente vence o
   do arquivo. O leitor de ENV da casa continua sendo a única porta (`backend.md` §6).

**Links:** 37

**Skills:** `maiyu-node` (o roteiro do runtime no backend), `maiyu-backend`,
`security-best-practices`. Dispare junto com a leitura da entrada; a entrada é o contrato, a skill
executa (`SKILLS-MAP.md`).

## Decisões que a doc impõe

O que as páginas oficiais mandam fazer, lido página a página (`DECISIONS.md` #313). Vale antes de
qualquer decisão ou implementação com Node.js 24: projeto segue, e regra de `_standards/` que
contradiga uma destas linhas está errada. Cada linha aponta a entrada e a página de onde saiu.

```doclib
{
  "packages": ["@types/node"],
  "rules": [
    {"id":"nodejs#1","kind":"pattern-banned","when":"from ['\"]node:","regex":"\\b(?:error|err)\\.message\\s*[!=]==?\\s*['\"\\x60]|\\b(?:error|err)\\.message\\.(?:includes|startsWith|endsWith|match)\\(","fix":"compare error.code","bad":"import { readFile } from 'node:fs/promises'\ntry {\n  await readFile(path)\n} catch (error) {\n  if (error.message.includes('no such file')) return null\n}","good":"import { readFile } from 'node:fs/promises'\ntry {\n  await readFile(path)\n} catch (error) {\n  if (error.code === 'ENOENT') return null\n}","severity":"warn"},
    {"id":"nodejs#2","covered":"eslint/@typescript-eslint/no-floating-promises"},
    {"id":"nodejs#6","kind":"import-banned","module":["domain","node:domain"],"fix":"AsyncLocalStorage ou try/catch com async/await","bad":"import domain from 'node:domain'","good":"import { AsyncLocalStorage } from 'node:async_hooks'","severity":"warn"},
    {"id":"nodejs#7","kind":"pattern-banned","regex":"addEventListener\\(\\s*['\"]abort['\"](?![^;]{0,300}\\bonce\\b)","fix":"addEventListener('abort', fn, { once: true })","bad":"signal.addEventListener('abort', () => request.destroy());","good":"signal.addEventListener('abort', () => request.destroy(), { once: true });","severity":"warn"},
    {"id":"nodejs#11","kind":"pattern-banned","regex":"\\.enterWith\\(","fix":"asyncLocalStorage.run(store, callback)","bad":"import { AsyncLocalStorage } from 'node:async_hooks'\nconst storage = new AsyncLocalStorage()\nstorage.enterWith({ requestId })","good":"import { AsyncLocalStorage } from 'node:async_hooks'\nconst storage = new AsyncLocalStorage()\nstorage.run({ requestId }, next)","severity":"warn"},
    {"id":"nodejs#12","kind":"import-banned","module":["async_hooks","node:async_hooks"],"names":["createHook","AsyncHook","executionAsyncResource"],"fix":"AsyncLocalStorage","bad":"import { createHook } from 'node:async_hooks'","good":"import { AsyncLocalStorage } from 'node:async_hooks'","severity":"warn"},
    {"id":"nodejs#15","covered":"eslint/no-restricted-properties"},
    {"id":"nodejs#21","kind":"pattern-banned","regex":"\\bnew Buffer\\(","fix":"Buffer.from() ou Buffer.alloc()","bad":"const bytes = new Buffer(payload, 'base64')","good":"const bytes = Buffer.from(payload, 'base64')","severity":"warn"},
    {"id":"nodejs#26","kind":"pattern-banned","when":"['\"](?:node:)?url['\"]","regex":"\\burl\\.parse\\(|\\bparse\\b[^{}'\"]{0,200}\\}\\s*from\\s*['\"](?:node:)?url['\"]","fix":"new URL(input, base)","bad":"import url from 'node:url'\nconst { pathname } = url.parse(request.url)","good":"import { fileURLToPath } from 'node:url'\nconst { pathname } = new URL(request.url, origin)","severity":"warn"},
    {"id":"nodejs#28","kind":"json","file":"package.json","path":"type","matches":"^(module|commonjs)$","required":true,"fix":"\"type\": \"module\"","bad":{"name":"api","devDependencies":{"@types/node":"24.10.1"}},"good":{"name":"api","type":"module","devDependencies":{"@types/node":"24.10.1"}},"severity":"warn"},
    {"id":"nodejs#35","kind":"dep-banned","deps":["dotenv","dotenv-cli","dotenv-expand"],"fix":"node --env-file=.env ou process.loadEnvFile()","bad":{"dependencies":{"dotenv":"17.2.3"},"devDependencies":{"@types/node":"24.10.1"}},"good":{"devDependencies":{"@types/node":"24.10.1"}},"severity":"warn"},
    {"id":"nodejs#38","kind":"config-pattern","file":"package.json","regex":"--test [^\"\\\\\\s]*\\*","fix":"glob entre aspas duplas: node --test \\\"tests/**/*.test.js\\\"","bad":"{\n  \"scripts\": { \"test\": \"node --test tests/**/*.test.js\" }\n}","good":"{\n  \"scripts\": { \"test\": \"node --test \\\"tests/**/*.test.js\\\"\" }\n}","severity":"warn"},
    {"id":"nodejs#39","kind":"pattern-banned","when":"from ['\"]node:test['\"]","regex":"^[ \\t]*t\\.test\\(","flags":"m","fix":"await t.test(...)","bad":"import { test } from 'node:test'\ntest('fila', async (t) => {\n  t.test('vazia', () => {})\n})","good":"import { test } from 'node:test'\ntest('fila', async (t) => {\n  await t.test('vazia', () => {})\n})","severity":"warn"},
    {"id":"nodejs#43","kind":"pattern-banned","regex":"\\bprocess\\.nextTick\\(","fix":"setImmediate()","bad":"process.nextTick(() => emitter.emit('ready'))","good":"setImmediate(() => emitter.emit('ready'))","severity":"warn"},
    {"id":"nodejs#44","kind":"import-banned","module":["child_process","node:child_process"],"names":["exec","execSync"],"fix":"execFile ou spawn, sem shell, com os argumentos em lista","bad":"import { exec } from 'node:child_process'","good":"import { execFile } from 'node:child_process'","severity":"warn"},
    {"id":"nodejs#47","kind":"pattern-banned","regex":"\\binsecureHTTPParser\\b","fix":"tire a opção","bad":"import { createServer } from 'node:http'\nconst server = createServer({ insecureHTTPParser: true }, handler)","good":"import { createServer } from 'node:http'\nconst server = createServer({ requestTimeout: 30000 }, handler)","severity":"warn"},
    {"id":"nodejs#48","kind":"pattern-banned","when":"from ['\"](?:node:)?dns(?:/promises)?['\"]","regex":"\\bverbatim\\s*:","fix":"order: 'verbatim' | 'ipv4first' | 'ipv6first'","bad":"import { lookup } from 'node:dns/promises'\nawait lookup(host, { verbatim: true })","good":"import { lookup } from 'node:dns/promises'\nawait lookup(host, { order: 'ipv4first' })","severity":"warn"},
    {"id":"nodejs#49","kind":"import-banned","module":["crypto","node:crypto"],"names":["scryptSync"],"fix":"scrypt assíncrono (promisify)","bad":"import { scryptSync } from 'node:crypto'","good":"import { scrypt, timingSafeEqual } from 'node:crypto'","severity":"warn"},
    {"id":"nodejs#51","kind":"config-pattern","file":"package.json","regex":"\"start(?::[\\w-]+)?\"\\s*:\\s*\"[^\"]*--inspect","fix":"tire --inspect do script de produção","bad":"{\n  \"scripts\": { \"start\": \"node --inspect=0.0.0.0:9229 bin/server.js\" }\n}","good":"{\n  \"scripts\": { \"start\": \"node bin/server.js\" }\n}","severity":"warn"},
    {"id":"nodejs#53","kind":"pattern-banned","regex":"\\.hasOwnProperty\\(","fix":"Object.hasOwn(objeto, chave)","bad":"if (body.hasOwnProperty('role')) grant(body.role)","good":"if (Object.hasOwn(body, 'role')) grant(body.role)","severity":"warn"},
    {"id":"nodejs#56","kind":"pattern-banned","when":"['\"](?:node:)?util['\"]","regex":"\\butil\\.(?:types\\.)?(?:isArray|_extend|isNativeError)\\(","fix":"Array.isArray, Object.assign, Error.isError","bad":"import util from 'node:util'\nif (util.isArray(value)) return value","good":"import util from 'node:util'\nif (Array.isArray(value)) return util.inspect(value)","severity":"warn"}
  ]
}
```

### Erros e falha do processo

- **Identifique erro pelo `error.code`, não pela mensagem.** A doc manda usar `error.code`, porque o texto da mensagem pode mudar entre versões. [`#api/errors`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/errors.md) `nodejs#1`
- **Toda API que devolve Promise pode rejeitar, e a rejeição é tratada.** A doc pede para sempre considerar a rejeição de método assíncrono. [`#api/errors`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/errors.md) `nodejs#2`
- **Todo `EventEmitter` tem ouvinte de `'error'`.** Sem ele o evento `'error'` derruba o processo; a doc chama isso de boa prática obrigatória. [`#api/events`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/events.md) [`#api/errors`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/errors.md) `nodejs#3`
- **`'uncaughtException'` é último recurso: o ouvinte só faz limpeza síncrona, registra e encerra; não retome a operação.** Depois dele a aplicação está em estado indefinido, e o reinício confiável vem de um monitor externo em outro processo. [`#api/process`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/process.md) `nodejs#4`
- **Ouvinte de `'exit'` só executa operação síncrona, e `'beforeExit'` não substitui `'exit'`.** Trabalho assíncrono agendado no `'exit'` nunca roda. [`#api/process`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/process.md) `nodejs#5`
- **Não use `node:domain`.** O módulo está deprecado. [`#api/events`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/events.md) [`#api/errors`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/errors.md) `nodejs#6`

### Eventos e cancelamento

- **Ouvinte em `AbortSignal` usa `{ once: true }` (ou `once()`), e o código confere `signal.aborted` antes de começar.** Assim o ouvinte sai assim que o `'abort'` é tratado. [`#api/globals#class-abortsignal`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/globals.md) `nodejs#7`
- **`events.defaultMaxListeners` se muda com cuidado; o aviso de mais de 10 ouvintes indica vazamento.** O valor vale para todo emissor, inclusive os já criados. [`#api/events`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/events.md) `nodejs#8`
- **Cancele timer com `clearTimeout()`/`clearInterval()`; use `node:timers/promises` para esperar com `AbortSignal`.** `timeout.close()` é legado, e a API de promise aceita `signal` para cancelar. [`#api/timers`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/timers.md) [`#api/timers#timers-promises-api`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/timers.md) `nodejs#9`

### Contexto assíncrono e diagnóstico

- **Contexto por requisição é `AsyncLocalStorage`, não implementação própria sobre `async_hooks`.** A doc diz que ele é performático e seguro em memória, com otimizações difíceis de reproduzir. [`#api/async_context`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/async_context.md) `nodejs#10`
- **Use `asyncLocalStorage.run()`, não `enterWith()`, salvo razão forte.** `enterWith()` vaza o contexto para além do trecho síncrono que o chamou. [`#api/async_context`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/async_context.md) `nodejs#11`
- **Não use `createHook`, `AsyncHook` nem `executionAsyncResource`.** A doc não recomenda: problemas de usabilidade, risco de segurança e custo de desempenho. [`#api/async_hooks`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/async_hooks.md) `nodejs#12`
- **Nome de canal do `diagnostics_channel` inclui o nome do módulo, e o canal se cria uma vez no topo do arquivo e se reutiliza.** Evita colisão com outros módulos e o custo de criar canal dinamicamente. [`#api/diagnostics_channel`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/diagnostics_channel.md) `nodejs#13`
- **Entrada de `performance.mark`/`measure` é limpa depois de observada, e `PerformanceObserver` se desconecta quando não serve mais.** Ficam na timeline global e o observador inscrito tem custo de desempenho. [`#api/perf_hooks`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/perf_hooks.md) `nodejs#14`

### Streams e backpressure

- **Encadeie streams com `pipeline` de `node:stream/promises`, não com `.pipe()`.** Com `.pipe()`, erro no `Readable` não fecha o destino e cada stream precisa ser fechado à mão para não vazar memória. [`#api/stream`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/stream.md) [`#api/stream#streams-promises-api`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/stream.md) `nodejs#15`
- **Quando `write()` devolver `false`, pare de escrever e espere o `'drain'`.** Ignorar o retorno acumula dado em memória. [`#api/stream`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/stream.md) [`#learn/modules/backpressuring-in-streams`](https://raw.githubusercontent.com/nodejs/learn/main/pages/modules/backpressuring-in-streams.md) `nodejs#16`
- **Em `Readable` próprio, nunca dê `.push()` sem ter sido pedido.** O guia de backpressure lista isso como regra junto com o respeito ao `'drain'`. [`#learn/modules/backpressuring-in-streams`](https://raw.githubusercontent.com/nodejs/learn/main/pages/modules/backpressuring-in-streams.md) `nodejs#17`
- **Dado gerado sob demanda vira um `Readable` passado ao `pipeline`, não laço de `write()`.** A doc recomenda encapsular a lógica num `Readable` para respeitar backpressure. [`#api/stream`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/stream.md) `nodejs#18`
- **Para fechar com flush use `end()`, não `destroy()`; quem implementa stream sobrescreve `_destroy()`, nunca `destroy()`.** `destroy()` descarta o que está no buffer. [`#api/stream`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/stream.md) `nodejs#19`

### Buffer, zlib e sistema de arquivos

- **Importe `Buffer` de `node:buffer` em vez de usar o global.** A doc recomenda a referência explícita. [`#api/buffer`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/buffer.md) `nodejs#20`
- **Buffer novo é `Buffer.alloc()`/`Buffer.from()`; `new Buffer()` está deprecado e `allocUnsafe()` devolve memória não inicializada.** Memória não inicializada pode conter dado sensível de alocação anterior. [`#api/buffer`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/buffer.md) `nodejs#21`
- **Não crie objeto zlib por requisição em laço; faça cache do resultado da compressão.** A doc marca o padrão como "DO NOT DO THIS" e lembra que o zlib usa o threadpool interno. [`#api/zlib`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/zlib.md) `nodejs#22`
- **Não cheque `fs.access()` antes de abrir o arquivo: abra direto e trate o erro.** A doc não recomenda a checagem prévia: o estado pode mudar entre ela e o uso (condição de corrida). [`#api/fs#promises-api`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/fs.md) `nodejs#23`
- **Feche todo `FileHandle` explicitamente.** O fechamento automático pelo GC emite aviso e não é garantido. [`#api/fs#promises-api`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/fs.md) `nodejs#24`
- **Várias escritas concorrentes no mesmo arquivo exigem coordenação.** A doc avisa que podem corromper o dado. [`#api/fs#promises-api`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/fs.md) `nodejs#25`

### URL, caminho e módulos

- **Use a API WHATWG `URL`; `url.parse()` está deprecado e `url.format(string)` também.** O `url.parse()` legado tem comportamento inseguro de parse. [`#api/url`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/url.md) `nodejs#26`
- **`fileURLToPath()` não protege contra directory traversal: valide o caminho à parte.** A doc diz que a aplicação não deve depender só dela. [`#api/url`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/url.md) `nodejs#27`
- **Todo `package.json` declara `"type"`.** A doc diz que o campo deve estar sempre presente para definir como o `.js` é interpretado. [`#api/packages`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/packages.md) [`#api/modules`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/modules.md) `nodejs#28`
- **Ponto de entrada de pacote novo é o campo `"exports"`, com alvos relativos começando em `./`; atalho interno usa `"imports"` com `#`.** O `"exports"` encapsula o pacote, e alvo fora da raiz do pacote é recusado por segurança. [`#api/packages`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/packages.md) `nodejs#29`
- **Import relativo em ESM leva a extensão do arquivo.** O ESM do Node exige especificador completo. [`#api/esm`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/esm.md) [`#api/packages`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/packages.md) `nodejs#30`
- **Caminho de arquivo em `import()` dinâmico passa por `url.pathToFileURL()`.** Caracteres especiais do caminho precisam de percent-encoding. [`#api/esm`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/esm.md) `nodejs#31`
- **Não resolva módulo por pasta (`index.js` ou `main` de diretório): use subpath `exports`/`imports`.** "Folders as modules" é legado na doc. [`#api/modules`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/modules.md) `nodejs#32`

### TypeScript nativo

- **Para rodar `.ts` direto no Node, use TypeScript 5.8+ com `module: "nodenext"`, `rewriteRelativeImportExtensions`, `erasableSyntaxOnly` e `verbatimModuleSyntax`.** É a configuração que a doc recomenda para o type stripping. [`#api/typescript`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/typescript.md) `nodejs#33`
- **No type stripping, código ESM usa `import`/`export` e CommonJS usa `require`/`module.exports`; o tipo vem da extensão e do `"type"`.** O Node não converte um sistema de módulo no outro. [`#api/typescript`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/typescript.md) `nodejs#34`

### Linha de comando e ambiente

- **Arquivo de ENV entra por `--env-file` (ou `--env-file-if-exists`) ou `process.loadEnvFile()`, sem biblioteca.** O Node lê o `.env` nativamente; a variante `-if-exists` não falha quando o arquivo falta. [`#api/cli`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/cli.md) [`#learn/command-line/how-to-read-environment-variables-from-nodejs`](https://raw.githubusercontent.com/nodejs/learn/main/pages/command-line/how-to-read-environment-variables-from-nodejs.md) `nodejs#35`
- **Nunca use arquivo de configuração do Node (`--experimental-config-file`) de origem não confiável.** A doc avisa em maiúsculas. [`#api/cli`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/cli.md) `nodejs#36`
- **Em produção, rode com `NODE_ENV=production`; qualquer outro valor é antipadrão.** Comportamento que muda por `NODE_ENV` deixa staging e produção diferentes e torna o teste não confiável. [`#learn/getting-started/nodejs-the-difference-between-development-and-production`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/nodejs-the-difference-between-development-and-production.md) `nodejs#37`
- **Glob passado ao `node --test` vai entre aspas duplas.** Evita a expansão pelo shell, que muda o resultado entre sistemas. [`#api/test`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/test.md) `nodejs#38`
- **Subteste criado com `t.test()` é aguardado (`await`).** Teste fora de suíte não espera o subteste terminar. [`#api/test`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/test.md) `nodejs#39`

### Event loop e desempenho

- **Nunca bloqueie o event loop: em servidor, nada de API síncrona de `fs`, `crypto`, `zlib` e `child_process`.** Uma entrada maliciosa que bloqueia a thread derruba todos os clientes (DoS). [`#learn/asynchronous-work/dont-block-the-event-loop`](https://raw.githubusercontent.com/nodejs/learn/main/pages/asynchronous-work/dont-block-the-event-loop.md) `nodejs#40`
- **Regex sobre entrada do usuário evita padrão vulnerável a ReDoS, e `JSON.parse`/`JSON.stringify` têm teto de tamanho.** Os dois rodam no event loop e crescem com a entrada. [`#learn/asynchronous-work/dont-block-the-event-loop`](https://raw.githubusercontent.com/nodejs/learn/main/pages/asynchronous-work/dont-block-the-event-loop.md) `nodejs#41`
- **Tarefa pesada de CPU vai para `worker_threads` com partição de tarefa; não crie um processo filho por cliente.** Worker não ajuda em I/O, e processo por cliente esgota a máquina. [`#learn/asynchronous-work/dont-block-the-event-loop`](https://raw.githubusercontent.com/nodejs/learn/main/pages/asynchronous-work/dont-block-the-event-loop.md) [`#api/worker_threads`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/worker_threads.md) `nodejs#42`
- **Prefira `setImmediate()` a `process.nextTick()`.** A doc recomenda `setImmediate()` em todos os casos por ser mais fácil de raciocinar. [`#learn/asynchronous-work/event-loop-timers-and-nexttick`](https://raw.githubusercontent.com/nodejs/learn/main/pages/asynchronous-work/event-loop-timers-and-nexttick.md) `nodejs#43`

### Processo filho, rede e DNS

- **Nunca passe entrada do usuário sem sanitizar a `exec()` ou a `spawn()` com `shell`; prefira `execFile`/`spawn` sem shell.** O shell interpreta metacaracteres e permite injeção de comando (DEP0190). [`#api/child_process`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/child_process.md) `nodejs#44`
- **Em requisição HTTP com handler de `'response'`, consuma o corpo (`resume()` ou leitura).** Até ser lido, o corpo ocupa memória e pode levar a 'process out of memory'. [`#api/http`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/http.md) `nodejs#45`
- **Configure os timeouts do `http.Server` (`headersTimeout`, `requestTimeout`) e limite sockets (`maxSockets`, `maxRequestsPerSocket`).** Conexão lenta ou ociosa sem limite abre caminho para DoS tipo Slowloris. [`#learn/getting-started/security-best-practices`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md) [`#api/http`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/http.md) `nodejs#46`
- **Não use `insecureHTTPParser`.** A opção abre request smuggling. [`#learn/getting-started/security-best-practices`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md) `nodejs#47`
- **No `dns.lookup`, código novo usa a opção `order`, não a booleana `verbatim`; e `setServers()` não se chama com consulta em andamento.** `verbatim` vai ser deprecada em favor de `order`. [`#api/dns`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/dns.md) `nodejs#48`

### Segurança

- **Comparação de segredo usa `crypto.timingSafeEqual()`, e senha usa `scrypt` assíncrono.** Operação de tempo variável sobre segredo vaza informação (timing attack). [`#learn/getting-started/security-best-practices`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md) [`#api/crypto`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/crypto.md) `nodejs#49`
- **Em cifra autenticada, `setAAD()` vem antes de `update()`, `getAuthTag()` só depois de `final()`, e texto que falha na autenticação é descartado.** A doc fixa essa ordem para GCM/CCM/OCB e afins. [`#api/crypto`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/crypto.md) `nodejs#50`
- **Não rode o inspector em produção, e desative-o no `SIGUSR1`.** O inspector dá execução de código a quem alcança a porta. [`#learn/getting-started/security-best-practices`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md) `nodejs#51`
- **Instale em CI com lockfile imutável (`npm ci`), sem scripts (`--ignore-scripts`), versões fixas e auditoria automatizada.** É a lista de mitigação de cadeia de suprimento da página. [`#learn/getting-started/security-best-practices`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md) `nodejs#52`
- **Contra prototype pollution: valide o corpo por schema, evite merge recursivo inseguro e métodos de `Object.prototype`; use `Object.create(null)` ou `Object.hasOwn`.** A página lista esses controles para entrada não confiável. [`#learn/getting-started/security-best-practices`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md) `nodejs#53`
- **Não rode a aplicação de produção em máquina compartilhada.** A página trata isso como controle de memória e de segredo. [`#learn/getting-started/security-best-practices`](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md) `nodejs#54`
- **O modelo de permissões (`--permission`) não é sandbox contra código malicioso.** A doc diz que ele não dá garantia de segurança na presença de código malicioso. [`#api/permissions`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/permissions.md) `nodejs#55`

### APIs deprecadas

- **Troque `util.isArray`, `util._extend`, `util.isNativeError` e afins por `Array.isArray`, `Object.assign`, `Error.isError`.** São APIs deprecadas do `node:util`. [`#api/util`](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/util.md) `nodejs#56`

---

## Erros e assincronia

#### api/errors
[doc](https://nodejs.org/docs/latest-v24.x/api/errors.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/errors.md)
**O que é:** como o Node propaga erro (`throw`, promessa rejeitada, callback com erro primeiro,
evento `'error'`), as classes (`Error`, `SystemError`, `AbortError`) e o catálogo de `error.code`.
**Para que serve:** `error.cause` (16.9) encadeia o erro original no novo, e `util.inspect`
serializa a cadeia inteira no log. `error.code` é a forma estável de identificar o erro (só muda
em major); `error.message` muda em qualquer versão.
**Quando usar:** ao embrulhar erro de infraestrutura num service (o detalhe do driver vai no
`cause`, nunca na mensagem que sobe), e ao decidir por `code` (`ENOENT`, `ERR_INVALID_ARG_TYPE`)
em vez de comparar texto.

```ts
try {
  await this.client.send(message)
} catch (error) {
  throw new Error('mail transport failed', { cause: error })
}
```

#### api/events
[doc](https://nodejs.org/docs/latest-v24.x/api/events.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/events.md)
**O que é:** `EventEmitter`, os eventos especiais `'error'` e `'newListener'`, `events.once` e
`events.on` com `signal`, `captureRejections` e `addAbortListener`.
**Para que serve:** emitter sem ouvinte de `'error'` lança o erro e derruba o processo. Ouvinte
`async` que lança vira rejeição sem dono, a menos que `captureRejections` esteja ligado.
`events.once(emitter, 'x', { signal })` transforma um evento em promessa cancelável.
**Quando usar:** ao escrever ou consumir emitter fora do framework (cliente de socket, stream,
worker). O emitter de domínio do Adonis é outra API (`backend.md` §4.12).

#### api/process
[doc](https://nodejs.org/docs/latest-v24.x/api/process.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/process.md)
**O que é:** o objeto `process`: eventos (`unhandledRejection`, `uncaughtException`,
`uncaughtExceptionMonitor`, `beforeExit`, `exit`, `warning`), eventos de sinal, `exit`,
`exitCode`, `env`, `argv`, `memoryUsage`.
**Para que serve:** três regras da página. `uncaughtException` é "último recurso": só limpeza
síncrona e saída, nunca retomar. Ouvinte de `SIGTERM`/`SIGINT` remove o padrão de sair com
`128 + sinal`, e o sinal chega de forma assíncrona. `process.exit()` encerra o mais rápido possível
"mesmo com operações assíncronas pendentes", inclusive escrita em `stdout`; `process.exitCode` deixa
o laço terminar.
**Quando usar:** no boot do processo (o `bin/server.ts` do Fastify, `architecture.md` §3.3; no
Adonis o Ignitor já ouve o sinal e chama o `shutdown()` dos providers,
`_doc-lib/adonisjs.md#guides/concepts/application-lifecycle`), em comando de CLI que precisa de
código de saída, e em script de migration (`exit(1)`, `backend.md` §7).

```ts
import { once } from 'node:events'

// bin/server.ts (Fastify): wait for the signal, close in reverse boot order, let the loop drain
await app.listen({ port, host })
await Promise.race([once(process, 'SIGTERM'), once(process, 'SIGINT')])
await app.close()
await queue.close()
await mongo.close()
```

#### api/timers
[doc](https://nodejs.org/docs/latest-v24.x/api/timers.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/timers.md)
**O que é:** `setTimeout`, `setInterval`, `setImmediate`, o objeto `Timeout` (`ref`, `unref`,
`refresh`, `Symbol.dispose`).
**Para que serve:** `timeout.unref()` faz o timer não segurar o processo vivo; sem ele, um
intervalo esquecido impede o desligamento.
**Quando usar:** em timer de manutenção dentro de um service (raro). Agendamento recorrente no
processo web é proibido: comando + cron do orquestrador (`backend.md` §4.12).

#### api/timers#timers-promises-api
[doc](https://nodejs.org/docs/latest-v24.x/api/timers.html#timers-promises-api) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/timers.md)
**O que é:** `node:timers/promises`: `setTimeout(delay, value, { signal, ref })`, `setImmediate`,
`setInterval` como iterador assíncrono, e `scheduler.wait`/`scheduler.yield` (experimentais).
**Para que serve:** espera cancelável por `AbortSignal`, sem `new Promise` à mão.
**Quando usar:** backoff entre tentativas de retry idempotente (`backend.md` §5.3) e espera em
teste. `scheduler.*` é experimental: fora de produção (`learn/getting-started/security-best-practices`).

```ts
import { setTimeout as sleep } from 'node:timers/promises'

await sleep(backoffMs, undefined, { signal })
```

#### api/globals#class-abortsignal
[doc](https://nodejs.org/docs/latest-v24.x/api/globals.html#class-abortsignal) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/globals.md)
**O que é:** `AbortController` e `AbortSignal` globais: `AbortSignal.timeout(ms)` (aborta depois de
`ms`), `AbortSignal.any([...])` (aborta quando qualquer um aborta, com o `reason` de quem disparou),
`signal.throwIfAborted()`, `signal.reason`.
**Para que serve:** o teto de tempo que a régua exige em toda chamada de saída
(`backend.md` §5.3, `solid.md` §2). `fetch`, `pipeline`, `events.once`, `timers/promises`,
`child_process` e o SDK da AWS aceitam `signal`.
**Quando usar:** em toda chamada de rede de um service; `AbortSignal.any` quando já existe um sinal
de fora (requisição cancelada, desligamento) e o teto se soma a ele.

```ts
const response = await fetch(url, { signal: AbortSignal.any([shutdownSignal, AbortSignal.timeout(5_000)]) })
```

#### api/async_context
[doc](https://nodejs.org/docs/latest-v24.x/api/async_context.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/async_context.md)
**O que é:** `AsyncLocalStorage` (estável) e `AsyncResource`, em `node:async_hooks`. `run(store,
fn)` abre o contexto, `getStore()` lê; `enterWith` é experimental; `withScope` (24.20) é
experimental.
**Para que serve:** carregar dado da requisição (id, tenant, transação) por toda a cadeia de
`await` sem passar parâmetro. A página tem a seção "Context loss": callback antigo perde o
contexto e se conserta com `util.promisify` ou `AsyncResource`.
**Quando usar:** escopo multi-tenant (`architecture.md` §3.1), transação lida pelo repository
(`domain.md` §6). Use `run`, nunca `enterWith`.

#### api/async_hooks
[doc](https://nodejs.org/docs/latest-v24.x/api/async_hooks.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/async_hooks.md)
**O que é:** a API de baixo nível `createHook`/`AsyncHook`/`executionAsyncResource`, marcada
"Experimental. Please migrate away from this API".
**Para que serve:** a página desaconselha o uso e manda para `AsyncLocalStorage` (contexto) e
`process.getActiveResourcesInfo()` (recursos ativos).
**Quando usar:** nunca em código de aplicação. Só para entender por que uma lib de APM pesa.

## Streams e dados

#### api/stream
[doc](https://nodejs.org/docs/latest-v24.x/api/stream.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/stream.md)
**O que é:** `Readable`, `Writable`, `Duplex`, `Transform`, `finished`, `compose`,
`addAbortSignal`, `highWaterMark` e o modelo de contrapressão.
**Para que serve:** a ressalva de `readable.pipe()`: se a origem emite erro, o destino "não é
fechado automaticamente", e cada stream precisa ser fechado à mão para não vazar memória.
**Quando usar:** ao escrever stream próprio (exportação CSV, SSE) e ao revisar código com `.pipe(`.

#### api/stream#streams-promises-api
[doc](https://nodejs.org/docs/latest-v24.x/api/stream.html#streams-promises-api) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/stream.md)
**O que é:** `node:stream/promises`: `pipeline(source, ...transforms, destination, { signal, end })`
e `finished(stream, { signal })`, que devolvem promessa.
**Para que serve:** a forma da casa de ligar streams: propaga erro, destrói todos os elos, aceita
gerador assíncrono como transformação e `AbortSignal` como teto.
**Quando usar:** sempre que dois streams se ligam (arquivo, gzip, resposta HTTP, upload).

```ts
import { pipeline } from 'node:stream/promises'

await pipeline(source, async function* (rows: AsyncIterable<Row>) {
  for await (const row of rows) yield `${row.id};${row.name}\n`
}, destination, { signal })
```

#### api/buffer
[doc](https://nodejs.org/docs/latest-v24.x/api/buffer.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/buffer.md)
**O que é:** `Buffer` (subclasse de `Uint8Array`), codificações (`utf8`, `base64`, `base64url`,
`hex`), `Buffer.byteLength`, `Buffer.compare`.
**Para que serve:** comparar segredo exige dois buffers do mesmo tamanho em bytes
(`api/crypto`, `timingSafeEqual`); `Buffer.byteLength` mede bytes, não caracteres.
**Quando usar:** em assinatura de webhook, token, magic bytes de upload (`backend.md` §5.4).

#### api/zlib
[doc](https://nodejs.org/docs/latest-v24.x/api/zlib.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/zlib.md)
**O que é:** gzip, deflate, brotli e zstd (este experimental), por stream ou por função; opção
`maxOutputLength`; seção "Threadpool usage" sobre o custo no pool da libuv.
**Para que serve:** descompactar entrada de fora sem `maxOutputLength` aceita bomba de
descompressão; cada operação assíncrona ocupa uma thread do pool.
**Quando usar:** ao descompactar upload ou corpo de terceiro. Compressão de resposta HTTP é do
proxy ou do plugin do framework, não da aplicação.

## Sistema e arquivos

#### api/fs#promises-api
[doc](https://nodejs.org/docs/latest-v24.x/api/fs.html#promises-api) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/fs.md)
**O que é:** `node:fs/promises`: `readFile`, `writeFile`, `rm`, `mkdtemp`, `mkdtempDisposable`,
`glob`, `FileHandle`.
**Para que serve:** I/O de arquivo sem bloquear o laço; `glob` dispensa pacote de glob;
`mkdtempDisposable` limpa a pasta temporária com `await using`.
**Quando usar:** em script, comando e teste. Arquivo de usuário não passa pelo disco local: vai
para o storage (`backend.md` §5.4). `*Sync` só no boot.

#### api/path
[doc](https://nodejs.org/docs/latest-v24.x/api/path.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/path.md)
**O que é:** `join`, `resolve`, `relative`, `basename`, `extname`, `matchesGlob`.
**Para que serve:** a própria página avisa que `path.isAbsolute()` "não é seguro para mitigar path
traversal".
**Quando usar:** em script e comando. Caminho montado com entrada de usuário não existe na casa:
a chave do objeto nasce no servidor (`backend.md` §5.4).

#### api/url
[doc](https://nodejs.org/docs/latest-v24.x/api/url.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/url.md)
**O que é:** a API WHATWG `URL` (com `URL.canParse` e `URL.parse`), `URLSearchParams`,
`fileURLToPath`, `pathToFileURL`, e a API legada `url.parse()`.
**Para que serve:** parse de URL sem expressão regular; a API legada fica de fora.
**Quando usar:** ao validar URL vinda do usuário antes da allowlist de esquema e do bloqueio de IP
privado (SSRF, `backend.md` §5.3).

#### api/child_process
[doc](https://nodejs.org/docs/latest-v24.x/api/child_process.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/child_process.md)
**O que é:** `spawn`, `execFile`, `exec`, `fork` e as versões `*Sync`.
**Para que serve:** o perigo, em negrito na página: `exec` (e todo método com `shell: true`)
nunca recebe entrada não sanitizada, porque metacaractere de shell vira execução arbitrária.
`spawn`/`execFile` sem shell passam argumento como array, sem interpretação.
**Quando usar:** só ao chamar binário externo (conversor, `pg_dump`) e no spec de migration
standalone (`backend.md` §7). Forma da casa: `spawn(binary, [args], { shell: false })`, valor de
usuário depois de `--` (`backend.md` §5.3), com `signal` para o teto.

#### api/worker_threads
[doc](https://nodejs.org/docs/latest-v24.x/api/worker_threads.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/worker_threads.md)
**O que é:** `Worker`, `parentPort`, `MessageChannel`, `workerData`, `resourceLimits`.
**Para que serve:** "Workers são úteis para operações JavaScript que usam muita CPU. Não ajudam
muito em trabalho de I/O": o I/O assíncrono do Node já é mais eficiente.
**Quando usar:** só para CPU (gerar PDF grande, hash em lote, processar imagem) que bloquearia o
laço. Trabalho lento de I/O vai para fila (`backend.md` §4.12); código não confiável vai para
`isolated-vm` (`_doc-lib/isolated-vm.md`).

## Segurança e cripto

#### api/crypto
[doc](https://nodejs.org/docs/latest-v24.x/api/crypto.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/crypto.md)
**O que é:** `randomUUID`, `randomBytes`, `timingSafeEqual`, `createHmac`, `hash`, `scrypt`,
`argon2` (24.7), `webcrypto`.
**Para que serve:** `timingSafeEqual` compara em tempo constante, exige os dois lados com o mesmo
tamanho em bytes (lança se diferir) e não torna seguro o código em volta. `randomBytes` gera token
opaco. Hash de senha da casa é Argon2: o driver `argon` no Adonis, `crypto.argon2` (`argon2id`) no
Fastify (`backend.md` §5.6, item 6).
**Quando usar:** assinatura de webhook (`backend.md` §4.11), token de convite ou redefinição
(`backend.md` §4.10), chave de objeto (`randomUUID`, §5.4). Senha: `hash` do Adonis
(`_doc-lib/adonisjs.md#guides/security/hashing`).

```ts
import { createHmac, timingSafeEqual } from 'node:crypto'

const expected = createHmac('sha256', secret).update(rawBody).digest()
const received = Buffer.from(signature, 'hex')
const valid = received.length === expected.length && timingSafeEqual(received, expected)
```

#### api/permissions
[doc](https://nodejs.org/docs/latest-v24.x/api/permissions.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/permissions.md)
**O que é:** o Permission Model (`--permission`, estável): restringe sistema de arquivos, processo
filho, worker, WASI, addon e loader do OpenSSL, liberados por `--allow-fs-read`,
`--allow-fs-write`, `--allow-child-process`, `--allow-worker`; modo `--permission-audit`.
**Para que serve:** é "cinto de segurança" para código confiável: a página diz que não protege
contra código malicioso, que contorna o modelo.
**Quando usar:** não coberto pela régua. Candidato para script de CI e comando que lê só uma pasta;
não substitui `isolated-vm` para código de usuário.

## Rede

#### api/http
[doc](https://nodejs.org/docs/latest-v24.x/api/http.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/http.md)
**O que é:** servidor e cliente HTTP/1.1: `server.close`, `closeIdleConnections`,
`closeAllConnections`, `Symbol.asyncDispose`, e os tetos `headersTimeout` (mínimo entre
`requestTimeout` e 60 s), `requestTimeout` (300 s), `keepAliveTimeout` (5 s),
`keepAliveTimeoutBuffer` (24.6, 1 s), `maxRequestsPerSocket`.
**Para que serve:** `server.close()` para de aceitar conexão e fecha as ociosas;
`closeAllConnections()` corta as ativas e, pela página, vem **depois** do `close`. Os dois
primeiros tetos protegem contra DoS "quando o servidor está sem proxy reverso na frente".
**Quando usar:** no desligamento (o framework expõe por cima: `app.close()` do Fastify,
`_doc-lib/fastify.md#Reference/Server`) e ao ajustar `keepAliveTimeout` acima do tempo ocioso do
proxy.

#### api/net
[doc](https://nodejs.org/docs/latest-v24.x/api/net.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/net.md)
**O que é:** TCP: `net.Server`, `net.Socket`, `socket.setTimeout`, `server.maxConnections`,
`net.isIP`, e `net.BlockList` (lista de endereço, faixa e sub-rede).
**Para que serve:** `BlockList` com `check(address)` decide se um IP resolvido cai em faixa
privada, loopback ou metadata.
**Quando usar:** no bloqueio de SSRF de URL vinda do usuário (`backend.md` §5.3), depois do DNS.

#### api/dns
[doc](https://nodejs.org/docs/latest-v24.x/api/dns.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/dns.md)
**O que é:** `dns.lookup` (resolvedor do sistema, roda no pool da libuv) e `dns.resolve*`
(consulta de rede, fora do pool); `node:dns/promises`.
**Para que serve:** a seção "Implementation considerations" mostra que `lookup` ocupa thread do
pool e pode travar fs, crypto e zlib sob carga (`UV_THREADPOOL_SIZE`).
**Quando usar:** ao resolver o host antes do teste de IP privado (SSRF) e ao investigar latência
que some quando o DNS responde rápido.

## Módulos e execução

#### api/packages
[doc](https://nodejs.org/docs/latest-v24.x/api/packages.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/packages.md)
**O que é:** `"type"`, `"exports"` (subpath, condicional, padrão `*`), `"imports"` (subpath
imports, sempre com `#`), autorreferência pelo nome, e package maps (24.20, experimental).
**Para que serve:** `"imports"` é o alias nativo da casa (`#core/*`, `#features/*`,
`architecture.md` §3); desde 24.14 aceita a forma `#/`. `"exports"` define o que `shared/` expõe
a backend e frontend.
**Quando usar:** ao criar alias, ao publicar `@<projeto>/shared` e ao ver `ERR_PACKAGE_PATH_NOT_EXPORTED`.

```json
{
  "type": "module",
  "imports": { "#core/*": "./app/core/*.js", "#features/*": "./app/features/*.js" }
}
```

#### api/esm
[doc](https://nodejs.org/docs/latest-v24.x/api/esm.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/esm.md)
**O que é:** ESM no Node: extensão obrigatória no especificador relativo, import attributes
(`with { type: 'json' }`), `import.meta.dirname`, `filename` (estáveis desde 24.0), `url`,
`main`, `resolve`, interoperação com CommonJS.
**Para que serve:** `import.meta.dirname` substitui `fileURLToPath(new URL('.', import.meta.url))`.
**Quando usar:** em script e comando que leem arquivo ao lado; ao entender por que `shared/`
importa com extensão (`tooling.md` §3).

#### api/modules
[doc](https://nodejs.org/docs/latest-v24.x/api/modules.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/modules.md)
**O que é:** CommonJS e `require(esm)`, estável desde 24.15 para módulo síncrono (sem
`await` no topo).
**Para que serve:** explica por que um pacote só ESM agora carrega em ferramenta CJS, e o erro
quando o módulo tem `await` no topo.
**Quando usar:** só ao diagnosticar ferramenta CJS. Código da casa é ESM.

#### api/typescript
[doc](https://nodejs.org/docs/latest-v24.x/api/typescript.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/typescript.md)
**O que é:** type stripping, estável desde 24.12 e ligado por padrão: o Node troca a anotação por
espaço e executa. Recusa sintaxe que precisa de transformação (enum, namespace com código,
parameter property, import alias), não transforma decorator, não lê `tsconfig.json` e recusa `.ts`
dentro de `node_modules`.
**Para que serve:** mostra por que o backend da casa não roda `.ts` direto no Node: injeção por
construtor usa parameter property, e o perfil Fastify usa decorator (`tooling.md` §3). Exige
`import type` para tipo, o que `verbatimModuleSyntax` já cobra.
**Quando usar:** em script solto de `scripts/` sem parameter property nem decorator; em app, o
runtime de TS é o do framework ou o build.

#### api/cli
[doc](https://nodejs.org/docs/latest-v24.x/api/cli.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/cli.md)
**O que é:** as flags: `--env-file` (estável desde 24.10; valor do ambiente vence o do arquivo;
vários arquivos, o último vence), `--env-file-if-exists`, `--watch` (estável), `--watch-path`,
`--unhandled-rejections` (padrão `throw`), `--permission`, `--enable-source-maps`,
`--disable-warning`, `--max-old-space-size`.
**Para que serve:** saber o que já vem do runtime antes de instalar `dotenv` ou `nodemon`.
**Quando usar:** em script de desenvolvimento e de CI. Em app, a leitura de `.env` é do leitor de
ENV (`backend.md` §6, `backend-fastify.md` §7), e `--env-file` só põe texto em `process.env`, sem
schema. `--inspect` nunca em produção (`tooling.md` §8.2).

#### api/util
[doc](https://nodejs.org/docs/latest-v24.x/api/util.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/util.md)
**O que é:** `parseArgs` (argumento de CLI), `styleText` (cor de terminal, estável, respeita
`NO_COLOR`/`FORCE_COLOR`), `promisify`, `inspect`, `aborted`, `types`, `deprecate`.
**Para que serve:** `parseArgs` e `styleText` dispensam pacote em script; `promisify` conserta a
perda de contexto do `AsyncLocalStorage` em API de callback.
**Quando usar:** em `scripts/` (guard-rail, sync, auditoria). Comando do framework usa as flags do
próprio framework (`_doc-lib/adonisjs.md#guides/ace/flags`).

```ts
import { parseArgs, styleText } from 'node:util'

const { values } = parseArgs({ options: { check: { type: 'boolean', default: false } } })
if (values.check) process.stdout.write(`${styleText('green', 'ok')}\n`)
```

## Observabilidade e teste

#### api/diagnostics_channel
[doc](https://nodejs.org/docs/latest-v24.x/api/diagnostics_channel.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/diagnostics_channel.md)
**O que é:** canal nomeado de publicação (estável), `TracingChannel` (início, fim, erro de uma
operação) e os canais embutidos (`http.client.request.start`, `http.server.request.start`,
`http2.*`, `console.*`, `tracing:module.*`, `net`, `worker_threads`).
**Para que serve:** instrumentar sem monkey patch: biblioteca publica, APM assina.
**Quando usar:** ao ligar observabilidade (OpenTelemetry) ou medir chamada de saída sem tocar no
service. Não coberto pela régua.

#### api/perf_hooks
[doc](https://nodejs.org/docs/latest-v24.x/api/perf_hooks.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/perf_hooks.md)
**O que é:** `performance.now`, `performance.mark`/`measure`, `eventLoopUtilization`,
`monitorEventLoopDelay` (histograma do atraso do laço).
**Para que serve:** medir se o laço está bloqueado em vez de supor.
**Quando usar:** ao investigar latência (`tooling.md` §10.3) e ao decidir se algo vai para
`worker_threads`.

#### api/test
[doc](https://nodejs.org/docs/latest-v24.x/api/test.html) | [markdown](https://raw.githubusercontent.com/nodejs/node/v24.x/doc/api/test.md)
**O que é:** o runner `node:test` (estável): `describe`/`it`, `mock` (função, módulo, timers),
cobertura, reporters, modo watch.
**Para que serve:** só referência. A casa testa com Japa (Adonis) e Vitest (Fastify e frontend),
`architecture.md` §8.
**Quando usar:** nunca em projeto da casa; leia para entender o reporter TAP ou o `mock.timers`
que outras ferramentas imitam.

## Guias (Learn)

#### learn/asynchronous-work/event-loop-timers-and-nexttick
[doc](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick) | [markdown](https://raw.githubusercontent.com/nodejs/learn/main/pages/asynchronous-work/event-loop-timers-and-nexttick.md)
**O que é:** as fases do laço (timers, pending callbacks, poll, check, close),
`setImmediate` contra `setTimeout`, e `process.nextTick` fora das fases.
**Para que serve:** explicar por que `nextTick` recursivo mata o I/O de fome e por que a ordem
entre timer e immediate depende de onde foram agendados.
**Quando usar:** ao depurar ordem de execução e antes de usar `nextTick` (quase nunca é preciso).

#### learn/asynchronous-work/dont-block-the-event-loop
[doc](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop) | [markdown](https://raw.githubusercontent.com/nodejs/learn/main/pages/asynchronous-work/dont-block-the-event-loop.md)
**O que é:** o que roda no laço e no pool da libuv, e o que bloqueia cada um: ReDoS, `JSON.parse`
de corpo grande, API `*Sync`, cálculo pesado; particionar contra delegar (worker).
**Para que serve:** a base de "CPU vai para worker, I/O fica no laço" e do teto de tamanho de corpo.
**Quando usar:** ao escrever regex sobre entrada de usuário, ao aceitar corpo grande e ao escolher
entre fila e `worker_threads`.

#### learn/modules/backpressuring-in-streams
[doc](https://nodejs.org/en/learn/modules/backpressuring-in-streams) | [markdown](https://raw.githubusercontent.com/nodejs/learn/main/pages/modules/backpressuring-in-streams.md)
**O que é:** contrapressão: o que acontece quando o produtor é mais rápido que o consumidor
(memória, GC), o ciclo do `.pipe()` e as regras para stream próprio (respeitar o retorno de
`write()`, esperar `'drain'`).
**Para que serve:** mostra que ignorar o `false` de `write()` é o vazamento de memória que
`pipeline` evita.
**Quando usar:** ao escrever `Readable`/`Writable` próprio e ao exportar volume grande.

#### learn/getting-started/security-best-practices
[doc](https://nodejs.org/en/learn/getting-started/security-best-practices) | [markdown](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/security-best-practices.md)
**O que é:** o modelo de ameaça do Node em lista CWE: DoS do servidor HTTP (Slowloris, socket sem
ouvinte de erro), DNS rebinding, exposição de arquivo, request smuggling, timing attack, módulo de
terceiro malicioso, prototype pollution, caminho de busca não controlado, Permission Model, e
"recurso experimental em produção não é recomendado".
**Para que serve:** a checagem de borda do runtime que a régua aplica em `backend.md` §4.10 e
§5.3.
**Quando usar:** na varredura de segurança (`tooling.md` §10.4) e antes de expor servidor sem
proxy.

#### learn/command-line/how-to-read-environment-variables-from-nodejs
[doc](https://nodejs.org/en/learn/command-line/how-to-read-environment-variables-from-nodejs) | [markdown](https://raw.githubusercontent.com/nodejs/learn/main/pages/command-line/how-to-read-environment-variables-from-nodejs.md)
**O que é:** `process.env`, `--env-file`, vários arquivos (o último vence), precedência do
ambiente sobre o arquivo, `--env-file-if-exists` e `process.loadEnvFile`.
**Para que serve:** o que o runtime faz com `.env` sem biblioteca.
**Quando usar:** em script fora da aplicação. Na aplicação, `process.env` fora do leitor de ENV é
desvio (`backend-fastify.md` §7).

#### learn/getting-started/nodejs-the-difference-between-development-and-production
[doc](https://nodejs.org/en/learn/getting-started/nodejs-the-difference-between-development-and-production) | [markdown](https://raw.githubusercontent.com/nodejs/learn/main/pages/getting-started/nodejs-the-difference-between-development-and-production.md)
**O que é:** "não há diferença entre desenvolvimento e produção no Node"; `NODE_ENV=production`
só muda bibliotecas, e a seção "Why is NODE_ENV considered an antipattern?".
**Para que serve:** sustenta a regra de não decidir comportamento por `NODE_ENV` espalhado.
**Quando usar:** ao revisar `if (process.env.NODE_ENV === ...)`: vira getter do leitor de ENV
(`backend-fastify.md` §7).
