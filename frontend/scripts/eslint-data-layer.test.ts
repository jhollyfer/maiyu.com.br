import { describe, expect, it } from 'vitest'

import { LintProbe } from './lint-probe'

/**
 * The data layer written one way (_standards/frontend.md §2, §2.1, §2.3, §3.3, §9.2; DECISIONS.md
 * #1090, #1092, #1093): the bans live in `eslint.config.js` (`DATA_LAYER`, `RENDER_CLOCK`,
 * `STORAGE_PROPERTIES`, `INVALIDATION_PROPERTIES`). This suite holds each to what it reports and to
 * where it applies, so a selector that stops matching does not pass for a clean codebase.
 */
const ROUTE = 'src/routes/_private/posts/index.tsx'
const QUERIES = 'src/integrations/tanstack-query/queries/posts.ts'
const COMPONENT = 'src/components/common/clock/clock.tsx'

/** The hits of one ban on `code` at `path`, told apart by a stretch of its message. */
async function hitsOf(
  ban: string,
  code: string,
  path: string,
): Promise<Array<string>> {
  const messages = await LintProbe.messages(code, path)

  return messages.filter((each) => each.includes(ban))
}

describe('DATA_LAYER: the path of an API call', () => {
  const path = (code: string, file = QUERIES) =>
    hitsOf('Caminho da API', code, file)

  it.each([
    'request(Post, (api) => api.get(`/posts/${id}`))',
    "request(Post, (api) => api.put('/posts/' + id, { body }))",
    "send((api) => api.delete('/posts/'.concat(id)))",
    'send((api) => api.patch(`/posts/${id}/archive`))',
  ])('refuses the id assembled into the URL: %s', async (code) => {
    expect(await path(code)).toHaveLength(1)
  })

  it.each([
    "request(Post, (api) => api.get('/posts/:id', { params: { id } }))",
    "request(Posts, (api) => api.get('/posts', { query: params }))",
    // Not the Tuyau client: a `get` of something else keeps its template.
    'cache.get(`posts:${id}`)',
  ])('passes %s', async (code) => {
    expect(await path(code)).toEqual([])
  })

  it('holds in a route file and in a mutation hook too', async () => {
    const code = 'send((api) => api.delete(`/posts/${id}`))'

    expect(await path(code, ROUTE)).toHaveLength(1)
    expect(
      await path(code, 'src/integrations/tanstack-query/mutations/posts.ts'),
    ).toHaveLength(1)
  })
})

describe('DATA_LAYER: loaderDeps', () => {
  const deps = (code: string) =>
    hitsOf('`loaderDeps` devolve', `export const Route = { ${code} }`, ROUTE)

  it.each([
    'loaderDeps: ({ search }) => search',
    'loaderDeps: (options) => options.search',
  ])('refuses the whole search: %s', async (code) => {
    expect(await deps(code)).toHaveLength(1)
  })

  it.each([
    'loaderDeps: ({ search }) => ListDeps.of(PostPaginateValidator, search)',
    'loaderDeps: ({ search }) => ({ page: search.page, perPage: search.perPage })',
  ])('passes only what the loader reads: %s', async (code) => {
    expect(await deps(code)).toEqual([])
  })
})

