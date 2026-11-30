# Padrão de tooling

Ferramental comum a todo projeto TypeScript: gerenciador de pacote, versão de
runtime, flags do compilador, ESLint, Prettier, hooks de commit, portões antes do PR,
entrega (Docker e deploy), `.github` e a definição de pronto, revisão e
depuração. Vale para backend, frontend e `shared/`, Fastify ou Adonis.

---

## 0. Política de versão: sempre a mais nova publicada *(opinião da casa)*

**Regra**: toda dependência — lib de produção, dev tool, o próprio `pnpm`, o
Node e o TypeScript — fica na **última versão publicada** no momento em que
o projeto é tocado, não numa versão "estável conhecida" congelada. Onde dois
projetos da casa divergem de major (gerenciador de pacote, TypeScript, runner de
teste, linter), o padrão é a **mais nova das duas**, e o projeto atrasado migra —
a divergência não é uma escolha registrada, é débito.

**Por quê**: pin em "versão que funciona" é o que acumula quatro minors de
atraso num documento que fala de segurança — exatamente o defeito que uma
tabela de versões redigida à mão produz.
Correção de CVE, de regressão de performance e de type noise do TypeScript
chega só para quem atualiza; quem fixa versão "porque funciona" paga o custo
de migrar tudo de uma vez, mais tarde, sob pressão.

- **Dependabot/Renovate ligado** em todo repositório, PR automático de
  atualização — não descoberta manual de "está desatualizado".
- **Upgrade é revisado, não aceito automaticamente**: changelog da lib (ou
  `npm diff`/`npm pack` + leitura dos `.d.ts` novos quando o changelog não
  cobre o breaking de tipo) antes de merge, principalmente em major.
- **Breaking de major é corrigido no código**, não revertido com downgrade.
  Pin para baixo só é aceitável como medida temporária, com issue aberta e
  prazo — nunca como solução. Quando quem quebra é **outra dependência que ainda não aceita o
  major novo** (o `babel-plugin-react-compiler` 1.0 pulando componentes no `@babel/core` 8), o
  pin fica um major atrás com **saída nomeada** no lugar do prazo: a versão ou condição que o
  libera, escrita no `ignore` do Dependabot (§9) com comentário e reconferida a cada rodada de
  versões.
- Este documento não fixa número de versão de lib. O número certo é "o que
  `npm view <pkg> version` responde agora".
