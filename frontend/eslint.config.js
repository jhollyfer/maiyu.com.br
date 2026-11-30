// @ts-check

import comments from '@eslint-community/eslint-plugin-eslint-comments/configs'
import pluginQuery from '@tanstack/eslint-plugin-query'
import pluginRouter from '@tanstack/eslint-plugin-router'
import vitest from '@vitest/eslint-plugin'
import { defineConfig } from 'eslint/config'
import importX from 'eslint-plugin-import-x'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import playwright from 'eslint-plugin-playwright'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

import { FirstCycle } from './eslint/first-cycle.js'
import { slop, slopNotice } from './eslint/slop.js'

// `new` allowlist by symbol (backend.md §2.1). Empty, the `:not` becomes `^()$`, which matches no name.
const NEW_ALLOWLIST = ['AbortController']

const NEW_SELECTOR =
  'NewExpression[callee.name=/(Service|UseCase|Policy|Controller|Repository|Seeder)$/]' +
  `:not([callee.name=/^(${NEW_ALLOWLIST.join('|')})$/])`

// `.then` only by `await` (`tooling.md` §4.1, `backend.md` §2 item 8): the chain hides the error path and
// reads out of order. `Promise.resolve().then(fn)` schedules a microtask and chains no result, so it
// stays (_doc-lib/eslint.md#docs/latest/rules/no-restricted-syntax).
const THEN_RULE = {
  selector:
    "CallExpression[callee.property.name='then']:not([callee.object.callee.object.name='Promise'][callee.object.callee.property.name='resolve'])",
  message: 'Use await, não .then (tooling.md §4.1).',
}

const NEW_RULE = {
  selector: NEW_SELECTOR,
  message:
    'Colaborador vem do container: injete por construtor (backend.md §2.1).',
}

// Every native element and every ARIA role that has a pair in the shadcn registry (frontend.md §6,
// DECISIONS.md #366 and #806). `input` is apart: the hidden `type="file"` behind a `Button` is the
// one exception §6.5 allows. The element given to a Base UI `render` prop is not raw: it is the tag
// the `ui/` component renders, as `nativeButton` asks (frontend.md §6,
// _doc-lib/base-ui.md#react/components/checkbox).
const NOT_THE_RENDER_PROP =
  ':not(JSXAttribute[name.name="render"] > JSXExpressionContainer > JSXElement > JSXOpeningElement)'

// Pairs: details/summary -> Accordion or Collapsible; fieldset/legend -> FieldSet/FieldLegend (`field`);
// kbd -> Kbd; thead..td -> TableHeader..TableCell (`table`); the rest by name. Left out on purpose,
// no pair in the registry: menu, meter, output, nav (a landmark, `Breadcrumb` and `Sidebar` render
// their own), img (`Picture` of the kit, `Avatar` is for people) and the text tags (typography is a
// doc page, not an item).
const RAW_ELEMENTS =
  'button|select|textarea|label|table|dialog|form|progress|hr|details|summary|fieldset|legend|kbd|thead|tbody|tfoot|tr|th|td|caption'

// Roles whose pair is in the registry: a `div` with one of them is a hand-made component. Lower-case
// tag only (a component that receives `role` is the registry's own way of passing it on). `status`,
// `list`, `region`, `group`, `presentation` and `navigation` stay out: they name a live region or a
// landmark, not a widget the registry ships. `alert` has two pairs: `Alert` (a callout) and
// `FieldError` (a field's message, `role="alert"` too), which is the one most hand-made alerts imitate.
const RAW_ROLES =
  'button|checkbox|radio|radiogroup|switch|slider|tab|tablist|tabpanel|dialog|alertdialog|menu|menubar|menuitem|menuitemcheckbox|menuitemradio|tooltip|progressbar|separator|combobox|listbox|option|alert'

// The size and the radius of a catalog piece are the registry's (`base-nova`) and the theme's
// `--radius`, never a class on the screen (frontend.md §6, DECISIONS.md #818): `h-*`, `min-h-*`,
// `max-h-*`, `size-*` and `rounded-*` in the `className` of the piece that sets them. `h-auto` stays
// (a button with a wrapped label), and `Avatar`, `Skeleton` and the containers are not in the list.
const CATALOG_CONTROLS =
  'Button|Input|Textarea|NativeSelect|SelectTrigger|ComboboxInput|OptionComboboxInput|AsyncComboboxInput|InputGroup|Badge|TabsList|TabsTrigger|ToggleGroupItem|Toggle'