describe('RENDER_CLOCK: the clock read while rendering', () => {
  const clock = (code: string, file = COMPONENT) =>
    hitsOf('Relógio lido', code, file)

  it.each([
    'export function Clock() { const now = Date.now(); return <p>{now}</p> }',
    'export const Clock = () => { const today = new Date(); return <p>{today.getFullYear()}</p> }',
    'export function Due({ due }) { const late = isBefore(due, new Date()); return <p>{late}</p> }',
    'export function Clock() { if (Date.now() > LIMIT) return null; return <p>x</p> }',
    'export function Clock() { return <p>{format(new Date())}</p> }',
    'export function Clock() { return <Time value={Date.now()} /> }',
    'export function List({ rows }) { return <ul>{rows.map((row) => <li key={row.id}>{Date.now() - row.at}</li>)}</ul> }',
    'export function Panel() { return <Dialog footer={<Time value={new Date()} />} /> }',
    // The functions React calls while rendering: the lazy initializer and the memo factory.
    'export function Picker() { const [month, setMonth] = useState(() => new Date()); return <Calendar month={month} onMonthChange={setMonth} /> }',
    'export function Picker() { const [at] = React.useState(() => Date.now()); return <p>{at}</p> }',
    'export function Footer() { const year = useMemo(() => new Date().getFullYear(), []); return <p>{year}</p> }',
    // The same read without the function: the state is born different on each side.
    'export function Picker() { const [month, setMonth] = useState(new Date()); return <Calendar month={month} onMonthChange={setMonth} /> }',
    'export function Footer() { return <p>{new Date().getFullYear()}</p> }',
  ])('refuses %s', async (code) => {
    expect(await clock(code)).toHaveLength(1)
  })

  it.each([
    // The handler and the effect run only in the browser.
    'export function Save() { return <Button onClick={() => save(Date.now())}>x</Button> }',
    'export function Save() { function stamp() { send(new Date()) } return <Button onClick={stamp}>x</Button> }',
    'export function Clock() { React.useEffect(() => { setNow(Date.now()) }, []); return <p>x</p> }',
    'export function List({ rows }) { return <ul>{rows.map((row) => <li key={row.id}><Button onClick={() => touch(row, Date.now())}>x</Button></li>)}</ul> }',
    // The year read in the loader, and the month opened from the value or in the handler.
    'export function Footer() { const { year } = Route.useLoaderData(); return <p>{year}</p> }',
    'export function Picker({ value }) { const [month, setMonth] = useState(value); return <Calendar month={month} onMonthChange={setMonth} onOpenChange={() => setMonth(new Date())} /> }',
    'export function Clock() { const callback = useCallback(() => send(Date.now()), []); return <Button onClick={callback}>x</Button> }',
    // A date built from the record is the same on both sides.
    'export function Post({ post }) { const at = new Date(post.createdAt); return <p>{at.getFullYear()}</p> }',
    // Not a component: a class of `lib/` is called from wherever the caller decides.
    'export class Stamp { static now() { return Date.now() } }',
  ])('passes %s', async (code) => {
    expect(await clock(code)).toEqual([])
  })

  it('charges every .tsx of the app, routes included, and leaves the tests and the registry out', async () => {
    const code = 'export function Clock() { return <p>{Date.now()}</p> }'

    expect(await clock(code, ROUTE)).toHaveLength(1)
    expect(
      await clock(code, 'src/components/common/clock/clock.test.tsx'),
    ).toEqual([])
    expect(await clock(code, 'src/components/ui/calendar.tsx')).toEqual([])
  })
})

describe('STORAGE: localStorage only through lib/local-store.ts', () => {
  const storage = (code: string, file = COMPONENT) =>
    hitsOf('`localStorage` só por', code, file)

  it.each([
    "const view = localStorage.getItem('view')",
    "window.localStorage.setItem('view', 'grid')",
    "globalThis.localStorage.removeItem('view')",
  ])('refuses %s', async (code) => {
    expect(await storage(code)).toHaveLength(1)
    expect(await storage(code, 'src/hooks/use-view.ts')).toHaveLength(1)
  })

  it('passes in its one home and in a test, which stubs the storage', async () => {
    const code = "const view = localStorage.getItem('view')"

    expect(await storage(code, 'src/lib/local-store.ts')).toEqual([])
    expect(await storage(code, 'src/lib/local-store.test.ts')).toEqual([])
  })

  it('passes the store of the kit', async () => {
    expect(await storage("LocalStore.read('view')")).toEqual([])
  })
})

describe('INVALIDATION: by resource name, never with a raw key', () => {
  const invalidation = (code: string, file = ROUTE) =>
    hitsOf('Invalidação pelo nome', code, file)

  it.each([
    'queryClient.invalidateQueries({ queryKey: queryKeys.posts.all })',
    'context.client.invalidateQueries({ queryKey })',
  ])('refuses %s', async (code) => {
    expect(await invalidation(code)).toHaveLength(1)
    expect(
      await invalidation(code, 'src/hooks/use-post-actions.ts'),
    ).toHaveLength(1)
  })

  it.each([
    'src/integrations/tanstack-query/invalidate.ts',
    'src/integrations/tanstack-query/list-cache.ts',
    'src/integrations/tanstack-query/mutations/account.ts',
    'src/hooks/use-post-actions.test.ts',
  ])('passes in %s', async (file) => {
    expect(
      await invalidation('queryClient.invalidateQueries({ queryKey })', file),
    ).toEqual([])
  })

  it('passes the named resource', async () => {
    expect(
      await invalidation(
        "const invalidate = useInvalidate(); await invalidate('administrator.posts')",
      ),
    ).toEqual([])
  })

  it('keeps the XSS ban where the invalidation is allowed', async () => {
    const messages = await LintProbe.messages(
      "element.innerHTML = '<b>x</b>'",
      'src/integrations/tanstack-query/invalidate.ts',
    )

    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('XSS: renderize pelo React.')
  })
})
