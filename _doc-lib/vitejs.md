# Vite

> Conferido contra `vite@8.3.4` (última publicada no npm).

Servidor de desenvolvimento e ferramenta de build que roda por baixo de todo o frontend.

**O que é:** duas ferramentas no mesmo pacote. Em desenvolvimento, um servidor que entrega os
módulos como ESM nativo para o navegador, sem empacotar nada, o que faz o `pnpm dev` subir em
milissegundos independente do tamanho do projeto. Em produção, um build empacotado e otimizado — a
partir do **Vite 8** com o **Rolldown**, bundler escrito em Rust que substituiu o Rollup. O ponto de
encontro das duas metades é o `vite.config.ts` e sua lista de plugins.

**Para que serve:** num app React moderno, o Vite é onde meia dúzia de ferramentas se encaixam. Um
`vite.config.ts` típico carrega, em ordem, os devtools do TanStack, o compilador de mensagens do
i18n, o Nitro (que produz o servidor de produção), o Tailwind 4, o TanStack Start, o plugin do React
e o Babel do React Compiler. Nenhuma dessas ferramentas fala com a outra diretamente: todas falam
com o Vite. É também quem decide o que vira variável de ambiente no navegador (`VITE_`), o que vira
URL de asset e o que sai do bundle.

**Como usar:** em projeto criado pelo TanStack Start ninguém instala Vite à mão — ele já vem como
dependência — e o que se escreve é a configuração:

