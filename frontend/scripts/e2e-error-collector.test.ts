import { describe, expect, it } from 'vitest'

import { ErrorCollector } from '../e2e/support/error-collector'
import { RepeatedReads } from '../e2e/support/repeated-reads'
import { ReadRequests } from './e2e-repeated-reads.fixtures'

/**
 * The net every E2E spec runs under (`frontend.md` §11.2, DECISIONS.md #1120): a `console.error` of
 * the app, an uncaught error, a hydration error, a 5xx of the API and a duplicated request fail the
 * test unless the spec said `allow()`. What is allowed frees only that error, and an allowed error
 * that never came fails too, or the spec would pass without proving the case it names.
 */
const APP = 'http://app.test'
const API = 'http://api.test'
const MEMBERS = { kind: 'api', status: 503, url: /\/members/ } as const
const CONSOLE_503 =
  'Failed to load resource: the server responded with a status of 503 (Service Unavailable)'
const CONSOLE_500 =
  'Failed to load resource: the server responded with a status of 500 (Internal Server Error)'

class Collectors {
  static create(): ErrorCollector {
    return new ErrorCollector({ appUrl: APP, apiUrl: API })
  }

  static consoleError(text: string, url = `${APP}/assets/app.js`) {
    return { type: 'error', text, url, pageUrl: `${APP}/pt-br/members` }
  }

  static answer(status: number, url: string) {
    return { method: 'GET', url, status }
  }
}

describe('ErrorCollector: what fails a test', () => {
  it('passes a page that said nothing', () => {
    expect(Collectors.create().failures()).toEqual([])
  })

  it('fails a console error of the app', () => {
    const collector = Collectors.create()

    collector.console(Collectors.consoleError('boom'))

    expect(collector.failures()).toEqual(['console: boom'])
  })

  it('leaves a warning and a log alone', () => {
    const collector = Collectors.create()

    collector.console({
      ...Collectors.consoleError('careful'),
      type: 'warning',
    })
    collector.console({ ...Collectors.consoleError('hello'), type: 'log' })

    expect(collector.failures()).toEqual([])
  })

  it('leaves the console error of another origin alone: the 401 of the API, a third-party script', () => {
    const collector = Collectors.create()

    collector.console(
      Collectors.consoleError(
        'Failed to load resource: the server responded with a status of 401 (Unauthorized)',
        `${API}/account/profile`,
      ),
    )

    expect(collector.failures()).toEqual([])
  })

  it('leaves the 404 of the document itself alone: the spec of the missing page reads the status', () => {
    const collector = Collectors.create()
    const page = `${APP}/pt-br/nope`

    collector.console({
      type: 'error',
      text: 'Failed to load resource: the server responded with a status of 404 (Not Found)',
      url: page,
      pageUrl: page,
    })

    expect(collector.failures()).toEqual([])
  })

  it('fails an uncaught error of the page', () => {
    const collector = Collectors.create()

    collector.pageError('x is not a function')

    expect(collector.failures()).toEqual(['pageerror: x is not a function'])
  })

  it.each([
    "Hydration failed because the server rendered HTML didn't match the client.",
    'Text content does not match server-rendered HTML.',
    'Minified React error #418; visit https://react.dev/errors/418 for the full message',
    'Minified React error #423; visit https://react.dev/errors/423',
    'Minified React error #425; visit https://react.dev/errors/425',
  ])('names a hydration error in the console as one: %s', (text) => {
    const collector = Collectors.create()

    collector.console(Collectors.consoleError(text))

    expect(collector.failures()).toEqual([`hydration: ${text}`])
  })

  it('names a hydration error thrown in production as one', () => {
    const collector = Collectors.create()
    const text = 'Minified React error #418; visit https://react.dev/errors/418'

    collector.pageError(text)

    expect(collector.failures()).toEqual([`hydration: ${text}`])
  })

  it('does not take another minified React error for a hydration one', () => {
    const collector = Collectors.create()
    const text = 'Minified React error #310; visit https://react.dev/errors/310'

    collector.pageError(text)

    expect(collector.failures()).toEqual([`pageerror: ${text}`])
  })

  it('fails a 5xx of the API, with the method and the address', () => {
    const collector = Collectors.create()

    collector.response(
      new RepeatedReads(),
      Collectors.answer(500, `${API}/members`),
    )

    expect(collector.failures()).toEqual([`api 500: GET ${API}/members`])
  })

  it('leaves a 4xx of the API and a 5xx of another host alone', () => {
    const collector = Collectors.create()
    const reads = new RepeatedReads()

    collector.response(reads, Collectors.answer(422, `${API}/members`))
    collector.response(reads, Collectors.answer(503, 'http://tiles.test/1.png'))

    expect(collector.failures()).toEqual([])
  })

  it('sees no API error in a project without a backend', () => {
    const collector = new ErrorCollector({ appUrl: APP, apiUrl: undefined })

    collector.response(
      new RepeatedReads(),
      Collectors.answer(500, `${API}/members`),
    )

    expect(collector.failures()).toEqual([])
  })

  it('fails the same read asked twice by one document', () => {
    const collector = Collectors.create()
    const reads = new RepeatedReads()

    collector.request(reads, ReadRequests.read(`${API}/members`))
    collector.request(reads, ReadRequests.read(`${API}/members`))

    expect(collector.failures()).toEqual([
      `duplicate: GET ${API}/members twice in under 1 s`,
    ])
  })

  it('does not count the retry after the read that failed', () => {
    const collector = Collectors.create()
    const reads = new RepeatedReads()
    collector.allow(MEMBERS)

    collector.request(reads, ReadRequests.read(`${API}/members`))
    collector.response(reads, Collectors.answer(503, `${API}/members`))
    collector.request(reads, ReadRequests.read(`${API}/members`))

    expect(collector.failures()).toEqual([])
  })
})

