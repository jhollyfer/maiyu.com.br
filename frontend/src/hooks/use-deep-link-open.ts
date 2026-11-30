import {
  defaultStringifySearch,
  useLocation,
  useRouter,
} from '@tanstack/react-router'
import * as React from 'react'

export type DeepLinkOpenOptions<TItem> = Readonly<{
  /** The items on screen now; the link opens as soon as its item shows up among them. */
  items: ReadonlyArray<TItem>
  idOf: (item: TItem) => string
  /** Opens the item: the dialog handle's `openWithPayload`, the sheet, the detail. */
  open: (item: TItem) => void
  /** The search param that carries the id. `rowId` by default. */
  param?: string
}>

/** Longer than any id the kit hands out (uuid, ObjectId, bigint): anything past it is not an id. */
const MAX_ID_LENGTH = 200

/**
 * The id a deep link carries, written and read so it survives the router.
 *
 * TanStack Router parses the first level of the query as JSON
 * (_doc-lib/tanstack-router.md#guide/search-params, "JSON-first Search Params"), and on the server
 * the load answers a 307 to the canonical form, `stringifySearch(parseSearch(raw))` (`router-core`
 * 1.171, `load-server`). A **bare** numeric id does not survive it: `665012345678901234567890`
 * becomes `6.650123456789012e+23`, `12e4` becomes `120000`, `42.0` becomes `42`, and a link opened
 * from outside (a notification, an e-mail) never finds its item. A **JSON string** survives: the
 * router keeps `%22…%22` in its canonical form. So whoever builds the link uses `href` (or, outside
 * the frontend, puts `encodeURIComponent(JSON.stringify(id))` in the query), and `read` takes the raw
 * text back, without the quotes. `DECISIONS.md` #994.
 */
export class DeepLinkId {
  /**
   * The link to `path` that opens `id`: the router's own serialization, which quotes every string
   * that would parse as something else (`?rowId=%2242%22`) and is already canonical, so the server
   * load does not redirect it.
   */
  static href(path: string, id: string, param = 'rowId'): string {
    return `${path}${defaultStringifySearch({ [param]: id })}`
  }

  /** The id in the raw query string (`?rowId=…`), or `null` when there is none. */
  static read(searchStr: string, param: string): string | null {
    const raw = new URLSearchParams(searchStr).get(param)
    if (raw === null) return null
    const id = DeepLinkId.unquote(raw).trim()
    if (id === '' || id.length > MAX_ID_LENGTH) return null
    return id
  }

  private static unquote(raw: string): string {
    if (raw.length < 2 || !raw.startsWith('"') || !raw.endsWith('"')) return raw
    try {
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed === 'string') return parsed
    } catch {
      // Not a JSON string: the quotes are part of the text.
    }
    return raw
  }
}

/**
 * `?rowId=<id>` deep link (a notification, a mention, a shared link): opens the item **once**, as
 * soon as it shows on the list. A list that refetches does not reopen what the user already
 * closed; a new id in the URL opens again. Nobody removes the param from the URL: the back button
 * and a reload behave like the link.
 *
 * The param is not declared in the route's `validateSearch`: the router's JSON parse would hand the
 * schema a number already damaged, so the id is read raw from the history's query string and validated by
 * `DeepLinkId.read` (`DECISIONS.md` #994 records the conflict with
 * _doc-lib/tanstack-router.md#guide/search-params). It is only compared with ids already on screen,
 * never sent to the API. `open` and `idOf` go through `useEffectEvent`: the latest ones run without
 * being dependencies (`frontend.md` §2, "Efeitos"). From lowcodejs
 * (`routes/_private/tables/$slug/-use-deep-link-row.ts`).
 */
export function useDeepLinkOpen<TItem>({
  items,
  idOf,
  open,
  param = 'rowId',
}: DeepLinkOpenOptions<TItem>): void {
  const router = useRouter()
  // `useLocation` re-renders on every navigation; the text comes from the history, the URL as the
  // browser has it. `location.searchStr` is no help: the router writes it back from the parsed
  // search, so it carries the same damage (`router-core` 1.171, `parseLocation`).
  const target = useLocation({
    select: (): string | null =>
      DeepLinkId.read(router.history.location.search, param),
  })
  const openedRef = React.useRef<string | null>(null)

  const openItem = React.useEffectEvent((item: TItem): void => {
    open(item)
  })
  const matches = React.useEffectEvent(
    (item: TItem, id: string): boolean => idOf(item) === id,
  )

  React.useEffect(() => {
    if (target === null || openedRef.current === target) return
    const item = items.find((candidate) => matches(candidate, target))
    if (item === undefined) return
    openedRef.current = target
    openItem(item)
  }, [target, items])
}
