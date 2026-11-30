import { describe, expect, it } from 'vitest'

import { LintProbe } from './lint-probe'

/**
 * Strict shadcn over Base UI (_standards/frontend.md §6, DECISIONS.md #366 and #806): the ban on a
 * hand-written interactive element lives in `eslint.config.js` (`RAW_INTERACTIVE`). This suite holds
 * it to two things: where it applies (every `.tsx` of the app but `components/ui/`, the registry's
 * output, and the tests) and what it reports (the elements, the `<a>` that acts, the roles).
 */
const RAW_BUTTON = 'export const A = () => <button>x</button>'

/** What the raw-element ban reports on `code` written in `path`, one message per hit. */
async function rawHits(code: string, path = 'src/routes/page.tsx') {
  const messages = await LintProbe.messages(code, path)

  return messages.filter(
    (each) => !each.startsWith('Colaborador') && !each.startsWith('Use await'),
  )
}

describe('RAW_INTERACTIVE: where it applies', () => {
  it.each([
    'src/routes/index.tsx',
    'src/routes/_panel/users/-components/user-form.tsx',
    'src/components/common/table/table-grid.tsx',
    'src/components/home/hero.tsx',
    'src/integrations/theme/theme-toggle.tsx',
    'src/lib/render-thing.tsx',
  ])('charges %s', async (path) => {
    expect(await rawHits(RAW_BUTTON, path)).toHaveLength(1)
  })

  it.each(['src/components/ui/button.tsx', 'src/lib/highlighter.tsx'])(
    'leaves %s out: the native element lives there',
    async (path) => {
      expect(await rawHits(RAW_BUTTON, path)).toEqual([])
    },
  )

  it('leaves a test out: its fixture stands in for a screen', async () => {
    expect(
      await rawHits(RAW_BUTTON, 'src/components/common/field/field.test.tsx'),
    ).toEqual([])
  })
})

describe('RAW_INTERACTIVE: elements with a pair in the registry', () => {
  it.each([
    'button',
    'select',
    'textarea',
    'label',
    'table',
    'dialog',
    'form',
    'progress',
    'hr',
    'details',
    'summary',
    'fieldset',
    'legend',
    'kbd',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'th',
    'td',
    'caption',
  ])('reports <%s>', async (tag) => {
    expect(
      await rawHits(`export const A = () => <${tag}>x</${tag}>`),
    ).toHaveLength(1)
  })

  it('reports an <input>, but not the hidden file input behind a Button', async () => {
    expect(
      await rawHits('export const A = () => <input type="text" />'),
    ).toHaveLength(1)
    expect(
      await rawHits('export const A = () => <input type="file" hidden />'),
    ).toEqual([])
  })

  it('does not report the element given to a Base UI render prop', async () => {
    expect(
      await rawHits(
        'export const A = () => <Switch render={<button type="button" />} />',
      ),
    ).toEqual([])
  })

  it('does not report structure or the registry components', async () => {
    const code = `export const A = () => (
      <section><nav><ul><li><h1>t</h1><p>x</p><span>y</span></li></ul></nav><Button>ok</Button><Table><TableRow /></Table></section>
    )`

    expect(await rawHits(code)).toEqual([])
  })
})

describe('RAW_INTERACTIVE: <a> that acts', () => {
  it('reports an <a> with onClick and no href', async () => {
    expect(
      await rawHits('export const A = () => <a onClick={go}>x</a>'),
    ).toHaveLength(1)
  })

  it('does not report a link with href, with or without onClick', async () => {
    expect(await rawHits('export const A = () => <a href="/x">x</a>')).toEqual(
      [],
    )
    expect(
      await rawHits('export const A = () => <a href="/x" onClick={log}>x</a>'),
    ).toEqual([])
  })
})

describe('RAW_INTERACTIVE: roles with a pair in the registry', () => {
  it.each([
    'button',
    'checkbox',
    'radio',
    'radiogroup',
    'switch',
    'slider',
    'tab',
    'tablist',
    'tabpanel',
    'dialog',
    'alertdialog',
    'menu',
    'menubar',
    'menuitem',
    'tooltip',
    'progressbar',
    'separator',
    'combobox',
    'listbox',
    'option',
    'alert',
  ])('reports a <div role="%s">', async (role) => {
    expect(
      await rawHits(`export const A = () => <div role="${role}">x</div>`),
    ).toHaveLength(1)
  })

  it.each([
    'status',
    'list',
    'region',
    'group',
    'presentation',
    'navigation',
    'heading',
  ])(
    'does not report role="%s": a live region or a landmark, not a widget of the registry',
    async (role) => {
      expect(
        await rawHits(`export const A = () => <div role="${role}">x</div>`),
      ).toEqual([])
    },
  )

  it('does not report a component that receives a role', async () => {
    expect(
      await rawHits(
        'export const A = () => <CardDescription role="alert">x</CardDescription>',
      ),
    ).toEqual([])
  })
})

describe('CATALOG_SIZE: size and radius of a catalog piece (DECISIONS.md #818)', () => {
  const sized = async (code: string) =>
    (await rawHits(`export const A = () => ${code}`)).filter(
      (each) => each.startsWith('Altura') || each.startsWith('Raio'),
    )

  it.each([
    '<Button className="h-10">x</Button>',
    '<Button className="max-sm:min-h-11 w-full">x</Button>',
    '<Button className={cn("flex", "rounded-full")}>x</Button>',
    '<Button className="sm:size-9">x</Button>',
    '<Input className="h-12" />',
    '<SelectTrigger className="rounded-md w-40" />',
    '<ComboboxInput className="min-h-11" />',
    '<Card className="rounded-xl" />',
    '<DialogContent className="rounded-lg" />',
  ])('reports %s', async (code) => {
    expect(await sized(code)).toHaveLength(1)
  })

  it.each([
    '<Button className="w-full justify-between" size="sm">x</Button>',
    '<Button className="h-auto py-2">x</Button>',
    '<Avatar className="size-8 rounded-full" />',
    '<Skeleton className="h-4 w-full rounded-md" />',
    '<div className="rounded-full size-2" />',
    '<Card className="h-full" />',
    '<Input className="w-40 roundedness" />',
    // Icon size is the icon's own (`size-4` on the icon) or a child selector of the piece, never the
    // piece's: neither the icon inside the Button nor the `[&_svg]:` forms count as the Button's size.
    '<Button><PlusIcon className="size-4" /></Button>',
    '<Button render={<Link className="size-4" />}>x</Button>',
    '<Button className="[&_svg]:size-4">x</Button>',
    '<Button className="[&>svg]:size-4 has-[>svg]:px-2">x</Button>',
    '<Button className="*:size-4">x</Button>',
    '<Button className="data-[state=open]:size-4">x</Button>',
  ])('does not report %s', async (code) => {
    expect(await sized(code)).toEqual([])
  })
})
