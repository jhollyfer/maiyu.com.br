// @ts-check

/**
 * The design lint (`_standards/frontend.md` §6 "Lint de slop", §10.8; DECISIONS.md #1190): what makes a
 * screen look generated, or leave the theme, fails here instead of in a review. A local plugin
 * (_doc-lib/eslint.md#docs/latest/use/configure/plugins, "Configure a Local Plugin",
 * https://eslint.org/docs/latest/use/configure/plugins) and not `no-restricted-syntax`: flat config
 * replaces the options of a rule, so a selector list would have to be repeated in every block of
 * `eslint.config.js` that already sets one. Each ban is its own rule (`slop/<name>`), so a described
 * `eslint-disable-next-line slop/<name> -- why` is the one way out and names what it excuses.
 *
 * The class rules read every string of the file (a `className`, a `cva` variant, a `cn()` argument, a
 * lookup table), token by token, with the variants split off (`md:hover:text-sm` is `text-sm`).
 * `components/ui/` is the registry's output and stays out, as the tests do: a fixture stands in for a
 * screen and is never shipped.
 */

/** The Tailwind palette: a color by value. The theme names colors by role (`frontend.md` §6). */
const PALETTE =
  'red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone'
const COLOR_UTILITY =
  'bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|divide|shadow|accent|caret|placeholder'

const PALETTE_CLASS = new RegExp(
  `^-?(${COLOR_UTILITY})(-[trblxyse])?-(${PALETTE})-\\d{2,3}(/.+)?$`,
)
const TEXT_SCALE_CLASS = /^text-(xs|sm|base|lg|xl|[2-9]xl)(\/.+)?$/
const SHADOW_CLASS = /^shadow-(md|lg|xl|2xl)$/
const CONTAINER_CLASS = /^max-w-[2-7]xl$/
const GRADIENT_CLASS = /^bg-(linear|radial|conic|gradient)(-|$)/
// The eyebrow is caps set wide: `tracking-tight` and `tracking-normal` with caps are a wordmark.
const WIDE_TRACKING_CLASS = /^tracking-(?!tight$|tighter$|normal$)/
const SCALE_CLASS = /^-?scale-/
const ANIMATE_CLASS = /^animate-(bounce|ping|pulse)$/
const BACKDROP_BLUR_CLASS = /^backdrop-blur(-|$)/
const HOVER_VARIANT = /^(group-|peer-)?hover(\/.+)?$/
const BANNED_WEIGHT = /^(duotone|light|thin)$/
const PHOSPHOR_MODULE = /^@phosphor-icons\/react(\/|$)/
// An overlay of the registry is sized by its own layout (`frontend.md` §6, the catalog containers):
// its `max-w-*` is the width of the window, not of content on a page.
const OVERLAY_ELEMENT =
  /^(Dialog|AlertDialog|Sheet|Drawer|Popover)(Content|Popup)$/
// What the registry draws over the content, by name and closed: a shadow on it is the popup's own.
// Ending in `Content` is not enough (`CardContent`, `TabsContent` sit in the page), and `Command` is a
// list that may be inline: a popup drawn with it takes the `bg-popover` surface or a `PopoverContent`.
const POPUP_ELEMENT =
  /^(Dialog|AlertDialog|Sheet|Drawer|Popover|HoverCard|Tooltip|DropdownMenu|ContextMenu|Menubar|NavigationMenu|Select|Combobox|Autocomplete)(Sub)?(Content|Popup|Positioner)$/
const DRAGGING = /drag/i
// The notices that have a house (`frontend.md` §2.4): the success and the error of a write.
const HOUSED_NOTICE = /^(success|error)$/

/** One class of a class string: the utility and the variants in front of it. */
class ClassToken {
  /**
   * @param {string} text
   * @returns {Array<{ raw: string, utility: string, variants: Array<string> }>}
   */
  static all(text) {
    return text
      .split(/\s+/)
      .filter((raw) => raw !== '')
      .map((raw) => ClassToken.of(raw))
  }

  /**
   * Splits on the `:` outside brackets, so `data-[state=open]:text-sm` and `bg-[url(a:b)]` hold.
   * @param {string} raw
   */
  static of(raw) {
    /** @type {Array<string>} */
    const parts = []
    let depth = 0
    let current = ''
    for (const char of raw) {
      if (char === '[' || char === '(') depth += 1
      if (char === ']' || char === ')') depth -= 1
      if (char === ':' && depth === 0) {
        parts.push(current)
        current = ''
        continue
      }
      current += char
    }
    return {
      raw,
      utility: current.replace(/^!/, '').replace(/!$/, ''),
      variants: parts,
    }
  }

