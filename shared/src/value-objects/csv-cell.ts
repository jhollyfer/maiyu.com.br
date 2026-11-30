/**
 * A CSV cell and a CSV line, the same on both sides: the export the browser builds from the page it
 * already has (`frontend/src/lib/csv-export.ts`) and the one the server streams from the whole filtered
 * set (`backend/app/services/csv-export/`). One rule, so the two files a person downloads from the same
 * screen never escape differently.
 *
 * The part that fails silently is the cell: a value that starts with `=`, `+`, `-` or `@` is a formula
 * to Excel, LibreOffice and Sheets, so a name typed by an attacker (`=HYPERLINK(...)`) runs on the
 * machine of whoever opens the export (CSV injection). The RFC 4180 quoting does not cover it: it
 * solves the separator, the quote and the line break, which are layout; the formula passes whole
 * inside the quotes. https://owasp.org/www-community/attacks/CSV_Injection
 *
 * Port of the kit's `lib/csv-export.ts` cell, of the lowcodejs `CsvExportService.escapeCsvFormula` and
 * of the academy `features/_shared.csv.ts`, which repeated the rule.
 */
export class CsvCell {
  /**
   * What a spreadsheet reads as the start of a formula. TAB and CR are in because the spreadsheet eats
   * them before deciding what the cell is.
   */
  private static readonly FORMULA_TRIGGERS = new Set([
    '=',
    '+',
    '-',
    '@',
    '\t',
    '\r',
  ])

  /** Written first so Excel reads the file as UTF-8 and keeps the accents of "ação". */
  static readonly BYTE_ORDER_MARK = '﻿'

  /** The line end RFC 4180 asks for, and the one Excel expects. */
  static readonly LINE_END = '\r\n'

  /**
   * A value of any kind as the one string a cell holds. `null` and `undefined` are an empty cell, a
   * `Date` its ISO instant, an object its JSON (never `[object Object]`).
   */
  private static textOf(value: unknown): string {
    if (value === null || value === undefined) return ''
    if (value instanceof Date) return value.toISOString()
    if (typeof value === 'string') return value
    if (typeof value === 'object') return JSON.stringify(value)
    if (
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      typeof value === 'bigint'
    ) {
      return String(value)
    }
    // A symbol or a function has no text a spreadsheet could use.
    return ''
  }

  /**
   * A CSV cell, ready to join: a formula neutralised with a leading apostrophe (the marker spreadsheets
   * read as "this is text", which they do not show) and the quotes doubled.
   *
   * A formula behind leading whitespace (`"  =1+1"`, `"\n=1"`, a non-breaking space) is neutralised
   * too: a spreadsheet may trim it and still read a formula. A **number** is never a formula and is not prefixed, so `-5` still
   * sums; a **string** `"-5"` is, because it is whatever the user typed. That is why the caller passes
   * numbers as numbers. The apostrophe goes in before the quoting, so it is the first character of the
   * cell's content: `"'=HYPERLINK..."` reaches the spreadsheet as `'=HYPERLINK...` and does not run.
   *
   * An arrow property, not a method: it is passed loose (`row.map(CsvCell.text)`) without losing the
   * binding (typescript-eslint.io/rules/unbound-method).
   */
  static readonly text = (value: unknown): string => {
    const text = CsvCell.textOf(value)
    let cell = text

    const first = text.replace(/^\s+/u, '').charAt(0)
    if (typeof value !== 'number' && CsvCell.FORMULA_TRIGGERS.has(first)) {
      cell = `'${text}`
    }

    if (/[",\r\n]/.test(cell)) return `"${cell.replaceAll('"', '""')}"`

    return cell
  }

  /** One line of values, each through `text`, joined by the comma, without the line end. */
  static line(values: ReadonlyArray<unknown>): string {
    return values.map(CsvCell.text).join(',')
  }

  /** Lines of values as CSV text (RFC 4180): one `line` per row, joined by `\r\n`, without the BOM. */
  static table(rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
    return rows.map((row) => CsvCell.line(row)).join(CsvCell.LINE_END)
  }
}