// Containers (`Card`, `DialogContent`...) are sized by their layout: only the radius is the theme's.
const CATALOG_CONTAINERS =
  'Card|DialogContent|SheetContent|PopoverContent|DropdownMenuContent'
const CATALOG_SIZE_CLASS =
  '(^|\\s)!?([a-z-]+:)*((h|min-h|max-h|size)-(?!auto$|auto\\s)|rounded(-|\\s|$))'
const CATALOG_ROUNDED_CLASS = '(^|\\s)!?([a-z-]+:)*rounded(-|\\s|$)'
const CATALOG_SIZE = [
  {
    selector: `JSXOpeningElement[name.name=/^(${CATALOG_CONTROLS})$/] > JSXAttribute[name.name="className"] Literal[value=/${CATALOG_SIZE_CLASS}/]`,
    message:
      'Altura, tamanho ou raio de peça do catálogo na tela: o tamanho é o do shadcn (`size` da peça) e o raio vem de `--radius` (frontend.md §6, DECISIONS.md #818). `rounded-full` só em avatar, indicador ou círculo de verdade, que não são estas peças.',
  },
  {
    selector: `JSXOpeningElement[name.name=/^(${CATALOG_CONTAINERS})$/] > JSXAttribute[name.name="className"] Literal[value=/${CATALOG_ROUNDED_CLASS}/]`,
    message:
      'Raio de contêiner do catálogo na tela: o raio vem de `--radius` (frontend.md §6, DECISIONS.md #818); só o tema o muda.',
  },
]

/**
 * A file download is an `<a href>` (`StorageDownload.href(id)`, `frontend.md` §4): the route
 * answers `302` to the bucket, and a `fetch` (or the API client) would follow it and bring the
 * binary into JavaScript, where the original name is lost.
 */
const STORAGE_DOWNLOAD_MESSAGE =
  'Download de arquivo é `<a href={StorageDownload.href(id)}>` (`lib/storage-download.ts`), nunca `fetch` nem o cliente da API: o 302 para o bucket traria o binário para o JavaScript e o nome original se perde (frontend.md §4).'
const STORAGE_DOWNLOAD = [
  {
    selector:
      'CallExpression[callee.name="fetch"] > Literal.arguments:first-child[value=/storages.+download/]',
    message: STORAGE_DOWNLOAD_MESSAGE,
  },
  {
    selector:
      'CallExpression[callee.name="fetch"] > TemplateLiteral.arguments:first-child:has(> TemplateElement[value.raw=/storages/]) > TemplateElement[value.raw=/.download$/]',
    message: STORAGE_DOWNLOAD_MESSAGE,
  },
  {
    selector:
      'CallExpression[callee.property.name="get"] > Literal.arguments:first-child[value=/^.storages.:id.download$/]',
    message: STORAGE_DOWNLOAD_MESSAGE,
  },
]

const RAW_INTERACTIVE = [
  {
    selector: `JSXOpeningElement[name.name=/^(${RAW_ELEMENTS})$/]${NOT_THE_RENDER_PROP}`,
    message:
      'Elemento cru: use o componente de `#/components/ui` ou a peça do kit (frontend.md §6, DECISIONS.md #366): Accordion/Collapsible, FieldSet/FieldLegend, Kbd, Table*, Button, Label, Select, Textarea, Separator, Progress, Dialog.',
  },
  {
    selector:
      'JSXOpeningElement[name.name="input"]:not(:has(JSXAttribute[name.name="type"][value.value="file"]))',
    message:
      'Campo cru: use `Input`, `Checkbox`, `RadioGroup`, `Switch` ou `Slider` de `#/components/ui` (frontend.md §6).',
  },
  {
    // `<a>` that acts (onClick, no href) is a button: a navigation link is `Link` with `buttonVariants`.
    selector:
      'JSXOpeningElement[name.name="a"]:has(JSXAttribute[name.name="onClick"]):not(:has(JSXAttribute[name.name="href"]))',
    message:
      '`<a>` sem `href` que age no clique é botão: use `Button` de `#/components/ui` (frontend.md §6, DECISIONS.md #806).',
  },
  {
    selector: `JSXOpeningElement[name.name=/^[a-z]/]:has(JSXAttribute[name.name="role"][value.value=/^(${RAW_ROLES})$/])${NOT_THE_RENDER_PROP}`,
    message:
      'Componente escrito à mão com `role`: use Button, Checkbox, RadioGroup, Switch, Slider, Tabs, Dialog, AlertDialog, DropdownMenu, Menubar, Tooltip, Progress, Separator, Combobox/Select, Alert ou FieldError (mensagem de campo) de `#/components/ui` (frontend.md §6, DECISIONS.md #806).',
  },
  ...CATALOG_SIZE,
]