  /** @param {{ variants: Array<string> }} token */
  static onHover(token) {
    return token.variants.some((variant) => HOVER_VARIANT.test(variant))
  }

  /**
   * @param {Array<{ utility: string }>} tokens
   * @param {string} utility
   */
  static has(tokens, utility) {
    return tokens.some((token) => token.utility === utility)
  }
}

/**
 * A node of the tree as the rules read it. ESLint's own types are ESTree's, which has no JSX and no
 * `importKind`, so what is beyond them is read as `unknown` and narrowed here, never assumed.
 * @typedef {{ type: string } & Record<string, unknown>} AstNode
 */
class Ast {
  /**
   * @param {unknown} value
   * @returns {value is AstNode}
   */
  static isNode(value) {
    return (
      typeof value === 'object' &&
      value !== null &&
      'type' in value &&
      typeof value.type === 'string'
    )
  }

  /**
   * The node under `key`, or `null` when there is none.
   * @param {unknown} node
   * @param {string} key
   * @returns {AstNode | null}
   */
  static child(node, key) {
    if (!Ast.isNode(node)) return null
    const value = node[key]
    if (!Ast.isNode(value)) return null

    return value
  }

  /**
   * The nodes of the list under `key`.
   * @param {unknown} node
   * @param {string} key
   * @returns {Array<AstNode>}
   */
  static children(node, key) {
    if (!Ast.isNode(node)) return []
    const value = node[key]
    if (!Array.isArray(value)) return []

    return value.filter((each) => Ast.isNode(each))
  }

  /**
   * The string under `key`, or `''`.
   * @param {unknown} node
   * @param {string} key
   */
  static text(node, key) {
    if (!Ast.isNode(node)) return ''
    const value = node[key]
    if (typeof value !== 'string') return ''

    return value
  }

  /**
   * The name of an identifier (`Identifier`, `JSXIdentifier`) under `key`, or `''` for anything else
   * (a member expression, a namespace).
   * @param {unknown} node
   * @param {string} key
   */
  static named(node, key) {
    const target = Ast.child(node, key)
    if (target === null || !/^(JSX)?Identifier$/.test(target.type)) return ''

    return Ast.text(target, 'name')
  }
}

/** Where a class string sits: the element that takes it, and the condition that applies it. */
class Placement {
  /**
   * The name of the JSX element whose attribute holds `node`, or `''` outside one.
   * @param {import('eslint').Rule.Node} node
   */
  static element(node) {
    let current = Ast.child(node, 'parent')
    while (current !== null && current.type !== 'JSXAttribute') {
      if (current.type === 'JSXElement' || current.type === 'Program') return ''
      current = Ast.child(current, 'parent')
    }

    return Ast.named(Ast.child(current, 'parent'), 'name')
  }

  /**
   * `isDragging && 'shadow-md'`: a class that only applies while the item is dragged.
   * @param {import('eslint').Rule.Node} node
   * @param {import('eslint').SourceCode} source
   */
  static whileDragging(node, source) {
    const { parent } = node
    if (parent === null || parent.type !== 'LogicalExpression') return false
    if (parent.operator !== '&&') return false

    return parent.right === node && DRAGGING.test(source.getText(parent.left))
  }
}

/**
 * The class bans: `find` answers the offending classes of one class string, already split, and
 * `allows` (optional) says where the string sits is a place the rule permits.
 * @type {Record<string, { message: string, find: (tokens: ReturnType<typeof ClassToken.all>) => Array<{ raw: string }>, allows?: (node: import('eslint').Rule.Node, source: import('eslint').SourceCode) => boolean }>}
 */
