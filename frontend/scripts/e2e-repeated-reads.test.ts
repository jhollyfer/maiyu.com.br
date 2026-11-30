import { describe, expect, it } from 'vitest'

import { RepeatedReads } from '../e2e/support/repeated-reads'
import { ReadRequests } from './e2e-repeated-reads.fixtures'

/**
 * The same read asked twice by one document (`frontend.md` §11.2, DECISIONS.md #1121): two identical
 * `GET` of data inside one second are a duplicated request. A new document, a write in between and a
 * read that answered with an error start the count over, because fetching again is then right.
 */
const MEMBERS = 'http://api.test/members?page=1'

class Clock {
  private at = 0

  readonly now = (): number => this.at

  advance(milliseconds: number): void {
    this.at += milliseconds
  }
}

describe('RepeatedReads', () => {
  it('reports the second identical read inside the window', () => {
    const clock = new Clock()
    const reads = new RepeatedReads(clock.now)

    expect(reads.request(ReadRequests.read(MEMBERS))).toBeUndefined()
    clock.advance(200)

    expect(reads.request(ReadRequests.read(MEMBERS))).toBe(MEMBERS)
  })

  it('reports a burst once, on the second read', () => {
    const clock = new Clock()
    const reads = new RepeatedReads(clock.now)

    reads.request(ReadRequests.read(MEMBERS))
    reads.request(ReadRequests.read(MEMBERS))

    expect(reads.request(ReadRequests.read(MEMBERS))).toBeUndefined()
  })

  it('takes the same read after the window as a new one', () => {
    const clock = new Clock()
    const reads = new RepeatedReads(clock.now)

    reads.request(ReadRequests.read(MEMBERS))
    clock.advance(RepeatedReads.WINDOW_MS)

    expect(reads.request(ReadRequests.read(MEMBERS))).toBeUndefined()
  })

  it('tells one address from another, query string included', () => {
    const reads = new RepeatedReads(new Clock().now)

    reads.request(ReadRequests.read(MEMBERS))

    expect(
      reads.request(ReadRequests.read('http://api.test/members?page=2')),
    ).toBeUndefined()
  })

  it('starts over when the page loads a new document', () => {
    const reads = new RepeatedReads(new Clock().now)

    reads.request(ReadRequests.read(MEMBERS))
    reads.request(ReadRequests.document('http://app.test/members'))

    expect(reads.request(ReadRequests.read(MEMBERS))).toBeUndefined()
  })

  it('starts over after a write: the read that follows it sees another state', () => {
    const reads = new RepeatedReads(new Clock().now)

    reads.request(ReadRequests.read(MEMBERS))
    reads.request(ReadRequests.write('http://api.test/members'))

    expect(reads.request(ReadRequests.read(MEMBERS))).toBeUndefined()
  })

  it('does not count the retry of a read that answered with an error', () => {
    const reads = new RepeatedReads(new Clock().now)

    reads.request(ReadRequests.read(MEMBERS))
    reads.answered({ method: 'GET', url: MEMBERS, status: 503 })

    expect(reads.request(ReadRequests.read(MEMBERS))).toBeUndefined()
  })

  it('keeps counting after a read that answered fine', () => {
    const reads = new RepeatedReads(new Clock().now)

    reads.request(ReadRequests.read(MEMBERS))
    reads.answered({ method: 'GET', url: MEMBERS, status: 200 })

    expect(reads.request(ReadRequests.read(MEMBERS))).toBe(MEMBERS)
  })

  it('ignores what is not data: script, image and style of the page', () => {
    const reads = new RepeatedReads(new Clock().now)
    const chunk = {
      method: 'GET',
      url: 'http://app.test/assets/a.js',
      resourceType: 'script',
      navigation: false,
    }

    reads.request(chunk)

    expect(reads.request(chunk)).toBeUndefined()
  })
})
