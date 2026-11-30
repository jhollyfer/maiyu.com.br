import { ESLint } from 'eslint'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * The design lint of `eslint/slop.js` (_standards/frontend.md §6 "Lint de slop", §10.8;
 * DECISIONS.md #1190). This suite runs the project's own config with only the `slop/*` rules on and
 * without the typed parser (the code below is in no tsconfig), and holds each ban to what it reports
 * and what it lets through.
 */
const eslint = new ESLint({
  overrideConfigFile: 'eslint.enforce.config.js',
  overrideConfig: [
    { languageOptions: { parserOptions: { projectService: false } } },
  ],
  ruleFilter: ({ ruleId }) => ruleId.startsWith('slop/'),
})

const SCREEN = 'src/routes/_private/things/-components/thing.tsx'

/** The `slop/*` rules that report on `code` written in `path`, one id per hit. */
async function hits(code: string, path: string = SCREEN) {
  const results = await eslint.lintText(code, { filePath: path })
  return results.flatMap((each) => each.messages).map((each) => each.ruleId)
}

function screen(className: string): string {
  return `export const Thing = () => <div className="${className}" />`
}

// Loading the config imports every plugin and the parser: a cold start that is not the first case's.
beforeAll(async () => {
  await eslint.lintText('', { filePath: SCREEN })
}, 60_000)

describe('class bans', () => {
  it.each([
    ['slop/palette', 'bg-red-500'],
    ['slop/palette', 'dark:hover:text-emerald-600/80'],
    ['slop/palette', 'border-t-zinc-200'],
    ['slop/text-scale', 'text-sm'],
    ['slop/text-scale', 'md:text-5xl'],
    ['slop/text-scale', 'data-[state=open]:text-xs'],
    ['slop/shadow', 'shadow-lg'],
    ['slop/shadow', 'hover:shadow-sm'],
    ['slop/shadow', 'group-hover:shadow'],
    ['slop/container', 'max-w-3xl'],
    ['slop/gradient', 'bg-linear-to-b from-muted/50 to-background'],
    ['slop/gradient', 'bg-gradient-to-r'],
    ['slop/eyebrow', 'uppercase tracking-widest'],
    ['slop/eyebrow', 'uppercase tracking-[0.18em]'],
    ['slop/shadow', 'md:hover:shadow-lg'],
    ['slop/shadow', 'cursor-pointer shadow-lg'],
    ['slop/hover-scale', 'hover:scale-105'],
    ['slop/animate', 'animate-bounce'],
    ['slop/animate', 'animate-pulse'],
    ['slop/text-justify', 'text-justify'],
    ['slop/clip-text', 'bg-clip-text'],
    ['slop/backdrop-blur', 'absolute bg-background/80 backdrop-blur-sm'],
  ])('%s refuses `%s`', async (rule, className) => {
    expect(await hits(screen(className))).toEqual([rule])
  })

  it.each([
    'bg-primary text-primary-foreground border-border',
    'text-caption text-supporting text-body text-lead text-subtitle text-title text-heading-lg text-display',
    'text-muted-foreground text-center text-balance',
    'shadow-xs shadow-sm shadow-none hover:shadow-none',
    'max-w-form max-w-page max-w-prose max-w-column max-w-md max-w-xl',
    // The veil over a photo, the one gradient that stays.
    'absolute inset-0 bg-gradient-to-t from-surface-invert/85 to-surface-invert/20',
    'uppercase',
    'tracking-tight',
    // Caps set tight are a wordmark, not the letter-spaced eyebrow.
    'uppercase tracking-tight',
    'uppercase tracking-normal',
    'hover:bg-accent scale-100',
    'animate-spin animate-shimmer',
    'sticky top-0 bg-background/95 backdrop-blur',
    'fixed inset-0 backdrop-blur-sm',
  ])('lets `%s` through', async (className) => {
    expect(await hits(screen(className))).toEqual([])
  })

  it('reads a `cva` variant, a `cn()` argument and a template string, not only `className`', async () => {
    const found = await hits(
      [
        "const variants = cva('flex', { variants: { size: { sm: 'text-sm' } } })",
        "const merged = cn('flex', active && 'text-xs')",
        'const joined = `flex ${size} shadow-lg`',
      ].join('\n'),
      'src/components/common/thing/thing.tsx',
    )
    expect(found).toEqual(['slop/text-scale', 'slop/text-scale', 'slop/shadow'])
  })

  it('reports every offending class of one string', async () => {
    expect(await hits(screen('text-sm md:text-lg'))).toEqual([
      'slop/text-scale',
      'slop/text-scale',
    ])
  })

  it('does not read a module name as a class', async () => {
    expect(
      await hits(
        "import thing from 'text-sm'\nexport { thing }",
        'src/lib/thing.ts',
      ),
    ).toEqual([])
  })

  it.each([
    'src/components/ui/button.tsx',
    'src/lib/highlighter.tsx',
    'src/components/common/thing/thing.test.tsx',
  ])(
    'leaves %s out: the registry writes it, or it is a fixture',
    async (path) => {
      expect(await hits(screen('text-sm shadow-lg bg-red-500'), path)).toEqual(
        [],
      )
    },
  )

  it('lets the offline notice cast a shadow: its fixed frame is another element', async () => {
    expect(
      await hits(
        screen('shadow-lg'),
        'src/components/common/offline-notice/offline-notice.tsx',
      ),
    ).toEqual([])
  })
})

/**
 * What floats may cast a shadow, and the rule knows it by its shape (`frontend.md` §6): a fixed or
 * sticky bar, an item being dragged, a popup. No `eslint-disable` for what the rule allows.
 */
describe('slop/shadow lets through what floats', () => {
  it.each([
    // The bulk selection bar and the fixed save bar.
    'sticky bottom-4 z-sticky mx-auto flex rounded-md border bg-background p-3 shadow-md',
    'fixed inset-x-0 bottom-0 border-t bg-background shadow-lg',
    // The skip link: fixed once it takes the focus.
    'sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:shadow-md',
    // The item under the pointer while it is dragged.
    'flex cursor-grabbing items-center rounded-md border bg-background shadow-lg',
    // A popup drawn by hand takes the popup surface.
    'relative rounded-md bg-popover px-3 py-1.5 text-popover-foreground shadow-lg',
  ])('`%s`', async (className) => {
    expect(await hits(screen(className))).toEqual([])
  })

  it('a class that only applies while dragging', async () => {
    expect(
      await hits(
        "export const bar = (isDragging: boolean) => cn('rounded', isDragging && 'z-10 shadow-md ring-2')",
        'src/components/common/thing/thing.tsx',
      ),
    ).toEqual([])
    expect(
      await hits(
        "export const bar = (isOpen: boolean) => cn('rounded', isOpen && 'shadow-md')",
        'src/components/common/thing/thing.tsx',
      ),
    ).toEqual(['slop/shadow'])
  })

  it.each([
    'PopoverContent',
    'DropdownMenuContent',
    'DropdownMenuSubContent',
    'ContextMenuContent',
    'TooltipContent',
    'HoverCardContent',
    'SelectContent',
    'ComboboxContent',
    'DialogContent',
    'SheetContent',
    'PopoverPopup',
  ])('the popup <%s>', async (name) => {
    expect(
      await hits(
        `export const Thing = () => <${name} className="w-72 border shadow-md" />`,
      ),
    ).toEqual([])
  })

  // A name that ends in `Content` is not a popup: the list of popups is closed.
  it.each([
    'CardContent',
    'TabsContent',
    'AccordionContent',
    'Command',
    'Toast',
  ])('refuses the shadow on <%s>, which does not float', async (name) => {
    expect(
      await hits(
        `export const Thing = () => <${name} className="shadow-lg" />`,
      ),
    ).toEqual(['slop/shadow'])
  })

  it('still refuses the shadow of a card and of a hover', async () => {
    expect(
      await hits(
        'export const Thing = () => <Card className="shadow-lg hover:shadow-xl" />',
      ),
    ).toEqual(['slop/shadow', 'slop/shadow'])
  })
})

/**
 * `max-w-Nxl` is the width of content on a page. A dialog or a sheet is sized by its own layout
 * (`frontend.md` §6: the containers of the catalog), so its width is not charged.
 */
describe('slop/container reads the width of content, not of an overlay', () => {
  it.each([
    'DialogContent',
    'AlertDialogContent',
    'SheetContent',
    'DrawerContent',
    'PopoverContent',
  ])('lets <%s> take its width', async (name) => {
    expect(
      await hits(
        `export const Thing = () => <${name} className="max-h-dialog w-full sm:max-w-2xl" />`,
      ),
    ).toEqual([])
    expect(
      await hits(
        `export const Thing = () => <${name} className={cn('sm:max-w-4xl', wide && 'sm:max-w-6xl')} />`,
      ),
    ).toEqual([])
  })

  it.each(['div', 'Card', 'Tabs', 'DialogHeader'])(
    'refuses it on <%s>',
    async (name) => {
      expect(
        await hits(
          `export const Thing = () => <${name} className="mx-auto max-w-2xl" />`,
        ),
      ).toEqual(['slop/container'])
    },
  )
})

describe('icons', () => {
  const PHOSPHOR = "import { StarIcon } from '@phosphor-icons/react'\n"

  it.each(['duotone', 'light', 'thin'])(
    'refuses weight="%s" on a Phosphor icon',
    async (weight) => {
      expect(
        await hits(
          `${PHOSPHOR}export const Thing = () => <StarIcon weight="${weight}" />`,
        ),
      ).toEqual(['slop/icon-weight'])
    },
  )

  it('reads an icon imported from a subpath and under another name', async () => {
    expect(
      await hits(
        'import { StarIcon as Star } from \'@phosphor-icons/react/ssr\'\nexport const Thing = () => <Star weight="thin" />',
      ),
    ).toEqual(['slop/icon-weight'])
  })

  it.each(['regular', 'fill', 'bold'])(
    'lets weight="%s" through',
    async (weight) => {
      expect(
        await hits(
          `${PHOSPHOR}export const Thing = () => <StarIcon weight="${weight}" />`,
        ),
      ).toEqual([])
    },
  )

  it('leaves the `weight` of what is not a Phosphor icon alone', async () => {
    expect(
      await hits(
        'import { Text } from \'#/components/common/text/text\'\nexport const Thing = () => <Text weight="light" />',
      ),
    ).toEqual([])
    expect(
      await hits('export const Thing = () => <Chart weight="thin" />'),
    ).toEqual([])
  })

  // The fixture is joined so the `doclib` check of the kit does not read it as an import of its own
  // (`phosphor#3` looks inside strings).
  const namespace = (name: string, from: string): string =>
    ['import * as', name, `from '${from}'`].join(' ')

  it('refuses `import *` of Phosphor, from the package and from a subpath', async () => {
    expect(
      await hits(
        [
          namespace('Icons', '@phosphor-icons/react'),
          namespace('Ssr', '@phosphor-icons/react/ssr'),
          'export { Icons, Ssr }',
        ].join('\n'),
        'src/lib/thing.ts',
      ),
    ).toEqual(['slop/phosphor-namespace', 'slop/phosphor-namespace'])
  })

  it('lets a named icon import through', async () => {
    expect(
      await hits(
        "import { StarIcon } from '@phosphor-icons/react'\nexport { StarIcon }",
        'src/lib/thing.ts',
      ),
    ).toEqual([])
  })
})

/**
 * `sonner` (`frontend.md` §2.4, §6, DECISIONS.md #1197). What has a house is charged: the success
 * and the error of a write. `toast.warning`, `toast.info` and `toast.loading` have no house in the
 * kit yet, so they pass until one exists.
 */
describe('sonner only in the houses of the notice', () => {
  const IMPORT = "import { toast } from 'sonner'\n"

  it.each([
    SCREEN,
    'src/components/common/thing/thing.tsx',
    'src/hooks/use-thing.ts',
    'src/lib/thing.ts',
  ])('refuses the success and the error notice in %s', async (path) => {
    expect(
      await hits(
        `${IMPORT}export const done = () => toast.success('Salvo')\nexport const failed = () => toast.error('Falhou')\nexport const plain = () => toast('Feito')`,
        path,
      ),
    ).toEqual(['slop/sonner', 'slop/sonner', 'slop/sonner'])
  })

  it('reads the notice under another import name', async () => {
    expect(
      await hits(
        "import { toast as notify } from 'sonner'\nexport const done = () => notify.success('Salvo')",
      ),
    ).toEqual(['slop/sonner'])
  })

  it.each(['warning', 'info', 'loading', 'dismiss'])(
    'lets toast.%s through: the kit has no house for it yet',
    async (method) => {
      expect(
        await hits(
          `${IMPORT}export const tell = () => toast.${method}('Aviso')`,
        ),
      ).toEqual([])
    },
  )

  it('refuses the Toaster outside the theme: one toaster in the app', async () => {
    expect(
      await hits("import { Toaster } from 'sonner'\nexport { Toaster }"),
    ).toEqual(['slop/sonner'])
  })

  it('leaves a `toast` that is not sonner alone', async () => {
    expect(
      await hits(
        "import { toast } from '#/lib/thing'\nexport const done = () => toast.success('Salvo')",
      ),
    ).toEqual([])
  })

  it.each([
    'src/components/ui/sonner.tsx',
    'src/components/common/theme/theme-provider-toaster.tsx',
    'src/lib/mutation-feedback.ts',
    'src/lib/form-errors.ts',
    'src/lib/clipboard.ts',
    'src/hooks/use-mutation-form.ts',
    'src/components/common/thing/thing.test.tsx',
  ])('lets %s notify', async (path) => {
    expect(
      await hits(
        `import { Toaster, toast } from 'sonner'\nexport const done = () => toast.success('Salvo')\nexport { Toaster }`,
        path,
      ),
    ).toEqual([])
  })
})