const CLASS_BANS = {
  palette: {
    message:
      'Cor da paleta do Tailwind (`{{found}}`): use o token de papel do tema (`text-success-foreground`, `bg-badge-info`, `--chart-N` para categoria) (frontend.md §6).',
    find: (tokens) =>
      tokens.filter((token) => PALETTE_CLASS.test(token.utility)),
  },
  'text-scale': {
    message:
      'Tamanho de texto por valor (`{{found}}`): use a escala de papel (`text-caption`, `text-supporting`, `text-body`, `text-lead`, `text-subtitle`, `text-title`, `text-heading`, `text-heading-lg`, `text-display*`) (frontend.md §6).',
    find: (tokens) =>
      tokens.filter((token) => TEXT_SCALE_CLASS.test(token.utility)),
  },
  shadow: {
    message:
      'Sombra de enfeite (`{{found}}`): a superfície do painel é plana, com borda; sombra só no que flutua (popup, overlay, barra `sticky` ou `fixed`, item arrastado, toast) (frontend.md §6).',
    find: (tokens) => {
      const onHover = tokens.filter(
        (token) =>
          ClassToken.onHover(token) &&
          token.utility.startsWith('shadow') &&
          token.utility !== 'shadow-none',
      )
      // What floats, by its shape: a fixed or sticky bar (the skip link is `focus:fixed`), the item
      // under the pointer while dragged, a popup drawn by hand on the popup surface. A shadow that
      // appears on hover is decoration wherever it is.
      const floats =
        ClassToken.has(tokens, 'sticky') ||
        ClassToken.has(tokens, 'fixed') ||
        ClassToken.has(tokens, 'cursor-grabbing') ||
        ClassToken.has(tokens, 'bg-popover')
      if (floats) return onHover

      return [
        ...tokens.filter(
          (token) =>
            SHADOW_CLASS.test(token.utility) && !ClassToken.onHover(token),
        ),
        ...onHover,
      ]
    },
    allows: (node, source) =>
      POPUP_ELEMENT.test(Placement.element(node)) ||
      Placement.whileDragging(node, source),
  },
  container: {
    message:
      'Largura de conteúdo por valor (`{{found}}`): use o token de contêiner (`max-w-form`, `max-w-page`, `max-w-prose`, `max-w-column`). A largura de dialog, sheet e popover não é cobrada (frontend.md §6, DECISIONS.md #1035).',
    find: (tokens) =>
      tokens.filter((token) => CONTAINER_CLASS.test(token.utility)),
    allows: (node) => OVERLAY_ELEMENT.test(Placement.element(node)),
  },
  gradient: {
    message:
      'Gradiente (`{{found}}`): fundo liso. Só o véu sobre a foto passa, e ele é `absolute inset-0` (frontend.md §10.8).',
    find: (tokens) => {
      // The veil: one overlay over a photo, the only gradient §10.8 keeps.
      if (
        ClassToken.has(tokens, 'absolute') &&
        ClassToken.has(tokens, 'inset-0')
      )
        return []
      return tokens.filter((token) => GRADIENT_CLASS.test(token.utility))
    },
  },
  eyebrow: {
    message:
      'Sobretítulo em caixa alta espaçada (`{{found}}`): hierarquia por tamanho e peso, sem `uppercase` + `tracking-*` (frontend.md §10.8).',
    find: (tokens) => {
      if (!tokens.some((token) => WIDE_TRACKING_CLASS.test(token.utility)))
        return []
      return tokens.filter((token) => token.utility === 'uppercase')
    },
  },
  'hover-scale': {
    message:
      'Hover que só aumenta (`{{found}}`): o hover muda cor ou borda, não o tamanho (frontend.md §10.8).',
    find: (tokens) =>
      tokens.filter(
        (token) => ClassToken.onHover(token) && SCALE_CLASS.test(token.utility),
      ),
  },
  animate: {
    message:
      'Laço decorativo (`{{found}}`): `animate-pulse` é do `Skeleton` de `components/ui`; fora dele não há animação em laço (frontend.md §10.5, §10.8).',
    find: (tokens) =>
      tokens.filter((token) => ANIMATE_CLASS.test(token.utility)),
  },
  'text-justify': {
    message:
      'Texto justificado (`{{found}}`): abre rios de espaço em tela; alinhe à esquerda (frontend.md §10.8).',
    find: (tokens) =>
      tokens.filter((token) => token.utility === 'text-justify'),
  },
  'clip-text': {
    message:
      'Texto em gradiente (`{{found}}`): a cor do texto é token do tema (frontend.md §10.8).',
    find: (tokens) =>
      tokens.filter((token) => token.utility === 'bg-clip-text'),
  },
  'backdrop-blur': {
    message:
      'Vidro fosco (`{{found}}`): só em cabeçalho fixo e overlay (`sticky` ou `fixed` na mesma peça) (frontend.md §10.8).',
    find: (tokens) => {
      if (ClassToken.has(tokens, 'sticky') || ClassToken.has(tokens, 'fixed'))
        return []
      return tokens.filter((token) => BACKDROP_BLUR_CLASS.test(token.utility))
    },
  },
}