describe('ErrorCollector.allow', () => {
  it('frees the declared status on the declared address', () => {
    const collector = Collectors.create()
    collector.allow(MEMBERS)

    collector.response(
      new RepeatedReads(),
      Collectors.answer(503, `${API}/members?page=1`),
    )

    expect(collector.failures()).toEqual([])
  })

  it('keeps failing another status on the same address, and the same status on another', () => {
    const collector = Collectors.create()
    const reads = new RepeatedReads()
    collector.allow(MEMBERS)

    collector.response(reads, Collectors.answer(503, `${API}/members`))
    collector.response(reads, Collectors.answer(500, `${API}/members`))
    collector.response(reads, Collectors.answer(503, `${API}/news`))

    expect(collector.failures()).toEqual([
      `api 500: GET ${API}/members`,
      `api 503: GET ${API}/news`,
    ])
  })

  it('frees an error that came before the spec allowed it', () => {
    const collector = Collectors.create()

    collector.response(
      new RepeatedReads(),
      Collectors.answer(503, `${API}/members`),
    )
    collector.allow(MEMBERS)

    expect(collector.failures()).toEqual([])
  })

  it('frees the console line the browser logs for the allowed response, and only that one', () => {
    const collector = new ErrorCollector({ appUrl: APP, apiUrl: `${APP}/api` })
    const members = `${APP}/api/members`
    collector.allow(MEMBERS)

    collector.response(new RepeatedReads(), Collectors.answer(503, members))
    collector.console(Collectors.consoleError(CONSOLE_503, members))
    collector.console(Collectors.consoleError(CONSOLE_500, members))
    collector.console(Collectors.consoleError(CONSOLE_503, `${APP}/api/news`))

    expect(collector.failures()).toEqual([
      `console: ${CONSOLE_500}`,
      `console: ${CONSOLE_503}`,
    ])
  })

  it('frees the HTTPError of the kit logged for the allowed status, whatever chunk logged it', () => {
    const collector = Collectors.create()
    const logged =
      'HTTPError 503: service unavailable\n    at e.from (http-x.js:1:1)'
    collector.allow(MEMBERS)

    collector.response(
      new RepeatedReads(),
      Collectors.answer(503, `${API}/members`),
    )
    collector.console(Collectors.consoleError(logged))

    expect(collector.failures()).toEqual([])
  })

  it('keeps failing the HTTPError of a status nobody allowed', () => {
    const collector = Collectors.create()
    const logged = 'HTTPError 500: boom\n    at e.from (http-x.js:1:1)'
    collector.allow(MEMBERS)

    collector.response(
      new RepeatedReads(),
      Collectors.answer(503, `${API}/members`),
    )
    collector.console(Collectors.consoleError(logged))

    expect(collector.failures()).toEqual([`console: ${logged}`])
  })

  it('fails the allowed error that never came', () => {
    const collector = Collectors.create()
    collector.allow(MEMBERS)

    expect(collector.failures()).toEqual([
      'allowed error not seen: api 503 /\\/members/',
    ])
  })

  it('does not take the console line for the response: only the response proves it came', () => {
    const collector = new ErrorCollector({ appUrl: APP, apiUrl: `${APP}/api` })
    collector.allow(MEMBERS)

    collector.console(
      Collectors.consoleError(CONSOLE_503, `${APP}/api/members`),
    )

    expect(collector.failures()).toEqual([
      'allowed error not seen: api 503 /\\/members/',
    ])
  })

  it('frees a console error and an uncaught error by the text', () => {
    const collector = Collectors.create()
    collector.allow({ kind: 'console', text: /map tiles/ })
    collector.allow({ kind: 'pageerror', text: /ResizeObserver/ })

    collector.console(Collectors.consoleError('map tiles failed to load'))
    collector.pageError('ResizeObserver loop limit exceeded')
    collector.console(Collectors.consoleError('something else'))

    expect(collector.failures()).toEqual(['console: something else'])
  })

  it('does not free a hydration error by a console rule: it has to be allowed by name', () => {
    const collector = Collectors.create()
    const text = 'Hydration failed because the server rendered HTML did not fit'
    collector.allow({ kind: 'console', text: /Hydration failed/ })

    collector.console(Collectors.consoleError(text))

    expect(collector.failures()).toEqual([
      `hydration: ${text}`,
      'allowed error not seen: console /Hydration failed/',
    ])
  })

  it('frees a duplicated read by the address', () => {
    const collector = Collectors.create()
    const reads = new RepeatedReads()
    collector.allow({ kind: 'duplicate', url: /\/notifications/ })

    collector.request(reads, ReadRequests.read(`${API}/notifications`))
    collector.request(reads, ReadRequests.read(`${API}/notifications`))
    collector.request(reads, ReadRequests.read(`${API}/members`))
    collector.request(reads, ReadRequests.read(`${API}/members`))

    expect(collector.failures()).toEqual([
      `duplicate: GET ${API}/members twice in under 1 s`,
    ])
  })
})