// A route that loads data answers the click with the skeleton of its final screen, never with a blank
// page or the spinner (frontend.md §5, DECISIONS.md #808). The first selector is the route options
// object of `createFileRoute('/x')({ ... })` whose `loader` calls anything but `notFound()` or
// `redirect()` and that has no `pendingComponent`: a loader that only throws (the wildcard `$.tsx`, a
// redirect) fetches nothing, so there is nothing to draw. The second and third are the full-screen
// spinner as the route's own pending, as the component or inside a function, which only the router's
// root fallback uses. The fourth is the `Outlet` as the pending of a layout whose own component is not
// the `Outlet` (it mounts a provider or a shell the child needs; DECISIONS.md #827); the first one lets
// pass only a loader whose whole body is `CityGuard.require(...)` (a cached catalog read, the `$city`
// layout), never one that does more after it; the fifth, a listing loader that waits when only the search
// changed.
const ROUTE_PENDING = [
  {
    selector:
      'CallExpression[callee.type="CallExpression"][callee.callee.name="createFileRoute"] > ObjectExpression:has(> Property[key.name="loader"]:has(CallExpression:not([callee.name=/^(notFound|redirect)$/]))):not(:has(> Property[key.name="pendingComponent"])):not(:has(> Property[key.name="loader"]:matches([value.body.callee.object.name="CityGuard"][value.body.callee.property.name="require"], [value.body.body.length=1][value.body.body.0.type="ReturnStatement"][value.body.body.0.argument.callee.object.name="CityGuard"][value.body.body.0.argument.callee.property.name="require"], [value.body.body.length=1][value.body.body.0.type="ReturnStatement"][value.body.body.0.argument.type="AwaitExpression"][value.body.body.0.argument.argument.callee.object.name="CityGuard"][value.body.body.0.argument.argument.callee.property.name="require"])))',
    message:
      'Rota com `loader` que busca dado sem `pendingComponent`: declare o esqueleto no formato da tela final (TableSkeleton, DetailSkeleton, FormShellSkeleton ou `-components/<nome>-skeleton.tsx`), ou `Outlet` num layout cujo `component` é o próprio `Outlet` (frontend.md §5, DECISIONS.md #808, #827).',
  },
  {
    selector:
      'Property[key.name="pendingComponent"][value.name="RoutePending"]',
    message:
      '`RoutePending` é o fallback raiz do router (`defaultPendingComponent`), não o `pendingComponent` de uma rota: use o esqueleto da tela (frontend.md §5, DECISIONS.md #808).',
  },
  {
    selector:
      'Property[key.name="pendingComponent"]:has(JSXOpeningElement[name.name="RoutePending"])',
    message:
      '`RoutePending` é o fallback raiz do router (`defaultPendingComponent`), não o `pendingComponent` de uma rota: use o esqueleto da tela (frontend.md §5, DECISIONS.md #808).',
  },
  {
    selector:
      'CallExpression[callee.type="CallExpression"][callee.callee.name="createFileRoute"] > ObjectExpression:has(> Property[key.name="pendingComponent"][value.name="Outlet"]):not(:has(> Property[key.name="component"][value.name="Outlet"]))',
    message:
      'Layout cujo `component` não é o `Outlet` não usa `pendingComponent: Outlet`: o pending é desenhado fora do `component`, então o filho nasce sem o provider ou a casca do layout e a hidratação diverge (React #418). Sem `pendingComponent`, vale o fallback raiz (frontend.md §5, DECISIONS.md #814, #827).',
  },
  {
    selector:
      'CallExpression[callee.type="CallExpression"][callee.callee.name="createFileRoute"] > ObjectExpression:has(> Property[key.name="validateSearch"]):has(> Property[key.name="loaderDeps"]):has(> Property[key.name="loader"]:has(CallExpression:not([callee.name=/^(notFound|redirect)$/]))):not(:has(> Property[key.name="loader"]:has(Identifier[name="cause"]))):not(:has(> Property[key.name="loader"]:has(Identifier[name="params"])))',
    message:
      "Listagem com `loaderDeps` e `loader` que busca dado sem olhar `cause`: busca, filtro e página caem em `cause === 'stay'`, e o loader que espera desmonta a tela (campo de busca incluso) sob o esqueleto. Não vale para detalhe (loader que usa `params`). Devolva `undefined` no `stay` e deixe a tela (`useQuery` com `placeholderData: keepPreviousData`) buscar (frontend.md §5, DECISIONS.md #814).",
  },
]