/** Builds the ESLint rule of each ban (_doc-lib/eslint.md#docs/latest/use/configure/plugins). */
class SlopRule {
  /** @param {(typeof CLASS_BANS)[string]} ban */
  static forClasses(ban) {
    return {
      meta: {
        type: 'problem',
        schema: [],
        messages: { slop: ban.message },
      },
      /** @param {import('eslint').Rule.RuleContext} context */
      create(context) {
        /**
         * @param {import('eslint').Rule.Node} node
         * @param {string} text
         */
        const check = (node, text) => {
          const offending = ban.find(ClassToken.all(text))
          if (offending.length === 0) return
          if (ban.allows?.(node, context.sourceCode)) return
          for (const found of offending)
            context.report({
              node,
              messageId: 'slop',
              data: { found: found.raw },
            })
        }
        return {
          /** @param {import('eslint').Rule.Node} node */
          Literal(node) {
            if (node.type !== 'Literal' || typeof node.value !== 'string')
              return
            // A module name is not a class string.
            if (/^(Import|Export)/.test(node.parent.type)) return
            check(node, node.value)
          },
          /** @param {import('eslint').Rule.Node} node */
          TemplateElement(node) {
            if (node.type !== 'TemplateElement') return
            check(node, node.value.cooked ?? '')
          },
        }
      },
    }
  }

  /**
   * The weight of a Phosphor icon, known by its import: `weight` on any other component is that
   * component's own prop.
   */
  static forIconWeight() {
    return {
      meta: {
        type: 'problem',
        schema: [],
        messages: {
          slop: 'Peso de ícone fora da regra: `regular` é o do contexto; `fill` só na marca e no estado ativo; `bold` só em glifo de até 16 px. `duotone`, `light` e `thin` não se usam (frontend.md §6).',
        },
      },
      /** @param {import('eslint').Rule.RuleContext} context */
      create(context) {
        /** @type {Set<string>} */
        const icons = new Set()
        return {
          /** @param {import('eslint').Rule.Node} node */
          ImportDeclaration(node) {
            if (node.type !== 'ImportDeclaration') return
            if (!PHOSPHOR_MODULE.test(String(node.source.value))) return
            for (const specifier of node.specifiers)
              icons.add(specifier.local.name)
          },
          // JSX is not in ESTree: the attribute is read through `Ast`.
          /** @param {import('eslint').Rule.Node} node */
          JSXAttribute(node) {
            if (Ast.named(node, 'name') !== 'weight') return
            const weight = Ast.text(Ast.child(node, 'value'), 'value')
            if (!BANNED_WEIGHT.test(weight)) return
            if (!icons.has(Ast.named(Ast.child(node, 'parent'), 'name'))) return
            context.report({ node, messageId: 'slop' })
          },
        }
      },
    }
  }

  /**
   * `sonner` outside the houses of the notice: `toast.success`, `toast.error` and the bare `toast()`,
   * which have a house, and any other export of the package (the `Toaster` is the theme's).
   */
  static forSonner() {
    return {
      meta: {
        type: 'problem',
        schema: [],
        messages: {
          slop: '`sonner` só nas casas do aviso: o sucesso de uma escrita sai por `writeFeedback` (`#/lib/mutation-feedback`) ou `useMutationForm`, o erro por `notifyError` (`#/lib/form-errors`); o `Toaster` é o do tema (frontend.md §2.4, §6).',
        },
      },
      /** @param {import('eslint').Rule.RuleContext} context */
      create(context) {
        /** @type {Set<string>} */
        const toasts = new Set()
        return {
          /** @param {import('eslint').Rule.Node} node */
          ImportDeclaration(node) {
            if (node.type !== 'ImportDeclaration') return
            if (node.source.value !== 'sonner') return
            // `importKind` is the TypeScript parser's, not ESTree's.
            if (Ast.text(node, 'importKind') === 'type') return
            for (const specifier of node.specifiers) {
              if (Ast.text(specifier, 'importKind') === 'type') continue
              if (Ast.named(specifier, 'imported') === 'toast') {
                toasts.add(specifier.local.name)
                continue
              }
              context.report({ node: specifier, messageId: 'slop' })
            }
          },
          /** @param {import('eslint').Rule.Node} node */
          CallExpression(node) {
            if (node.type !== 'CallExpression') return
            const { callee } = node
            const bare = callee.type === 'Identifier' && toasts.has(callee.name)
            const housed =
              callee.type === 'MemberExpression' &&
              callee.object.type === 'Identifier' &&
              toasts.has(callee.object.name) &&
              HOUSED_NOTICE.test(Ast.named(callee, 'property'))
            if (bare || housed) context.report({ node, messageId: 'slop' })
          },
        }
      },
    }
  }

