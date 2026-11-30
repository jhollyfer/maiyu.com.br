/** What the page asked: the fields of a Playwright `Request` the count reads. */
export type ReadRequest = {
  readonly method: string
  readonly url: string
  /** `request.resourceType()`: only `fetch` and `xhr` are data the app asked for. */
  readonly resourceType: string
  /** `request.isNavigationRequest()`: a new document starts the count over. */
  readonly navigation: boolean
}

/** What came back: the method, the address and the status of a Playwright `Response`. */
export type ReadAnswer = {
  readonly method: string
  readonly url: string
  readonly status: number
}

/**
 * The same read asked twice by one document (`frontend.md` §11.2, DECISIONS.md #1121): two identical
 * `GET` of data inside `WINDOW_MS` are a duplicated request, the loader and the component each
 * fetching what one of them already has. One instance per page (`ErrorCollector.watch`).
 *
 * Fetching again is right in three cases, and each starts the count over: the page loaded a new
 * document (it has to fetch what the previous one fetched), a write went out (the read after it is
 * another state of the server) and the read answered with an error (the "Tentar de novo" right after
 * it is on purpose). A burst is reported once, on the second read.
 *
 * `request.frame()` is not asked which frame navigated: the page says it throws for a navigation
 * issued before the frame exists (_doc-lib/playwright.md#docs/network,
 * https://playwright.dev/docs/api/class-request#request-frame), so any navigation starts over.
 */
export class RepeatedReads {
  static readonly WINDOW_MS = 1000

  private static readonly DATA: ReadonlyArray<string> = ['fetch', 'xhr']
  private static readonly FAILED = 400

  private readonly recent = new Map<string, { at: number; count: number }>()

  constructor(private readonly now: () => number = () => Date.now()) {}

  /** The address when this request is the second identical read inside the window; `undefined` otherwise. */
  request(request: ReadRequest): string | undefined {
    if (request.navigation) {
      this.recent.clear()
      return undefined
    }
    if (!RepeatedReads.DATA.includes(request.resourceType)) return undefined
    if (request.method !== 'GET') {
      this.recent.clear()
      return undefined
    }

    const at = this.now()
    const previous = this.recent.get(request.url)

    if (previous === undefined || at - previous.at >= RepeatedReads.WINDOW_MS) {
      this.recent.set(request.url, { at, count: 1 })
      return undefined
    }

    previous.count += 1
    if (previous.count !== 2) return undefined

    return request.url
  }

  /** A read that answered with an error is not a delivered read: the next one is the retry. */
  answered(answer: ReadAnswer): void {
    if (answer.method !== 'GET') return
    if (answer.status < RepeatedReads.FAILED) return

    this.recent.delete(answer.url)
  }
}
