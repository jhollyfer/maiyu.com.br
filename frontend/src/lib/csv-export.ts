import { CsvCell } from '@maiyu/shared'

/**
 * The CSV file of a table of values, and its download. Loaded on demand (`import()` by
 * `ExportCsvButton`), so it stays out of the bundle of every screen that never exports.
 *
 * The cell (the formula neutralised against CSV injection, the RFC 4180 quoting) is `CsvCell` of the
 * shared package, the same rule the server export streams with (`services/csv-export/`): the file
 * the browser builds from the loaded page and the one the API builds from the whole filtered set
 * escape the same way. https://owasp.org/www-community/attacks/CSV_Injection
 */

/**
 * The CSV as a `Blob` of UTF-8 with the byte order mark. The browser keeps the `﻿` as the
 * first character, and `Blob` does not rewrite the text.
 */
export function csvBlob(rows: ReadonlyArray<ReadonlyArray<unknown>>): Blob {
  return new Blob([CsvCell.BYTE_ORDER_MARK, CsvCell.table(rows)], {
    type: 'text/csv;charset=utf-8',
  })
}

/**
 * Downloads the file through a temporary object URL and revokes it. Browser only: the button calls
 * it from a click, never from a render.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
