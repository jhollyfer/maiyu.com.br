import type { Page } from '@playwright/test'

import { RepeatedReads } from './repeated-reads'
import type { ReadAnswer, ReadRequest } from './repeated-reads'

/** The kinds of error that are told apart by the text: what the page logged or threw. */
type TextKind = 'console' | 'pageerror' | 'hydration'

/**
 * An error the spec expects (`errors.allow`). `api` is a 5xx of the API on that address, with the
 * line the browser logs for it; `duplicate` a read the screen repeats on purpose; the other three go
 * by the text. No `g` flag on any pattern.
 */
export type AllowedError =
  | { readonly kind: 'api'; readonly status: number; readonly url: RegExp }
  | { readonly kind: 'duplicate'; readonly url: RegExp }
  | { readonly kind: TextKind; readonly text: RegExp }

/**
 * A server error the spec declares on purpose, by the `expectedApiErrors` option of the fixture: the
 * `api` rule of `allow()` without the kind, the status and the pattern of the address. `url`
 * without the `g` flag (it keeps `lastIndex` and makes the second `test` miss).
 */
export type ExpectedApiError = Omit<
  Extract<AllowedError, { kind: 'api' }>,
  'kind'
>

/** A line of the console, as Playwright reports it, and the address of the page that logged it. */
export type ConsoleEntry = {
  /** `message.type()`: only `error` counts. */
  readonly type: string
  readonly text: string
  /** `message.location().url`: the file that logged, or the address of the failed resource. */
  readonly url: string
  readonly pageUrl: string
}

export type ErrorCollectorOptions = {
  /** The origin of the app (`baseURL`): the console of another origin is not ours. */
  readonly appUrl: string | undefined
  /** The API (`E2eEnv.apiUrl`): its 5xx fails the test. Absent in a project with no backend. */
  readonly apiUrl: string | undefined
}

type Finding =
  | {
      readonly kind: 'api'
      readonly status: number
      readonly method: string
      readonly url: string
    }
  | { readonly kind: 'duplicate'; readonly url: string }
  | { readonly kind: TextKind; readonly text: string; readonly url: string }

/**
 * The net every spec runs under (`frontend.md` §11.2, DECISIONS.md #1120): what the page says that
 * no screen shows. A `console.error` of the app, an uncaught error, a hydration error, a 5xx of the
 * API and a duplicated request fail the test: the hydration error does not bring the page down, and
 * the failure of a secondary query hides behind an empty block, so nobody sees them without it.
 *
 * `allow()` frees the error the spec expects, and only that one. An allowed error that never came
 * fails too (`failures`): without it the spec of the server error would pass even if the API stopped
 * failing, without proving the case it names. The fixture `errors` of `test.ts` builds one per test
 * and reads `failures()` after it (_doc-lib/playwright.md#docs/test-fixtures,
 * https://playwright.dev/docs/test-fixtures).
 */
export class ErrorCollector {
  /**
   * What React says when the HTML of the server and the first render differ. In development it is
   * the sentence; in the production build, which the run uses, the minified code, and the codes of
   * the hydration errors are these seven (the list of `scripts/error-codes/codes.json` of React,
   * https://react.dev/errors/418).
   */
  static readonly HYDRATION =
    /hydrat|did not match|server rendered HTML|Text content does not match|Minified React error #(?:418|419|421|422|423|424|425)\b/i

  private static readonly SERVER_ERROR = 500

  private readonly seen: Array<Finding> = []
  private readonly allowed: Array<AllowedError> = []

  constructor(private readonly options: ErrorCollectorOptions) {}

  /** Declares an error the spec expects. Before or after it comes: the count is read at the end. */
  allow(rule: AllowedError): void {
    this.allowed.push(rule)
  }

  /**
   * Puts a page under the net. The one of the fixture `page` already is; this is for the page the
   * spec opens by hand (`browser.newContext()`), through the fixture `watch`. The count of repeated
   * reads is one per page: two people loading the same list are not a duplicate.
   */
  watch(page: Page): void {
    const reads = new RepeatedReads()

    page.on('pageerror', (error) => this.pageError(error.message))
    page.on('console', (message) =>
      this.console({
        type: message.type(),
        text: message.text(),
        url: message.location().url,
        pageUrl: page.url(),
      }),
    )
    page.on('request', (request) =>
      this.request(reads, {
        method: request.method(),
        url: request.url(),
        resourceType: request.resourceType(),
        navigation: request.isNavigationRequest(),
      }),
    )
    page.on('response', (response) =>
      this.response(reads, {
        method: response.request().method(),
        url: response.url(),
        status: response.status(),
      }),
    )
  }