```ts
// vite.config.ts — a ordem dos plugins é o contrato do arquivo
import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Vite 8 lê os `paths` do tsconfig sem plugin externo: `@/*` funciona.
  resolve: { tsconfigPaths: true },
  plugins: [tailwindcss(), tanstackStart(), viteReact()],
})
```

```bash
pnpm dev      # vite dev --host --port 3000
pnpm build    # vite build → .output/ (Nitro), não dist/
pnpm preview  # vite preview, serve o build para conferir antes do deploy
```

**Quando adotar a biblioteca:** num projeto com TanStack Start a pergunta não se coloca — o Vite sai
junto, como dependência. A dúvida real é **onde termina o Start e onde começa o Vite**: são camadas,
não alternativas — nenhuma linha da tabela de "onde um dado mora" é do Vite, e é proposital. SSR,
server function, rota de API e deploy são do **Start** (veja
[`tanstack-start.md`](tanstack-start.md)); resolução de módulo, transformação de arquivo, variável
de ambiente, asset e plugin são do **Vite**; e o formato do servidor de produção é do **Nitro**
(veja [`nitro.md`](nitro.md)). Configurar SSR na mão pela doc do Vite, com o Start no projeto, é
reescrever o que ele já faz — e é o erro que a seção "Integração" abaixo existe para evitar.

**Links:** 25. Um terço deles é para quem escreve plugin ou framework, e não para quem escreve tela.

**Skills:** `vite-bundle-optimization`, `perf-web-optimization`. Dispare junto com a leitura da entrada; a entrada é o contrato, a skill executa (`SKILLS-MAP.md`). Versão nova: `deprecation-and-migration`.
Estão marcados como tal.

## Decisões que a doc impõe

O que as páginas oficiais mandam fazer, lido página a página (`DECISIONS.md` #313). Vale antes de
qualquer decisão ou implementação com Vite: projeto segue, e regra de `_standards/` que
contradiga uma destas linhas está errada. Cada linha aponta a entrada e a página de onde saiu.

```doclib
{
  "packages": ["vite"],
  "rules": [
    {"id":"vitejs#1","kind":"json","file":"tsconfig.json","path":"compilerOptions.isolatedModules","equals":true,"required":true,"bad":{"compilerOptions":{"strict":true}},"good":{"compilerOptions":{"strict":true,"isolatedModules":true}},"severity":"warn"},
    {"id":"vitejs#2","covered":"eslint/@typescript-eslint/consistent-type-imports"},
    {"id":"vitejs#5","kind":"pattern-banned","files":"**/vite-env.d.ts","flags":"m","regex":"^import\\s","fix":"tipo por import('x') inline, sem import no topo","bad":"import type { Locale } from './locale'\ninterface ImportMetaEnv {\n  readonly VITE_LOCALE: Locale\n}","good":"interface ImportMetaEnv {\n  readonly VITE_LOCALE: import('./locale').Locale\n}","severity":"warn"},
    {"id":"vitejs#6","kind":"config-pattern","file":"vite.config.{ts,mts,js,mjs}","present":true,"regex":"\\bdefineConfig\\(","fix":"export default defineConfig({ ... })","bad":"export default { plugins: [] }","good":"import { defineConfig } from 'vite'\nexport default defineConfig({ plugins: [] })","severity":"warn"},
    {"id":"vitejs#9","kind":"pattern-banned","files":["vite.config.{js,cjs,ts,cts}","*.config.cjs"],"regex":"\\brequire\\(\\s*['\"]vite['\"]\\s*\\)","fix":"await import('vite')","bad":"const { defineConfig } = require('vite')","good":"const { defineConfig } = await import('vite')","severity":"warn"},
    {"id":"vitejs#10","kind":"config-pattern","file":"package.json","regex":"\"resolutions\"\\s*:\\s*\\{[^{}]*\"vite\"\\s*:","fix":"overrides (pnpm overrides)","bad":"{ \"resolutions\": { \"vite\": \"8.3.8\" } }","good":"{ \"pnpm\": { \"overrides\": { \"vite\": \"8.3.8\" } } }","severity":"warn"},
    {"id":"vitejs#11","kind":"pattern-banned","files":[".env.example",".env.*.example","**/*.{ts,tsx,mts}"],"inStrings":true,"regex":"\\bVITE_[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE_KEY)","fix":"sem o prefixo VITE_: o valor fica no servidor","bad":"VITE_API_URL=\nVITE_STRIPE_SECRET_KEY=","good":"VITE_API_URL=\nSTRIPE_SECRET_KEY=","severity":"warn"},
    {"id":"vitejs#15","kind":"pattern-banned","regex":"\\bimport\\.meta\\.glob(?:<[^<>\\n]*>)?\\(\\s*[A-Za-z_$]","fix":"padrão literal no próprio import.meta.glob","bad":"const modules = import.meta.glob(pattern)","good":"const modules = import.meta.glob('./pages/*.tsx')","severity":"warn"},
    {"id":"vitejs#22","kind":"pattern-banned","regex":"\\bnew URL\\(\\s*(?:[A-Za-z_$][\\w$.]*|`[^`\\n]*\\$\\{[^`\\n]*`)\\s*,\\s*import\\.meta\\.url","fix":"string estática no primeiro argumento","bad":"const url = new URL(path, import.meta.url)","good":"const url = new URL('./worker.js', import.meta.url)","severity":"warn"},
    {"id":"vitejs#28","kind":"dep-banned","deps":["vite-plugin-svgr"],"fix":"SVG como URL ou ?raw","bad":"{\"devDependencies\":{\"vite-plugin-svgr\":\"4.3.0\"}}","good":"{\"devDependencies\":{\"vite\":\"8.3.8\"}}","severity":"warn"},
    {"id":"vitejs#31","kind":"pattern-banned","files":["Dockerfile*","**/Dockerfile*","docker-compose*.{yml,yaml}"],"regex":"\\bvite(?:\\s+|[\"']\\s*,\\s*[\"'])preview\\b","fix":"servidor de produção do build (node .output/server/index.mjs)","bad":"CMD [\"pnpm\", \"vite\", \"preview\", \"--host\"]","good":"CMD [\"node\", \".output/server/index.mjs\"]","severity":"warn"},
    {"id":"vitejs#34","kind":"pattern-banned","files":["vite.config.{ts,mts,js,mjs}","vite.*.{ts,mts}","vitest.config.{ts,mts}"],"regex":"\\brollupOptions\\s*:","fix":"rolldownOptions","bad":"export default defineConfig({ build: { rollupOptions: { external: [] } } })","good":"export default defineConfig({ build: { rolldownOptions: { external: [] } } })","severity":"warn"},
    {"id":"vitejs#35","kind":"pattern-banned","files":["vite.config.{ts,mts,js,mjs}","vite.*.{ts,mts}","vitest.config.{ts,mts}"],"regex":"\\b(?:esbuild|esbuildOptions)\\s*:|\\btransformWithEsbuild\\b|\\bminify\\s*:\\s*['\"]esbuild['\"]","fix":"oxc, transformWithOxc e optimizeDeps.rolldownOptions","bad":"export default defineConfig({ esbuild: { jsx: 'automatic' } })","good":"export default defineConfig({ oxc: { jsx: { runtime: 'automatic' } } })","severity":"warn"},
    {"id":"vitejs#36","kind":"config-pattern","file":"package.json","regex":"\\bvite\\s+optimize\\b","fix":"tire: o pré-bundle roda sozinho","bad":"{ \"scripts\": { \"predev\": \"vite optimize\" } }","good":"{ \"scripts\": { \"dev\": \"vite dev\" } }","severity":"warn"}
  ]
}
```

### TypeScript

- **`isolatedModules: true` no `compilerOptions`.** A página exige a flag para o TS avisar do que não funciona em transpilação isolada, que é como o Vite transpila. [`#features`](https://vite.dev/guide/features) `vitejs#1`
- **Import e export só de tipo usam `import type`/`export type`.** Evita tipo empacotado por engano no bundle. [`#features`](https://vite.dev/guide/features) `vitejs#2`
- **Checagem de tipo fica fora do pipeline do Vite: `tsc --noEmit` no build/CI, e em dev num processo à parte.** O Vite só transpila; a página recomenda separar a análise estática. [`#features`](https://vite.dev/guide/features) `vitejs#3`
- **`compilerOptions.types` lista os tipos globais (`vite/client` incluído).** Recomendado desde o TS 5.9; com a lista, só esses pacotes entram no escopo global. [`#features`](https://vite.dev/guide/features) `vitejs#4`
- **`vite-env.d.ts` não tem `import`.** Import quebra o augmentation de `ImportMetaEnv`. [`#env-and-mode`](https://vite.dev/guide/env-and-mode) `vitejs#5`

### Config

- **Config em ESM (arquivo que o Node detecta como ESM) com `defineConfig`.** É o formato pedido para usar sintaxe de módulo e ter IntelliSense. [`#config`](https://vite.dev/config/) `vitejs#6`
- **Em config condicional, compare `isSsrBuild` e `isPreview` explicitamente com `true`/`false`.** Algumas ferramentas que carregam o config passam `undefined`. [`#config`](https://vite.dev/config/) `vitejs#7`
- **`loadEnv` no config só quando o `.env` precisa mudar o próprio config (porta, plugin, `define`).** Para só expor valor à aplicação nada precisa ser chamado. [`#config`](https://vite.dev/config/) `vitejs#8`
- **Config CommonJS que dá `require` no Vite troca por `import()` dinâmico.** O Vite é ESM e o `require` falha. [`#troubleshooting`](https://vite.dev/guide/troubleshooting) `vitejs#9`
- **Versão do Vite de dependência transitiva se força por `overrides` do gerenciador (pnpm overrides), não por `resolutions`.** É o mecanismo que a página recomenda, suportado por todos os gerenciadores. [`#índice`](https://vite.dev/guide/), [`#troubleshooting`](https://vite.dev/guide/troubleshooting) `vitejs#10`

### Variáveis de ambiente

- **Variável `VITE_*` nunca leva segredo (chave de API, token), e variável que não deve chegar ao cliente não leva o prefixo.** Tudo com o prefixo vai para o bundle do cliente. [`#env-and-mode`](https://vite.dev/guide/env-and-mode) `vitejs#11`
- **Valor de `import.meta.env` é string: converta para o tipo certo antes de usar.** O Vite não converte. [`#env-and-mode`](https://vite.dev/guide/env-and-mode) `vitejs#12`
- **`*.local` entra no `.gitignore`.** São os arquivos de ambiente locais, que não vão para o git. [`#env-and-mode`](https://vite.dev/guide/env-and-mode) `vitejs#13`
- **Código só de dev fica atrás de `import.meta.env.DEV`/`PROD`.** O ramo morto sai no tree-shaking do build de produção. [`#env-and-mode`](https://vite.dev/guide/env-and-mode) `vitejs#14`

### Imports, assets e pré-bundle

- **`import.meta.glob` recebe só literal, com caminho relativo (`./`), absoluto (`/`) ou alias.** O padrão é analisado em build. [`#features`](https://vite.dev/guide/features) `vitejs#15`
- **Import dinâmico com variável começa com `./`, `../` ou `#`, termina com extensão e, na própria pasta, traz um prefixo de nome.** Fora disso não é empacotado. [`#features`](https://vite.dev/guide/features) `vitejs#16`
- **Worker se cria com `new Worker(new URL('./w.js', import.meta.url), { type: 'module' })`.** É a forma recomendada, mais próxima do padrão. [`#features`](https://vite.dev/guide/features) `vitejs#17`
- **CSS como string usa `?inline`.** O import padrão de CSS não devolve o conteúdo. [`#features`](https://vite.dev/guide/features) `vitejs#18`
- **CSS Modules com Lightning CSS se configura em `css.lightningcss.cssModules`, não em `css.modules`.** `css.modules` é do PostCSS. [`#features`](https://vite.dev/guide/features) `vitejs#19`
- **Pré-processador de CSS usado é instalado como dependência.** O Vite não traz o compilador. [`#features`](https://vite.dev/guide/features), [`#api-javascript`](https://vite.dev/guide/api-javascript) `vitejs#20`
- **Asset de `public/` se referencia por caminho absoluto da raiz (`/icon.png`).** A pasta é servida na raiz, sem hash. [`#assets`](https://vite.dev/guide/assets) `vitejs#21`
- **`new URL(..., import.meta.url)` recebe string estática.** Senão o código fica como está e pode falhar em runtime. [`#assets`](https://vite.dev/guide/assets) `vitejs#22`
- **Dependência grande ou CommonJS entra em `optimizeDeps.include`; pequena e já ESM pode ir para `exclude`.** É o critério que a página dá para o pré-bundle. [`#dep-pre-bundling`](https://vite.dev/guide/dep-pre-bundling) `vitejs#23`
- **Evite módulo do Node no código do navegador.** O Vite o externaliza e o bundle cresce com polyfill. [`#troubleshooting`](https://vite.dev/guide/troubleshooting) `vitejs#24`
- **Import respeita a caixa exata do nome do arquivo.** Caixa errada passa em sistema case-insensitive e quebra no Linux. [`#troubleshooting`](https://vite.dev/guide/troubleshooting) `vitejs#25`

### Desempenho

- **Evite barrel file: importe a API direto do arquivo dela.** Barrel carrega arquivos além do necessário e deixa a página inicial mais lenta. [`#performance`](https://vite.dev/guide/performance) `vitejs#26`
- **Dependência grande usada só em caso específico entra por import dinâmico.** Reduz o tempo de partida. [`#performance`](https://vite.dev/guide/performance) `vitejs#27`
- **SVG se importa como string ou URL, não como componente de UI; CSS puro antes de Sass/Less.** Menos transformação para o dev server. [`#performance`](https://vite.dev/guide/performance) `vitejs#28`
- **`server.warmup` só para arquivo usado com frequência.** Aquecer demais sobrecarrega o dev server na partida. [`#performance`](https://vite.dev/guide/performance) `vitejs#29`
- **Lista de `resolve.extensions` reduzida continua cobrindo o `node_modules`.** A página manda conferir antes de cortar. [`#performance`](https://vite.dev/guide/performance) `vitejs#30`

### Build, deploy e SSR

- **`vite preview` não é servidor de produção.** Serve só para conferir o build localmente. [`#cli`](https://vite.dev/guide/cli), [`#static-deploy`](https://vite.dev/guide/static-deploy) `vitejs#31`
- **O HTML de entrada sai com `Cache-Control: no-cache`.** Depois de um deploy, HTML em cache aponta para chunk antigo já apagado e o import falha. [`#build`](https://vite.dev/guide/build) `vitejs#32`
- **Aplicação com SSR usa um framework ou plugin de SSR de alto nível, não o setup manual.** A página manda olhar essas ferramentas primeiro quando o objetivo é aplicação. [`#ssr`](https://vite.dev/guide/ssr) `vitejs#33`
- **`build.rollupOptions` e `worker.rollupOptions` viraram `rolldownOptions`; `manualChunks` em forma de função está depreciado.** O Vite 8 usa Rolldown. [`#migration`](https://vite.dev/guide/migration) `vitejs#34`
- **Opções e funções de esbuild (`esbuild`, `optimizeDeps.esbuildOptions`, `transformWithEsbuild`, `build.minify: 'esbuild'`) estão depreciadas: use Oxc (`oxc`, `transformWithOxc`) e `optimizeDeps.rolldownOptions`.** Serão removidas. [`#migration`](https://vite.dev/guide/migration), [`#api-javascript`](https://vite.dev/guide/api-javascript) `vitejs#35`
- **`vite optimize` está depreciado.** O pré-bundle roda sozinho. [`#cli`](https://vite.dev/guide/cli) `vitejs#36`
- **Environment API não é para adoção em aplicação ainda; o ambiente `client` se configura pelas opções de topo.** A página não recomenda a troca e mantém o cliente no topo para não mudar ao somar ambientes. [`#api-environment`](https://vite.dev/guide/api-environment) `vitejs#37`

### HMR e plugin próprio

- **Todo uso de `import.meta.hot` fica dentro de `if (import.meta.hot)`.** Assim o código sai no tree-shaking de produção. [`#api-hmr`](https://vite.dev/guide/api-hmr) `vitejs#38`
- **`import.meta.hot.accept` é chamado mesmo quando se vai chamar `invalidate` logo depois, e `accept` recebe id, não URL.** Sem o `accept` o cliente para de ouvir o módulo; URL deixou de ser aceita. [`#api-hmr`](https://vite.dev/guide/api-hmr), [`#migration`](https://vite.dev/guide/migration) `vitejs#39`
- **Plugin próprio tem `name`, prefixo `vite-plugin-` (ou `rolldown-plugin-` se for compatível com Rolldown) e evento customizado com prefixo.** Evita colisão com outros plugins. [`#api-plugin`](https://vite.dev/guide/api-plugin) `vitejs#40`
- **Hooks `config`, `configResolved` e `buildStart` não fazem trabalho longo.** Atrasam a partida do servidor. [`#performance`](https://vite.dev/guide/performance) `vitejs#41`
- **Config em forma de função é chamado antes de passar para `mergeConfig`.** `mergeConfig` recebe objeto. [`#api-javascript`](https://vite.dev/guide/api-javascript) `vitejs#42`

---

## Fundamentos

#### índice
[doc](https://vite.dev/guide/)

**O que é:** a porta de entrada do guia: o que o Vite faz, requisitos de Node, `pnpm create vite`,
os templates oficiais e a estrutura mínima de um projeto.
**Para que serve:** ter o mapa antes de cair numa página específica, e conferir a versão de Node que
a versão instalada exige.
**Quando usar:** na primeira semana, e quando um erro de instalação parecer ambiental. Quem parte do
TanStack Start não cria o projeto por aqui, mas a lista de requisitos vale para os dois caminhos.

```bash
# O caminho de quem começa pelo TanStack Start (o scaffold já traz o Vite):
npx @tanstack/cli@latest create

# O caminho de quem começa pelo Vite puro:
pnpm create vite

# O que interessa desta página: as versões que o Vite 8 exige.
node --version   # >= 20.19 ou >= 22.12
pnpm vite --version
```

#### philosophy
[doc](https://vite.dev/guide/philosophy)

**O que é:** os princípios de projeto declarados do Vite: ser opinativo no que é comum, extensível
no resto, priorizar a experiência de desenvolvimento e manter uma API estável para quem constrói
framework em cima.
**Para que serve:** entender por que certas coisas **não** são configuráveis, e por que o time do
Vite empurra soluções para plugins em vez de para o núcleo.
**Quando usar:** quando bater a vontade de abrir uma issue pedindo uma opção nova, ou quando for
preciso decidir se um comportamento estranho é bug ou escolha. É leitura de contexto, não de
tarefa — leia uma vez e siga.

```ts
// A filosofia aparece na prática: o núcleo não sabe o que é Tailwind, React
// ou i18n. Tudo isso é plugin, e é por isso que o array abaixo existe.
export default defineConfig({
  plugins: [tailwindcss(), tanstackStart(), viteReact()],
})
```

#### why
[doc](https://vite.dev/guide/why)

**O que é:** a justificativa técnica do Vite: por que o bundle em desenvolvimento ficou lento, como
o ESM nativo no navegador resolve isso, e por que ainda existe um bundler para produção.
**Para que serve:** entender a assimetria que causa a maior parte da confusão — **dev e build são
dois caminhos de código diferentes** —, e por isso um bug pode existir só em um dos dois.
**Quando usar:** **na primeira vez que algo funcionar em `pnpm dev` e quebrar em `pnpm build`**.
Esta página explica por que isso é possível, e é o que impede de perder uma tarde procurando o bug
no lugar errado.

```bash
# O sintoma clássico: passa aqui...
pnpm dev

# ...e quebra aqui, porque o caminho é outro.
pnpm build && pnpm preview
```

```ts
// vite.config.ts — a mesma assimetria, resolvida: em dev cada módulo é
// servido sob demanda; em build o Rolldown agrupa tudo em chunks, e o
// efeito de topo de um módulo passa a rodar na ordem real do bundle.
export default defineConfig({
  plugins: [
    nitro({
      rolldownConfig: { output: { strictExecutionOrder: true } },
    }),
  ],
})
```

```ts
// errado: import estático de um módulo com efeito de topo (toca `window`
// ao importar, não ao usar). Em dev funciona, porque só a rota que usa
// `DiagramEditor` carrega esse módulo; no build ele pode cair no mesmo
// chunk de algo usado em toda tela, e o efeito passa a rodar sempre.
import 'bpmn-js'

// certo: import dinâmico isola o efeito de topo dentro do ponto que
// de fato precisa dele, nos dois caminhos de código.
async function loadDiagramEditor() {
  const { default: BpmnViewer } = await import('bpmn-js')
  return BpmnViewer
}
```

#### features
[doc](https://vite.dev/guide/features)

**O que é:** o catálogo do que o Vite faz sem configuração nenhuma: TypeScript, JSX, CSS Modules,
PostCSS, JSON, WebAssembly, Web Workers, `import.meta.glob`, e os sufixos de importação `?raw`,
`?url`, `?inline`.
**Para que serve:** descobrir que o recurso que você ia instalar já vem embutido. É a página com a
maior taxa de "não precisava de plugin".
**Quando usar:** **antes de adicionar qualquer dependência de build**. E especificamente quando
precisar importar muitos arquivos de uma pasta: `import.meta.glob` resolve com uma linha o que
normalmente vira um `index.ts` escrito à mão que alguém sempre esquece de atualizar.

```ts
// Importa todos os arquivos de uma pasta sem manter um index.ts à mão.
// `eager: true` importa de fato; sem ele, o valor é uma função que carrega sob demanda.
const modules = import.meta.glob('./locales/*.json', { eager: true })

// Os sufixos: o mesmo arquivo, três resultados diferentes.
import conteudo from './termos.md?raw' // string com o conteúdo
import urlDoIcone from './logo.svg?url' // caminho final, com hash
import estiloInline from './print.css?inline' // CSS como string, sem injetar na página
```

```tsx
// src/components/common/brand-logo.tsx — `?url` numa tela real do stack.
import logoUrl from '@/assets/logo.svg?url'

type BrandLogoProps = {
  className?: string
}

export function BrandLogo({ className }: BrandLogoProps) {
  return <img src={logoUrl} alt="Maiyu" className={className} />
}
```

```ts
// errado: import default/nomeado de CSS — removido desde o Vite 5, vem undefined.
import styles from './card.css'

// certo: `?inline` devolve o CSS como string, sem injetar na página.
import cardCss from './card.css?inline'
```

#### cli
[doc](https://vite.dev/guide/cli)

**O que é:** a referência dos três comandos — `vite` (ou `vite dev`), `vite build` e `vite preview` —
com todas as flags: `--host`, `--port`, `--force`, `--mode`, `--outDir`, `--debug`.
**Para que serve:** saber o que cada script do `package.json` realmente faz, e ter as flags de
emergência à mão.
**Quando usar:** ao mexer nos scripts, e **quando o dev server começar a servir código velho** — a
flag para isso é `--force`, que descarta o cache de pré-bundling. Repare também que **`vite preview`
não é um servidor de produção**: ele serve o build só para conferência local. Num app com SSR quem
roda em produção é o servidor gerado pelo Nitro (`node .output/server/index.mjs`).

```bash
# Uso direto, como a documentação mostra:
vite [root]
vite build [root]
vite preview [root]
```

```bash
# O que costuma estar no package.json de um app real do stack:
vite dev --host --port 3000   # --host expõe na rede local, útil para testar no celular
vite build
vite build --mode staging     # troca qual .env é carregado (veja env-and-mode)

# As duas flags de emergência:
pnpm dev --force               # limpa node_modules/.vite e re-otimiza as dependências
pnpm dev --debug hmr            # mostra só os logs de HMR, não a firehose inteira
```

```bash
# errado: tratar `vite preview` como o servidor de produção.
vite build && vite preview --host 0.0.0.0 --port 80

# certo: preview é só conferência local do build; em produção (com SSR),
# quem serve é o servidor gerado pelo Nitro.
vite build
node .output/server/index.mjs
```

## Configuração

#### config
[doc](https://vite.dev/config/)

**O que é:** a referência completa do `vite.config.ts`: `plugins`, `resolve`, `server`, `build`,
`css`, `optimizeDeps`, `define`, `envPrefix`, `base`, e a forma de função
(`defineConfig(({ command, mode }) => ...)`) para configuração condicional.
**Para que serve:** achar a opção certa antes de contornar o problema com um plugin ou com um script
de shell.
**Quando usar:** sempre que o `vite.config.ts` precisar mudar. Duas opções que quase todo projeto
acaba usando vivem aqui: **`resolve.tsconfigPaths`**, que é nativo no Vite 8 e substitui o antigo
`vite-tsconfig-paths` — é o que faz `@/components/...` resolver —, e a forma de função, para quando
um plugin só deve rodar em `serve` e não em `build`.

```ts
import { defineConfig } from 'vite'

// A forma de função dá acesso a `command` ('serve' | 'build') e `mode`.
export default defineConfig(({ command }) => ({
  // Nativo no Vite 8: lê `paths` do tsconfig.json. Sem isto, `@/*` não resolve.
  resolve: { tsconfigPaths: true },

  plugins: [
    tailwindcss(),
    // Devtools só fazem sentido no dev server; em build são peso morto.
    ...(command === 'serve' ? [devtools()] : []),
  ],
}))
```

```ts
// vite.config.ts — alias real do stack: um módulo Node sem equivalente no
// navegador recebe um stub em vez de o build falhar com "não resolvido".
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      'node:dns/promises': fileURLToPath(
        new URL('./src/lib/stubs/node-dns-promises.ts', import.meta.url),
      ),
    },
  },
})
```

```ts
// errado: comparação implícita — ferramentas que não suportam a flag
// mandam `undefined`, que aqui se comporta igual a `false` sem avisar.
export default defineConfig(({ isPreview }) => ({
  define: { __IS_PREVIEW__: Boolean(isPreview) },
}))

// certo: comparação explícita contra `true`/`false`, como a doc recomenda —
// separa "ferramenta não manda a flag" de "é build de preview".
export default defineConfig(({ isPreview }) => {
  if (isPreview === true) return { define: { __IS_PREVIEW__: true } }
  return { define: { __IS_PREVIEW__: false } }
})
```

#### env-and-mode
[doc](https://vite.dev/guide/env-and-mode)

**O que é:** como o Vite carrega os arquivos `.env`, o que o prefixo `VITE_` significa, as variáveis
embutidas em `import.meta.env` (`MODE`, `DEV`, `PROD`, `SSR`, `BASE_URL`), e a ordem de precedência
entre `.env`, `.env.local` e `.env.[mode]`.
**Para que serve:** decidir o que o navegador pode ver. É a fronteira entre configuração pública e
segredo.
**Quando usar:** **antes de criar qualquer variável de ambiente nova, sem exceção.** A regra é
curta e a consequência de errar é grave: **só o que começa com `VITE_` chega ao cliente, e o que
chega ao cliente é público** — vai no bundle, em texto, para quem abrir o DevTools. Chave de API,
segredo de assinatura e string de conexão nunca levam esse prefixo.

Um módulo de env declarado (padrão do `@t3-oss/env-core`) transforma essa convenção em código, com
`server` e `client` separados pelo `clientPrefix`. Vale o aviso: esse pacote exige schema
**síncrono**, então nem toda biblioteca de validação serve.

```ts
// src/env.ts — a separação vira declaração, e não convenção oral.
export const env = createEnv({
  server: { SERVER_URL: z.string().url().optional() }, // nunca vai para o bundle
  clientPrefix: 'VITE_',
  client: { VITE_APP_TITLE: z.string().min(1).optional() }, // público, e é intencional
  runtimeEnv: import.meta.env,
  emptyStringAsUndefined: true,
})
```

```bash
# .env.local NÃO é versionado (fica no .gitignore) — é o lugar do que é seu.
VITE_APP_TITLE="Meu App (local)"   # público: aparece no bundle
DATABASE_PASSWORD=...              # sem VITE_: some do cliente, e é isso que se quer
```

```ts
// errado: `process.env` não existe no navegador — fica `undefined` no
// bundle do cliente. (Em `vite.config.ts`, que roda em Node, ele existe —
// é por isso que o `apiOrigins()` da CSP lê `process.env.VITE_API_BASE_URL`
// ali, mas essa leitura não serve de modelo para código de tela.)
const apiUrl = process.env.VITE_API_BASE_URL

// certo: no código de app, a variável vem de `import.meta.env`,
// substituída estaticamente em tempo de build.
const apiUrlCorreto = import.meta.env.VITE_API_BASE_URL
```

#### using-plugins
[doc](https://vite.dev/guide/using-plugins)

**O que é:** como adicionar plugins, o que `enforce: 'pre' | 'post'` faz, como `apply: 'build' |
'serve'` limita quando um plugin roda, e — o mais importante — **como a ordem do array é resolvida**.
**Para que serve:** entender por que mudar de posição um item do array pode quebrar o build inteiro.
**Quando usar:** **antes de encostar no array `plugins` do `vite.config.ts`.** A ordem ali não é
estética: o Paraglide precisa gerar `src/paraglide` antes que alguém importe de lá; o
`tanstackStart()` gera a árvore de rotas que o `viteReact()` depois transforma; o Babel do React
Compiler vem por último porque opera sobre o JSX já processado. Plugin novo entra com a pergunta "o
que ele precisa que já exista?", não no fim por comodidade.

```js
// Exatamente como a documentação mostra: instala e registra no array.
// $ npm add -D @vitejs/plugin-legacy
import legacy from '@vitejs/plugin-legacy'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    legacy({ targets: ['defaults', 'not IE 11'] }),
  ],
})
```

```ts
// Uma ordem real de app TanStack Start, com o motivo de cada posição:
plugins: [
  devtools(),         // intercepta cedo, antes de qualquer transformação
  paraglideVitePlugin({ project: './project.inlang', outdir: './src/paraglide' }),
  nitro({ preset: 'node-server' }), // opções diretas: é a forma que o tipo declara
  tailwindcss(),
  tanstackStart({ router: { routeToken: 'layout' } }),
  viteReact(),        // depois do Start: transforma o JSX das rotas geradas
  babel({ presets: [reactCompilerPreset()] }), // por último, sobre o JSX já processado
]
```

```ts
// errado: plugin de compatibilidade do Rollup sem `enforce`, contando só
// com a posição no array — alguns plugins exigem rodar antes dos plugins
// core do Vite, e a posição sozinha não garante isso.
plugins: [tailwindcss(), tanstackStart(), rollupPluginImage()]

// certo: `enforce: 'pre'` garante que esse plugin rode antes dos core,
// independente de onde está escrito no array.
plugins: [{ ...rollupPluginImage(), enforce: 'pre' }, tailwindcss(), tanstackStart()]
```

#### dep-pre-bundling
[doc](https://vite.dev/guide/dep-pre-bundling)

**O que é:** a etapa em que o Vite converte dependências do `node_modules` para ESM e junta cada
pacote num arquivo só, guardando o resultado em `node_modules/.vite`. Explica `optimizeDeps.include`,
`optimizeDeps.exclude` e quando o cache é invalidado.
**Para que serve:** entender por que a primeira execução do `pnpm dev` demora mais que as
seguintes, e por que às vezes o servidor serve uma versão antiga de um pacote.
**Quando usar:** **quando o dev server insistir em código velho depois de instalar, atualizar ou
`pnpm link` de um pacote.** O sintoma é o mesmo do cache do navegador e a causa não é essa. A
resposta é `--force`; a resposta permanente, para um pacote que muda em disco, é `optimizeDeps.exclude`.

```bash
# Sintoma: instalou o pacote, o import continua "não existe" ou vem antigo.
rm -rf node_modules/.vite && pnpm dev
# ou, mais curto:
pnpm dev --force
```

```ts
// Permanente: um pacote local que muda em disco não deve ser pré-empacotado,
// senão o cache congela a versão da primeira execução.
export default defineConfig({
  optimizeDeps: { exclude: ['@acme/pacote-local'] },
})
```

```ts
// errado: um pacote do monorepo, linkado via workspace, só em CJS/UMD —
// o Vite já o trata como código-fonte e não o pré-empacota; sem ESM ele
// chega quebrado ao navegador, e `exclude` não resolve isso.
export default defineConfig({
  optimizeDeps: { exclude: ['@acme/pacote-workspace'] },
})

// certo: a doc recomenda `include` para o linked dep que não é ESM —
// isso força o Vite a converter e empacotar esse pacote como qualquer
// dependência de `node_modules`.
export default defineConfig({
  optimizeDeps: { include: ['@acme/pacote-workspace'] },
})
```

## Assets, build e deploy

#### assets
[doc](https://vite.dev/guide/assets)

**O que é:** como o Vite trata arquivos que não são código: importar uma imagem devolve a URL final,
arquivos pequenos viram data URL, a pasta `public/` é copiada sem processamento, e
`new URL('./x.png', import.meta.url)` resolve caminho dinâmico.
**Para que serve:** escolher entre importar o asset e deixá-lo em `public/`. A diferença é
concreta: o importado ganha hash no nome e cache eterno; o de `public/` mantém o nome e pode ser
referenciado por caminho fixo.
**Quando usar:** ao acrescentar imagem, fonte ou ícone. A regra prática:
`public/` guarda o que precisa de nome estável — `favicon.ico`, `robots.txt`,
`manifest.json` e os `logo*.png` que o manifest referencia por caminho. Todo o resto se importa,
para ganhar hash e não precisar de invalidação de cache no deploy.

```tsx
// Importado: vira /assets/ilustracao-a1b2c3d4.png, com hash. Cache eterno.
import ilustracao from '@/assets/ilustracao.png'

export function Vazio() {
  return <img src={ilustracao} alt="" />
}

// De public/: o caminho é literal e o nome não muda. É o que o manifest.json
// referencia, e é por isso que os logos moram lá.
;<link rel="icon" href="/favicon.ico" />
```

#### build
[doc](https://vite.dev/guide/build)

**O que é:** as opções de produção: `build.target`, `sourcemap`, `outDir`, `assetsInlineLimit`,
`chunkSizeWarningLimit`, divisão de chunks, e o modo biblioteca.
**Para que serve:** ajustar o que sai do `pnpm build` — tamanho dos pedaços, presença de sourcemap,
navegadores alvo.
**Quando usar:** ao investigar bundle grande ou aviso de chunk no CI. Antes disso, uma correção de
expectativa que economiza busca: **aqui o build não produz `dist/`**. O `nitro()` assume a saída e
gera `.output/`, com o servidor em `.output/server/index.mjs` — que é exatamente o que o
`Dockerfile-production` copia e executa. Documentação que fala em `dist/` está descrevendo um
projeto Vite puro, não este.

```bash
pnpm build
ls .output/server/index.mjs   # o artefato real; `dist/` não existe aqui
```

```ts
// Sourcemap em produção é uma decisão, não um padrão: ajuda a ler stack trace
// real, e ao mesmo tempo publica a estrutura do código-fonte.
export default defineConfig({
  build: { sourcemap: true },
})
```

#### static-deploy
[doc](https://vite.dev/guide/static-deploy)

**O que é:** as receitas de publicação de um build estático — GitHub Pages, Netlify, Vercel,
Cloudflare Pages — mais a configuração de `base` para quando o site não fica na raiz do domínio.
**Para que serve:** publicar uma SPA que é só arquivo servido por CDN.
**Quando usar:** **nunca, se o app faz SSR.** Aí o build não é estático: o Nitro produz um servidor
Node que serve as rotas do TanStack Start, e o deploy é esse servidor (em container ou não). Vale
conhecer para reconhecer o descompasso — quando um tutorial mandar subir a pasta `dist/` num bucket,
é o cenário de SPA pura que ele assume.

```ts
// Exatamente como a doc mostra, para publicar fora da raiz do domínio
// (ex.: https://usuario.github.io/repo/).
export default defineConfig({
  base: '/repo/',
})
```

```bash
# errado: seguir a receita de SPA estática com um app que faz SSR —
# `dist/` nem existe; o build de um app Start gera `.output/`, um servidor.
aws s3 sync dist/ s3://meu-bucket --delete

# certo: reconhecer que SSR não é estático e publicar o servidor gerado.
pnpm build
node .output/server/index.mjs
```

```dockerfile
# Dockerfile de produção — o deploy real: servidor, não bucket.
COPY .output/ ./.output/
CMD ["node", ".output/server/index.mjs"]
```

#### performance
[doc](https://vite.dev/guide/performance)

**O que é:** o guia de diagnóstico de lentidão: como medir com `--debug`, o `server.warmup` para
pré-aquecer arquivos muito importados, o custo dos barrel files, e o efeito de plugins mal
comportados.
**Para que serve:** atacar a causa certa quando o dev server ou o build ficam lentos, em vez de
chutar configuração.
**Quando usar:** quando `pnpm dev` demorar a responder na primeira navegação, ou quando o build
crescer sem explicação. Note o alerta sobre **barrel files** — um `index.ts` que re-exporta uma
pasta inteira faz o Vite carregar tudo para servir um componente só. Importar por caminho direto
(`@/components/ui/button`) evita isso, e é a convenção que o shadcn/ui já assume.

```ts
// Pré-aquece o que quase toda navegação precisa: o Vite transforma esses
// arquivos antes do primeiro pedido, em vez de na hora.
export default defineConfig({
  server: {
    warmup: { clientFiles: ['./src/routes/**/*.tsx', './src/components/ui/*.tsx'] },
  },
})
```

## Integração, migração e problemas

#### ssr
[doc](https://vite.dev/guide/ssr)

**O que é:** a API de baixo nível de renderização no servidor: `ssrLoadModule`, o `middlewareMode`,
a separação entre `entry-client` e `entry-server`, e as externalizações de SSR.
**Para que serve:** construir um framework com SSR sobre o Vite.
**Quando usar:** **para ler, não para aplicar.** Num app Start quem faz SSR é o próprio Start, e é
ele quem consome esta API — veja [`tanstack-start.md`](tanstack-start.md) para o que se escreve de
fato. Montar `entry-server.tsx` à mão nesse cenário é ter dois SSRs competindo. Vale abrir
quando um erro de servidor citar `ssrLoadModule` ou externalização e for preciso entender de onde
aquilo veio.

```ts
// Exatamente como a doc mostra: ramificar lógica entre servidor e cliente.
// É estático em tempo de build, então o lado não usado é removido (tree-shaking).
if (import.meta.env.SSR) {
  // ... lógica só de servidor
}
```

```ts
// O que esta página ensina a fazer à mão...
const { render } = await vite.ssrLoadModule('/src/entry-server.tsx')

// ...e o que o repositório escreve, com o Start cuidando do resto.
import { createServerFn } from '@tanstack/react-start'
const listar = createServerFn({ method: 'GET' }).handler(async () => { /* ... */ })
```

```ts
// errado: montar `entry-server.tsx` e chamar `ssrLoadModule` à mão num
// app TanStack Start — o Start já roda seu próprio SSR; isso são dois
// pipelines de renderização competindo pelo mesmo request.
const { render } = await vite.ssrLoadModule('/src/entry-server.tsx')
const html = await render(request.url)

// certo: deixar o Start resolver SSR, e só escrever a função de servidor
// que a tela precisa — sem montar servidor de renderização nenhum.
const listarUsuarios = createServerFn({ method: 'GET' }).handler(async () => {
  return []
})
```

#### backend-integration
[doc](https://vite.dev/guide/backend-integration)

**O que é:** como usar o Vite como pipeline de assets de um backend que renderiza HTML — Rails,
Laravel, Django —, via `build.manifest` e o `manifest.json` que mapeia entrada para arquivo final.
**Para que serve:** deixar o backend montar as tags `<script>` e `<link>` a partir do manifest.
**Quando usar:** não se aplica quando o backend serve **API JSON** em vez de HTML com assets (veja
[`adonisjs.md`](adonisjs.md)), que é o arranjo de frontend e backend em dois deploys separados
conversando por HTTP. A página fica no índice para fechar a lista e para descartar rápido a ideia
quando ela aparecer numa discussão.

```ts
// O modo que esta página descreve — e que um frontend separado não usa.
export default defineConfig({
  build: { manifest: true, rollupOptions: { input: '/src/main.tsx' } },
})
```

#### migration
[doc](https://vite.dev/guide/migration)

**O que é:** o guia de atualização entre versões maiores, com as mudanças de comportamento, as
opções removidas e o passo a passo de cada salto.
**Para que serve:** subir de versão sem descobrir as quebras uma a uma, em produção.
**Quando usar:** ao atualizar o Vite, e — mais frequente — **ao copiar solução da internet que não
funciona**. No **Vite 8, que usa Rolldown no lugar do Rollup**, resposta de StackOverflow que manda
mexer em `rollupOptions` de um jeito muito específico, ou instalar plugin de Rollup, pode estar
descrevendo um mundo que não existe mais. Confirme a versão antes de aplicar.

```jsonc
// Exatamente como a doc mostra, para quem vinha do preview `rolldown-vite`:
{
  "devDependencies": {
    "vite": "^8.0.0"
  }
}
```

```bash
# Antes de aplicar qualquer receita achada na internet:
pnpm vite --version   # 8.x — Rolldown, não Rollup
```

```bash
# errado: instalar um plugin que é especificamente de Rollup (não de Vite)
# pensando que "é tudo a mesma coisa por baixo" — no Vite 8 o bundler é o
# Rolldown, e um plugin escrito contra a API interna do Rollup pode não existir.
pnpm add -D rollup-plugin-visualizer

# certo: procurar primeiro na lista de plugins oficiais/compatíveis com
# Rolldown, e confirmar a versão do Vite antes de aplicar a receita.
pnpm vite --version
# https://vite.dev/plugins/
```

#### troubleshooting
[doc](https://vite.dev/guide/troubleshooting)

**O que é:** o catálogo dos erros mais comuns com a causa de cada um: `Failed to resolve import`,
CORS no dev server, limite de watchers do sistema de arquivos, `Outdated Optimize Dep`, problemas de
symlink e de monorepo.
**Para que serve:** identificar uma mensagem de erro sem investigar do zero.
**Quando usar:** **como primeira parada em qualquer erro do Vite**, antes de pesquisar a mensagem
solta. Boa parte do que parece bug de código é uma dessas entradas — em especial `Outdated Optimize
Dep`, que é cache de pré-bundling e não código quebrado (veja `dep-pre-bundling`), e o limite de
watchers no Linux, que aparece como "too many open files" sem falar em watcher nenhum.

```bash
# Linux, projeto grande: o watcher estoura o limite e o erro não diz isso.
cat /proc/sys/fs/inotify/max_user_watches
sudo sysctl fs.inotify.max_user_watches=524288
```

```bash
# Erro real: linkou um pacote local e o import "não existe" ou vem antigo.
pnpm link ../pacote-local
pnpm dev             # ainda serve a versão de antes do link

# A doc chama isso de "Outdated pre-bundled deps" — a resposta é forçar a
# reotimização, não investigar o código do pacote (veja dep-pre-bundling).
pnpm dev --force
```

```bash
# errado: tratar "Failed to fetch dynamically imported module" como bug de
# código e sair debugando o componente. A causa mais comum é version skew:
# o HTML em cache do navegador referencia um chunk que o deploy novo apagou.

# certo: antes de debugar o componente, confirme se houve deploy recente —
# a doc chama isso de "version skew", e a correção fica no reload do cliente,
# não no componente.
curl -I https://app.exemplo.com/assets/chunk-abc123.js   # 404 = chunk antigo
```

## APIs de extensão

#### api-plugin
[doc](https://vite.dev/guide/api-plugin)

**O que é:** o contrato para escrever um plugin: os hooks universais (`resolveId`, `load`,
`transform`), os hooks específicos do Vite (`config`, `configResolved`, `configureServer`,
`transformIndexHtml`, `handleHotUpdate`), e a ordenação com `enforce` e `apply`.
**Para que serve:** interceptar o pipeline de módulos — gerar arquivo virtual, transformar um tipo
de arquivo, injetar algo no HTML.
**Quando usar:** raramente, e sempre depois de procurar plugin pronto. Existe um caso legítimo aqui:
um plugin curto e local, escrito no próprio `vite.config.ts`, para gerar um módulo virtual a partir
de dados do próprio projeto — evita um script de `prebuild` e um arquivo gerado versionado. Lendo esta
página, comece pelos três hooks universais: eles são 90% do que qualquer plugin usa.

```ts
// Plugin local: expõe a versão do build como módulo importável, sem arquivo em disco.
function versaoDoBuild(versao: string): Plugin {
  const id = 'virtual:versao'
  return {
    name: 'versao-do-build',
    resolveId: (source) => (source === id ? '\0' + id : null),
    load: (resolved) =>
      resolved === '\0' + id ? `export const versao = ${JSON.stringify(versao)}` : null,
  }
}
```

#### api-hmr
[doc](https://vite.dev/guide/api-hmr)

**O que é:** a API `import.meta.hot`: `accept`, `dispose`, `invalidate`, `prune`, `data`, e os
eventos customizados entre servidor e cliente.
**Para que serve:** controlar o que acontece quando um módulo é substituído a quente, preservando
ou descartando estado.
**Quando usar:** quase nunca em código de tela — `@vitejs/plugin-react` já cuida do HMR dos
componentes. A exceção é **estado que vive fora do React e não deveria ser recriado a cada
salvamento**: uma instância de `Store` do TanStack (veja [`tanstack-store.md`](tanstack-store.md))
ou um cliente criado no topo do módulo. Se salvar o arquivo zera algo que não deveria zerar, é esta
página.

```ts
import { Store } from '@tanstack/store'

// `import.meta.hot.data` sobrevive à troca do módulo; o estado do wizard não
// volta à estaca zero a cada Ctrl+S.
export const wizardStore =
  import.meta.hot?.data.wizardStore ?? new Store({ etapa: 1 })

if (import.meta.hot) {
  import.meta.hot.data.wizardStore = wizardStore
  import.meta.hot.accept()
}
```

#### api-javascript
[doc](https://vite.dev/guide/api-javascript)

**O que é:** o Vite usado como biblioteca em vez de CLI: `createServer`, `build`, `preview`,
`resolveConfig`, `mergeConfig`, e o objeto `ViteDevServer`.
**Para que serve:** subir ou construir programaticamente, de dentro de outro processo Node.
**Quando usar:** para ler quando um erro vier de dentro de uma dessas chamadas, não para escrever.
Quem chama essa API num app Start é o próprio Start, e o Nitro. Um segundo caso, mais provável, é
configuração de teste: o `vitest` resolve o `vite.config.ts` por este caminho, e é por isso que uma
opção de build errada consegue quebrar `pnpm test`.

```ts
// Onde isto aparece de verdade: dentro de uma ferramenta, não numa tela.
import { createServer } from 'vite'

const server = await createServer({ configFile: './vite.config.ts' })
await server.listen()
```

## Environment API

Cinco páginas sobre a API que permite ao Vite tratar cliente, servidor SSR e outros runtimes como
ambientes separados, cada um com módulos e transformações próprios. **É API para quem constrói
framework.** Num app Start com Nitro, são eles que a consomem; nada disso se escreve em código de
aplicação. Estão listadas para completar a documentação e para dar contexto quando um
erro de build citar "environment".

#### api-environment
[doc](https://vite.dev/guide/api-environment)

**O que é:** a introdução ao conceito: por que um único grafo de módulos não dava conta de cliente e
servidor ao mesmo tempo, e o que muda com ambientes nomeados (`client`, `ssr` e customizados).
**Para que serve:** entender o vocabulário — "environment", "module graph", "runner" — que aparece
em mensagens de erro e em changelog do Vite.
**Quando usar:** quando um erro de build ou de SSR mencionar `environment` e a palavra não fizer
sentido. É a página que traduz o termo; as outras quatro só interessam a quem implementa.

```ts
// O vocabulário, em uma linha: dois ambientes, dois grafos de módulos.
export default defineConfig({
  environments: {
    client: {},
    ssr: {},
  },
})
```

#### api-environment-instances
[doc](https://vite.dev/guide/api-environment-instances)

**O que é:** como acessar e usar as instâncias de ambiente em tempo de execução —
`server.environments.client`, `.ssr`, o `transformRequest` de cada uma e os respectivos grafos.
**Para que serve:** operar sobre um ambiente específico dentro de código de ferramenta.
**Quando usar:** só ao escrever um framework ou uma integração de baixo nível. Pule.

```ts
// Código de ferramenta, não de aplicação.
const ambiente = server.environments.ssr
await ambiente.transformRequest('/src/entry-server.tsx')
```

#### api-environment-plugins
[doc](https://vite.dev/guide/api-environment-plugins)

**O que é:** como um plugin passa a ter comportamento por ambiente, com a opção `applyToEnvironment`
e os hooks que recebem o ambiente atual.
**Para que serve:** escrever um plugin que faz uma coisa no cliente e outra no SSR — ou que
simplesmente não roda em um dos dois.
**Quando usar:** ao escrever plugin que precisa dessa distinção. Para código de aplicação, pule.

```ts
// Um plugin que só deve agir no bundle do cliente.
const plugin: Plugin = {
  name: 'so-no-cliente',
  applyToEnvironment: (env) => env.name === 'client',
  transform(codigo) { /* ... */ },
}
```

#### api-environment-frameworks
[doc](https://vite.dev/guide/api-environment-frameworks)

**O que é:** o guia para autores de framework: como montar SSR sobre ambientes, coordenar cliente e
servidor, e migrar de uma configuração de SSR antiga.
**Para que serve:** construir algo como o TanStack Start.
**Quando usar:** nunca em código de aplicação. Está aqui porque é literalmente a página que descreve
o que o TanStack Start faz por baixo — útil se algum dia for preciso depurar a integração entre o
Start e o Vite.

```ts
// O que o `tanstackStart()` do vite.config.ts implementa por baixo.
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
```

#### api-environment-runtimes
[doc](https://vite.dev/guide/api-environment-runtimes)

**O que é:** como executar módulos em runtimes que não são o Node — Workers, Deno, edge — usando
`ModuleRunner` e transportes customizados.
**Para que serve:** rodar o mesmo código em ambientes de execução diferentes.
**Quando usar:** praticamente nunca em código de aplicação. Com o `nitro()` fixado num preset como
`node-server`, é o Nitro — não o Vite — que abstrai destino de deploy. Se a discussão for mover o
frontend para edge, a decisão acontece na configuração do Nitro, e esta página explica o que existe
por baixo dela.

```ts
// A escolha de runtime, aqui, é uma linha do Nitro — não desta API.
nitro({ preset: 'node-server' })
```