// The data layer, written one way (frontend.md §2.1, §2.3, §3.3; DECISIONS.md #1090, #1092). The path of
// an API call is the Tuyau pattern literal with the id in `params`, never assembled by hand: a template
// literal, `concat` or `+` as the path skips the encoding and the registry's typing. `loaderDeps` that
// hands back the whole search reloads the route on every key the loader does not read
// (_doc-lib/tanstack-router.md#guide/data-loading, `tanstack-router#27`): it is `ListDeps.of(schema,
// search)` or the keys the loader uses.
const API_CALL =
  'CallExpression[callee.object.name="api"][callee.property.name=/^(get|post|put|patch|delete)$/]'
const DATA_LAYER = [
  {
    selector: `${API_CALL} > :matches(TemplateLiteral[expressions.length>0], BinaryExpression[operator="+"], CallExpression[callee.property.name="concat"]):first-child`,
    message:
      "Caminho da API é o padrão literal do Tuyau, com o id em `params` (`api.get('/posts/:id', { params: { id } })`); id concatenado na URL não passa pela codificação nem pelo registro (frontend.md §3.3).",
  },
  {
    selector:
      'Property[key.name="loaderDeps"] > ArrowFunctionExpression:matches([body.type="Identifier"][body.name="search"], [body.type="MemberExpression"][body.property.name="search"])',
    message:
      '`loaderDeps` devolve só o que o `loader` usa: `ListDeps.of(<Validator>, search)` na listagem, nunca o `search` inteiro (frontend.md §2.1, _doc-lib/tanstack-router.md#guide/data-loading).',
  },
]

// The clock read while rendering (frontend.md §9.2, DECISIONS.md #1093): the server renders at one
// instant and the browser hydrates at another, so `Date.now()` or `new Date()` in a component body or
// in the JSX gives two texts and React #418 (_doc-lib/tanstack-start.md#guide/hydration-errors,
// https://raw.githubusercontent.com/TanStack/router/main/docs/start/framework/react/guide/hydration-errors.md).
// The line is the régua's (§3.2): "render do SSR não lê nada que só existe no cliente". What runs in
// the render is charged, wherever it is written: the component body, the JSX outside an `on<Event>`
// prop (a `.map()` callback there runs in the render), and the function React calls while rendering,
// the lazy initializer of `useState`/`useReducer` and the factory of `useMemo`. `useState(new Date())`
// is the same read and is charged too: the state is born different on each side. Any other function
// inside the component (the handler, the effect) runs only in the browser and passes. A date to show
// comes from the record or the loader (`currentLocalYear()` of `lib/i18n.ts` is read there); "now"
// that must be shown waits for `useHydrated()`.
const CLOCK_CALL =
  ':matches(CallExpression[callee.object.name="Date"][callee.property.name="now"], NewExpression[callee.name="Date"][arguments.length=0])'
const COMPONENT =
  ':matches(FunctionDeclaration[id.name=/^[A-Z]/], VariableDeclarator[id.name=/^[A-Z]/] > ArrowFunctionExpression)'
const RENDER_HOOK =
  'CallExpression:matches([callee.name=/^(useState|useReducer|useMemo)$/], [callee.property.name=/^(useState|useReducer|useMemo)$/])'
const RENDER_CLOCK = [
  {
    selector: `${RENDER_HOOK} > :function ${CLOCK_CALL}`,
    message:
      'Relógio lido no render: o inicializador de `useState`/`useReducer` e a fábrica do `useMemo` rodam no render, no servidor e no navegador, em instantes diferentes (React #418). Use a data do registro ou do loader, ou leia o "agora" depois de `useHydrated()` (frontend.md §9.2).',
  },
  {
    selector: `${COMPONENT} ${CLOCK_CALL}:not(${COMPONENT} :function *):not(JSXExpressionContainer *)`,
    message:
      'Relógio lido no render: o servidor e o navegador leem instantes diferentes e a hidratação diverge (React #418). Use a data do registro ou do loader, ou leia o "agora" depois de `useHydrated()` (frontend.md §9.2).',
  },
  {
    selector: `JSXExpressionContainer ${CLOCK_CALL}:not(JSXAttribute[name.name=/^on[A-Z]/] *)`,
    message:
      'Relógio lido no JSX: o servidor e o navegador leem instantes diferentes e a hidratação diverge (React #418). Só o que está sob um handler (`onClick`, `onSubmit`) lê o relógio; a data vem do registro ou do loader (frontend.md §9.2).',
  },
]