  /** An uncaught error of the page (`pageerror`). */
  pageError(text: string): void {
    this.seen.push({ kind: this.kindOf('pageerror', text), text, url: '' })
  }

  /** A line of the console (`console`). */
  console(entry: ConsoleEntry): void {
    if (entry.type !== 'error') return

    const { appUrl } = this.options

    // Only the origin of the app: a third-party resource the runner's network does not reach logs
    // an error that is not ours, and the error answer of the API (the 401 of who did not sign in,
    // the 422 of the wrong code) logs "Failed to load resource" with the address of the API.
    if (entry.url && appUrl && !entry.url.startsWith(appUrl)) return
    // The document itself answering 404: it is what the spec of the page that does not exist asks
    // for, and it reads the status from the response of `goto`.
    if (entry.url === entry.pageUrl && entry.text.includes('status of 404'))
      return

    this.seen.push({
      kind: this.kindOf('console', entry.text),
      text: entry.text,
      url: entry.url,
    })
  }

  /** A request the page made (`request`): the second identical read is a finding. */
  request(reads: RepeatedReads, request: ReadRequest): void {
    const repeated = reads.request(request)
    if (repeated === undefined) return

    this.seen.push({ kind: 'duplicate', url: repeated })
  }

  /** An answer the page received (`response`): a 5xx of the API is a finding. */
  response(reads: RepeatedReads, answer: ReadAnswer): void {
    reads.answered(answer)

    const { apiUrl } = this.options

    if (!apiUrl || !answer.url.startsWith(apiUrl)) return
    if (answer.status < ErrorCollector.SERVER_ERROR) return

    this.seen.push({ kind: 'api', ...answer })
  }

  /** What fails the test: every finding nobody allowed, then every allowed error that never came. */
  failures(): Array<string> {
    const unexpected = this.seen
      .filter(
        (finding) => !this.allowed.some((rule) => this.frees(rule, finding)),
      )
      .map((finding) => this.describe(finding))
    const unmet = this.allowed
      .filter((rule) => !this.seen.some((finding) => this.meets(rule, finding)))
      .map((rule) => `allowed error not seen: ${this.name(rule)}`)

    return [...unexpected, ...unmet]
  }

  private kindOf(kind: Exclude<TextKind, 'hydration'>, text: string): TextKind {
    if (ErrorCollector.HYDRATION.test(text)) return 'hydration'

    return kind
  }

  /** The finding is the error the rule names: what proves the allowed error came. */
  private meets(rule: AllowedError, finding: Finding): boolean {
    if (rule.kind === 'api')
      return (
        finding.kind === 'api' &&
        finding.status === rule.status &&
        rule.url.test(finding.url)
      )
    if (rule.kind === 'duplicate')
      return finding.kind === 'duplicate' && rule.url.test(finding.url)
    if (finding.kind === 'api' || finding.kind === 'duplicate') return false

    return finding.kind === rule.kind && rule.text.test(finding.text)
  }

  /**
   * The rule lets the finding pass. Beyond the error it names, an `api` rule frees the two lines the
   * console prints for that same answer, which prove nothing by themselves: the browser's
   * (`status of <code>`, located at the address of the request) and the `HTTPError` of the kit that
   * the router logs on the error of a `loader`, whose `stack` opens with `HTTPError <code>:`
   * (`http.ts`) and is located at the chunk of the app, so only the status matches.
   */
  private frees(rule: AllowedError, finding: Finding): boolean {
    if (this.meets(rule, finding)) return true
    if (rule.kind !== 'api' || finding.kind !== 'console') return false

    return (
      (finding.text.includes(`status of ${rule.status}`) &&
        rule.url.test(finding.url)) ||
      finding.text.includes(`HTTPError ${rule.status}:`)
    )
  }

  private describe(finding: Finding): string {
    if (finding.kind === 'api')
      return `api ${finding.status}: ${finding.method} ${finding.url}`
    if (finding.kind === 'duplicate')
      return `duplicate: GET ${finding.url} twice in under 1 s`

    return `${finding.kind}: ${finding.text}`
  }

  private name(rule: AllowedError): string {
    if (rule.kind === 'api') return `api ${rule.status} ${rule.url.toString()}`
    if (rule.kind === 'duplicate') return `duplicate ${rule.url.toString()}`

    return `${rule.kind} ${rule.text.toString()}`
  }
}
