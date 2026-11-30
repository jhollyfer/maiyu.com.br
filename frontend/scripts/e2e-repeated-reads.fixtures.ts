import type { ReadRequest } from '../e2e/support/repeated-reads'

/**
 * The requests a page makes, as `RepeatedReads` reads them, for the unit tests of the count and of
 * the collector that carries it (`e2e-repeated-reads.test.ts`, `e2e-error-collector.test.ts`).
 */
export class ReadRequests {
  /** A read of data: the `GET` a query sends. */
  static read(url: string): ReadRequest {
    return { method: 'GET', url, resourceType: 'fetch', navigation: false }
  }

  /** A write: the `POST` of a form. */
  static write(url: string): ReadRequest {
    return { method: 'POST', url, resourceType: 'fetch', navigation: false }
  }

  /** The page loading a new document. */
  static document(url: string): ReadRequest {
    return { method: 'GET', url, resourceType: 'document', navigation: true }
  }
}
