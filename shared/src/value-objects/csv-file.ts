/**
 * The download header of a CSV file, the same in the two backend kits: the Adonis `CsvResponse.send`
 * (`backend/app/core/response.ts`) and the Fastify `ResponseEnvelope.sendCsv`. Pure text, so it lives
 * here beside `CsvCell` and is written once (DECISIONS.md #961).
 */
export class CsvFile {
  /** What the browser saves when the name has nothing left after the cleanup. */
  static readonly FALLBACK_NAME = 'export.csv'

  /**
   * `attachment` with the name twice (RFC 6266 §4.3): `filename` in ASCII, for the client that only
   * reads it, with every character outside `[A-Za-z0-9._-]` as `_`, so a quote, a `;` or a line break
   * never closes the header; and `filename*` with the UTF-8 name percent-encoded (RFC 8187), which a
   * browser prefers and keeps the accents of. https://www.rfc-editor.org/rfc/rfc6266
   */
  static disposition(filename: string): string {
    const name = filename.replace(/[\p{Cc}"\\/]/gu, '').trim()
    const ascii = name.replace(/[^\w.-]/g, '_') || CsvFile.FALLBACK_NAME
    // `encodeURIComponent` leaves `'()*` alone, and RFC 8187 does not allow them unencoded.
    const encoded = encodeURIComponent(name || CsvFile.FALLBACK_NAME).replace(
      /['()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    )
    return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`
  }
}