// Where state lives (frontend.md §2): `localStorage` only through `lib/local-store.ts`, which reads it
// after hydration and survives the private window that throws. A raw read in a component breaks the SSR
// (no `window`) or the hydration (the server rendered without it). The cache is invalidated by naming the
// resource (`invalidate.ts`), never with a raw key: the map of `_query-keys.ts` knows the dependents
// (DECISIONS.md #1090). `RESTRICTED_PROPERTIES` is repeated in the blocks that exempt one of them, because
// flat config replaces the rule options.
const XSS_PROPERTIES = [
  { property: 'innerHTML', message: 'XSS: renderize pelo React.' },
  {
    property: 'insertAdjacentHTML',
    message: 'XSS: renderize pelo React.',
  },
]
const LOCAL_STORAGE_MESSAGE =
  '`localStorage` só por `lib/local-store.ts` (`LocalStore`), lido depois da hidratação (frontend.md §2).'
const STORAGE_PROPERTIES = [
  {
    object: 'window',
    property: 'localStorage',
    message: LOCAL_STORAGE_MESSAGE,
  },
  {
    object: 'globalThis',
    property: 'localStorage',
    message: LOCAL_STORAGE_MESSAGE,
  },
]
const INVALIDATION_PROPERTIES = [
  {
    property: 'invalidateQueries',
    message:
      "Invalidação pelo nome do recurso (`invalidate: '<módulo>.<recurso>'`, `useInvalidate()`, `ResourceInvalidation.run`), resolvida pelo `keyFamilies` de `_query-keys.ts`; `invalidateQueries` com chave crua só em `invalidate.ts` (frontend.md §2.3).",
  },
]

// One library per role (tooling.md §0.1). `paths` matches the exact name; a subpath only falls in `patterns`.
const OUTSIDE_THE_HOUSE = [
  { name: 'date-fns', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  { name: 'dayjs', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  { name: 'moment', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  {
    name: 'lucide-react',
    message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).',
  },
  {
    name: 'react-icons',
    message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).',
  },
  {
    name: '@tabler/icons-react',
    message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).',
  },
  {
    name: 'yup',
    message: 'Schema: Zod, ou VineJS só no backend Adonis (tooling.md §0.1).',
  },
  {
    name: '@vinejs/vine',
    message: 'Schema: Zod; VineJS só no backend Adonis (tooling.md §0.1).',
  },
  { name: 'react-markdown', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  { name: 'marked', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  { name: 'markdown-it', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  {
    name: 'highlight.js',
    message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).',
  },
  {
    name: 'lowlight',
    message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).',
  },
  {
    name: '@tiptap/extension-code-block-lowlight',
    message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).',
  },
  {
    name: 'prismjs',
    message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).',
  },
  {
    name: 'react-syntax-highlighter',
    message: 'Realce de código: Shiki pelo code-block (tooling.md §0.1).',
  },
]

// What makes an E2E spec lie (frontend.md §11.2, DECISIONS.md #931). A `.catch()` that answers
// `null`, `undefined` or nothing swallows the failure the spec exists to see. `unroute(url, () => ...)`
// with a fresh function removes nothing: Playwright removes the route of *that* handler, by identity,
// and the old mock keeps answering the next test (_doc-lib/playwright.md#docs/network,
// https://playwright.dev/docs/api/class-page#page-unroute). `waitForTimeout` is the plugin's
// `playwright/no-wait-for-timeout`, in the `e2e/**` block below.
const E2E_SWALLOWED_CATCH =
  'CallExpression[callee.property.name="catch"] > :matches(ArrowFunctionExpression, FunctionExpression)'
const E2E_SWALLOWED_MESSAGE =
  'E2E não engole falha: um `.catch()` que devolve `null`, `undefined`, `false`, `void 0` ou nada esconde o erro que o teste devia ver; deixe a promessa reprovar ou faça a asserção (frontend.md §11.2).'
