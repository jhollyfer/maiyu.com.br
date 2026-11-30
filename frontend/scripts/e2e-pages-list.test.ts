import { describe, expect, it } from 'vitest'

import { PagesList } from '../e2e/support/pages-list'

/**
 * The panel pages of `e2e/support/pages.md` (DECISIONS.md #1122): one `## panel: <account>` section
 * per E2E account, with the routes that account reaches. `panel-pages.spec.ts` opens each one as that
 * account, so a section nobody can read, or an empty one, has to stop the run instead of passing with
 * zero tests.
 */
const SOURCE = [
  '# Pages',
  '',
  '## 200',
  '',
  '- /about',
  '',
  '## panel: platformOwner',
  '',
  '- /profile',
  '- /administration/users',
  '',
  '## panel: staff',
  '',
  '- /profile',
  '',
  '## 404',
  '',
  '- /nope',
].join('\n')

describe('PagesList.panelIn', () => {
  it('reads one entry per account, with its routes, in the order of the file', () => {
    expect(PagesList.panelIn(SOURCE)).toEqual([
      {
        account: 'platformOwner',
        routes: ['/profile', '/administration/users'],
      },
      { account: 'staff', routes: ['/profile'] },
    ])
  })

  it('leaves the public sections out', () => {
    const routes = PagesList.panelIn(SOURCE).flatMap((each) => each.routes)

    expect(routes).not.toContain('/about')
    expect(routes).not.toContain('/nope')
  })

  it('refuses a file with no panel section: the spec would run zero tests and pass', () => {
    expect(() => PagesList.panelIn('## 200\n\n- /about\n')).toThrow(
      /no "## panel: <account>" section/,
    )
  })

  it('refuses an account listed with no route', () => {
    expect(() =>
      PagesList.panelIn('## panel: staff\n\n## panel: customer\n\n- /orders\n'),
    ).toThrow(/"## panel: staff" lists no route/)
  })

  it('refuses the same account listed twice', () => {
    expect(() =>
      PagesList.panelIn(
        '## panel: staff\n\n- /profile\n\n## panel: staff\n\n- /orders\n',
      ),
    ).toThrow(/"## panel: staff" appears twice/)
  })
})