- **"Última" quer dizer "última com um dia de publicada".** O pnpm só resolve versão publicada há
  pelo menos `minimumReleaseAge` minutos, 1440 por padrão desde o 11: a versão de hoje entra amanhã
  (_doc-lib/pnpm.md#supply-chain-security). A casa mantém o padrão, que é defesa contra pacote
  comprometido e não contradiz a regra; correção de segurança urgente entra por
  `minimumReleaseAgeExclude`, com o motivo ao lado (`# GHSA-…`), nunca zerando a opção; a versão
  excluída existe no lock, e a linha sai quando a versão passa da idade (`release-age-stale:` no `--check`,
  `releaseAgeProblems` em `scripts/sync-to-project.mjs`: acusa a linha sem motivo, a que exclui o pacote inteiro
  e a versão que saiu do lock; _doc-lib/pnpm.md#settings/dependency-resolution).

**Exceções registradas** (`DECISIONS.md` #121). Major que reescreve a API do próprio core da
casa é decisão, não atualização de rotina: o critério é **o código continuar funcionando**.

| Dependência | Regra | Por quê |
|---|---|---|
| TypeScript | fica na **última 6.x** (`typescript@~6`) em todos os apps, inclusive typecheck. Sem TypeScript 7 (`typescript@7`, `typescript-native`, `@typescript/native-preview`), nem como alias só para o typecheck | a API do 7 mudou e a migração quebrou projeto. Volta a ser avaliado quando houver segurança; aí a migração é planejada (mapear o que mudou, aplicar em todo o código de uma vez) e vira decisão nova |
| `mongodb` (driver) e servidor MongoDB | **sempre a última major**, mesmo com mudança de API: mapear o que mudou pelo changelog e pela `_doc-lib/mongodb.md`, ajustar o código e atualizar | é a base de dados do perfil Fastify; ficar para trás no driver custa correção de segurança e recurso novo |
| `@tanstack/react-query` e os pacotes `@tanstack/*-query*` | **versão exata** (patch), subida à mão | a doc considera mudança de tipo não quebradora e a publica em patch, e recomenda travar o pacote num patch específico (_doc-lib/tanstack-query.md#typescript, `DECISIONS.md` #319); cobrado pelo `pattern:check` (`query-exact-version`, `DECISIONS.md` #359) |
| pré-lançamento que a stack exige (hoje `nitro` 3 RC) | **versão exata** da última beta, subida à mão lendo `docs/migration`; vira `^<major>` quando sair a estável | faixa sobre pré-lançamento só casa outro pré-lançamento do mesmo `[major, minor, patch]` (README do `semver`), então `^` não anda para a beta seguinte; e a API muda entre betas (`_doc-lib/nitro.md`) |

Dependabot ignora major do TypeScript (`ignore` com `update-types: ["version-update:semver-major"]`
para `typescript`) e abre PR de major do `mongodb` normalmente (configuração na §9).

---

## 0.1 Bibliotecas fixas da casa *(decisão do dono, `DECISIONS.md` #195)*

Uma biblioteca por papel, em todo projeto e nos dois lados. A segunda do mesmo papel é desvio e
migra, como a terceira lib de schema (`AGENTS.md`, "Regras que não se negociam"; `DECISIONS.md` #241).
A stack inteira é fechada e vale estritamente para todo projeto (`DECISIONS.md` #322); a única
exceção nomeada é o **lowcodejs**, que fica em Fastify com MongoDB (driver `mongodb`) e Postgres.
Dentro do Adonis, o que o framework já traz vence lib de fora.

| Papel | Biblioteca | Fora |
|---|---|---|
| backend | **AdonisJS 7**, a última versão publicada (`@adonisjs/core@^7`); Fastify só no lowcodejs | Express, Nest, Fastify em projeto novo |
| banco e ORM | **Lucid + PostgreSQL** (`@adonisjs/lucid`, `pg`); no lowcodejs, driver `mongodb` + `pg` | Prisma, Drizzle, TypeORM, Mongoose, Sequelize |
| frontend | **TanStack Start** (React 19, Vite, Router, Query) em todo frontend | Next, Remix, React Router puro, SPA sem Start |
| UI base | **Base UI** pelo **shadcn** (`components/ui/`) | `@radix-ui/*` (nem por dependência do registry), MUI, Chakra, Mantine |
| cliente da API | **Tuyau** (`@tuyau/core`), gerado das rotas do backend, como transporte dentro do `request()` (Adonis, `frontend.md` §3.3), na mesma versão nos dois lados; no lowcodejs, `fetch` dentro do `request()` (`DECISIONS.md` #324) | `axios`, `fetch` solto por tela (o `ky` não está aqui: é dependência do Tuyau) |
| i18n | **Paraglide JS** (`@inlang/paraglide-js`) no frontend; **`@adonisjs/i18n`** no backend Adonis (mensagens do VineJS e erros de negócio, `i18n.md` §3) | `react-i18next`, `next-intl`, `i18next`, Paraglide no backend |
| teste do backend | **Japa** (funcional e unitário do Adonis) + **Vitest** (`shared/` e unitário puro); no lowcodejs só Vitest | Jest, Mocha, AVA |
| teste de ponta a ponta | **Playwright** (`@playwright/test`) em todo frontend | Cypress, Puppeteer, Selenium |
| build do backend | o do Adonis (`node ace build`); **tsdown** no backend Fastify (`tsdown.config.ts` do kit + `tsdown.project.ts` do projeto, `DECISIONS.md` #983) | `tsc` solto, webpack, esbuild à mão, tsup (sem manutenção, _doc-lib/tsup.md) |
| fila | **`@adonisjs/queue`** no Adonis, com a versão **fixada** (a doc o marca como experimental), adapter `redis` com `REDIS_URL` ou `database` para SMTP sem Redis. Worker em processo separado (`node ace queue:work`). BullMQ só no lowcodejs | BullMQ, Bee-Queue, Agenda em projeto Adonis; `setInterval` como agendador |
| hash de senha | **Argon2** (`argon2id`): driver `argon` no Adonis, `crypto.argon2` no Fastify (`backend.md` §5.6, item 6) | `bcrypt`, `bcryptjs`, `scrypt` novo, MD5/SHA puro |
| data e hora | **Luxon** (`luxon`, `DateTime`), no backend e no frontend | `date-fns`, `dayjs`, `moment`, `Date` cru em regra de negócio |
| ícones | **Phosphor** (`@phosphor-icons/react`; `"iconLibrary": "phosphor"` no `components.json`, _doc-lib/shadcn.md) | `lucide-react`, `react-icons`, `@tabler/icons-react`, SVG de ícone colado à mão |
| schema | **Zod** (`zod`) em frontend, `shared/` e backend Fastify; **VineJS** (`@vinejs/vine`) só no backend Adonis, onde é nativo (`DECISIONS.md` #241) | `yup`; `@vinejs/vine` fora do backend Adonis |
| texto rico e Markdown | **Tiptap**: editor `@tiptap/react`, leitura pelo renderer estático `@tiptap/static-renderer` (também para Markdown, via `@tiptap/markdown`) | `react-markdown`, `remark-*`, `rehype-*`, `marked`, `markdown-it` |
| kit comum | componente, `lib/`, integração, código comum do backend e checks de `_templates/code/`, pelo sync; não se edita no projeto (`frontend.md` §8, `DECISIONS.md` #343) | cópia local editada, registry do shadcn como fonte do kit |
| realce de código | **Shiki** (`shiki`), só pelo `lib/highlighter.tsx` que o `code-block` do shadcn instala (`frontend.md` §6.6) | `highlight.js`, `lowlight`, `@tiptap/extension-code-block-lowlight`, `prismjs`, `react-syntax-highlighter` |

- **Luxon**: o Lucid já hidrata coluna de data como `DateTime` do Luxon (Adonis); no Fastify e no
  frontend, a mesma lib. Exibição sai de `DateTime` com `setLocale` do idioma da requisição e zona
  explícita (`frontend.md` §3.5); transporte é ISO 8601 (`toISO()` / `DateTime.fromISO`).
- **Dependência transitiva não conta**: o `react-day-picker` do `calendar` do shadcn traz o
  `date-fns` por dentro; o código da casa não o importa.
- **Cobrança**: ESLint `no-restricted-imports` no bloco comum (§4.1), com `paths` para o nome exato
  de cada pacote da coluna "Fora" **e** `patterns` para o subcaminho (`date-fns/*`, `react-icons/*`,
  `yup/*`, `remark-*`): `paths` com `date-fns` não pega `date-fns/locale`. A regra só vê import
  estático e reexport; `import()` dinâmico escapa e fica para a revisão (§10.2)
  (_doc-lib/eslint.md#docs/latest/rules/no-restricted-imports).
- Contrato de cada lib: `_doc-lib/luxon.md` (zona, locale, validade) e `_doc-lib/phosphor.md`
  (`IconContext`, acessibilidade, migração pelo `shadcn migrate icons`).

## 1. pnpm workspace *(opinião da casa; versão do pnpm em `devEngines.packageManager`)*

Um repositório por produto, com **pnpm workspace** na raiz: `pnpm-workspace.yaml` lista
`backend`, `frontend` e `shared`, e há **um** `pnpm-lock.yaml`, na raiz (`architecture.md` §9,
`DECISIONS.md` #110). Backend e frontend dependem de `"@<projeto>/shared": "workspace:*"`.
**Por quê**: validator, mensagem, enum e tipo de resposta são o mesmo código nos dois lados; com
o pacote compartilhado, a correção acontece num arquivo só e some o espelho + script de paridade.

- `shared/` só tem código puro: nada de banco, HTTP ou framework (`architecture.md` §2).
- **`name` de cada `package.json`** é `@<projeto>/backend`, `@<projeto>/frontend` e `@<projeto>/shared`
  (`DECISIONS.md` #355; cobrança `package-name:` no `--check`, `packageNameProblems` em
  `scripts/sync-to-project.mjs`, com o escopo lido do `shared/package.json`).
- **O bloco `scripts` vem do kit nos três pacotes** (`DECISIONS.md` #1142): o do backend Adonis mora no
  esqueleto `_templates/code/backend/package.json`; o do frontend e o do `shared/`, em
  `_templates/code/<app>/kit.scripts.json`, que o sync leva para o app. Script do kit ausente ou diferente é
  `scripts-diverge:` no `--check`; script a mais é do projeto (o `dev` com a porta dele, comando de produto).
  `test:unit` e `typecheck` do frontend não repetem o `i18n:compile`, que o `check` já rodou; o `lint` o
  mantém (#861), para rodar sozinho num clone novo.
- **`shared/` nunca se publica**: nem npm, nem registry privado, nem imagem Docker própria. Ele
  chega aos dois apps pelo `workspace:*` no desenvolvimento e dentro da imagem de cada app na
  entrega (§8.2). Imagem só existe para o que roda: backend e frontend. `"private": true` no
  `package.json` dele impede o `pnpm publish` por engano (`DECISIONS.md` #224).
- **`shared/` sai compilado em `dist/`**. O Node recusa arquivo TypeScript dentro de
  `node_modules` (_doc-lib/nodejs.md#api/typescript), e é lá que o `pnpm deploy` põe o pacote na
  imagem do backend. Então o `package.json` do `shared/` aponta `exports` para `dist/` e lista só
  `dist` em `files`, que é o que o `deploy` copia (_doc-lib/pnpm.md#cli/deploy):

  ```json
  {
    "name": "@<projeto>/shared",
    "private": true,
    "type": "module",
    "sideEffects": false,
    "exports": { ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" } },
    "files": ["dist"],
    "scripts": { "build": "tsc -p tsconfig.build.json", "dev": "tsc -p tsconfig.build.json --watch" }
  }
  ```

  O `pnpm dev` da raiz sobe o `dev` do `shared/` junto com os apps, e o `typecheck` e o build de
  qualquer app rodam com o filtro que inclui as dependências (`--filter "{./backend}..."`), que
  executa na ordem topológica e compila o `shared/` primeiro (_doc-lib/pnpm.md#filtering).
  O frontend não precisa disso em runtime, porque o Vite empacota o `shared/` no bundle, mas
  importa do mesmo `dist/`, para os dois lados lerem o mesmo artefato.
- Cada app continua com o próprio build, Dockerfile e deploy. O Dockerfile constrói a partir da
  raiz do repositório e instala só o app e o `shared/` (`pnpm --filter "{./<app>}..." install`,
  depois `pnpm --filter ./<app> --prod deploy /out`, _doc-lib/pnpm.md#cli/deploy, #docker).
- **Filtro**: um app só é `--filter ./backend`; o app **com** o que ele usa do workspace é
  `--filter "{./backend}..."` (ou o nome, `--filter @<projeto>/backend...`), a forma que a página
  documenta. Os pacotes se chamam `@<projeto>/backend`, `@<projeto>/frontend` e `@<projeto>/shared`
  (`DECISIONS.md` #355). `./backend...` não aparece lá (_doc-lib/pnpm.md#filtering). Nos portões, `--fail-if-no-match`
  impede que um caminho errado passe verde sem rodar nada, e `failIfNoMatch: true` no
  `pnpm-workspace.yaml` liga o mesmo para todo comando.
- Dependência que precisa de script de build é liberada em `allowBuilds` do
  `pnpm-workspace.yaml` da raiz, cada entrada com o motivo.

Versão do pnpm em `devEngines.packageManager` no `package.json` da raiz, a forma atual da doc; o
campo `packageManager` é o legado (_doc-lib/pnpm.md#package_json). A versão resolvida fica gravada
no `pnpm-lock.yaml` e é a mesma em toda máquina, no hook e na imagem; a faixa é a major atual:

```json
{
  "devEngines": {
    "packageManager": { "name": "pnpm", "version": "^12.0.0", "onFail": "download" }
  }
}
```

**Sem Corepack.** As páginas de instalação e de CI do pnpm deixaram de usá-lo (o shim sobe um Node
a cada chamada); o pnpm se instala pelo caminho da página e troca sozinho para a versão do projeto
no primeiro uso (_doc-lib/pnpm.md#installation, #continuous-integration).

---

## 2. Node *(opinião da casa — piso de versão)*

**Node ≥ 24** (LTS corrente) em todo projeto — `engines.node` no
`package.json` e a mesma major na imagem Docker (`node:24-alpine`). Runtime
mais antigo some de CI silenciosamente até alguém notar um `--experimental`
flag faltando; declarar `engines` faz `pnpm install` recusar antes.

---

## 3. TypeScript: flags estritas *(opinião da casa sobre a referência do `tsconfig`)*

Versão: a última **6.x** em todo app e em `shared/` (§0, `DECISIONS.md` #121). O `latest` do npm já
é o 7: instale sempre com `pnpm add -D typescript@~6`, nunca `typescript` sem faixa
(_doc-lib/typescript.md#download). Esta é a lista única de flags da régua; `typescript.md` §10
aponta para cá. Nome, efeito e default de cada flag conferidos em _doc-lib/typescript.md#tsconfig.

**Piso, igual em todo `tsconfig.json`** (backend, frontend, `shared/`):

```json
{
  "compilerOptions": {
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noImplicitReturns": true,
    "noImplicitOverride": true,
    "noUncheckedIndexedAccess": true,
    "noUncheckedSideEffectImports": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "types": []
  }
}
```

**O que muda por perfil** (X14): resolução de módulo, alvo e tipos de ambiente vêm do preset do
framework; o piso acima se soma por cima e nunca é afrouxado.

| Perfil | Base | Resolução | Extra |
|---|---|---|---|
| Backend AdonisJS | `"extends": "@adonisjs/tsconfig/tsconfig.app.json"` | a do preset (`NodeNext`) | alias pelo campo `imports` do `package.json` (`#features/*`) |
| Backend Fastify | sem preset | `"module": "ESNext"`, `"moduleResolution": "bundler"` (o build é `tsdown`) | `experimentalDecorators` + `emitDecoratorMetadata` (DI por decorator, _doc-lib/fastify-decorators.md#Services and dependency injection); `"types": ["node"]` |
| Frontend | `"extends": "nitro/tsconfig"` | `"moduleResolution": "bundler"` | `"verbatimModuleSyntax": false` (a única flag do piso que o frontend desliga: a doc do TanStack Start diz que ligada ela pode vazar bundle de servidor para o cliente, _doc-lib/tanstack-start.md#build-from-scratch, `DECISIONS.md` #319); `"jsx": "react-jsx"`, `"noEmit": true`, `"types": ["vite/client"]`; alias `#/*` no `package.json#imports` **e** repetido em `compilerOptions.paths`: o runner do Playwright só lê `paths` do tsconfig (_doc-lib/playwright.md#docs/test-typescript) |
| `shared/` | sem preset | `"module": "NodeNext"`, `"moduleResolution": "NodeNext"` | import relativo com extensão: o que compila em `NodeNext` também compila em `bundler`, então o pacote serve aos dois consumidores |

- **`noUncheckedIndexedAccess`**: acrescenta `undefined` ao campo **não declarado**: acesso por index
  signature (`Record<string, V>`, `{ [id: string]: V }`), por índice de array (`arr[i]`) e grupo de
  regex. `Record<'a' | 'b', V>` tem as chaves declaradas e continua `V`. **Por quê**: sem a flag,
  `row[0]` ou `users[id]` tipam como `T` mesmo quando o índice não existe, e o `undefined` encontra
  o primeiro `.campo` só em produção.
- **`verbatimModuleSyntax`** (backend e `shared/`; desligada no frontend, tabela acima): import sem `type` fica no JS emitido, import com `type` some; o
  compilador não decide por inferência o que remove. Exige `import type` só de símbolo que é **só
  tipo** (`type`, `interface`); classe é valor, e o import dela fica como está. Quem pede
  `import type` numa classe usada só em posição de tipo é a regra `consistent-type-imports` (§4.1),
  não a flag. No perfil Fastify (decorator + `emitDecoratorMetadata`) a regra se cala sozinha em
  arquivo com decorator (_doc-lib/eslint.md#rules/consistent-type-imports), então não há
  desligamento por linha. O cuidado que sobra é de quem escreve: classe injetada nunca entra por
  `import type`, senão o metadado perde a referência e a injeção chega `undefined`.
- **`noUncheckedSideEffectImports`**: `import 'x'` que não resolve é erro de tipo, não erro de
  bundler descoberto em runtime. Vale para módulo de código; asset fica fora da promessa, porque o
  `vite/client` declara `declare module '*.css'` e com ele `import './stlyes.css'` (nome errado)
  compila. Import de CSS com nome errado aparece no build do Vite, não no `tsc`.
- **`types` explícito**: no TypeScript 6 o default passou a ser nenhum pacote `@types` automático;
  quem precisa de `node` ou `vite/client` declara. Declarar evita depender do default de qualquer
  versão.
- **Removido ou depreciado no 6.x, não usar**: `baseUrl` (alias vem do campo `imports` do
  `package.json` ou de `paths`), `moduleResolution: "node"`/`"node10"`, `esModuleInterop: false`,
  `target: "ES5"`, `outFile`. `strict` já é default no 6.x e continua escrito: a flag não pode
  depender do default.

---

## 4. ESLint: regras que cobram a régua

Config flat (`eslint.config.js`), uma por app. Plugins: `typescript-eslint`, `eslint-plugin-import-x`,
`@eslint-community/eslint-plugin-eslint-comments` e, no frontend, `@tanstack/eslint-plugin-query`,
`@tanstack/eslint-plugin-router`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react`,
`eslint-plugin-react-hooks`, `@vitest/eslint-plugin` e `eslint-plugin-playwright`.

**Sem override por diretório** (X3). Não existe bloco `files: ['start/**', 'providers/**',
'config/**']` desligando regra: isenção por diretório é exatamente por onde o `new XService()` de um
callback passa (`backend.md` §2.1). Override só por **tipo de arquivo** com motivo de linguagem
(`*.d.ts`) ou por decisão registrada (`*.unit.spec.ts`, `DECISIONS.md` #116); exceção de `new` é
por **símbolo**, na allowlist.

### 4.1 Bloco comum (backend, frontend, `shared/`)

```js
// eslint.config.js
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs'
import { defineConfig } from 'eslint/config'
import importX from 'eslint-plugin-import-x'
import tseslint from 'typescript-eslint'

// Allowlist de `new` por símbolo (backend.md §2.1). Só entra classe cujo nome casa com o
// seletor e que a API de uma biblioteca obriga a instanciar; cada entrada com o motivo.
// Vazia, o `:not` vira `^()$`, que não casa com nome nenhum.
const NEW_ALLOWLIST = []

const NEW_SELECTOR =
  'NewExpression[callee.name=/(Service|UseCase|Policy|Controller|Repository|Seeder)$/]' +
  `:not([callee.name=/^(${NEW_ALLOWLIST.join('|')})$/])`

// Uma lib por papel (§0.1). `paths` casa o nome exato; o subcaminho só cai em `patterns`.
const OUTSIDE_THE_HOUSE = [
  { name: 'date-fns', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  { name: 'dayjs', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  { name: 'moment', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  { name: 'lucide-react', message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).' },
  { name: 'react-icons', message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).' },
  { name: '@tabler/icons-react', message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).' },
  { name: 'yup', message: 'Schema: Zod, ou VineJS só no backend Adonis (tooling.md §0.1).' },
  { name: 'react-markdown', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  { name: 'marked', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  { name: 'markdown-it', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  { name: 'highlight.js', message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).' },
  { name: 'lowlight', message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).' },
  {
    name: '@tiptap/extension-code-block-lowlight',
    message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).',
  },
  { name: 'prismjs', message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).' },
  {
    name: 'react-syntax-highlighter',
    message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).',
  },
]

const OUTSIDE_PATTERNS = [
  {
    group: [
      'date-fns/*', 'dayjs/*', 'moment/*', 'lucide-react/*', 'react-icons/*',
      '@tabler/icons-react/*', 'yup/*', 'remark-*', 'rehype-*', 'highlight.js/*',
      'prismjs/*', 'react-syntax-highlighter/*',
    ],
    message: 'Biblioteca fora da casa (tooling.md §0.1).',
  },
]

// VineJS só no backend Adonis (tooling.md §0.1). `files` lista o que NÃO é Adonis; o projeto Adonis
// apaga o bloco inteiro e `backend/` fica de fora do glob.
const VINE_PATH = {
  name: '@vinejs/vine',
  message: 'Schema: Zod; VineJS só no backend Adonis (tooling.md §0.1).',
}

export default defineConfig([
  ...tseslint.configs.recommendedTypeChecked,
  comments.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: { parserOptions: { projectService: true } },
    plugins: { 'import-x': importX },
    rules: {
      // sem ternário: `if` clássico ou lookup (typescript.md §13). `??`, `?.` e `&&` seguem livres.
      'no-ternary': 'error',
      // sem `any`: `unknown` e narrowing na fronteira (typescript.md §2.1).
      '@typescript-eslint/no-explicit-any': 'error',
      // sem `as`; `as const` continua permitido pelo `assertionStyle: 'never'`.
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      // sem `!`: narrowing no topo da função.
      '@typescript-eslint/no-non-null-assertion': 'error',
      // sempre `type`, nunca `interface` (declaration merging: override de `*.d.ts` abaixo).
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      // autofix de `import type`; convive com `verbatimModuleSyntax` (§3) e se cala sozinha em
      // arquivo com decorator legado, sem desligamento por linha no Fastify.
      '@typescript-eslint/consistent-type-imports': 'error',
      // promise solta é rejeição sem dono; promise onde se espera void é erro silencioso.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      // `node:` → externo → alias interno (`#…`, `@<projeto>/shared`) → relativo, linha em branco
      // entre grupos. É a mesma descrição do comentário e da config do kit (`eslint.config.js`).
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', ['parent', 'sibling', 'index']],
          // `@<projeto>/shared` resolve por node_modules e seria `external` sem o pathGroup.
          pathGroups: [
            { pattern: '#**', group: 'internal' },
            { pattern: '@<projeto>/**', group: 'internal' },
          ],
          // o padrão tira `external` dos pathGroups, e o `@<projeto>/shared` nunca chegaria a `internal`.
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc' },
        },
      ],
      // `eslint-disable` sem motivo ao lado não passa (§10.2).
      '@eslint-community/eslint-comments/require-description': 'error',
      // logger do framework, nunca `console` (backend.md §4.2); pega também o log de depuração
      // esquecido. Script de CLI escreve em `process.stdout`.
      'no-console': 'error',
      // arquivo que cresce além disto pede divisão (opinião da casa). `warn` só reprova porque o
      // script de lint roda com `--max-warnings 0`.
      'max-lines': ['warn', { max: 1000, skipBlankLines: true, skipComments: true }],
      'no-restricted-imports': [
        'error',
        {
          paths: OUTSIDE_THE_HOUSE,
          patterns: OUTSIDE_PATTERNS,
        },
      ],
      // colaborador vem do container, nunca de `new` (backend.md §2.1, backend-fastify.md §3).
      'no-restricted-syntax': [
        'error',
        {
          selector: NEW_SELECTOR,
          message: 'Colaborador vem do container: injete por construtor (backend.md §2.1).',
        },
      ],
      // `.pipe()` não propaga erro nem destrói os streams quando um falha (backend.md §5.6).
      'no-restricted-properties': [
        'error',
        { property: 'pipe', message: 'Use pipeline de node:stream/promises (backend.md §5.6).' },
      ],
      // código vindo de fora só roda no isolated-vm (backend-fastify.md §13).
      'no-eval': 'error',
      'no-new-func': 'error',
      '@typescript-eslint/no-implied-eval': 'error',
    },
  },
  {
    // frontend, `shared/` e backend Fastify: nada de `@vinejs/vine` (nem subpath). O flat config
    // substitui as opções da regra em vez de somá-las, então este bloco repete `paths` e `patterns`.
    files: ['frontend/**/*.{ts,tsx}', 'shared/**/*.ts', 'backend-fastify/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [...OUTSIDE_THE_HOUSE, VINE_PATH],
          patterns: [
            ...OUTSIDE_PATTERNS,
            { group: ['@vinejs/vine/*'], message: VINE_PATH.message },
          ],
        },
      ],
    },
  },
  {
    // declaration merging exige `interface`: limite da linguagem, não estilo.
    files: ['**/*.d.ts'],
    rules: { '@typescript-eslint/consistent-type-definitions': 'off' },
  },
  {
    // o unitário instancia o use-case com a implementação em memória (DECISIONS.md #116).
    files: ['**/*.unit.spec.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
])
```

`defineConfig` vem de `eslint/config`; o `tseslint.config(...)` está depreciado a favor dele e não
entra em config nova (_doc-lib/eslint.md#packages/typescript-eslint). O script de lint de todo app
é `"lint": "eslint . --max-warnings 0"`: o ESLint sai com 0 quando só há aviso, e sem a flag o
`max-lines` não reprova nada (_doc-lib/eslint.md#docs/latest/use/command-line-interface,
#docs/latest/rules/max-lines). No frontend ele compila as mensagens antes,
`"lint": "pnpm i18n:compile && eslint . --max-warnings 0"`: o ESLint tipado lê `#/paraglide/messages`,
que só existe depois do `i18n:compile`, e num clone novo o `lint` sozinho reprovava cada `m.*()`; o
`sync --check` cobra o script (`scripts-diverge`, `DECISIONS.md` #861).

**`@vinejs/vine` por pasta** *(`DECISIONS.md` #241)*: os globs do bloco acima são os do monorepo da
casa; o projeto Fastify aponta o `files` do backend para a pasta real dele. Projeto Adonis mantém só
`frontend/**` e `shared/**`: o `backend/` importa o VineJS por `core/validator.ts`
(`backend.md` §4.4). `zod` não é restrito em lugar nenhum.

**`consistent-type-imports` e `verbatimModuleSyntax` juntas** *(opinião da casa)*: a página da regra
avisa que as duas podem reportar o mesmo import duas vezes e deixa desligar a regra quando o
diagnóstico do `tsc` basta (_doc-lib/eslint.md#rules/consistent-type-imports). A casa mantém as
duas: a flag é a que reprova o build, a regra é a que corrige com `--fix` e a que pega a classe
importada só como tipo, que a flag deixa passar (§3).

`no-restricted-syntax` carrega **só** a regra de `new` no bloco comum: é o que permite desligá-la no
`*.unit.spec.ts` sem soltar outra proibição junto. Proibição nova de sintaxe entra em
`no-restricted-properties` ou numa regra própria. A exceção é o elemento interativo cru do
frontend (`frontend.md` §6.5), que só um seletor de AST pega: entra num bloco com `files` próprio
(`src/routes/**`, `src/components/common/**`) e repete o seletor de `new`.

`Seeder` está no seletor ao lado dos outros cinco papéis: `new XSeeder(...)` fora do container
escapava pelo mesmo motivo que os outros não escapam, só porque o nome não casava com o regex.

**Por que ESLint e não revisão**: `no-ternary` é do núcleo do ESLint (eslint.org/docs/latest/rules/
no-ternary); `no-explicit-any`, `consistent-type-assertions`, `no-non-null-assertion` e
`consistent-type-definitions` são do `typescript-eslint` (typescript-eslint.io/rules). Custo zero de
manutenção. O seletor de `new` existe porque o erro que ele pega (callback com o contexto em mãos
fazendo `new XService()`) passa em revisão sem ninguém ver; o linter sempre olha
(_doc-lib/eslint.md#docs/latest/rules/no-ternary, #rules/no-explicit-any,
#rules/consistent-type-assertions, #rules/no-non-null-assertion, #rules/consistent-type-definitions).

O que o linter não cobra e continua na revisão (§10.2): `Merge<A,B>` no lugar de `A & B`, lookup no
lugar de 3+ `if/else if`, função coesa. Não finja que estão automatizadas.

**`.then` se cobra por lint** (`backend.md` §2, item 8): `THEN_RULE` no `no-restricted-syntax` do bloco comum dos
três pacotes, ao lado do `new`, com a única saída `Promise.resolve().then(fn)` (agenda microtarefa, não encadeia
resultado). O `*.unit.spec.ts` do backend desliga o `no-restricted-syntax` inteiro (#116) e com ele o `.then`.
A saída do registry no frontend fica fora do `.then`, como fica do `no-ternary` (§4.2); o `new` continua
cobrado nela (`DECISIONS.md` #1063). O backend Fastify recebe as duas pelo `eslint.config.js` do kit
(`_templates/code/backend.fastify/eslint.config.js`): `THEN_RULE` no bloco geral e no do relógio (que substitui
o `no-restricted-syntax`) e `PARENT_OF_PARENT` no `no-restricted-imports`, com o mesmo texto do kit Adonis,
conferido pelo `scripts/kit-lint-rules.test.mjs` (`DECISIONS.md` #1176).

### 4.2 Frontend: o que soma ao comum

```js
// frontend/eslint.config.js
import pluginQuery from '@tanstack/eslint-plugin-query'
import pluginRouter from '@tanstack/eslint-plugin-router'
import vitest from '@vitest/eslint-plugin'
import { defineConfig } from 'eslint/config'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import playwright from 'eslint-plugin-playwright'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'

export default defineConfig([
  // ...as entradas do bloco comum (§4.1), na mesma ordem
  ...pluginQuery.configs['flat/recommended'],
  ...pluginRouter.configs['flat/recommended'],
  jsxA11y.flatConfigs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { react },
    rules: {
      // queryKey e queryFn soltos, fora da fábrica de queryOptions (frontend.md §2.1).
      '@tanstack/query/prefer-query-options': 'error',
      // throw redirect() e throw notFound() são o fluxo do router (_doc-lib/tanstack-router.md#eslint/eslint-plugin-router).
      '@typescript-eslint/only-throw-error': [
        'error',
        {
          allow: [
            { from: 'package', package: '@tanstack/router-core', name: 'Redirect' },
            { from: 'package', package: '@tanstack/router-core', name: 'NotFoundError' },
          ],
        },
      ],
      // HTML cru é XSS: rich text renderiza pelo componente único de components/common/.
      'react/no-danger': 'error',
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'XSS: renderize pelo React.' },
        { property: 'insertAdjacentHTML', message: 'XSS: renderize pelo React.' },
      ],
    },
  },
  {
    files: ['src/**/*.test.{ts,tsx}'],
    plugins: { vitest },
    rules: {
      'vitest/no-focused-tests': 'error',
      // `.skip` só com `eslint-disable-next-line` + motivo + tarefa (§10.1).
      'vitest/no-disabled-tests': 'error',
    },
  },
  {
    files: ['e2e/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-networkidle': 'error',
      'playwright/no-focused-test': 'error',
      'playwright/no-skipped-test': 'error',
    },
  },
])
```

O `eslint.config.js` do frontend é o bloco da §4.1 com estas entradas somadas no fim. A config não
vai para `shared/`, que é código puro e não exporta ferramenta (`architecture.md` §9).

- `@tanstack/eslint-plugin-query`: instalar junto com a biblioteca; cada regra é um bug que o
  compilador não vê (_doc-lib/tanstack-query.md#eslint/eslint-plugin-query,
  #eslint/prefer-query-options).
- `@tanstack/eslint-plugin-router`: ordem de propriedade da rota que quebra inferência
  (_doc-lib/tanstack-router.md#eslint/eslint-plugin-router, #eslint/create-route-property-order).
- `eslint-plugin-jsx-a11y`: o anti-padrão de acessibilidade que é lintável (rótulo sem controle,
  clique sem teclado, `alt` ausente). A 6.10.2 declara peer `eslint` só até `^9`: com ESLint 10 o
  pnpm avisa peer não satisfeito, e o aviso é conhecido, não motivo de descer o ESLint
  (_doc-lib/eslint.md#jsx-eslint/eslint-plugin-jsx-a11y).
- `eslint-plugin-react-hooks` com as regras do React Compiler, pelo preset flat
  `reactHooks.configs.flat.recommended`. `configs['recommended-latest']` (sem `flat`) é o formato
  `.eslintrc` e quebra a config flat; `flat['recommended-latest']` é o experimental
  (_doc-lib/eslint.md#reference/eslint-plugin-react-hooks).
- Playwright e `@vitest/eslint-plugin`: teste focado, pulado sem motivo e espera fixa reprovam no
  lint, não na revisão (_doc-lib/eslint.md#mskelton/eslint-plugin-playwright). O Japa não tem plugin
  de lint: o `.pin()` esquecido se cobra pelo `disallowPinnedTests` (§10.1).
- `components/ui/` e os arquivos que o registry do shadcn escreve (`hooks/use-mobile.ts`,
  `hooks/use-highlighted-code.ts`, `lib/highlighter.tsx`) ficam fora do estilo da casa no ESLint do kit
  (ordem de import, `no-ternary`, `.then`, `as`, regras de a11y e `any`): são saída do registry, comparada pelo
  `shadcn --diff`, e editada só pelo patch `// casa:` (`frontend.md` §6, `DECISIONS.md` #391). O resto
  das regras e o typecheck valem.

---

## 5. Prettier

```js
/** @type {import('prettier').Config} */
export default {
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
}
```

**Sem ponto e vírgula** *(opinião da casa)*, porque é o default do `@adonisjs/prettier-config`:
adotar o config de uma lib oficial reduz a chance de o próximo projeto divergir. Um
`prettier.config.js` por app, igual nos três e em todo projeto: mora em `_templates/code/<app>/` e o
sync cobra (`code-diverge:`, `DECISIONS.md` #280). O `@adonisjs/prettier-config` não entra: ele traz
`printWidth: 100`, e o mesmo arquivo sairia formatado diferente em cada projeto. Projeto que ainda está com `semi: true` migra na
próxima reformatação em massa (`MIGRATIONS.md`), não num commit avulso. O `check` roda
`prettier --check` (§7), pelo script `format:check`: `backend/`, `frontend/` e `shared/` têm, cada
um, `"format": "prettier --write ."` e `"format:check": "prettier --check ."`, e o `check` do
pacote inclui `format:check`. Sem o script, o `pnpm --filter ./<app> format:check` cai
em `pnpm exec`, falha em 20 ms e não diz o motivo (`DECISIONS.md` #284).

---

## 6. Husky, commitlint e hooks *(opinião da casa)*

**Um Husky, na raiz** (`.husky/`, `architecture.md` §9): `package.json` da raiz com `husky` e
`@commitlint/cli` + `@commitlint/config-conventional` em `devDependencies` e
`"prepare": "node .husky/install.mjs"`, que não falha quando o install não traz as devDependencies;
na imagem, `HUSKY=0` no `install` (§8.2; _doc-lib/husky.md#how-to.html, `DECISIONS.md` #337).
Nunca `backend/.husky` com `prepare: cd ..`: o hook da raiz cobre os três pacotes e o `commit-msg`.
O `--check` cobra o `prepare` da raiz igual a `node .husky/install.mjs` (`prepare-diverge:`): os
Dockerfiles do kit copiam esse arquivo, e `husky` puro derruba o install filtrado da imagem.
O `install.mjs` decide o que pular pelo que falta, não por `NODE_ENV`: sem `.git` (a imagem), com
`HUSKY=0` ou sem o `husky` instalado, sai calado; com `NODE_ENV=production` no shell, num clone
novo ou numa worktree (`.git` é arquivo), instala o hook. O `pre-commit` já roda por app tocado
(`touches`); achado do `pattern:check` de outro app não barra o commit.

**`commit-msg`**: o arquivo é o `_templates/code/root/.husky/commit-msg` do kit, que chega pelo sync;
esta régua não o copia. Ele chama `pnpm exec commitlint --edit "$1"`. `.commitlintrc.json` estende
`@commitlint/config-conventional`: tipo em inglês (`feat`, `fix`, `refactor`), descrição em pt-BR,
assunto no imperativo, em minúscula (o `subject-case` da base reprova sentence case) e sem ponto
final. O cabeçalho tem até 72 caracteres *(opinião da casa)*: a base fixa `header-max-length` em
100, e o `.commitlintrc.json` sobrescreve
(_doc-lib/commitlint.md#conventional-changelog/commitlint/@commitlint/config-conventional):

```json
{
  "extends": ["@commitlint/config-conventional"],
  "rules": { "header-max-length": [2, "always", 72] }
}
```

O corpo herda da base o `body-max-line-length` de 100 (linha só com URL fica isenta): uma linha
longa reprova o commit inteiro, então o corpo se quebra perto de 72 colunas, como o cabeçalho
(`DECISIONS.md` #310; mesma entrada de `_doc-lib`, e o `src/index.ts` do pacote, aberto).

Corpo diz o porquê, e é obrigatório em breaking change, correção de segurança, migration de dado e revert. O resto da convenção de
commit está em `backend.md` §9.

**Autor único, cobrado em três camadas** *(regra do dono, `AGENTS.md`; `DECISIONS.md` #214)*: nenhum
commit, PR ou arquivo leva Claude, Anthropic ou outro agente como autor ou coautor. Regra escrita
não basta: ferramenta de agente injeta o trailer por padrão.

1. **Configuração do agente** em `.claude/settings.json` do projeto (commitado, vale para quem clona):
   `"attribution": { "commit": "", "pr": "", "sessionUrl": false }`. É a chave atual do Claude Code
   (`includeCoAuthoredBy` está depreciada); vale em sessão na nuvem: não confirmado, por isso as
   camadas 2 e 3 existem.
2. **Hook `commit-msg`** recusa o commit antes de ele existir:

   o `_templates/code/root/.husky/commit-msg` do kit, que roda o commitlint, procura a marca de agente só
   nas linhas que não são comentário (`grep -v '^#'`: o modelo de mensagem do git cita trailer como
   exemplo) e confere o autor contra o e-mail do dono. O arquivo é a fonte; a régua não repete o trecho.

3. **Antes de abrir o PR** (§7), o agente roda `git log --format='%an <%ae>%n%B' origin/<base>..HEAD`
   e o mesmo `grep`; achou trailer de agente ou autor diferente, reescreve antes do push. Pega o
   commit feito com `--no-verify` ou numa máquina sem o hook.

4. **Depois de abrir ou editar o PR pela ferramenta**, o agente relê o corpo publicado. A integração
   do GitHub da sessão acrescenta sozinha um rodapé "Generated by Claude Code" ao **corpo do PR**, que
   a camada 1 não cobre. **O rodapé do corpo é tolerado** *(decisão do dono, `DECISIONS.md` #833, que
   revê a #310)*: o agente não o reedita; o dono o tira se quiser. A regra de autor único vale para o
   **commit**, que fica limpo (camadas 1 a 3). O corpo continua sem nome de agente além desse rodapé.

Commit que já entrou com a marca é corrigido reescrevendo o histórico da branch (`git rebase` com
`--exec`/`filter-branch`), nunca deixado para depois; na `main` compartilhada, só com o dono.

**Branch e PR seguem a convenção, sem nome de agente** *(regra do dono; `DECISIONS.md` #244)*:

- **Título do PR** é uma mensagem Conventional Commits válida, como o assunto do commit:
  `feat(orders): reserva o estoque no checkout`, `fix(auth): ...`, `refactor`, `docs`, `test`,
  `chore`, `ci`, `build`, `perf`. O commitlint confere o título também.
- **Nome da branch** é `<tipo>/<escopo>-<assunto-curto>` em minúsculas e hífen, com o mesmo tipo:
  `feat/orders-reserva-estoque`, `fix/auth-cookie-samesite`, `chore/deps-zod-4-6`.
- **Nunca `claude`, `anthropic`, `codex`, `cursor` ou nome de outro agente** no título do PR, no
  nome da branch, no assunto do commit ou no texto que o agente escreve no corpo do PR (o rodapé que a
  plataforma anexa sozinha é tolerado, #833). Branch que a ferramenta cria com prefixo de
  agente (`claude/...`) é renomeada antes do push (`git branch -m`), e o PR sai da branch renomeada.
- **Conferência antes de abrir o PR**: o agente passa título e branch pelo mesmo critério, no
  terminal, e só abre o PR se os três passarem:

  ```sh
  printf '%s\n' "$PR_TITLE" | pnpm exec commitlint
  printf '%s\n' "$PR_BRANCH" | grep -qE '^(feat|fix|refactor|docs|test|chore|ci|build|perf|style|revert)/[a-z0-9][a-z0-9-]*$' \
    || { echo "branch fora do padrão <tipo>/<escopo>-<assunto>: $PR_BRANCH" >&2; exit 1; }
  if printf '%s\n%s\n' "$PR_TITLE" "$PR_BRANCH" | grep -qiE 'claude|anthropic|codex|cursor'; then
    echo "nome de agente no título ou na branch do PR" >&2; exit 1
  fi
  ```

- **Toda mudança entra por PR, com merge do dono** (`DECISIONS.md` #298). Ninguém empurra para a
  `main`; o agente abre a branch, empurra e entrega o PR, e quem faz o merge é o dono.
- **O merge é um commit de merge com a mensagem padrão do git** (`Merge branch '<branch>'`, ou o
  `Merge pull request #N from ...` que o GitHub escreve). Nunca `merge: ...`: `merge` não é tipo do
  Conventional Commits e o commitlint reprova. A mensagem padrão passa porque o commitlint ignora
  commit de merge com `defaultIgnores: true`, o padrão (_doc-lib/commitlint.md#reference/configuration,
  https://commitlint.js.org/reference/configuration; a lista dos ignorados, com `Merge branch` e
  `Merge pull request`, está em `@commitlint/is-ignored/src/defaults.ts`).
- **PR empilhado entra de baixo para cima** (`DECISIONS.md` #767). Quando um PR tem como base a branch
  de outro PR, o primeiro merge é o da base. Antes do próximo, o PR de cima precisa estar apontando
  para a `main` (ou para a `develop`): o GitHub faz essa troca sozinho quando a branch mergeada é
  apagada, e senão o agente troca a base à mão. Merge de cima para baixo leva o conteúdo para uma
  branch já mergeada, e ele nunca chega à `main` (aconteceu no manganga: backend #37, frontend #38,
  #39 e #46). O corpo de cada PR da pilha diz a ordem *(opinião da casa; comportamento do GitHub,
  página oficial não conferida, não coberto pelo `_doc-lib`)*.

**`pre-commit`, por app, filtrado por pasta, com o alvo rápido** (X1, `DECISIONS.md` #113 C9): roda
o `check` só do app que o commit toca, que já roda o unitário: o hook roda `check` **ou** `test:unit`,
nunca os dois. O `pre-commit` do kit chama o `test:unit` à parte só quando o `check` do app ainda não o
tem, para o projeto que não migrou o script não perder o unitário (`DECISIONS.md` #1060); o
`commit-msg` roda o commitlint. É o
que roda em todo commit. A suíte E2E fica na sessão antes do PR (§7): precisa de banco e serviços em
container e deixaria o hook lento o bastante para ser pulado com `--no-verify`.

**Frontend ainda legado** (`DECISIONS.md` #786): projeto que migra por fases, backend primeiro e
frontend por último, tem um `frontend/` cujo `check` não é o do kit e já nasce com erros. Como o
tsconfig do frontend inclui o backend (registro do Tuyau), o hook rodaria esse `check` em todo
commit que toca `backend/` ou `shared/`, e nenhum passaria até a fase do frontend. O estado é
explícito e escrito: `sync-to-project.mjs <dir> --frontend=legado` grava `"frontend": "legado"` no
`.maiyu/kit-extension-points.json` (versionado), e o `pre-commit` pula só o `check` e o unitário do
frontend, com uma linha (`pre-commit: frontend ainda legado ...`), nunca em silêncio. Enquanto o
estado existir, o sync não escreve kit em `frontend/` e o `--check` reprova com `frontend-legado:`,
para a pendência não ser esquecida; a fase do frontend termina com `--frontend=kit`, que tira a chave
e devolve o rigor. Sem a chave (o padrão) o frontend é estrito. `frontend/kit.deps.json` não serve de
marca: o sync o grava em qualquer `frontend/` que exista.

**Teste pesado na sessão, antes do PR** (`DECISIONS.md` #298): nenhum hook local (`pre-commit`,
`pre-push`) roda suíte que precisa de banco, fila, bucket ou navegador: a funcional do backend
(`node ace test` inteiro, Japa contra Postgres e MinIO), a de integração e a E2E (Playwright). Hook
que roda a funcional inteira trava cada commit por minutos, e a resposta de quem espera é o
`--no-verify`, que desliga também o lint. Elas rodam na sessão do agente, uma vez, com tudo pronto e
antes de abrir o PR (§7), e o resultado vai no corpo do PR: o comando de cada suíte, quantos testes
passaram e o tempo. Não existe GitHub Actions para rodá-las depois. O corpo leva também as
evidências do fluxo testado (§10.1, "Evidência no PR").

**O deploy é observado, sempre**: depois do merge na `main`, o agente acompanha o deploy do Coolify
até o fim (status do deploy pelo painel ou pela API dele) e roda a conferência de produção de §10.1.
Deploy vermelho ou conferência que falha é tarefa do agente na hora (§10.3): lê o log do deploy,
reproduz, corrige e abre outro PR. "Fiz o merge" não é "pronto" (§10.1).

```sh
# .husky/pre-commit
staged=$(git diff --cached --name-only)

# decisões da _doc-lib cobráveis por texto, uma vez, só no conteúdo staged (§11)
if [ -f scripts/doclib-check.mjs ]; then
  node scripts/doclib-check.mjs --staged || exit 1
fi

touches() {
  printf '%s\n' "$staged" | grep -q "^$1/"
}

if touches shared; then
  pnpm --filter ./shared check || exit 1
fi
if touches backend || touches shared; then
  pnpm --filter ./backend check || exit 1
fi
if touches frontend || touches shared; then
  pnpm --filter ./frontend check || exit 1
fi
```

Nome dos scripts, igual nos três pacotes: `check` (a fórmula de §7, que já roda `test:unit`),
`test:unit`, `test:e2e`. Mexer em
`shared/` testa os dois consumidores, porque é o contrato deles.

**Autoria**: autor e committer de todo commit são `Jhollyfer Rodrigues <jhollyfer.fr@gmail.com>`
(`git config user.name/user.email` no clone). Nenhum agente aparece como autor ou coautor: mensagem
sem `Co-Authored-By`, `Claude-Session` ou "Generated with". Commit que entrou assim é reescrito
(autor + mensagem) e a branch recebe `--force-with-lease`. O rodapé "Generated by" com link de sessão
que a ferramenta de PR (MCP do GitHub) anexa ao **corpo do PR** é tolerado: o agente não o tira nem
reedita (o dono o tira se quiser; `DECISIONS.md` #833, que revê o achado do jhollyfer.com.br e do
maiyu.com.br de 2026-11-09 e 11). O commit nunca o leva.

**Conflito de merge** se resolve pela intenção dos dois lados (commit e PR de cada um), nunca por
`--abort` nem escolhendo um lado inteiro; depois, `check` e testes antes do commit de merge.

**Agentes em paralelo não dividem a árvore** (`DECISIONS.md` #311). Cada subagente que edita
trabalha numa worktree própria (`git worktree add <pasta> -b <branch> origin/main`, skill
`superpowers:using-git-worktrees`), numa branch própria, e a worktree sai depois do merge. Commit é
sempre com pathspec explícito (`git commit -- <arquivos>`), nunca `git add -A` nem `commit -a`:
arquivo modificado que não é da tarefa é trabalho em andamento de outro agente, e fica como está até
ele mesmo fazer o commit, com os testes dele. Commit por cima leva trabalho pela metade, sem teste, e
atropela o que o outro ainda está escrevendo. Pasta de worktree nunca entra no índice
(`.claude/worktrees/` no `.gitignore`, §9): versionada, ela vira gitlink sem `.gitmodules` e quebra o
checkout de quem clona.

**Guarda do agente** (`.claude/settings.json`, hook `PreToolUse`): bloqueia `git reset --hard`,
`git clean -f`, `git branch -D`, `git checkout .`, `git restore .` e `git push --force` sem
`--with-lease`. `git push` comum e `--force-with-lease` passam: o fluxo da casa empurra branch.
Na sessão de nuvem, o modo automático do agente pode recusar até o `--force-with-lease`. Por isso a
mensagem, o autor e o commit de merge saem certos **antes do primeiro push** (commitlint e a
conferência da camada 3 rodam antes), e nada depende de reescrever a branch depois. Pelo mesmo
motivo, o PR entregue para merge já tem todos os commits: commit empurrado depois que o dono fez o
merge fica fora dele e vira outro PR (`DECISIONS.md` #310).

---

## 7. Portões antes do PR *(opinião da casa)*

**Não há GitHub Actions em projeto da casa** (`DECISIONS.md` #298): nem CI de PR, nem workflow de
push, de imagem ou de deploy. Os portões rodam em dois lugares. O hook local (§6) roda o `check` do app
tocado (que inclui o unitário) em todo commit, e o commitlint na mensagem. A sessão do agente roda o
resto, uma vez, antes de abrir o PR, e o resultado vai no corpo dele. O merge na `main` dispara o
*Auto Deploy* do Coolify (§8.3). **Nada disso chama o `maiyu-pattern`**: nem clone, nem
`sync:check`, nem script de lá (`backend.md` §11). A cópia da régua commitada no projeto basta.

Antes de tudo, `pnpm install --frozen-lockfile` na raiz. Lockfile desincronizado é erro, nunca
resolvido por um install que reescreve o lock. Filtro de app com `--fail-if-no-match` (§1): sem ele,
caminho errado não casa com projeto nenhum e o passo sai verde sem rodar nada.

As suítes rodam com `CI=1` no ambiente do comando. É a variável que liga o `forbidOnly` e o
`reuseExistingServer: false` do Playwright e o `disallowPinnedTests` do Japa (§10.1): teste fixado
ou `.only` esquecido reprova a rodada em vez de rodar só ele. A leitura é sempre
`Boolean(process.env.CI)` (`disallowPinnedTests({ disallow: Boolean(process.env.CI) })`): comparar
com `=== 'true'` não liga com `CI=1` (`DECISIONS.md` #350).

**Fórmula do `check`, uma por app** (`DECISIONS.md` #338). É a única: o hook (§6), `backend.md` §10 e
os passos abaixo apontam para cá.

```
backend  = build:deps + format:check + lint + typecheck + adonisjs:check (Adonis) + openapi:check + pattern:check
           + authz:check (+ validators:check no Adonis) + di:check + test:unit
frontend = build:deps + i18n:compile + i18n:check + lint + typecheck + format:check + test:unit
shared   = lint + typecheck + format:check + test:unit
```

O build de um app roda sempre com o filtro de dependências, `pnpm --filter "{./frontend}..." build`
(ou `./backend`), como o `Dockerfile-production` já faz: o `shared/` resolve pelo `dist/` (`exports`),
e num clone ou worktree novo `pnpm --filter ./frontend build` falha sem ele compilado. O script
`build` do app não chama `build:deps`, para o Dockerfile não compilar o `shared/` duas vezes. Achado
no jhollyfer.com.br.

**`.adonisjs/` em dia** (Adonis, `DECISIONS.md` #753): o registro do Tuyau (`.adonisjs/client/registry`)
e o `routes.d.ts` são versionados e o frontend lê o `client/` no tsc. O hook `generateRegistry()` do
`adonisrc.ts` só roda no `node ace serve`; `node ace build` e o test runner não rodam os hooks de
rota. O comando oficial que os roda sem servidor é `node ace codegen` (a tabela de hooks do
Assembler lista `CodeGen` em `init`, `routesCommitted`, `routesScanning` e `routesScanned`; _doc-lib/adonisjs.md,
"Decisões que a doc impõe", e _doc-lib/tuyau.md). No backend do kit: `pnpm codegen` gera (regrave e
faça o commit quando uma rota entrar, por sync ou à mão) e `pnpm adonisjs:check`
(`scripts/adonisjs-check.ts`, no `check`) roda o mesmo comando e reprova se `.adonisjs/` mudou, como o
`openapi:check` faz com o `openapi.json`. Rota nova do kit que chega pelo sync pede `pnpm codegen`
antes do tsc do frontend. Página lida: https://docs.adonisjs.com/guides/concepts/assembler-hooks.
`openapi:generate` e `authz:check --write` bootam o app, e o `start/env.ts` do kit exige
`NODE_ENV` (enum sem default): o valor vem do `.env` ou do shell, e o carregador de ambiente do
Adonis lê o `.env.test` quando é `test`. Num clone sem `.env`, rode com `NODE_ENV=test` na frente
(`NODE_ENV=test node ace openapi:generate`); o kit não força o valor nesses comandos.

**Backend**, na ordem:

1. `pnpm --filter ./backend check`: a fórmula acima
2. `pnpm --filter ./backend depcruise`: direção das camadas e ciclo (`domain.md` §8)
3. serviços de pé pelo `docker compose -f backend/docker-compose.yml up -d` (§8.4), com a espera
   pelo **estado** (o banco aceita conexão, o bucket existe e responde), não por `sleep`
4. `pnpm --filter ./backend test:e2e` *(teste)* contra esses serviços, nunca contra ambiente
   compartilhado
5. `pnpm --filter ./backend build`: typecheck de dev e build de produção usam configs diferentes o
   bastante para um passar e o outro falhar

**Frontend**, na ordem:

1. `pnpm --filter ./frontend check`: a fórmula acima. O `i18n:compile` é o Paraglide compilando as
   mensagens (`src/paraglide/` não é versionado, `i18n.md`) e, logo depois, `node scripts/check-i18n-compile.mjs`
   (`paraglide-js compile --project ./project.inlang && node scripts/check-i18n-compile.mjs`): o compilador só
   avisa quando o plugin do inlang não carrega e sai com 0, então o script é o código de saída (§8.2, #780); o `i18n:check` é o `inlang check` pela
   devDependency (tradução, variável e plural faltando, mensagem sem uso, `i18n.md` §4); o typecheck
   (`tsc --noEmit`) inclui `e2e/`, porque o runner do Playwright não checa tipo
   (_doc-lib/playwright.md#docs/test-typescript); o `format:check` é o `prettier --check .`; o
   `test:unit` é o Vitest em `src/**/*.test.{ts,tsx}` e `scripts/**/*.test.ts` (`architecture.md` §8), que inclui
   a cobrança dos patches `// casa:` de `components/ui/` (`scripts/check-ui-patches.test.ts`, `frontend.md` §6), a do registry inteiro instalado (`scripts/check-ui-components.test.ts`, #806) e a da regra do elemento cru (`scripts/eslint-raw-interactive.test.ts`). Os plugins declarados em `modules` do
   `project.inlang/settings.json` são devDependencies de versão exata lidas de `./node_modules/@inlang/<plugin>/dist/index.js`
   (o SDK do inlang lê do disco o módulo cujo caminho não começa com `http`; _doc-lib/paraglide.md#/file-formats):
   o compile e o `inlang check` não usam rede. URL de CDN em `modules` é reprovada pelo `check-i18n-compile.mjs` (#780)
2. `build`, depois `git diff --exit-code src/routeTree.gen.ts` e `node scripts/check-chunk-cycles.mjs`,
   que lê `.output/server` e reprova ciclo de chunk que quebra o SSR
3. **Playwright** (`test:e2e`) *(teste)* com o backend do passo 3 de pé:
   `pnpm exec playwright install --with-deps chromium` na primeira vez, depois
   `pnpm exec playwright test` com os três projetos de viewport (`mobile`, `tablet`, `desktop`; o
   `--project` puxa o `setup` e o teardown pelas `dependencies`, _doc-lib/playwright.md#docs/test-projects)
   e `--workers=1`. Relatório HTML em `playwright-report/`, fora do git

`playwright.config.ts` da casa (_doc-lib/playwright.md#docs/test-configuration):
`forbidOnly: Boolean(process.env.CI)`, `retries: 0` (padrão da biblioteca; retry sem condição
transforma teste quebrado em intermitente, _doc-lib/playwright.md#docs/test-retries; teste instável
é bug com tarefa), `globalTimeout` sempre definido (sem ele a execução não tem teto,
_doc-lib/playwright.md#docs/test-timeouts), `trace: 'retain-on-failure'`,
`screenshot: 'only-on-failure'`, `baseURL` por env sem default e nenhuma senha em chave de ambiente: o `e2e/auth.setup.ts` cria a conta de
cada papel na hora, por `node ace e2e:accounts` (só em development e test, senha sorteada a cada execução,
`DECISIONS.md` #443; as contas de domínio do projeto, com o vínculo delas, vêm do ponto de extensão `tests/e2e-project-accounts.ts` e dos nomes em `e2e/support/project-accounts.ts`, `DECISIONS.md` #611), `webServer` com `reuseExistingServer: !process.env.CI`, reporter
`[['html', { open: 'never' }]]`. Fluxo crítico roda `@axe-core/playwright` e reprova violação séria
ou crítica (_doc-lib/playwright.md#docs/accessibility-testing). Shard (`--shard=x/y`) só quando um
projeto sozinho passar do tempo aceitável (_doc-lib/playwright.md#docs/test-sharding).
Projeto só frontend não define `E2E_API_URL`: o config não sobe a API, não cria os projetos `setup` e
`cleanup` e não cria as contas por papel (`e2e/support/env.ts`, `withBackend`). O modo vem do valor da
chave (vazia ou ausente é sem backend; liga-se por valor, nunca por chave, `AGENTS.md`), e as specs
públicas rodam sem API e sem banco; `scripts/e2e-config.test.ts` cobre os dois modos (`DECISIONS.md` #501).
O que reprova todo spec sem asserção própria (a rede de erros da fixture `errors`) e como o spec declara o
erro que espera: `frontend.md` §11.2.

**O projeto `cleanup` do `playwright.config.ts` apaga o que a rodada criou.** Ele é o `teardown` do `setup` e roda
`e2e/cleanup.teardown.ts`, que chama `node ace e2e:cleanup` (contas do `e2e:accounts` e linhas marcadas com
`E2eEnv.marker`, só em development e test; `backend.md` §6.2, `DECISIONS.md` #713). Spec que cria dado no backend
escreve `E2eEnv.marker` (`E2E-`, com o hífen) no começo do título ou do nome, e o projeto declara a tabela e a coluna em
`backend/tests/e2e-project-cleanup.ts`; sem o marcador, o dado fica.

**Cada conta entra uma vez por rodada** (`DECISIONS.md` #712). O `signInAccountThrottle` deixa 20 entradas por hora
por conta e os três projetos de viewport rodam os mesmos specs: spec que entra sozinho gasta o balde três vezes
por rodada, e duas rodadas na mesma hora trancam a conta. O `auth.setup.ts` entra uma vez por conta (conta nova
a cada rodada, balde novo) e os projetos reaproveitam o `storageState` dela, o caminho que a biblioteca manda para
teste que não depende de estado do servidor (_doc-lib/playwright.md#docs/auth, https://playwright.dev/docs/auth,
"Basic: shared account in all tests"). O spec de papel pede `test.use({ storageState: E2eAccountsStore.stateOf('staff') })`
e nunca chama `/authentication/sign-in`; só o setup e o spec da própria tela de entrada o fazem, e
`scripts/e2e-sign-in-once.test.ts` reprova o resto. O limiter de produção não se afrouxa para o E2E.

**Conta nova por teste entra pelo helper do kit, nunca por conta compartilhada** (`DECISIONS.md` #819). O caso legítimo
fora do setup: o spec cria uma conta NOVA por sign-up e entra uma única vez com ela, porque o endpoint que exercita
exige sessão. A conta nasce no teste, o balde dela do `signInAccountThrottle` começa vazio e ela entra uma vez, a
intenção da #712. O caminho é `E2eFreshAccount.create({ label, signUp })` (`e2e/support/fresh-account.ts`): o `signUp`
é do projeto (rota e corpo dele entram por prop), o helper sorteia o login `e2e-<rótulo>-<8 hex>@example.com` e a
senha, entra uma vez de um endereço próprio (`X-Forwarded-For`, #742) respeitando o 429 (`SignInRetry`) e devolve
`{ identity, context }` com a sessão no `context` (`contact: 'phone'` para o morador sem e-mail), que o spec descarta no `afterEach`. O teste estático aceita a
chamada de entrada da API só nesse arquivo, no setup e nos specs da tela de entrada; conta de `E2eAccountsStore`
segue só no setup, com o `storageState`. O `e2e:cleanup` apaga a conta pelo e-mail (`backend.md` §6.2).

**O setup entra de um endereço por conta e respeita o 429** (`DECISIONS.md` #742). O `signInThrottle` conta 5 por
minuto por IP, e as contas do kit mais as do projeto saíam todas de `127.0.0.1`: a sexta tomava 429 e o bloqueio de
10 minutos derrubava as rodadas seguintes. Cada entrada do `auth.setup.ts` leva um `X-Forwarded-For` próprio
(`ClientAddress.random()`, o mesmo caminho dos testes) e passa por `SignInRetry` (`e2e/support/sign-in-retry.ts`):
no 429 espera o `Retry-After` que o handler já emite (e o CORS já expõe), tenta de novo até 3 vezes e, estourado o
teto (tentativas ou 660 s de espera), reprova dizendo qual conta. Nenhuma rota perde o limiter e nenhuma config muda.

**`shared/`**: `check` *(teste)*, antes do backend.

**Repositório inteiro**:

- `pnpm audit --prod --audit-level=high` reprova vulnerabilidade alta em dependência de produção;
  dev tool fica fora do portão. Correção é atualização revisada (§0), nunca `audit fix` automático.
- Varredura de segredo no diff da branch (`gitleaks` ou o secret scanning do GitHub). *Sem `_doc-lib`.*
- Título e branch do PR pela conferência de §6.

**PR que só mexe em texto não roda as suítes.** Se nenhum arquivo do diff fugir de `*.md`, `docs/`,
`_standards/`, `_doc-lib/`, `.claude/` ou `_templates/`, o corpo do PR diz "só texto, sem suíte".

**ENV das suítes vem do `.env.test`.** Variável de processo vence o arquivo: exportar placeholder no
shell da sessão faz a suíte apontar para um banco que não existe. Valor de segredo nunca aparece
escrito em script nem como default que funcione em produção (chave de teste do provedor, senha de
seed).

**Uma execução de suíte por vez contra o mesmo banco de teste** *(opinião da casa, `DECISIONS.md`
#304)*. A funcional migra no começo e limpa as tabelas entre testes (`testUtils.db().truncate()`,
_doc-lib/adonisjs.md#guides/testing/resetting-state-between-tests): duas execuções juntas, ou um
`node ace test` órfão de uma rodada interrompida, se atropelam, e a suíte cai com lock de migration
e tabela sumindo no meio, sem defeito no código. Antes de rodar, `pgrep -af 'ace test'` sai vazio;
processo que sobrou morre antes. Sessão cujo container reiniciou perdeu os serviços que subiu: o
compose (ou o banco e o S3 locais) sobe de novo, com a espera pelo estado do passo 3, e o bucket só
se cria depois que o S3 responde.

**Suíte vermelha**: ler a saída, achar o trecho que falhou, e só então mexer. Nunca rodar de novo às
cegas, nunca ramo `if (process.env.CI)` para passar.

**A rodada E2E antes do PR cabe em 30 min.** Passou disso, o PR roda o recorte `@critica` inteiro e o resto
pela área tocada (`--only-changed origin/main` + `--grep`), e o corpo do PR diz o recorte
(`frontend/scripts/e2e-config.test.ts` do kit reprova `globalTimeout` ausente ou acima de 30 min, `DECISIONS.md`
#1148). Nenhuma preparação do E2E mexe em Redis, banco ou limiter da API: o config não tem `globalSetup` nem
`globalTeardown` (a preparação é o projeto `setup`, `playwright#3`) e nenhum arquivo de `e2e/` usa
`docker exec`, `redis-cli`, shell de banco nem cliente de banco, Redis ou limiter
(`frontend/scripts/e2e-global-setup.test.ts` do kit, estático, roda no `test:unit`).

**`di:check` entra no `check` dos dois perfis** (`DECISIONS.md` #1061), antes do `test:unit`: só constrói pelo
container, sem banco (cerca de 3 s no esqueleto do kit Adonis com a máquina carregada; medição na #1061), e pega
no commit o binding que só quebraria no boot. O `check` do modelo do kit já o
traz, mas o `backend/package.json` é ponto de extensão (no Fastify, é do projeto): quem já existe acrescenta
`pnpm di:check` à mão no PR do sync (`MIGRATIONS.md`, "o kit cumpre o que cobra"), e o `--check` do sync ainda
não acusa a falta (`scripts-diverge:` do backend; peça de kit prevista: lote AA). Enquanto o `check` do projeto
não o tiver, `pnpm --filter ./backend di:check` roda na rodada antes do PR, depois do `test:e2e`. **Piso de
cobertura único da casa** nos dois perfis (`DECISIONS.md` #1040), o do lowcodejs: `statements` 60,
`branches` 48, `functions` 73, `lines` 63 em `coverage.thresholds`, e `test:coverage` roda antes do PR.

**O passo "repositório inteiro" da rodada** tem comando escrito: `pnpm audit --prod --audit-level=high` e
`gitleaks detect --log-opts origin/main..HEAD` (o gitleaks ainda não tem entrada em `_doc-lib`: entra no
índice antes de virar contrato).

**PR do Dependabot passa pela mesma rodada** da sessão (check, suítes, audit), com o resultado no corpo,
antes do merge. **PR de sync do kit** leva a evidência de suíte; print só quando o kit mudou tela.

**Hook `SessionStart`** do agente (sessão na nuvem), quando o projeto tiver: idempotente, não
interativo, e validado rodando lint num arquivo e um teste.

---

## 8. Entrega *(opinião da casa)*

### 8.1 Sem workflows; código comum pelo sync

**O repositório não tem `.github/workflows/`** (`DECISIONS.md` #298). Teste e conferência rodam no
hook e na sessão (§6, §7); quem constrói e publica é o Coolify, que puxa o commit da `main` pelo
GitHub App dele e constrói cada app pelo `Dockerfile-production` (§8.2, §8.3). Enquanto o projeto
tiver `.github/workflows/`, o `--check` acusa `workflow-pendente:`; a pasta só sai com
`sync-to-project.mjs <dir> --remover-workflows` (ou `--so-workflows`, o mesmo modo: tira só a pasta e o bloco `github-actions` do `dependabot.yml` e sai, sem sincronizar o resto, para a PR que só tira o CI/CD), rodado depois que o `Dockerfile-production` de cada
app constrói dentro e o dono trocou o recurso do Coolify para GitHub App (§8.3, "Troca de recurso"):
tirar antes derruba a publicação (`DECISIONS.md` #371). Depois, tirar o check do Actions da proteção
de branch (§9) e apagar os secrets do Actions.

**Trava do tenant** (`DECISIONS.md` #1140): com o kit sem o núcleo de tenant (nenhuma migration do kit cria
`tenants`) e o projeto citando `tenants` nas migrations dele, o sync sai 2 sem escrever nada e o `--check`
lista `tenant-pendente:`. Kit sem o núcleo é nenhuma migration dele criar `tenants` no `up()`; a que a derruba
não conta. Destrava com as duas chaves juntas: a migração de dado do projeto (uma migration cujo `up()` lê
`tenant_memberships` e insere em `user_groups`; comentário e `down()` não contam) e `--tenant=migrado`, que
grava no manifesto o arquivo e o sha256 dela depois do deploy conferido em produção. O sync refaz o sha a
cada rodada: migration trocada depois do registro volta a travar. `--so-regua` e `--perfil=codigo` não travam. O que cada projeto faz está
em `MIGRATIONS.md`, "Trava do tenant no sync".

**O sync também cobra e limpa:** o `tsconfig.json` e o `tsconfig.build.json` do `shared/`, que são do kit
(`code-diverge:` e reescritos no sync; o build da imagem depende deles, `DECISIONS.md` #790), arquivo que o
kit removeu ou renomeou (`REMOVED_CODE` em `scripts/kit-manifest.mjs`: aparece como `sobra:` e sai no
sync, mesmo fora das pastas espelhadas) e `--com-backend`, que cria `backend/` num projeto só
frontend que ganhou API (sem a flag ele continua sem). O `kit-check` ainda prova o build do
frontend numa árvore só com os `COPY` do `Dockerfile-production`, sem `.git`, e reprova se o
`styles-*.css` que o SSR referencia não existe em `.output/public` (`--sem-build` pula, `--so-build` roda só ela). Achado da prova: sem `.git` (como no Docker) o Tailwind v4 perde as fontes no ambiente SSR e o CSS referenciado não é o emitido (404); o `styles.css` precisa de `@import 'tailwindcss' source('./')`.

**Peça de bloco opcional só entra com o bloco ligado**: o sync não leva o arquivo de um bloco desligado, e a
peça que o kit não consome em lugar nenhum é bloco, não núcleo. A busca global chegava morta ao adacaibs por
estar no núcleo; passou a ser o bloco `global-search` de `OPTIONAL_CODE` (`scripts/kit-manifest.mjs`,
`DECISIONS.md` #1145): entra com `--com=global-search`, e no projeto com blocos já gravados que não a usa o
sync a tira (`sobra:`). Enquanto uma rota ainda importar qualquer arquivo do bloco, ele acusa
`extra-in-use:` em todos e não apaga nenhum: bloco em uso não sai pela metade. **Skill entra pelo sync**: o
projeto não tem `skills-lock.json` (sobra no `--check`).

**Código que tem de ser igual em todo projeto da stack** mora em `_templates/code/<caminho>`: o sync
grava em `<caminho>` no projeto e o `--check` reprova divergência (`code-diverge:`). Só o arquivo que
existe ali é cobrado; o resto do projeto continua dele. Bug achado num projeto num arquivo desses se
corrige aqui e volta para todos (`DECISIONS.md` #280).

**Ponto de extensão** (`EXTENSION_POINTS` e `EXTENSION_DIRS` de `scripts/kit-manifest.mjs`: rotas, seed,
models, `env.ts`, migrations) o sync cria se faltar e nunca reescreve. Para o modelo que muda não passar
em silêncio, o sync grava em `.maiyu/kit-extension-points.json` (versionado no projeto) o sha256 do modelo
que o projeto recebeu. O `--check` lista `extension-stale: <arquivo>` quando o modelo atual difere do
registrado (o projeto faz o merge à mão e confirma com `--ack-extension=<arquivo>` ou `--ack-extensions`,
que rodam sozinhos e só regravam o sha desses pontos no manifesto, sem tocar em mais nenhum arquivo nem
reformatar o resto do manifesto; com outra flag, sem manifesto ou sem nada a confirmar, saem com erro) e `migration-missing: <arquivo>` para migration do kit sem par no projeto (mesmo nome
ou mesma tabela); os dois saem com 1. Sem manifesto, o `--check` avisa `extension-baseline` e não falha, e
o sync cria o manifesto com o modelo atual (`DECISIONS.md` #398).

**`.gitignore` do kit é fusão por linha**, nunca espelho (o do projeto guarda `.env`, `node_modules` e o
resto, e sobrescrevê-lo deixaria segredo à mostra). As linhas do modelo que o do projeto não tem entram no
fim, com o comentário que as precede; ordem e linhas do projeto ficam, o arquivo ausente é criado, a segunda
passada não muda nada, e o `--check` lista `gitignore-falta: <arquivo>: <linha>` e sai com 1.

**ENV: catálogo único de chaves** (`DECISIONS.md` #417, `backend.md` §6.2). Todo projeto tem exatamente
as chaves de `_templates/backend/.env.example` e `_templates/frontend/.env.example`, na mesma ordem,
com o mesmo número (hoje backend e frontend, contagem impressa pelo `--check`): nenhum bloco sai, e o recurso que o projeto não usa fica com valor vazio; só entra chave que a aplicação em execução lê em produção ou em staging: valor só de dev ou de teste (credencial de container local, porta) é literal do compose ou do setup, nunca chave (`DECISIONS.md` #783), e cada bloco tem um prefixo só. O
`--check` lista `env-diverge: <arquivo>: <chave> a mais | a menos | fora de ordem` (a chave comentada não conta onde o modelo a tem ativa) e acusa o `backend/start/env.ts` que perdeu o `EnvBlocks.assert` ou afrouxou chave obrigatória, também para o
`.env.test`, o `.env.production` e o `.env.e2e.example` (`fora do catálogo`), e imprime
`env: <arquivo> N chaves (modelo M)`: N igual a M em todo projeto em dia. Chave nova entra no modelo
do upstream e chega a todos pelo sync; o projeto liga o bloco pelo valor, nunca pela chave. Valor que não é segredo nem muda entre ambientes não é chave: vai versionado no ponto de extensão do projeto (o primeiro tenant e o cliente único, em `config/tenant.project.ts`, `backend.md` §6.2, `DECISIONS.md` #782). O número de chaves não se escreve na régua: o `--check` o imprime.
**Um `.env.example` por app** (`backend/`, `frontend/`); a raiz não tem (`env-duplicado:` no `--check`,
`envDuplicateProblems` em `scripts/sync-to-project.mjs`). O
perfil Fastify tem o próprio catálogo, `_templates/backend.fastify/.env.example`: o sync compara com ele o
`backend/.env.example` e o `.env.test` do backend que não tem `@adonisjs/core` (`env-diverge:`), e cria o
arquivo a partir dele (`envModel` em `scripts/sync-to-project.mjs`, `DECISIONS.md` #1144). O catálogo do
perfil tem só o que o kit Fastify lê; chave nova entra junto com a peça do kit que a lê.

- **`main`**: o merge dispara o *Auto Deploy* do Coolify (§8.3).
- **`develop`**: sem deploy. Se o projeto tiver homologação, ela é um recurso próprio no Coolify,
  com a *branch* `develop`, *Auto Deploy* e domínio e variáveis próprios; a régua não a exige.

### 8.2 Imagem Docker

`Dockerfile-production` em cada app, **que constrói sozinho** e **a partir da raiz do workspace**
(para enxergar `shared/` e o lockfile único): `docker build -f backend/Dockerfile-production .`. O
Coolify constrói direto do Git (§8.3) e não recebe artefato de fora, então o Dockerfile instala, compila
e empacota tudo, sem depender de `.output/`, `build/` ou `dist/` vindos de fora (`DECISIONS.md` #290).

- Multi-stage sobre `node:24-alpine`, fixado por digest (`node:24-alpine@sha256:<digest>`) e atualizado
  pelo Dependabot (§9), porque tag móvel muda o que foi auditado sem commit (skill `security-audit`,
  SUPPLY-CHAIN-AND-RELEASE.md); o pnpm entra por `npm install -g pnpm@12` (major fixado, #779), como no academy
  (#395), sem Corepack (o do Node 24 não acha o binário do pnpm 12), e troca para a versão de
  `devEngines.packageManager` no primeiro uso, a mesma do hook local (_doc-lib/pnpm.md#installation,
  #docker). A doc também aceita partir da imagem
  `ghcr.io/pnpm/pnpm`; a casa fica com a imagem do Node *(opinião da casa)*, uma base só para os
  dois estágios.
- Estágio de build: copia `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` (carrega o
  `allowBuilds`) e os `package.json` dos pacotes; `pnpm --filter "{./backend}..." install
  --frozen-lockfile`; copia o código; `pnpm --filter "{./backend}..." run build` (compila o
  `shared/` antes do app, pela ordem topológica); `pnpm --filter ./backend --prod deploy /out` (só o
  app e o `dist/` do `shared/` no `node_modules`, sem dev tool, _doc-lib/pnpm.md#cli/deploy). É assim
  que o `shared/` entra em produção: dentro da imagem do app, nunca como imagem ou pacote próprio
  (§1).
- `HUSKY=0` no `install` do estágio de build: na imagem o hook não serve, e o `prepare` não roda o
  Husky (_doc-lib/husky.md#how-to.html, `DECISIONS.md` #337).
- Variável que o build exige só para validar o schema de ENV entra como placeholder **no estágio de
  build**; segredo de placeholder (`APP_KEY`) vai inline no `RUN`, nunca em `ENV`, que vira
  metadado da imagem.
- **O modelo é o academy** (`DECISIONS.md` #395): `Dockerfile-production` do backend e do frontend
  seguem os do `academy`, e a única adaptação é o layout (workspace na raiz, `pnpm --filter` e
  `deploy`). Estágio final: só o artefato, `RUN apk add --no-cache curl`, o servidor roda como `node`
  (backend) ou `nitro`, uid 1001 do grupo `nodejs` (frontend), nunca root;
  `HEALTHCHECK CMD curl -fsS http://127.0.0.1:<porta>/health-check` (`architecture.md` §7).
  Sem volume persistente gravável, `USER node` direto.
- **Imagem com volume persistente gravável** (disco local de arquivos): `ENTRYPOINT` que sobe
  como root, só acerta o dono do volume (`chown -R node:node <pasta>`) e troca de usuário com
  `exec su-exec node "$@"`; `CMD` segue só iniciando o servidor. O Docker só copia o dono da imagem
  para um volume **vazio** (docs.docker.com/engine/storage/volumes, "Populate a volume using a
  container"): volume que veio de outra versão ou de outro uid fica com o dono antigo, e a plataforma
  (Coolify) não dá acesso ao host para o `chown`. O `su-exec` faz `exec` direto, e o servidor vira
  o PID 1 como `node` (github.com/ncopa/su-exec). Nada além disso roda como root: nem migration,
  nem seed (regra abaixo).
- **Sem `ENTRYPOINT` que migra**: migration roda como comando de deploy da plataforma
  (`node ace migration:run --force`, _doc-lib/adonisjs.md#deployment), para que subir réplica não
  seja o mesmo evento que alterar schema. `CMD` só inicia o servidor. **No Coolify, é o
  *Post-deployment command*, com o *Pre-deployment* vazio**: o *Pre-deployment* roda no começo do
  deploy, antes do build, por `docker exec` no container que está no ar (a versão que sai) e é
  pulado sem container; o *Post-deployment* roda no container novo, depois que ele sobe
  (`app/Jobs/ApplicationDeploymentJob.php` do coollabsio/coolify, `v4.x`; a página da doc não cobre
  os dois). No *Pre-deployment*, cada migration nova só rodaria no deploy seguinte. Custo aceito:
  a versão nova atende alguns segundos antes de migrar (migration que remove coluna ou muda
  contrato vai em duas releases, expandir e depois contrair) e falha no pós-deploy só aparece no
  log do deploy.
- Nunca `--inspect`, `--insecure-http-parser` ou `insecureHTTPParser` em `CMD`, `NODE_OPTIONS` ou
  config de produção.
- Frontend: Nitro com preset node (_doc-lib/nitro.md#deploy/runtimes/node). O estágio de build
  faz o mesmo que o backend com `{./frontend}...`: `pnpm install --frozen-lockfile`, o build do
  `shared/`, `i18n:compile` (os plugins do inlang vêm do `node_modules`, sem rede, e o script
  `check-i18n-compile.mjs` derruba a imagem se um plugin não carregou, §7, #780) e o `build` do app. O estágio final leva só o
  `.output/`, com `USER node` e o `HEALTHCHECK` acima.
- **`VITE_*` de produção vêm do `frontend/.env.production` versionado**, só com valor público
  (`backend.md` §6, `frontend.md`): o Vite lê o arquivo no build em modo `production`
  (_doc-lib/vitejs.md#env-and-mode), e é assim que o endereço da API entra no bundle sem build arg
  nem secret. Antes do `build`, o estágio de build reprova `VITE_API_URL` ou `VITE_SITE_URL` vazia,
  sem `https://` ou com barra no fim: imagem que fala com `localhost` ou com http não sai.
- **`.dockerignore` na raiz**, um para as duas imagens, com a lista da página do pnpm
  (_doc-lib/pnpm.md#docker) em padrões `**/`, para valer em todo pacote: `**/node_modules`, `**/.git`,
  `**/*.md`, `**/dist`, mais `**/.output`, `**/build`, `**/coverage` e `**/.env*`, com a exceção
  `!frontend/.env.production` (modelo em `_templates/code/root/.dockerignore`, `DECISIONS.md` #327), a única de ambiente que
  entra no contexto. `dist`, `build` e `.output` ficam de fora para a imagem compilar do código, e
  não levar um artefato velho da máquina de quem rodou o build; `.env` de verdade, com segredo, nunca
  entra.
- Sem publicação em registry: a imagem nasce e fica no servidor do Coolify. Multi-arch, cache
  `type=gha` e tag por SHA no Docker Hub saíram com os workflows (`DECISIONS.md` #290, #298). Nem o
  produto distribuído para self-host publica imagem: nenhum projeto publica no Docker Hub, e os workflows
  de publicação do lowcodejs saem (`DECISIONS.md` #1027).
- **O digest de `node:24-alpine` é um só** nos Dockerfiles do projeto e igual ao do kit no dia do sync (o
  `--check` compara a linha `FROM` de todo `Dockerfile*` da raiz e de cada app com a do
  `Dockerfile-production` do kit e acusa `from-diverge: <arquivo>:<linha>`; `fromProblems` em
  `scripts/sync-to-project.mjs`).

### 8.3 Deploy pelo Coolify

**O Coolify constrói e publica; o repositório não tem passo de deploy** (`DECISIONS.md` #290). Cada
app (API, frontend e, quando houver, o worker da fila) é um recurso *Application* no Coolify,
configurado assim:

| Campo do recurso | Valor |
|---|---|
| Origem | repositório privado pelo **GitHub App** do Coolify (não deploy key nem token pessoal) |
| *Branch* | `main` (homologação, se houver: outro recurso com `develop`, §8.1) |
| *Build Pack* | `Dockerfile` |
| *Base Directory* | `/` (a raiz: com `/backend` o `COPY shared/` falha, porque o contexto do build é a *Base Directory*) |
| *Dockerfile Location* | `/backend/Dockerfile-production` ou `/frontend/Dockerfile-production` |
| *Watch Paths* | um padrão por linha (vírgula não separa): `backend/**` (ou `frontend/**`), `shared/**`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, relativos à raiz do repositório e não à *Base Directory*: mudança no `shared/` ou no `package.json` da raiz (script, dependência do workspace) redeploya os dois, mudança só no frontend não redeploya a API. Provados com um commit só de documentação antes de confiar neles (`DECISIONS.md` #355, #379) |
| *Auto Deploy* | ligado: o push do merge na `main` dispara o build. No Coolify 4.6 fica em *Advanced* → *Deployment* e só aparece em recurso com origem Git |
| *Pre-deployment command* | vazio (§8.2: roda no container que sai, antes do build) |
| *Post-deployment command* | API: `node ace migration:run --force && node ace db:seed`, nunca `migration:refresh`, `reset` nem `fresh` (`backend.md` §4.13; seeder que roda a cada deploy, `backend.md` §6.2); frontend: vazio |
| *Health Check* | vazio: vale o `HEALTHCHECK` da imagem, que aponta para `/health-check` (`architecture.md` §7; _doc-lib/coolify.md#applications/configuration/health-checks, `DECISIONS.md` #328) |
| Variáveis | as de runtime (`DATABASE_URL`, `APP_KEY`, `COOKIE_DOMAIN`, `TRUSTED_PROXIES`...), no recurso, nunca no repositório; o frontend não precisa de nenhuma de build, porque os `VITE_*` vêm do `.env.production` (§8.2). `NODE_ENV` sem *Available at Buildtime*: marcada, ela entra no build como `production` e o `pnpm install` do estágio de build pula as `devDependencies` que compilam o app |

*(_doc-lib/coolify.md, "Decisões que a doc impõe": `#applications/configuration/general`,
`#applications/deployments/automatic-deployments`, `#applications/configuration/health-checks`,
`#applications/sources/github/app`. Onde esta régua diz "pré-deploy", o campo do Coolify é o
*Post-deployment command*, `DECISIONS.md` #355.)*

- **Sem secret de deploy no Actions.** `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `COOLIFY_URL`,
  `COOLIFY_TOKEN`, `COOLIFY_API_UUID`, `COOLIFY_APP_UUID`, `VITE_API_URL` e `VITE_SITE_URL` deixam de
  existir no repositório: projeto que os tem apaga em Settings, Secrets and variables, Actions. O
  endereço público de cada app mora no `docs/ENV.md` (e, o do bundle, no `frontend/.env.production`).
- **A prova do deploy é o healthcheck do Coolify.** O deploy só troca o container quando o novo
  responde `/health-check`; reprovando, o antigo fica no ar e o deploy aparece como falho no painel.
  O agente acompanha o deploy até o fim pelo painel ou pela API do Coolify (lista de deployments da
  aplicação, status `finished`) e confere `curl -fsS <endereço público>/health-check` de cada app
  (§10.1).
- **Perfil sem `backend/`** (§8.1, `DECISIONS.md` #286): um recurso só, o do frontend, com o mesmo
  quadro sem *Post-deployment command*.
- **Variáveis de produção** (`DECISIONS.md` #790): o boot em produção valida o ambiente e cai em
  `EnvValidationException` sem `LOG_LEVEL`, `UPLOAD_MAX_SIZE`, `STORAGE_KEY`, `STORAGE_BUCKET` e
  `STORAGE_ENDPOINT` (contrato em `start/env.ts` do kit). `TRUSTED_PROXIES` em produção é
  `uniquelocal`, em todo projeto (decisão do dono, `backend.md` §4.10, `DECISIONS.md` #792); ausente,
  vale `loopback` e todo cliente vira o IP do proxy.
- **Troca de recurso** (de *Docker Image* para repositório, ou qualquer recurso novo no lugar de um
  antigo) segue esta lista, na ordem (`DECISIONS.md` #296):
  1. copiar **todas** as variáveis do recurso antigo, uma a uma (`COOKIE_DOMAIN`, `CORS_ORIGINS`,
     `TRUSTED_PROXIES`, `REDIS_URL`, as de SMTP e de storage...), conferindo com `docs/ENV.md`;
     variável esquecida não reprova o build, só o comportamento;
  2. configurar o recurso novo pelo quadro acima (*Post-deployment*, *Watch Paths*, *Auto Deploy*,
     *Health Check* vazio, `NODE_ENV` só em runtime);
  3. **parar e remover o recurso antigo** antes de apontar o domínio para o novo. Dois containers com
     o mesmo domínio dividem as requisições no Traefik e misturam configuração: metade do tráfego
     cai no antigo, com as variáveis velhas, e o defeito parece intermitente;
  4. rodar a conferência de produção de §10.1.
  *(Coolify 4.6, lido no painel; página oficial não conferida.)*
- **Comando que se repete é *Scheduled Task* do recurso da API** (`DECISIONS.md` #949): retenção e
  expiração (`storages:prune`, `audit:purge`, `idempotency:purge`, `charges:expire`) não têm agendador
  dentro da aplicação (`backend.md` §4.12) nem `start/scheduler.ts` do `@adonisjs/queue`. A lista de cada
  projeto sai de `node <maiyu-pattern>/scripts/scheduled-tasks.mjs <projeto>`, que lê os comandos que o
  projeto tem (os do núcleo e os dos blocos ligados, `SCHEDULED_COMMANDS` do `kit-manifest.mjs`), com
  comando, cron e timeout, e vai para o `docs/ARCHITECTURE.md` §9.1; com `--check` o mesmo script confere
  que a seção cita cada comando com o cron e o timeout da lista (`DECISIONS.md` #1149). No painel: o comando como roda no
  container (`node ace audit:purge`, sem `docker exec`), o cron no fuso do servidor (o da casa,
  `DECISIONS.md` #393), o timeout da lista, e um *Execute now* conferido em *Recent executions* antes de
  confiar na agenda; comando que apaga dado roda antes com `--dry-run` pelo *Terminal* do recurso
  (_doc-lib/coolify.md#applications/operations/scheduled-tasks,
  https://coolify.io/docs/applications/operations/scheduled-tasks).
- **Rollback decidido antes do deploy.** Toda entrega com migration registra no PR (ou na linha de
  `docs/TASKS.md`) o gatilho de rollback e o passo: no Coolify, a aba *Rollback* do recurso, com as
imagens anteriores guardadas no servidor, ou o redeploy do commit anterior (página oficial não
conferida). Isso só funciona se
  a migration for compatível com a imagem anterior (expandir, migrar, contrair); passo destrutivo
  (apagar coluna, tabela) é deploy à parte, depois que a versão nova se provou.
- O que a plataforma faz e o repositório não (comando de migration do deploy, `COOKIE_DOMAIN`, worker de fila,
  healthcheck do painel, CORS do bucket, compressão do proxy) mora em `docs/ARCHITECTURE.md`,
  seção Ambientes (`documentation.md`).

- **Banco e Redis sem porta pública.** Postgres, Mongo e Redis no Coolify ficam só na rede interna;
  Redis com senha no `REDIS_URL`; `docs/ARCHITECTURE.md` lista cada porta pública e o motivo
  (skill `security-audit`, CLOUD-AND-DEPLOYMENT.md). No Coolify (`DECISIONS.md` #295): o
  `REDIS_URL` (e o `DATABASE_URL`) usa a URL **interna** que o Coolify mostra no recurso, com o
  banco e a API na mesma rede (mesmo projeto e ambiente, ou a rede do Docker ligada no recurso);
  nenhum mapeamento de porta do Redis para o host (nada de `3000:6379` nas portas do recurso); e nada de
  `--cap-add SYS_ADMIN` nem outra capacidade extra nas opções do container. Antes de ligar SMTP, rode
  as migrations do bloco e configure o worker (`node ace queue:work`, mesmo repositório,
  `Dockerfile-production`, `APP_KEY` e configuração de fila da API, sem healthcheck HTTP nem domínio).
  Se estiver atualizando um ambiente Redis, atualize o worker antes da API para que ele leia os novos
  envelopes criptografados e os jobs antigos (`backend.md` §4.12).
  (_doc-lib/coolify.md#databases.)

**Conferência de produção pelo script do kit**: `scripts/prod-check.sh <api> <web> <sha>` espera até 2 min,
confere `/health-check` 200 e `commit == sha` nos dois apps (a API no `GET /version`, o frontend no
`/revision.txt`, `architecture.md` §7), e o agente cola a saída no relato. O script é do kit
(`_templates/code/root/scripts/prod-check.sh`, só `sh` e `curl`; `DECISIONS.md` #1146): `sh scripts/prod-check.sh
https://api.<dominio> https://<dominio> "$(git rev-parse origin/main)"`, sai 0 com as quatro linhas `ok`, 1
com o que cada rota respondeu quando a espera acaba. Nada do hook, do build ou do deploy o chama.

**Readiness é comando, não rota** (`DECISIONS.md` #1025): `node ace health:ready` confere banco, Redis, bucket
e migrations sem pendente, e entra no fim do *Post-deployment command*; o efeito do exit diferente de zero
no Coolify se confere na doc dele antes de ligar (peça de kit prevista: lote AA).

**Backup** (`DECISIONS.md` #1038): primeiro se confere se o backup agendado do Coolify cobre banco e storage
juntos, com restauração ensaiada; só se não cobrir, o comando `backup:run` do kit.

**Chave de ENV renomeada ou removida** entra no `CHANGELOG.md` como `QUEBRA:` com o par antigo → novo, e o PR
lista a troca a fazer no Coolify. O sync guarda no manifesto (`env` em `.maiyu/kit-extension-points.json`) as
chaves do catálogo que o projeto já teve; a que saiu do `.env.example` e do catálogo sem uma linha `QUEBRA:`
que a cite em `docs/CHANGELOG.md` é `env-quebra:` no `--check`, e continua lembrada até a linha existir
(`envKeysSeen` em `scripts/sync-to-project.mjs`, `DECISIONS.md` #1143).

### 8.4 `docker-compose.yml`

Só infraestrutura local (banco, MinIO e, com a fila, Redis), em `backend/`. A aplicação roda fora
dele (`pnpm dev`). **O kit traz o arquivo** (`_templates/code/backend/docker-compose.yml`, ponto de
extensão, `DECISIONS.md` #769): o sync o cria se faltar, com as portas do projeto, e nunca o reescreve.

- **Serviços:** `database` (`postgres:18-alpine`, volume em `/var/lib/postgresql`, que é onde a
  imagem 18 guarda o `PGDATA`), `minio` (compilado de `backend/infra/minio/`) e `minio-setup`; `redis`
  (`redis:8-alpine`) só onde o bloco opcional `mail` está ligado (o trecho `# --- optional: mail ---`
  sai do arquivo sem ele). O banco da suíte, `app_test`, nasce de `backend/infra/postgres/` montado em
  `/docker-entrypoint-initdb.d`, na primeira subida do volume vazio.
- **Credencial do banco local:** `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` são literais no
  compose, `app`/`app`/`app`, iguais ao padrão do `DATABASE_URL` do `.env.example`
  (`postgres://app:app@localhost:<porta>/app`). É credencial só desta máquina, publicada só em
  `127.0.0.1`, nunca segredo de produção: não ganha chave no catálogo de ENV (#417). Nada de `trust`
  (`POSTGRES_HOST_AUTH_METHOD` fica sem valor; a imagem só confia no socket de dentro do container),
  porque o bind em loopback não substitui a senha. Página da imagem: Docker Hub `postgres`, conferida
  pela fonte que o Hub publica (`github.com/docker-library/docs`, `postgres/content.md`) em 2026-11-13;
  `hub.docker.com` não abriu na sessão.
- **Portas:** toda porta com bind em `127.0.0.1` (`127.0.0.1:5433:5432`), nunca na rede toda; nome de
  container e volume prefixado com o projeto; imagem mantida (nada de imagem extinta ou sem tag de
  versão).
- **Portas da casa** (`DECISIONS.md` #355 e #769): a tabela é dado, numa cópia só, `PROJECT_PORTS` em
  `scripts/kit-manifest.mjs` do upstream, chaveada pelo escopo do `shared/` (`@<projeto>/shared`).
  O sync troca `__PORT_DATABASE__`, `__PORT_STORAGE__`, `__PORT_CONSOLE__` e `__PORT_REDIS__` no
  compose e nos `.env.example` que cria (`DATABASE_URL`, `STORAGE_ENDPOINT`, `STORAGE_PUBLIC_URL`
  comentada); depois de criados, os valores são do projeto. Projeto sem linha não recebe nenhum dos
  três (`falta:`), porque porta chutada colide com a de outro projeto na mesma máquina: projeto novo
  pega a próxima linha livre, no upstream, antes do primeiro sync.

**MinIO só para teste; produção é S3 ou R2** *(decisão do dono; `DECISIONS.md` #209 e #210)*

- **MinIO jamais vai para produção.** Ele existe só no `backend/docker-compose.yml`, para dev e para
  os testes e2e (máquina e sessão de agente). Produção usa **S3** ou **R2**, pelo driver da
  FlyDrive (`_doc-lib/flydrive.md#services/s3`, `#services/r2`). `Dockerfile-production`, compose de
  produção, workflow de deploy e `docs/ENV.md` de produção nunca citam MinIO. O `pattern:check` do
  kit (`minio-outside-local`, `DECISIONS.md` #771) reprova `minio` em `backend/`, `frontend/` e
  `shared/`: em qualquer linha do `Dockerfile-production` e de JSON, e no código TypeScript fora de
  comentário. Fica fora o que é teste ou ferramenta local por definição e nunca serve produção:
  `backend/docker-compose.yml`, `backend/infra/minio/`, specs (`*.spec.ts`, `*.test.tsx`),
  `backend/tests/`, `frontend/e2e/` e o `scripts/` de cada app. O comentário que descreve o ambiente
  local ("MinIO no dev e no e2e") passa; o código que depende de MinIO, não.
- **Agente e teste sobem o compose antes dos e2e**: `docker compose -f backend/docker-compose.yml up -d`
  e só então `test:e2e` do backend e do frontend; os endpoints de upload (`create`, `parts`,
  `complete`, leitura assinada) são exercitados contra ele. Na sessão de nuvem o `scripts/cloud-setup.sh`
  da régua inicia o `dockerd`.
- **A imagem é compilada do código-fonte numa release fixa.** O repositório comunitário do MinIO
  está sem manutenção e só distribui código-fonte (README oficial em
  `raw.githubusercontent.com/minio/minio/master/README.md`, conferido em 2026-10-14), e a imagem
  `minio/minio` saiu do Docker Hub (`pull access denied ... repository does not exist`, testado em
  2026-10-14). **Validado em 2026-10-14**: `minio` e `mc` compilados das releases abaixo, imagem
  montada, setup rodado e as regras de `backend.md` §5.4 provadas contra ele (resultado na tabela de
  lá). O build precisa de `proxy.golang.org`, `sum.golang.org` e `storage.googleapis.com` na rede.

```dockerfile
# backend/infra/minio/Dockerfile — teste local; nunca produção
FROM golang:1.24-alpine AS build
ARG MINIO_RELEASE=RELEASE.2025-10-15T17-29-55Z
ARG MC_RELEASE=RELEASE.2025-08-13T08-35-41Z
RUN apk add --no-cache git
ENV CGO_ENABLED=0
RUN git clone --depth 1 --branch "$MINIO_RELEASE" https://github.com/minio/minio /src/minio \
 && cd /src/minio && go build -trimpath -o /out/minio .
RUN git clone --depth 1 --branch "$MC_RELEASE" https://github.com/minio/mc /src/mc \
 && cd /src/mc && go build -trimpath -o /out/mc .

FROM alpine:3.22
COPY --from=build /out/minio /out/mc /usr/local/bin/
ENTRYPOINT ["minio"]
```

O `minio` e o `minio-setup` estão no modelo do kit (`_templates/code/backend/docker-compose.yml`); o
setup lê o `.env` do backend (`env_file`) para `STORAGE_*`; o root do MinIO (`MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`) é literal de `x-minio-root` no compose, fora do `.env` (`DECISIONS.md` #783).

`backend/infra/minio/minio-setup.sh` (rodado e conferido em 2026-10-14; a limpeza de multipart do MinIO
é por ENV, `MINIO_API_STALE_UPLOADS_*` em `internal/config/api/api.go`, não por `mc ilm`):

```sh
#!/bin/sh
set -eu
mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
mc mb --ignore-existing "local/$STORAGE_BUCKET"
mc anonymous set none "local/$STORAGE_BUCKET"
cat > /tmp/app-policy.json <<JSON
{ "Version": "2012-10-17", "Statement": [{ "Effect": "Allow",
  "Action": ["s3:GetObject","s3:PutObject","s3:DeleteObject","s3:AbortMultipartUpload","s3:ListMultipartUploadParts"],
  "Resource": ["arn:aws:s3:::$STORAGE_BUCKET/*"] }] }
JSON
mc admin policy create local app-rw /tmp/app-policy.json || true
mc admin user add local "$STORAGE_KEY" "$STORAGE_SECRET"
mc admin policy attach local app-rw --user "$STORAGE_KEY" || true
```

- A aplicação usa `STORAGE_KEY`/`STORAGE_SECRET` (usuário de escopo mínimo), nunca o root; o root
  só existe para o setup. Valores de teste no `.env.test`, nunca credencial real.
- A espera pelo MinIO é pelo bucket existir (§7, backend, passo 3).
- CORS: no MinIO é global (`MINIO_API_CORS_ALLOW_ORIGIN`); no R2 e no S3 é por bucket, com `ETag` em
  `ExposeHeaders`. O teste local prova o fluxo; o CORS de produção fica conferido em `docs/SECURITY.md`.

---

## 9. `.github` *(opinião da casa)*

- **Sem `.github/workflows/`** (§8.1, `DECISIONS.md` #298).
- **Proteção de branch em `main` e `develop`** (`DECISIONS.md` #298): só aceitam merge por PR, sem
  push direto (nem do dono) e sem check obrigatório do Actions, que não existe mais. Quem segura o
  PR é o hook local e a rodada de suítes da sessão, com o resultado no corpo do PR (§7). Configura-se
  no GitHub (Settings, Branches, ou Rulesets), fora do repositório: o sync não alcança, e o agente
  confere ao entrar no projeto (`gh api repos/<dono>/<repo>/branches/main/protection`). Check
  obrigatório que sobrou de um workflow apagado trava todo PR para sempre e sai da regra (página
  oficial do GitHub não conferida).
- **Dependabot** (`.github/dependabot.yml`): um bloco `npm` por pacote do workspace e um
  `docker`, sem o ecossistema `github-actions`, porque não há workflow (`DECISIONS.md` #355); semanal, `open-pull-requests-limit: 5`, um grupo para patch. Major do
  TypeScript ignorada (§0); major do `mongodb` passa normalmente. *Comportamento do Dependabot com
  pnpm workspace: página oficial não conferida.* O arquivo é o `_templates/code/root/.github/dependabot.yml`
  do kit, que chega pelo sync (o bloco `docker` cobre também `/backend/infra/minio`); a régua não o copia.

- **`.gitignore` na raiz**, obrigatório, cada bloco com um comentário dizendo o motivo. Ignora
  `node_modules/`, `build/`, `.output/`, `.env` (o `.env.example` e o `.env.test` são versionados,
  `backend.md` §6), `src/paraglide/`, `project.inlang/cache/` (o `.gitignore` aninhado que o inlang gera nem sempre aparece; relato do jhollyfer.com.br), relatório de teste e de Playwright, `frontend/playwright/.auth/` (sessões e `accounts.json` com a senha das contas do E2E, §7; o kit leva o `frontend/.gitignore` que o cobre), e o que a árvore declara
  fora dela: `.idea/`, `.vscode/`, `.claude/worktrees/`, pastas de resultado, e
  `CLAUDE-SECURITY-*/` (relatório de varredura com cenário de exploração não vai para o histórico,
  §10.4).
- **Artefato gerado é commitado e conferido por `--check`**: `openapi.json` e
  `schema.generated.ts` (`openapi:check`), `authz-baseline.json` (`authz:check`),
  `routeTree.gen.ts` (a rodada antes do PR faz o build e reprova `git diff --exit-code` no arquivo, §7). Saída de
  compilador que todo build regenera (`src/paraglide/`, `.output/`, `build/`) não é commitada.

---

## 10. Pronto, revisão e depuração *(opinião da casa)*

Processo das etapas 5 a 7 do `AGENTS.md`. As skills (`systematic-debugging`,
`verification-before-completion`, `code-review`) executam; esta seção diz o que conta como feito.

### 10.1 Definição de pronto

- **Pronto é prova executada no `HEAD` atual.** Cada critério de aceite tem um teste ou comando,
  rodado depois da última mudança, com o comando e o resultado mostrados. Resultado anterior só vale
  se o repositório não mudou desde então.
- **Quatro estados por portão** (lint, typecheck, `pattern:check`, unit, e2e, build): passou,
  falhou, não executado, bloqueado. "Não executado" exige a tentativa registrada (comando + erro,
  como `docker ps` sem daemon); sem tentativa, o portão está não verificado e "pronto" não se diz.
  Falha que já existia fora do diff vira nota com referência, não bloqueio.
- **E2E só na fase final do plano** *(decisão do dono, `DECISIONS.md` #212)*: numa sessão que executa um plano (aplicar o padrão, migração, feature em várias fases), as
  fases constroem padrão, organização e arquitetura com **unitário** (TDD, `domain.md` §6), lint,
  typecheck, `pattern:check` e `depcruise`; o compose de teste não sobe e o `test:e2e` não roda. A
  **última fase do plano** sobe o compose (`docker compose -f backend/docker-compose.yml up -d`, §8.4),
  escreve ou ajusta os E2E que faltam (tabela de `backend.md` §5.4 inclusive) e roda `test:e2e` do
  backend e do frontend sobre o todo. Falha ali volta como tarefa da fase dona, não como remendo no
  teste. **Exceção da fase 0** (`DECISIONS.md` #242): plano que mexe em código que já existe
  (aplicar o padrão, migração, refatoração) abre com uma fase 0 que sobe o compose uma vez, escreve
  ou confere os E2E de caracterização dos fluxos críticos que o plano toca (cadastro, login,
  dinheiro, permissão, webhook) e registra o resultado como linha de base. As fases do meio seguem
  só com unitário; a final roda tudo e compara com a linha de base. Fora de plano, toda branch roda as suítes uma vez antes do PR (§7).
- **E2E nunca chama a API de produção** (`DECISIONS.md` #775): o `pnpm build` do frontend lê o
  `.env.production` versionado e embute os `VITE_*` de produção, e a SSR da rodada chamaria a API
  real (academy, 2026-11-11: 30 falhas falsas por CORS; curupira: todos os specs). Por isso o build
  faz parte da rodada: o `webServer` do app no `e2e/playwright.config.ts` do kit roda
  `pnpm run build && node .output/server/index.mjs` com `VITE_API_URL=http://localhost:3333` e
  `VITE_SITE_URL=http://localhost:3000` no env (`E2eEnv.localBuild`). O env do processo vence os
  `.env.*` (_doc-lib/vitejs.md#env-and-mode, https://vite.dev/guide/env-and-mode). Ninguém passa
  esses valores à mão e nenhum `.output/` antigo é reaproveitado. A exceção é um servidor que já
  esteja de pé na porta 3000 fora do CI (`reuseExistingServer`): ele precisa ter sido subido pela
  própria rodada ou com o mesmo env.
- **Critério atrás de ENV, sem instância real que se possa exercitar com segurança** (produção, por
  exemplo): prova-se pelo mecanismo de gating já exercitado em outro ambiente, e o relatório diz
  que é evidência indireta, não execução direta.
- **Pronto é a rodada antes do PR verde e, depois do merge na `main`, o deploy do Coolify concluído
  com o healthcheck verde**, os dois feitos ou acompanhados pelo agente até o fim e relatados (§6,
  §7, §8.3, `DECISIONS.md` #298): a rodada de §7 no `HEAD` empurrado, com o resultado no corpo do PR,
  prova portões e suítes; o deploy `finished` no Coolify e o `/health-check` de cada app respondendo
  `200`, com o `GET /version` da API respondendo o commit do merge, provam que o merge virou entrega.
  Vermelho em qualquer um é tarefa do agente na hora (§10.3).
- **Depois do primeiro deploy e de toda troca de infraestrutura** (recurso novo no Coolify, proxy,
  Cloudflare, Redis, domínio), pronto inclui a conferência em produção, feita pelo agente e
  relatada com o comando e o resultado (`DECISIONS.md` #296):
  - `curl -fsS <endereço>/health-check` da API e do frontend, `200` nos dois;
  - `curl -fsS <api>/version`: o `commit` é o do merge que acabou de entrar (`DECISIONS.md` #963). `null` é
    imagem construída sem o valor (falta `GIT_COMMIT=$SOURCE_COMMIT` no recurso do Coolify); outro SHA é o
    deploy que não trocou o container. O frontend responde o mesmo commit no corpo de `/revision.txt`; os
    dois health e os dois commits saem de uma vez por `sh scripts/prod-check.sh <api> <web> <sha>` (§8.3);
  - preflight CORS com credenciais: `curl -i -X OPTIONS <api>/<rota de escrita>` com `Origin` do
    frontend e `Access-Control-Request-Method: POST`, esperando `Access-Control-Allow-Origin` igual à
    origem (nunca `*`) e `Access-Control-Allow-Credentials: true`;
  - tempo de um `POST` de cadastro com corpo inválido: `422` em menos de um segundo. Lento aí é a
    requisição presa antes da validação (Redis, banco, proxy);
  - login de verdade com a conta do dono, pelo navegador ou pelo `curl` com o cookie, e uma rota
    privada respondendo depois dele.
  O E2E local não substitui essa conferência: ele roda sem Cloudflare, Redis de produção nem
  Coolify, e uma suíte E2E inteira verde convive com cadastro e login quebrados em produção.
- **Validação em produção só com conta demo ou de teste** *(decisão do dono, `DECISIONS.md` #834)*:
  o agente usa conta de demonstração ou de teste (`E2E-` no nome, `@example.com` no e-mail) e nada
  de gente real. Não paga Pix (a cobrança de teste é recusada na conferência, nunca confirmada);
  nunca roda `e2e:cleanup` contra produção (ele apaga por marcador e por conta, §7);
  não baixa comprovante nem documento real, de nenhum usuário.
- **Verificar não amplia escopo**: ao verificar não se edita produto nem se acrescenta teste fora do
  critério. Achado vira linha em `docs/TASKS.md`.
- **Atalho de teste é proibido** e cobrado (§4, §7): `.only`, `.skip` ou `test.fixme` sem motivo e
  tarefa, `.pin()` do Japa esquecido, asserção afrouxada, `--no-verify`, `if (process.env.CI) return`.
  Enfraquecer teste para passar é a regra de `domain.md` §10.
- **Japa**: `tests/bootstrap.ts` registra `disallowPinnedTests({ disallow: Boolean(process.env.CI) })`
  (de `@japa/runner/plugins`) em `plugins`. Com `.pin()` esquecido, o runner roda só o teste fixado
  e a rodada fica verde sem a suíte; com `CI=1` (§7) o plugin reprova (_doc-lib/japa.md#docs/filtering-tests).
- Entrega sem `// TODO` sem dono, sem `// ...` e sem stub no lugar do que foi pedido.

**Evidência no PR** *(decisão do dono, `DECISIONS.md` #791)*: todo PR leva evidência testada, não só a
contagem de testes. Esta é a casa única da regra; §6, §7 e o `AGENTS.md` apontam para cá.

- **O que conta:** a saída real dos comandos (check, unitário, funcional, E2E, `docker build` e
  `docker run` com o `/health-check`) mais a evidência do fluxo que o usuário percorre:
  - mudança de tela: print antes e depois em desktop e celular (Playwright, `deviceScaleFactor: 2`),
    e gif ou vídeo curto quando o fluxo tem mais de um passo (o `video` do Playwright ou a sequência
    de prints);
  - mudança de API: a requisição e a resposta reais (curl ou o funcional), com o status;
  - deploy: o log do boot e o `/health-check`;
  - mudança só de régua ou doc: os testes dos scripts e o `--check`.
- **Gerada na sessão, rodando de verdade.** Print de mock, de outra branch ou feito à mão não vale.
  Cada evidência diz o commit em que foi tirada.
- **Onde fica: no próprio PR, sem ir para a `main`.** As evidências entram na branch do PR num commit
  `test(evidencias): <assunto>`, na pasta `.evidencias/<número-do-PR>/` (print, gif, log em `.txt`).
  A **descrição do PR (o markdown do corpo)** mostra cada uma embutida, numa seção `## Evidências`:
  print e gif como imagem (`![tela X, desktop](https://github.com/<owner>/<repo>/blob/<sha>/.evidencias/<n>/<arquivo>?raw=true)`,
  pelo sha desse commit, que é link permanente) e a saída de comando colada em bloco de código. Link
  para arquivo sem a imagem aparecer na descrição não conta. O último commit
  antes do merge, `chore(evidencias): retira os arquivos do PR`, apaga a pasta: o histórico guarda,
  a `main` fica limpa e o repositório não incha. Quem faz o merge confere que a pasta saiu
  (decisão do dono de 2026-11-19, que troca a branch órfã da primeira versão da #791).
- **Sem dado real.** Nenhuma evidência mostra segredo nem dado pessoal; use as contas de E2E do kit.
  Vale em dobro no adacaibs, que tem dado real.
- **PR sem evidência não sai do rascunho**, e quem faz o merge confere antes.
- **Verificação independente:** o verificador anexa a evidência dele, não a do autor.

### 10.2 Revisão de código

- **Ferramenta primeiro, olho depois**: `check` e os testes do diff rodam antes da leitura. O que
  lint, typecheck, `pattern:check` e `authz:check` pegam não vira comentário; achado determinístico
  (padrão proibido, nome) vira regra de lint ou de `pattern:check` no mesmo ciclo.
- **Duas trilhas, dois relatórios**: régua (`_standards/`, `docs/RULES.md`, `code-pattern`) e spec
  (`.specs/features/<f>/spec.md` ou a linha de `docs/TASKS.md`), sem fundir nem reordenar. Sem spec,
  a trilha diz "sem spec".
- **Evidência ou silêncio**: achado interno cita `arquivo:linha` relido; achado sobre biblioteca cita
  a entrada da `_doc-lib` e a página oficial (`DECISIONS.md` #114).
- **Decisão sem contrato é bloqueador**: uso de biblioteca novo ou mudado no diff (API, opção,
  padrão) sem a página oficial citada no commit, no PR ou no comentário de "por quê" volta para o
  autor. O revisor abre a mesma página antes de aprovar. Duplicação cita os dois lugares.
  Afirmação de PR ("corrige a corrida") sem teste que falha antes e passa depois vira pergunta.
- **Ordem de leitura**: correção e dado, segurança, manutenção, desempenho, estilo.
- **Segurança**: injeção (SQL, NoSQL, comando), XSS, CSRF, falha de autenticação e de autorização
  (posse do recurso, 404 quando a existência é segredo, `backend.md` §4.6), segredo ou credencial
  no código, desserialização insegura, path traversal em nome de arquivo do storage, SSRF em URL
  vinda do usuário, upload sem teto de tamanho e tipo.
- **Desempenho**: N+1 (relação lida em laço sem `preload`), consulta ou laço sem limite (listagem
  sempre paginada), índice ausente para o filtro novo, recurso que não é liberado.
- **Correção**: entrada vazia, nula e no limite; corrida e concorrência (idempotência por índice
  único, não por `find` antes do `insert`); erro propagado como `Either`, nunca engolido.
- **Bypass que o revisor procura**: `eslint-disable` e `@ts-expect-error` sem motivo ao lado,
  `as unknown as`, `!`, `catch` que engole, `.skip`, retry em volta de bug determinístico, número ou
  texto mágico de regra de negócio, `TODO` sem dono, código comentado.
- **Severidade e veredito**: bloqueador (perda de dado, auth, dinheiro, migration irreversível, PII
  em log) pede mudança; "deve corrigir" comenta; detalhe tem no máximo 5 comentários inline, o resto
  contado; problema pré-existente só no resumo. Rodada 1 completa; a seguinte só confere a correção
  e o que ela introduziu; a terceira fecha (corrigido, tarefa ou fora da thread). Aprova-se quando o
  diff melhora o código, mesmo imperfeito.
- **Voz**: primeira linha diz problema e local (`arquivo:linha: problema. correção.`); correção
  mais barata primeiro (helper do projeto, stdlib, plataforma, dependência instalada, código novo);
  sem elogio, sem emoji, em pt-BR.

### 10.3 Depuração

- **Sem laço vermelho, sem hipótese.** Antes de ler código para teorizar, existe um comando já
  executado que reproduz o sintoma exato: determinístico, em segundos, sem humano. Ordem de
  costura: teste na camada (unitário do use-case com repository em memória, E2E da ação, spec
  Playwright), `curl` contra o servidor de dev, script de replay, `git bisect run`.
- **Minimizar, depois 3 a 5 hipóteses falsificáveis** ("se X é a causa, mudar Y faz sumir"),
  mostradas ao dono antes de testar; uma variável por vez.
- **Log temporário com prefixo único** (`[DEBUG-a4f2]`), removido por `grep` antes do commit; o
  `no-console` (§4) pega o esquecido. Saída mostrada é redigida: segredo vira `<REDACTED>`.
- **Teste de regressão antes do fix, na costura certa**: bug de costura (middleware, policy,
  serialização) no E2E da ação; bug de regra no unitário da entidade ou do use-case. Sem costura que
  reproduza o padrão real, é achado de arquitetura (`docs/TASKS.md`), não teste raso.
- O commit `fix(...)` diz a causa confirmada no corpo.
- **Regressão de desempenho**: medir antes (baseline com `performance.now`, `EXPLAIN`, trace do
  navegador), bisect depois. Log não mede.


### 10.4 Varredura de segurança com `claude-security` *(opinião da casa)*

Plugin oficial `claude-security@claude-plugins-official` (`AGENTS.md`, "Plugins obrigatórios").
Roda dentro da sessão, com as permissões dela; serve para código da casa, não para repositório de
terceiro.

- **Ao entrar num projeto** para aplicar o padrão: "Scan codebase" do repositório inteiro, esforço
  `medium` ou mais. Cada achado confirmado vira linha em `_findings/<projeto>.md` no upstream (seção
  de segurança, com a severidade do relatório) e, no projeto, linha de prioridade Alta em
  `docs/TASKS.md`.
- **Antes do PR**, "Scan changes" em `high` quando o diff toca a borda: rota, middleware, sessão ou
  cookie, policy, validator, upload, webhook, ENV, SQL ou consulta crua, dependência nova. O resto
  do diff fica com a revisão de §10.2.
- **Patch sugerido não se aplica como veio**: entra pelo fluxo normal, com teste que falha antes e
  passa depois (`superpowers:test-driven-development`), `code-pattern` e `check`. A forma da
  correção é a da régua (`backend.md` §4.10, §5.4, §5.5), não a do patch.
- **Relatório fica fora do git**: `CLAUDE-SECURITY-<timestamp>/` está no `.gitignore` (§9). O que
  sobrevive é a linha em `docs/TASKS.md` ou `docs/SECURITY.md`, com arquivo e linha, nunca o
  cenário de exploração nem valor de segredo.
- Falso positivo sai com motivo, como em `_findings/README.md` (`descartado: <motivo>`).

### 10.5 Modelo por papel: Fable orquestra, Opus faz, Haiku busca *(opinião da casa, `DECISIONS.md` #857, que revê a #853)*

| Papel | Modelo | Faz | Não faz |
|---|---|---|---|
| Regente geral e regente de projeto | **Fable 5.2** (`claude-fable-5-2`) | plano, divisão em fatias, briefs, decisões pesadas (arquitetura, segurança, migração de dado, `the-jury`), revisão final difícil, integração e merge | código de produção, correção, ajuste |
| Sub-sessão e subagente que implementa, corrige, ajusta ou verifica | **Opus 5.5** (`claude-opus-5-5`), esforço `high` | construção (etapa 4), correção (5), verificação (6) e revisão (7); o verificador é outro Opus, nunca o autor (§10.1) | plano do projeto, decisão de arquitetura sem a regente |
| Busca, `grep`, consulta de doc, auditoria de diff | **Haiku 5.5** (`claude-haiku-5-5`) | os agentes só de leitura de `.claude/agents/` (`search`, `grep`, `docs`, `audit`), que o sync espelha | editar |

Sonnet não tem papel na casa. Com Opus executando, o advisor deixa de ser necessário; se a sessão tiver
um, ele não substitui o verificador independente.

Como se cobra:

- **Sessão:** o dono cola à mão, no `settings.json` do usuário ou do projeto; o agente não edita esse
  arquivo:

  ```json
  {
    "model": "opus",
    "env": {
      "ANTHROPIC_DEFAULT_OPUS_MODEL": "claude-opus-5-5",
      "ANTHROPIC_DEFAULT_HAIKU_MODEL": "claude-haiku-5-5"
    },
    "modelSettings": { "opus": { "effortLevel": "high" } }
  }
  ```

  O `effortLevel` do Opus 5.5 vai em `modelSettings` (https://code.claude.com/docs/en/model-config). As
  `ANTHROPIC_DEFAULT_*` fixam a versão; trocar vira decisão registrada. O modelo de cada subagente vem
  do parâmetro da chamada ou do `model` do frontmatter. Ordem da doc: parâmetro da chamada > `model` do
  frontmatter > `CLAUDE_CODE_SUBAGENT_MODEL` > modelo do pai.
- **Subagente:** quem implementa, corrige ou verifica recebe `model: "opus"` na chamada; busca e
  leitura vão aos agentes Haiku da casa.
- **Sessões orquestradas (§10.7):** a regente geral e a de cada projeto rodam em Fable
  (`create_session` com `model: "claude-fable-5-2"`), e só planejam, decidem, distribuem, revisam e
  integram. A sub-sessão (shared, backend, frontend, verificador) nasce com `create_session` e
  `model: "claude-opus-5-5"` explícito (sem o campo herda o modelo de quem a criou) e **é criada pela
  regente do projeto, nunca pela geral**, para ficar aninhada a ela (lição de 2026-11-16). Sub-sessão no
  modelo errado é recriada pelo brief (`docs/MEMORY.md`, branches, PRs); a antiga só é arquivada depois
  de conferido que não tem nada só local. A regente confere o modelo pelo `get_session`
  (`session_context.model` e `external_metadata.last_served_model`).

#### Code Mode (opcional, só na máquina do dono)

`CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1` no `env` do `~/.claude/settings.json` (a variável é ignorada em
settings de projeto), Claude Code v2.1.323 ou mais novo. Vale só na sessão interativa `claude` do
terminal: não funciona em `-p`, no Agent SDK, no VS Code, no Desktop nem em sessão de nuvem. Por isso
nenhuma regra da casa depende dele.

Conferido em 2026-11-19: `https://code.claude.com/docs/en/advisor.md` (advisor, modelos aceitos,
herança, desligar), `https://code.claude.com/docs/en/sub-agents.md` (ordem do modelo, frontmatter),
`https://code.claude.com/docs/en/model-config.md` (aliases, fixar versão, `effortLevel`),
`https://code.claude.com/docs/en/settings.md` (`advisorModel`, `env`) e
`https://code.claude.com/docs/en/code-mode.md` (Code Mode).

### 10.6 Suíte que não leva horas *(opinião da casa, a partir de Twenty, n8n, Medusa, Cal.com, Payload e Immich; `DECISIONS.md` #253)*

Qualidade é toda rota e toda jornada crítica provadas; tempo é o que decide se a prova roda. Os seis
projetos fazem o mesmo, e a casa adota:

| Peça | Regra | Contrato |
|---|---|---|
| Banco | sobe **uma vez** por execução (compose ou `globalSetup`), migra e semeia uma vez; cada worker ganha um clone: no Postgres, `CREATE DATABASE <worker> TEMPLATE <base>`; no Mongo, banco próprio do worker, limpo por `deleteMany` entre arquivos e reaplicando o seed salvo | `_doc-lib/vitest.md#config/globalsetup`; `_doc-lib/japa.md#docs/test-suites` |
| Aplicação | o kernel sobe uma vez por worker e a rota é chamada por `inject`/`supertest`, sem porta aberta; `isolate: false`, e o spec que suja estado global vai para um projeto isolado à parte | `_doc-lib/vitest.md#config/isolate`, `#improving-performance` |
| Redis e fila | um prefixo por worker (`test:<worker>:`), a mesma regra de namespace de `backend.md` §5.7 item 15; nada de uma instância de Redis por fatia | `backend.md` §5.7 |
| Paralelismo | vários workers (`maxWorkers`), cada um no seu banco e no seu prefixo | `_doc-lib/vitest.md#config/maxworkers` |
| Rodada antes do PR | suíte inteira **uma vez por branch**, antes do PR (§7); shards (`--shard=i/N` no Vitest, no Japa e no Playwright) só quando a rodada passar do tempo aceitável; reexecução só do que falhou (`--last-failed` no Playwright) | `_doc-lib/vitest.md#improving-performance`; `_doc-lib/playwright.md#docs/test-sharding`; `_doc-lib/japa.md#docs/filtering-tests` (shard na mesma máquina tem banco, cache e porta próprios) |
| Navegador | Playwright só nas jornadas críticas (login, dinheiro, a feature principal), login reaproveitado por `storageState` e dado criado pela API, não clicado | `_doc-lib/playwright.md#docs/auth`, `#docs/test-parallel` |
| Tela e componente | Vitest + Testing Library com rede mockada (MSW ou `fetch` mockado); a resposta mockada passa pelo schema Zod de `shared/`, para o front quebrar quando o contrato mudar | `_doc-lib/vitest.md`, `_doc-lib/zod.md#basics` |

**Durante o trabalho, só o afetado; a suíte inteira uma vez, antes do PR.** Enquanto a branch anda, a
sessão roda o unitário, a integração **afetada** (`vitest run --changed origin/main`; no Japa,
`--files` dos specs tocados) e as jornadas Playwright da feature (`--only-changed origin/main`),
pelo script `test:changed` de cada app, que compara com `origin/main` (`DECISIONS.md` #348). Com a
branch pronta, a rodada de §7 roda as suítes inteiras uma vez e o resultado vai no corpo do PR
(`DECISIONS.md` #298). Sem Actions, essa rodada é a última prova antes do merge.

*MSW sem entrada na `_doc-lib`: não coberto; entra quando um projeto o adotar, com a página aberta.*

### 10.7 Orquestração de sessões e agentes *(opinião da casa; `DECISIONS.md` #364)*

Trabalho que passa de um projeto, ou de uma fase dentro de um projeto, é orquestrado: nenhum agente e
nenhuma sessão recebe um bloco grande sozinho. O defeito que isso evita é o agente que carrega uma fase
inteira, perde o contexto no meio, marca como pronto o que não fez e ninguém confere.

Camadas, cada uma com a sua ferramenta:

| Camada | Quem | Ferramenta |
|---|---|---|
| Regente geral (entre projetos e upstream) | a sessão em que o dono conversa | `send_message` para as regentes de projeto, quadro em `_standards/_map/<rodada>/QUADRO.md` |
| Regente do projeto | uma sessão por projeto (`create_session` com o repositório dele) | quebra cada fase do plano em itens, despacha, revisa, abre a PR; não executa item; roda em Fable 5.2 e é ela quem cria as sub-sessões em Opus 5.5 (§10.5) |
| Sub-sessões shared, backend, frontend e design | uma sessão por papel, abertas pela regente (`create_session`, mesmo repositório, Opus 5.5); projeto sem uma das pastas não tem a sub-sessão dela | executam todo item de resolução, correção e melhoria do seu lado, com seus subagentes; reportam à regente do projeto. Responsabilidades na tabela abaixo |
| Item G (fase 2 ou 3 do plano, feature) | subagentes do projeto | `tlc-plan` (plano aprovado pelo dono) e `tlc-implement` (lotes, verificador independente, provas por script) |
| Item P ou M | um subagente por item | `superpowers:subagent-driven-development`, worktree e branch próprias (#311) |
| Mapeamento ou auditoria em massa | fan-out de leitura | `Workflow` (fatia por projeto e lado, cético que tenta refutar cada achado grave, consolidação) |

Responsabilidade de cada papel na sessão orquestrada de projeto (`DECISIONS.md` #858). Cada um só
mexe no que é seu; o que cruza a fronteira volta à regente.

| Papel | Modelo | É dele | Não é dele | Métrica (portão da régua) |
|---|---|---|---|---|
| **Regente (orquestrador)** | Fable 5.2 | plano e fatias (`tlc-spec-driven`), briefs, ordem e paralelismo, decisões pesadas (`the-jury`), conversa com o dono, integração na `main`, `docs/TASKS.md` e `docs/MEMORY.md` | código de produção | toda fatia com veredito APROVADO de cada papel que ela toca antes da integração |
| **Shared** | Opus 5.5 | contrato de cada fatia em `shared/`: enums, schemas Zod, respostas, códigos de erro, com unitário; entrega primeiro e libera backend e frontend | rota, tela | `validators:check` verde, unitário do shared, zero `any`/`as`/`!` |
| **Backend** | Opus 5.5 | migration aditiva, domínio, repositório, use-case, policy, controller, validator VineJS (par do Zod), rota, OpenAPI e authz-baseline, auditoria e idempotência, unitário e funcional com isolamento A×B | contrato do `shared/`, tela | `check`, unitário, funcional com A×B e 403 por papel, `authz:check`, `openapi:generate` sem diff, `pattern:check` |
| **Frontend** | Opus 5.5 | rota e guarda de área, query/mutation (Tuyau no `request()` + schema do `shared/`), telas com as peças do kit, i18n nos idiomas do projeto, os quatro estados | regra de negócio, decisão visual sem o design | `check`, unitário, build, `pattern:check`, E2E na fase final |
| **Design (UI/UX)** | Opus 5.5 | `docs/DESIGN.md` e tema, pipeline craft (§10.11 de `frontend.md`), propostas com `craft-explore`, fluxo do usuário, `craft-critique`, axe, prints 1280/375; aprova ou reprova toda tela antes da integração | regra de negócio, peça do kit (vai ao upstream) | `craft-critique` sem bloqueio, axe sem serious/critical em claro e escuro, prints 1280/375, lista anti-slop de `frontend.md` §10.8 limpa |
| **Formulários** | Opus 5.5 | todo formulário: `FormShell` + React Hook Form + `zodResolver` com o schema do `shared/`, campos `Field*` do kit, par VineJS no backend, mensagens i18n, estados de envio, erro de campo vindo da API | regra de negócio, contrato novo | nenhum `<form>` ou input à mão, `use-field-validation` testado, erro 422 da API aparece no campo, `validators:check` verde |
| **Kit e componentes** | Opus 5.5 | fidelidade ao kit: sync, shadcn sobre Base UI, reuso das peças de `components/common` e `lib/`, ponto de extensão no lugar certo; defeito de kit vai à fila do upstream com arquivo:linha | editar arquivo do kit no projeto | `sync-to-project --check` zerado (`diverge`, `sobra`, `falta`, `env-diverge`, `extension-stale`, `migration-missing`), check de componentes (#806) verde, zero duplicata de peça do kit |
| **Segurança** | Opus 5.5 | `/claude-security` "Scan codebase" na entrada e "Scan changes" em `high` em toda fatia que toca rota, policy, sessão, upload, webhook, ENV ou SQL; `_findings/<projeto>.md`; segredo e dado pessoal; headers, CORS, rate limit e CSP do kit | aplicar patch sem TDD (passa à sub-sessão dona do arquivo) | zero achado alto ou crítico aberto, nenhum segredo ou PII versionado, catálogo de ENV igual ao do kit |
| **Documentação** | Opus 5.5 | `docs/` do projeto pela tabela de `documentation.md` §4 e §5 (PRD, USER-FLOWS, ARCHITECTURE, ENV, SECURITY, TEST-PLAN, DECISIONS, CHANGELOG, TASKS, MEMORY), rastreio RF/UC → teste, `AGENTS.md` dos apps, texto para humano pelo `humanizer` | padrão ou arquitetura (é do upstream) | cada arquivo de `docs/` em dia com o código, todo RF/UC do PRD com teste em `TEST-PLAN.md` §3, `CHANGELOG` `[Não lançado]` com o que o usuário percebe |
| **Verificador** | Opus 5.5, nunca o autor | roda as métricas do papel verificado, `code-pattern`/`audit` no diff | corrigir | veredito APROVADO ou REPROVADO com arquivo:linha, pelas métricas da linha do papel |

**Título de toda sessão e sub-sessão** (`create_session` e `set_session_title`): `[projeto][papel][slug]`, minúsculo e curto, sem espaço dentro do colchete. Papéis: `regente`, `shared`, `backend`, `frontend`, `design`, `forms`, `kit`, `sec`, `docs`, `verif`. Exemplo: `[commerce][backend][estorno-motivo]`. Quando a tarefa da sessão muda, o slug muda (`DECISIONS.md` #862).

Projeto pequeno pode juntar papéis numa mesma sub-sessão (formulários com frontend, documentação com a
regente, kit com frontend); a regente decide e registra no `docs/MEMORY.md`. A métrica de cada papel
não muda.

Regras:

- **Regente e uma sub-sessão por pasta, sempre (`DECISIONS.md` #425).** Todo projeto trabalha com a
  regente do projeto e uma sub-sessão fixa para cada pasta que ele tem: `shared/` (contrato: schema Zod,
  resposta, enum, código de erro, Money), `backend/` e `frontend/`. Toda resolução, correção e melhoria
  passa por elas. A regente não codifica: planeja, distribui, integra, manda verificar e cuida das PRs, e
  é a única que fala com a regente geral. Mudança de contrato nasce na sub-sessão shared, que a anuncia
  às outras antes do commit; backend e frontend confirmam e só então consomem. As três conversam direto
  (`send_message` com o `session_id` umas das outras) e copiam a regente em decisão de contrato,
  bloqueio e fim de item. Item fechado: push, PR em rascunho até o verificador, `docs/TASKS.md` e
  `docs/MEMORY.md` ("Parou em"), aviso às outras sub-sessões e à regente.
- **Um item por agente, escopo fechado.** Item G vira vários. Agente que edita usa worktree e branch
  próprias; ninguém faz commit do trabalho de outro.
- **Autor nunca verifica o próprio trabalho.** Todo item fecha com um verificador novo (o do
  `tlc-implement`, o revisor da `subagent-driven-development` ou o cético do `Workflow`).
  O brief do verificador manda rodar os scripts de Python com `PYTHONDONTWRITEBYTECODE=1` (o das skills,
  como o do `tlc-plan`, grava `__pycache__/` ao lado do script): o cache nasce no worktree de quem
  verifica e, sem isso, vira arquivo não rastreado que alguém commita por engano. A raiz do kit ignora
  `__pycache__/` e `*.pyc`, e o sync não os espelha (`DECISIONS.md` #439).
- **As sessões conversam.** A regente do projeto reporta à regente geral cada item fechado, bloqueio e
  pergunta para o dono por `send_message`; onde a sessão não consegue responder, a regente geral lê o
  transcrito (`list_events`). O estado de cada projeto fica no `docs/TASKS.md` dele, o geral no
  `QUADRO.md`.
- **Comando recusado: pare e relate, não reformule.** Recusa da trava de permissão, do modo automático
  ou de um hook (`maiyu-guard`, `git-guard`) é resposta, não obstáculo: o agente não troca o comando
  por script, arquivo, heredoc ou outro caminho que chegue ao mesmo efeito. Relata à regente, que leva
  ao dono; vale para todo brief de subagente (`DECISIONS.md` #373). A exceção é a recusa que prescreve a
  própria forma aceita sem mudar o risco (a trava de worktree que pede para dividir um comando encadeado
  em comandos simples dentro da worktree, ou caminho absoluto no lugar de valor calculado): seguir a
  forma pedida é permitido e se relata. Recusa por risco (privilégio, rede, código de fora, apagar,
  reescrever histórico, hook de guarda) nunca se contorna.
- **Lacuna de régua ou de kit nunca se corrige no projeto.** A regente do projeto manda para a regente
  geral; a correção sai no `maiyu-pattern` e volta pelo sync (#226).
- **O que um projeto resolve vira roteiro do próximo (`DECISIONS.md` #430).** Problema achado num
  projeto que pode estar em outro, e decisão que serve a mais de um, vão na hora para as regentes dos
  projetos afetados (`send_message`), com a causa, como se resolveu (commit ou PR) e como conferir lá;
  cópia para a regente geral, que repassa aos que a regente do projeto não alcançar e leva ao upstream
  o que for de régua ou de kit. Nenhuma sessão resolve de novo, de outro jeito, o que outro projeto já
  resolveu.
- **Segurança em paralelo, o resto em ordem.** A fase 0 de todos os projetos corre junta; as fases 1 a
  4 seguem a ordem do plano, uma regra de passagem por passo (`--check` limpo, `check` verde, suítes
  pesadas antes da PR).
- **Limites que nenhuma camada passa:** merge, rotação de credencial e reescrita de histórico são do
  dono; nenhuma PR, branch ou commit leva nome de agente (§6). Custo: o fan-out gasta mais token por
  tarefa e compra cobertura e verificação; tarefa pequena (até três passos) não se orquestra.

Ferramenta de terceiro (claude-flow/Ruflo, Agent Army e parecidas) não entra: o TLC cobre a porta de
verificação e a checagem de tarefa marcada como pronta sem prova, e as sessões e o `Workflow` cobrem o
paralelismo.

### 10.8 Execução por código: só a resposta entra no contexto *(opinião da casa, a partir de "Code execution with MCP" da Anthropic; `DECISIONS.md` #857)*

O agente não chama ferramenta por ferramenta trazendo cada saída para a conversa: escreve código que
chama as ferramentas no sandbox e devolve só o resultado. Seis regras:

1. **Ferramenta como arquivo, carregada sob demanda.** Schema de ferramenta, skill e doc entram quando
   a tarefa usa (ToolSearch, skill por nome, entrada do `_doc-lib`); nunca "por garantia".
2. **Filtrar antes de ler.** Saída grande (log, planilha, listagem, diff, resposta de API) passa por
   script no sandbox (`ctx_execute`, `ctx_batch_execute`, `rtk`) que conta, filtra ou corta; só o
   resumo ou as linhas que importam entram no contexto.
3. **Laço no código.** Esperar deploy, health, CI ou fila é script ou `Monitor` com condição de saída e
   limite de tempo; o modelo não acorda a cada verificação.
4. **Dado privado mascarado.** Log, dump ou export de produção passa por máscara no sandbox antes de
   entrar no contexto (`[EMAIL_1]`, `[PHONE_1]`, `[CPF_1]`, `[TOKEN_1]`); o dado real vai de ferramenta
   para ferramenta sem passar pelo modelo. Segredo nunca entra, nem mascarado.
5. **Guardar o que funciona.** Script que se repete vira `scripts/` ou skill **no upstream**, por PR,
   com `SKILL.md`; nunca skill solta no projeto (o sync espelha `.claude/skills/`, #226).
6. **Sandbox primeiro.** Tudo acima roda no sandbox do context-mode ou em processo isolado; shell cru
   com saída grande na conversa é desvio.

### 10.9 Economia nas sessões e sub-sessões *(opinião da casa; decisão do dono de 27/11, `DECISIONS.md` #920)*

O §10.5 diz quem faz o quê e o §10.8 diz como a saída entra no contexto. Este diz quanto cada sessão
gasta. Vale para regente e sub-sessão, e entra no brief de cada uma:

1. **Poucas ao mesmo tempo.** Os papéis do §10.7 continuam todos, mas no máximo três sub-sessões rodam
   ao mesmo tempo por regente; os outros papéis esperam a vez ou rodam como subagente da sub-sessão mais
   próxima (§10.7). A que terminou é arquivada; sessão ociosa ou de "leitura de referência" que já
   entregou o relatório não fica aberta.
2. **Mesma área, mesma sessão.** O trabalho seguinte de uma área vai à sub-sessão que já tem o contexto
   (`send_message`), não a uma nova. O brief aponta (arquivo:linha, sha, caminho do relatório); nunca
   cola conteúdo.
3. **Leitura pelo trecho.** Nada de arquivo inteiro: `grep -n` e o trecho. `_doc-lib`, só a entrada
   (`AGENTS.md`, "Leitura barata da doc"). Saída grande pelo §10.8.
4. **Busca no Haiku.** Busca, `grep`, consulta de doc e auditoria de diff vão aos agentes `search`,
   `grep`, `docs` e `audit` (§10.5).
5. **Teste no tamanho da fase.** Enquanto a fatia anda, só `check` e o unitário do que mudou. Antes do
   PR, as suítes que o §10.1 exige; num plano de várias fases, o E2E completo roda uma vez, na fase
   final, como o §10.1 manda. Rodar a suíte inteira a cada passo é desvio.
6. **Verificador no diff.** O verificador lê o diff do PR, não o repositório, e roda as métricas do papel
   verificado (§10.7); o relatório tem até dez linhas, veredito na primeira. A reverificação lê só o
   diff da correção e roda só as métricas que ela toca.
7. **Relatório curto.** Até cinco linhas por fatia: sha, o que entrou, o que ficou de fora, defeito de
   kit. Sem narrar passo. Para a regente acima vão só o sha de cada merge e o bloqueio real.
8. **Sem espera ativa do modelo.** Nada de `sleep`, de conferir de novo a cada turno nem de mensagem
   "ainda rodando": espera-se a notificação. Quando não há notificação (deploy, health, CI), a espera é
   script ou `Monitor` com condição de saída e limite de tempo (§10.8, regra 3).

## 11. `doclib:check`: a doc que vira regra *(opinião da casa sobre como cobrar a `_doc-lib`; `DECISIONS.md` #1080)*

A seção "Decisões que a doc impõe" de cada `_doc-lib/<lib>.md` é contrato (`AGENTS.md`, "Autoridade"). O
que dela se confere por texto vira regra, escrita no próprio arquivo da lib, e o kit a cobra no commit e
na sessão do agente. O resto continua na revisão.

### 11.1 Id de decisão

Cada bala da seção termina com o id `` `<lib>#<n>` `` (`zod#15`). O número não se reaproveita: decisão que
sai fica riscada (`~~...~~`) com o id. O id é o que commit, PR, comentário de "por quê" e achado citam,
junto da entrada (`_doc-lib/zod.md#v4/changelog`) e da URL oficial, que o checador tira da própria bala.
Lib que ganha o primeiro id ganha em todas as balas: o validador reprova bala sem id numa lib que já os tem.

### 11.2 Bloco ` ```doclib `

Logo abaixo do parágrafo de abertura da seção, um bloco cercado `doclib` com JSON (Node lê sem
dependência). `packages` liga a lib ao app: as regras só rodam no app cujo `package.json` declara um
deles. `rules` tem uma regra por decisão cobrável, uma por linha:

| Campo | Para quê |
|---|---|
| `id` | o id da bala (`zod#15`); uma regra por id |
| `kind` | um dos sete abaixo; conjunto fechado, sem regra em código |
| `severity` | `warn` lista e passa; `error` reprova o commit e o `check`, e o `maiyu-guard` nega a escrita (kinds estáticos) |
| `files` / `file` | glob relativo ao app (padrão `**/*.{ts,tsx,js,jsx,mjs,cjs}`); `ignore` tira caminhos |
| `when` | regex que o arquivo tem de conter para a regra valer (o import da lib, por exemplo) |
| `inStrings` | `true` quando o desvio mora dentro de string (classe, nome de campo, seletor): sem ele, em arquivo de teste o miolo das strings não conta, porque a fixture cita o código que testa |
| `fix` | a troca, curta, impressa no achado |
| `bad` / `good` | fixture: o `bad` tem de reprovar e o `good` passar; string, ou objeto para os kinds de JSON |
| `covered` | no lugar de `kind`: a regra já existe (`pattern-check/<id>`, `eslint/<trecho do config>`, `file/<caminho do kit>`, `doclib/<id>`) e não se reescreve |

| `kind` | Confere | Campos |
|---|---|---|
| `import-banned` | import de módulo proibido, ou de nomes dele | `module` (string, lista ou prefixo `x/*`), `names` |
| `pattern-banned` | regex que não pode aparecer (comentário não conta) | `regex`, `flags` |
| `pattern-required` | regex que o arquivo tem de ter | `regex` |
| `dep-banned` | dependência proibida no `package.json` do app | `deps` |
| `dep-version` | versão exata ou mínima | `deps`, `exact`, `min` |
| `json` | valor num JSON (tsconfig com comentário aceito); chave ausente passa, salvo `required: true`; valor herdado por `extends` não se julga | `file`, `path`, `equals` / `notEquals` / `matches`, `required` |
| `config-pattern` | regex num arquivo de config, banido ou exigido (`present: true`) | `file`, `regex` |

Fronteira com o resto: o que depende de **onde** o arquivo está (camada, pasta) é do `pattern:check`; o
que precisa de AST ou tipo é ESLint; o que é da **lib** (API, import, versão, opção) é do bloco. Decisão
que só a revisão julga não entra no bloco; fica no aviso de sessão e no checklist da revisão (§10.2).

**`doc:` no `pattern:check`.** A regra do catálogo do kit (`backend/scripts/pattern-check.rules.ts`) que **é**
uma bala de "Decisões que a doc impõe" declara `doc: ['<lib>#<n>']`, e o achado dela sai com uma linha a
mais, `doc lucid#4  _doc-lib/lucid.md#configuration  https://lucid.adonisjs.com/docs/configuration`, além
da seção de `_standards/`. A entrada e a URL vêm de `scripts/doclib-check.mjs --cite <id>...` da raiz, o
único leitor da `_doc-lib/`; projeto sem o runner vê o id e o arquivo da lib, e o check reprova igual. As
duas pontas se amarram, e o validador reprova uma sem a outra: `doc:` cujo id não é bala, `doc:` sem
`covered: pattern-check/<regra>` no bloco da lib, `covered: pattern-check/<regra>` sem o `doc:` de volta e o
mesmo id em duas regras. Regra da casa (`or-fail`, `vine-string-trim`, `minio-outside-local`) não tem
`doc:`: a decisão é de `_standards/`, não de bala da doc (`DECISIONS.md` #1132).

### 11.3 Onde roda

- `scripts/doclib-check.mjs` (kit, `_templates/code/root/`), sem dependência, lê a `_doc-lib/` local que o
  sync espelha. `pnpm doclib:check` (script da raiz, `node scripts/doclib-check.mjs`) roda nos arquivos
  versionados e entra no `check` da raiz, logo na rodada antes do PR (§10.1); `--app=<app>` filtra.
- `.husky/pre-commit` do kit roda `--staged` uma vez por commit, sobre o conteúdo do índice, antes do
  `check` de cada app, que não o chama de novo.
- `maiyu-guard`: no `Edit`/`Write` de arquivo que importa a lib, mostra uma vez por sessão os títulos das
  decisões dela com id; e nega a escrita que viola regra `error` de kind estático (`import-banned`,
  `pattern-banned`, `config-pattern`). O `--hook` responde num de quatro estados, cada um com o seu código
  de saída, e só o segundo nega a escrita:

  | `status` | Sai | O que o plugin faz |
  |---|---|---|
  | `ok` | 0 | escreve; tira o arquivo da lista dos sem conferência |
  | `denied` (regra violada) | 1 | nega a escrita com o id, a entrada e a URL |
  | `failed` (o hook falhou: bloco que não lê, exceção) | 2 | escreve, avisa o modelo e põe o arquivo na lista |
  | `timeout` (passou de 10 s; `--budget=<ms>`) | 3 | escreve, avisa o modelo e põe o arquivo na lista |

  Falha do próprio hook nunca nega escrita. A linha de status do plugin mostra a lista dos arquivos escritos
  sem conferência e some quando ela esvazia. O arquivo sai dela quando passa limpo numa escrita seguinte, ou
  quando a rodada inteira do `pnpm doclib:check` termina sem erro e o git o rastreia: a rodada lê
  `git ls-files`, então arquivo novo, fora do índice, continua listado até entrar no índice e a rodada rodar
  de novo (`DECISIONS.md` #1131, #1135).
- Upstream: `node scripts/doclib-rules-check.mjs` valida os blocos (id único e presente numa bala, kind,
  severity, regex que compila, `bad` que reprova e `good` que passa, `covered` que existe, com a regra do
  ESLint pelo nome inteiro). Cada `regex` e `when` roda num processo filho contra entradas adversariais de
  256 KB (letra, espaço, `\w`, o `bad` e o `good` repetidos) e um `a…a!` curto, e contra as **sementes do
  próprio padrão**: cada literal, a amostra de cada classe (`\d` vira `0`, `[x-z]` vira `x` e `z`) e cada
  sequência de literais seguidos, repetidos 28 vezes com cauda que falha e até 256 KB. O teto é de 50 ms de
  CPU por entrada (`process.cpuUsage`, a menor de três medidas: máquina ocupada não reprova regra boa), e o
  `vm` corta a entrada em 200 ms, então a rodada tem fim e lista todos os culpados. Reprova o quantificador
  ambíguo (`\w*x`, `(a+)+$`, `(x+x+)+y`, `(\d+)*x`) e a classe que não exclui o começo do próprio padrão
  (`<Tag[^>]*\bprop` é quadrática em `<Tag<Tag…`; escreva `[^<>]*`) (`DECISIONS.md` #1130).
  O runner não tem regex que atravesse a cláusula de import nem máscara quadrática, e lista os arquivos com
  `git ls-files -z` (nome com acento entra).
  `--doc-lib=<dir>` no runner experimenta a régua nova contra um projeto antes do sync.
- Upstream, no gate do kit: `node scripts/kit-check.mjs --with <projeto-de-prova>` roda o
  `doclib-rules-check` antes de montar o projeto e, com ele montado, o `doclib:check` do kit sobre os
  arquivos do próprio kit, com a `_doc-lib/` do upstream. Regra `error` que o kit viola reprova o gate, com
  o arquivo, o id, a entrada e a URL; achado `warn` sai como `aviso:`. A lib vale no app cujo `package.json`
  a declara, como num projeto, e arquivo do projeto de prova fora do kit não conta (`DECISIONS.md` #1133).

### 11.4 Ciclo de uma regra

Regra nova entra como `warn` e passa um ciclo de sync assim: o projeto vê o achado, que vira linha de
`docs/TASKS.md`. No ciclo seguinte o upstream troca para `error`. É o upstream que decide; o projeto não
tem arquivo de exceção nem desliga regra. Toda decisão nova ou alterada na passada do `doc-lib-check`
sai classificada: cobrável por texto (entra no bloco com `bad`/`good`) ou só revisão.

A troca é uma palavra no bloco (`"severity":"warn"` vira `"error"`), e o que ela liga já está provado em
`scripts/doclib-check.test.mjs` com a mesma regra nas duas severidades: o runner sai 1, o `pre-commit`
reprova o commit, o `check` da raiz para no `pnpm doclib:check` e o `--hook` nega a escrita. Antes de
trocar uma regra, quatro condições (`DECISIONS.md` #1134):

1. o `kit-check` não lista `aviso:` de doclib com o id dela (senão o kit reprova no próprio gate);
2. cada projeto do catálogo zerou o achado dela no `pnpm doclib:check` (a linha de `docs/TASKS.md`);
3. cada projeto já recebeu por sync o runner dos quatro estados, e o `maiyu-guard` da máquina é o do
   mesmo ciclo: plugin antigo com runner novo lê o código 1 como falha e deixa escrever (#1131);
4. a raiz de cada projeto tem `doclib:check` e o `check` começa por ele: o `doclib-script:` do
   `sync --check` deixa de ser informativo no mesmo PR da troca.

### 11.5 Regra nova de lint ou de teste de contrato: aviso por um ciclo *(palavra do dono, `DECISIONS.md` #1251)*

O critério do §11.4 vale para toda cobrança nova do kit, não só para o `doclib`: **regra de lint ou teste
de contrato que reprova código de projeto entra como aviso por um ciclo de sync e vira erro no seguinte.**
O motivo é o mesmo: com erro no primeiro sync, um projeto em produção com centenas de achados fica sem
conseguir fazer commit até zerar todos. O aviso lista os achados em toda rodada e não reprova o `check`
nem o `pre-commit`; o achado vira linha de `docs/TASKS.md`. O projeto não escolhe a severidade nem desliga
a regra, e durante o ciclo corrige o código em vez de escrever `eslint-disable` para ela.

**O kit se cobra em erro desde o primeiro dia.** O kit tem zero achado e continua com zero: o `kit-check`
e os testes do upstream reprovam se o kit violar uma regra que no projeto ainda é aviso.

| | No projeto, primeiro ciclo | No kit |
|---|---|---|
| **ESLint** | a regra não está em `eslint.config.js`, que o `lint` roda com `--max-warnings 0` (um `warn` ali reprovaria do mesmo jeito). Ela está só em `eslint.notice.config.js`, como `warn`, e o `lint` termina em `pnpm lint:notice` (`eslint . --config eslint.notice.config.js`, sem `--max-warnings`): lista e sai 0. Esse config não lê tipo, então a rodada custa segundos | `eslint.enforce.config.js` carrega o config inteiro com ela em `error`. É o que o `kit-check` e os testes de lint do kit (`scripts/eslint-*.test.ts`, `eslint-config.unit.spec.ts`) leem |
| **Teste de contrato** (Vitest) | o teste pede a lista a `FirstCycle.findings('<regra>', achados)` (`frontend/src/lib/first-cycle.ts`), que escreve `aviso: <regra>: <achado>` no `stderr` e devolve vazio: o teste passa | com `KIT_RULE_CYCLE=enforce` a lista volta inteira e o teste reprova; o esqueleto do kit é cobrado por `scripts/kit-theme.test.mjs`, no `node --test scripts/*.test.mjs` |

O modo do lint é o arquivo de config, não variável de ambiente: `eslint/first-cycle.js` (o mesmo arquivo nos
quatro apps do kit) tem `FirstCycle.when(...)`, que só devolve a regra enquanto o `eslint.enforce.config.js`
está carregando, e `FirstCycle.notice({...})`, que monta o config do aviso com as mesmas isenções de
arquivo do config completo (_doc-lib/eslint.md#docs/latest/use/configure/configuration-files,
https://eslint.org/docs/latest/use/configure/configuration-files).

**A virada para erro** é do upstream, num PR só para ela, quando as condições do §11.4 valem para a regra
(cada projeto do catálogo zerou o achado no `lint:notice` ou no aviso do teste, e já recebeu por sync o
mecanismo deste parágrafo). Quem troca: a sessão que abre o ciclo seguinte de sync, com o "sim" do dono no
PR. O que troca: no lint, a regra sai de `FirstCycle.when(...)` e do `notice` e volta à lista fixa do
`eslint.config.js` (para o `slop`, `...FirstCycle.when(...slop)` vira `...slop` e o `slopNotice` sai); no
teste, a chamada `FirstCycle.findings(...)` vira a lista direta. No mesmo PR, a linha da regra em
`_standards/MIGRATIONS.md` ("Regras no primeiro ciclo") muda de "aviso" para "erro desde <data>", e a
`DECISIONS.md` ganha a entrada da virada. Regra que nasce depois entra na mesma tabela.

O `doclib:check` (§11.4) é o terceiro caso do mesmo critério e não muda: lá o aviso é a `severity` do bloco.