const E2E_FLAKY = [
  // `() => null`, `() => false`: the literal the arrow answers.
  {
    selector: `${E2E_SWALLOWED_CATCH}[body.type="Literal"][body.raw=/^(null|false)$/]`,
    message: E2E_SWALLOWED_MESSAGE,
  },
  {
    selector: `${E2E_SWALLOWED_CATCH}[body.type="Identifier"][body.name="undefined"]`,
    message: E2E_SWALLOWED_MESSAGE,
  },
  {
    selector: `${E2E_SWALLOWED_CATCH}[body.type="UnaryExpression"][body.operator="void"]`,
    message: E2E_SWALLOWED_MESSAGE,
  },
  // `function () { return null }`: a body that only returns one of the above, or nothing.
  {
    selector: `${E2E_SWALLOWED_CATCH} > BlockStatement[body.length=1] > ReturnStatement:matches(:not([argument]), [argument.type="Literal"][argument.raw=/^(null|false)$/], [argument.type="Identifier"][argument.name="undefined"], [argument.type="UnaryExpression"][argument.operator="void"])`,
    message: E2E_SWALLOWED_MESSAGE,
  },
  // `() => {}` and `function () {}`: an empty body.
  {
    selector: `${E2E_SWALLOWED_CATCH}[body.type="BlockStatement"][body.body.length=0]`,
    message: E2E_SWALLOWED_MESSAGE,
  },
  {
    selector:
      'CallExpression[callee.property.name="unroute"] > :matches(ArrowFunctionExpression, FunctionExpression)',
    message:
      '`unroute` com função nova não remove nada: o Playwright tira a rota daquele handler, por identidade. Guarde o handler numa constante e passe a mesma, ou chame `unroute(url)` sem handler (frontend.md §11.2).',
  },
]

// `../../` never leaves the resource (`typescript.md` §9): the rest goes by alias. What sits at the app
// root outside the source tree (`messages/`, `project.inlang/`, `resources/`) has no alias, so it stays,
// from any depth: the lookahead skips the further `../` before the folder. No `..` segment may follow
// the folder, or `../../resources/../app/core/x.js` would walk back in through the exception
// (_doc-lib/eslint.md#docs/latest/rules/no-restricted-imports, `regex`).
const PARENT_OF_PARENT = {
  regex:
    '^\\.\\./\\.\\./(?!(?:\\.\\./)*(?:messages|project\\.inlang|resources)/(?!(?:.*/)?\\.\\.(?:/|$)))',
  message:
    'Import relativo só dentro do recurso; o resto por alias (typescript.md §9).',
}

const OUTSIDE_PATTERNS = [
  {
    group: [
      'date-fns/*',
      'dayjs/*',
      'moment/*',
      'lucide-react/*',
      'react-icons/*',
      '@tabler/icons-react/*',
      'yup/*',
      '@vinejs/vine/*',
      'remark-*',
      'rehype-*',
      'highlight.js/*',
      'prismjs/*',
      'react-syntax-highlighter/*',
    ],
    message: 'Biblioteca fora da casa (tooling.md §0.1).',
  },
  ...FirstCycle.when(PARENT_OF_PARENT),
]