  /**
   * A fixed AST selector with one message (_doc-lib/eslint.md#docs/latest/extend/selectors).
   * @param {string} selector
   * @param {string} message
   */
  static forSelector(selector, message) {
    return {
      meta: { type: 'problem', schema: [], messages: { slop: message } },
      /** @param {import('eslint').Rule.RuleContext} context */
      create(context) {
        return {
          /** @param {import('eslint').Rule.Node} node */
          [selector](node) {
            context.report({ node, messageId: 'slop' })
          },
        }
      },
    }
  }
}

const plugin = {
  meta: { name: 'slop' },
  rules: {
    ...Object.fromEntries(
      Object.entries(CLASS_BANS).map(([name, ban]) => [
        name,
        SlopRule.forClasses(ban),
      ]),
    ),
    // The context sets `regular` (`IconContext` at the root); `fill` is the brand and the active
    // state, `bold` a glyph up to 16px. The other three weights are a second icon style on the screen
    // (_doc-lib/phosphor.md#react#props, https://github.com/phosphor-icons/react#props).
    'icon-weight': SlopRule.forIconWeight(),
    // _doc-lib/phosphor.md "Decisões que a doc impõe" `phosphor#3`
    // (https://raw.githubusercontent.com/phosphor-icons/react/master/README.md, "Imports").
    'phosphor-namespace': SlopRule.forSelector(
      'ImportDeclaration[source.value=/^@phosphor-icons\\u002Freact/] > ImportNamespaceSpecifier',
      '`import *` do Phosphor leva o pacote inteiro ao chunk: importe o ícone pelo nome; ícone por nome dinâmico usa um mapa explícito (frontend.md §6).',
    ),
    sonner: SlopRule.forSonner(),
  },
}

const SOURCE = ['src/**/*.{ts,tsx}']
const TESTS = ['**/*.test.{ts,tsx}']
// The registry's output, the same list `eslint.config.js` exempts from the house style.
const REGISTRY = [
  'src/components/ui/**',
  'src/hooks/use-mobile.ts',
  'src/hooks/use-highlighted-code.ts',
  'src/lib/highlighter.tsx',
]

// The one floating piece the rule cannot tell by its shape: the notice that the connection dropped
// puts the shadow on the `Alert` and the `fixed` on the frame around it (`frontend.md` §6).
const FLOATING = ['src/components/common/offline-notice/offline-notice.tsx']

// The houses of the notice (`frontend.md` §2.4): the four the rule names and the kit pieces whose
// notice is not the end of a mutation (a refused file, a copied text, an export, a bulk result).
// Kit files, the same in every project: a screen never joins this list. `toast.warning`,
// `toast.info` and `toast.loading` are not charged anywhere: the kit has no house for them yet.
const SONNER_HOUSES = [
  'src/components/common/theme/theme-provider-toaster.tsx',
  'src/lib/mutation-feedback.ts',
  'src/lib/form-errors.ts',
  'src/lib/clipboard.ts',
  'src/hooks/use-mutation-form.ts',
  'src/components/common/image-field/image-field.tsx',
  'src/components/common/multi-file-upload/multi-file-upload.tsx',
  'src/components/common/export-csv-button/export-csv-button.tsx',
  'src/components/common/bulk-archive/bulk-archive.tsx',
]

class SlopConfig {
  /**
   * The blocks of the design lint at one severity.
   * @param {'error' | 'warn'} severity
   * @returns {Array<import('eslint').Linter.Config>}
   */
  static blocks(severity) {
    const design = Object.fromEntries(
      Object.keys(plugin.rules)
        .filter((name) => name !== 'sonner')
        .map((name) => [`slop/${name}`, severity]),
    )

    return [
      {
        files: SOURCE,
        ignores: [...TESTS, ...REGISTRY],
        plugins: { slop: plugin },
        rules: design,
      },
      {
        files: FLOATING,
        plugins: { slop: plugin },
        rules: { 'slop/shadow': 'off' },
      },
      {
        files: SOURCE,
        ignores: [...TESTS, ...REGISTRY, ...SONNER_HOUSES],
        plugins: { slop: plugin },
        rules: { 'slop/sonner': severity },
      },
    ]
  }
}

/**
 * The design lint is in its first sync cycle (`eslint/first-cycle.js`, DECISIONS.md #1251): `slop`
 * is what `eslint.config.js` spreads last while enforcing (the kit's own gate), `slopNotice` what
 * `lint:notice` lists in the project. When the cycle ends, `slop` goes back to an unconditional
 * spread and `slopNotice` leaves.
 */
export const slop = SlopConfig.blocks('error')
export const slopNotice = SlopConfig.blocks('warn')