const config = defineConfig([
  {
    // Generated output: the Router plugin rewrites `routeTree.gen.ts` and Paraglide writes
    // `src/paraglide/` on every build; neither is in the tsconfig, so `projectService` would turn
    // each file into a parser error.
    ignores: [
      'eslint.config.js',
      'eslint/**',
      'eslint.enforce.config.js',
      'eslint.notice.config.js',
      'prettier.config.js',
      'src/routeTree.gen.ts',
      'src/paraglide/**',
      '.output/**',
      '.tanstack/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  ...tseslint.configs.recommendedTypeChecked,
  comments.recommended,
  // Plain JavaScript (`scripts/*.mjs`) has no types: the type-checked rules would flag every value as
  // `any` (https://typescript-eslint.io/users/configs#disable-type-checked).
  {
    files: ['**/*.{js,mjs}'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: { parserOptions: { projectService: true } },
    plugins: { 'import-x': importX },
    rules: {
      'no-ternary': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      'import-x/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            ['parent', 'sibling', 'index'],
          ],
          // `@<project>/shared` resolves through node_modules and would be `external` without it.
          pathGroups: [
            { pattern: '#/**', group: 'internal' },
            { pattern: '@maiyu/**', group: 'internal' },
          ],
          // The default excludes `external` from pathGroups, so `@maiyu/shared`, classified as
          // external, would never reach the `internal` group above.
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc' },
        },
      ],
      '@eslint-community/eslint-comments/require-description': 'error',
      'no-console': 'error',
      // `warn` only fails because the lint script runs with `--max-warnings 0`.
      'max-lines': [
        'warn',
        { max: 1000, skipBlankLines: true, skipComments: true },
      ],
      'no-restricted-imports': [
        'error',
        { paths: OUTSIDE_THE_HOUSE, patterns: OUTSIDE_PATTERNS },
      ],
      'no-restricted-syntax': [
        'error',
        NEW_RULE,
        ...FirstCycle.when(THEN_RULE),
        ...STORAGE_DOWNLOAD,
        ...DATA_LAYER,
      ],
      'no-restricted-properties': ['error', ...XSS_PROPERTIES],
      'no-eval': 'error',
      'no-new-func': 'error',
      '@typescript-eslint/no-implied-eval': 'error',
    },
  },
  ...pluginQuery.configs['flat/recommended'],
  ...pluginRouter.configs['flat/recommended'],
  jsxA11y.flatConfigs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { react },
    rules: {
      '@tanstack/query/prefer-query-options': 'error',
      // `throw redirect()` and `throw notFound()` are the router flow, not errors.
      '@typescript-eslint/only-throw-error': [
        'error',
        {
          allow: [
            {
              from: 'package',
              package: '@tanstack/router-core',
              name: 'Redirect',
            },
            {
              from: 'package',
              package: '@tanstack/router-core',
              name: 'NotFoundError',
            },
          ],
        },
      ],
      // Raw HTML is XSS: rich text renders through the single `components/common/rich-text/`.
      'react/no-danger': 'error',
      // The Tailwind preflight strips the list marker and VoiceOver then stops announcing the
      // list, so the doc asks for `role="list"` on it (_doc-lib/tailwindcss.md, "Decisões que a
      // doc impõe", https://tailwindcss.com/docs/preflight). The doc wins over the lint rule.
      'jsx-a11y/no-redundant-roles': ['error', { ul: ['list'], ol: ['list'] }],
      // A region that scrolls takes the keyboard focus, or axe `scrollable-region-focusable` fails
      // (WCAG 2.1.1; https://dequeuniversity.com/rules/axe/4.10/scrollable-region-focusable), so
      // `region` joins `tabpanel` in the roles that may carry `tabIndex` (`frontend.md` §10.2, #722).
      'jsx-a11y/no-noninteractive-tabindex': [
        'error',
        { roles: ['tabpanel', 'region'], tags: [] },
      ],
    },
  },
  {
    // Every `.tsx` of the app, not only routes and `common/`: `components/<other folder>`,
    // `integrations/` and `lib/` escaped the ban (DECISIONS.md #806). `components/ui/` is where the
    // native element lives and `src/lib/highlighter.tsx` is the registry's output (the block below),
    // so both stay out. Tests stay out because their fixtures stand in for a screen and are never
    // shipped. Flat config replaces the rule options instead of merging them, so the `new` selector
    // is repeated here.
    files: ['src/**/*.tsx'],
    ignores: [
      '**/*.test.tsx',
      'src/components/ui/**',
      'src/lib/highlighter.tsx',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        NEW_RULE,
        ...FirstCycle.when(THEN_RULE),
        ...STORAGE_DOWNLOAD,
        ...RAW_INTERACTIVE,
        ...DATA_LAYER,
        ...RENDER_CLOCK,
      ],
    },
  },
  {
    // The route files (`*.lazy.tsx` has no `loader`; `__root.tsx` is the one place the spinner is the
    // pending). Flat config replaces the rule options, so the selectors above are repeated.
    files: ['src/routes/**/*.tsx'],
    ignores: ['**/*.test.tsx', '**/*.lazy.tsx', 'src/routes/__root.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        NEW_RULE,
        ...FirstCycle.when(THEN_RULE),
        ...STORAGE_DOWNLOAD,
        ...RAW_INTERACTIVE,
        ...ROUTE_PENDING,
        ...DATA_LAYER,
        ...RENDER_CLOCK,
      ],
    },
  },
  {
    // The app's own code: `localStorage` through `local-store.ts` and invalidation by resource name.
    // Tests stub storage and spy on the client, so they stay out.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: LOCAL_STORAGE_MESSAGE },
      ],
      'no-restricted-properties': [
        'error',
        ...XSS_PROPERTIES,
        ...STORAGE_PROPERTIES,
        ...INVALIDATION_PROPERTIES,
      ],
    },
  },
  {
    // The one home of `localStorage` (frontend.md §2).
    files: ['src/lib/local-store.ts'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': [
        'error',
        ...XSS_PROPERTIES,
        ...INVALIDATION_PROPERTIES,
      ],
    },
  },
  {
    // The homes of a raw invalidation: the resolver of named resources; the optimistic list cache,
    // whose reconciliation refetches the exact list prefix it wrote (_doc-lib/tanstack-query.md#guides/optimistic-updates);
    // and the account mutations, where a tenant switch makes every key of the session stale at once.
    files: [
      'src/integrations/tanstack-query/invalidate.ts',
      'src/integrations/tanstack-query/list-cache.ts',
      'src/integrations/tanstack-query/mutations/account.ts',
    ],
    rules: {
      'no-restricted-properties': [
        'error',
        ...XSS_PROPERTIES,
        ...STORAGE_PROPERTIES,
      ],
    },
  },
  {
    // The registry's output (`shadcn add --all`, `_standards/frontend.md` §6, `DECISIONS.md` #391):
    // the CLI writes these files and `shadcn add <name> --diff` compares them with the registry, so
    // the house style is not charged on them, or every project would rewrite the registry and lose
    // the diff. Only the `// casa:` lines are ours. The raw-element and import bans above still hold.
    files: [
      'src/components/ui/**/*.tsx',
      'src/hooks/use-mobile.ts',
      'src/hooks/use-highlighted-code.ts',
      'src/lib/highlighter.tsx',
    ],
    rules: {
      // `.then` is house style too: the registry's `code-block.tsx` and `use-highlighted-code.ts`
      // chain one, and the project cannot edit them. The `new` ban stays (`DECISIONS.md` #1063).
      'no-restricted-syntax': ['error', NEW_RULE],
      'import-x/order': 'off',
      'no-ternary': 'off',
      '@typescript-eslint/consistent-type-assertions': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      // The registry's `slider.tsx` returns the `any` of `Array.isArray` narrowing.
      '@typescript-eslint/no-unsafe-return': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react/no-danger': 'off',
      'jsx-a11y/no-noninteractive-tabindex': 'off',
      'jsx-a11y/click-events-have-key-events': 'off',
      'jsx-a11y/no-noninteractive-element-interactions': 'off',
      'jsx-a11y/label-has-associated-control': 'off',
      'jsx-a11y/anchor-has-content': 'off',
    },
  },
  {
    // The two files that call `useVirtualizer` (the rows and the phone's cards). The adapter returns functions the React Compiler
    // cannot memoize, so the compiler skips this component: React's documented fallback, and what is
    // wanted here (the scroll re-renders this child and nothing above it). The rule names that skip as
    // a warning, and the lint runs with `--max-warnings 0`; it is turned off for the file in the
    // config, never with a comment at the call (`DECISIONS.md` #813). Any other file that needs the
    // virtualizer is a reason to move it into one of these children, not to widen this list.
    files: [
      'src/components/common/table/table-virtual-rows.tsx',
      'src/components/common/table/table-virtual-cards.tsx',
    ],
    rules: { 'react-hooks/incompatible-library': 'off' },
  },
  {
    // Declaration merging requires `interface`: a language limit, not style.
    files: ['**/*.d.ts'],
    rules: { '@typescript-eslint/consistent-type-definitions': 'off' },
  },
  {
    files: ['src/**/*.test.{ts,tsx}'],
    plugins: { vitest },
    rules: {
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      // The test stub (resolver, upload, loader) answers an async contract with no I/O to
      // await: the same exemption the backend gives its unit specs and in-memory doubles.
      '@typescript-eslint/require-await': 'off',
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
      // The fixtures of `e2e/support/test.ts` named `expect<What>` (`expectScreen`,
      // `expectNoBlockingViolations`...) assert inside: a test that only calls them has its
      // assertions. Same severity as the recommended config; the option is the plugin's
      // (`assertFunctionPatterns`, read in the installed `eslint-plugin-playwright`: not in `_doc-lib`).
      'playwright/expect-expect': [
        'warn',
        { assertFunctionPatterns: ['^expect[A-Z]'] },
      ],
      // Flat config replaces the rule options, so the `new` selector is repeated here.
      'no-restricted-syntax': [
        'error',
        NEW_RULE,
        ...FirstCycle.when(THEN_RULE),
        ...E2E_FLAKY,
      ],
    },
  },
  // The design lint, in its own file and last (`frontend.md` §6, DECISIONS.md #1190).
  ...FirstCycle.when(...slop),
])

export default config

/**
 * `lint:notice` (`eslint.notice.config.js`): the rules in their first sync cycle, as `warn`, with the
 * same exemptions the config above gives them (`_standards/tooling.md` §11.5, DECISIONS.md #1251).
 */
export const notice = FirstCycle.notice({
  config,
  ignores: [
    'src/routeTree.gen.ts',
    'src/paraglide/**',
    '.output/**',
    '.tanstack/**',
    'playwright-report/**',
    'test-results/**',
  ],
  syntax: [THEN_RULE],
  // The registry's output chains a `.then` the project cannot edit (the `ui/` block above).
  syntaxExempt: [
    'src/components/ui/**/*.tsx',
    'src/hooks/use-mobile.ts',
    'src/hooks/use-highlighted-code.ts',
    'src/lib/highlighter.tsx',
  ],
  patterns: [PARENT_OF_PARENT],
  blocks: slopNotice,
})
