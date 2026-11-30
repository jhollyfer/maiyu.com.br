import { Readable } from 'node:stream'

import { inject } from '@adonisjs/core'

import { CsvCell } from '@maiyu/shared'

import { ClockContract } from '#services/clock/clock.contract'

/**
 * A column of the file: the header label and how to read the cell from the row. A table of objects,
 * not a list of labels matched by index to a list of values (`backend.md` §5.2): a column inserted in
 * the middle of one list would shift every label after it, and the compiler could not see it.
 */
export type CsvColumn<Row> = {
  readonly label: string
  readonly read: (row: Row) => unknown
}

/** One page of the export's rows, the repository's listing with the request's filters. */
export type CsvPageReader<Row> = (
  page: number,
  perPage: number,
) => Promise<ReadonlyArray<Row>>

/** How far the export reads: rows per query and the ceiling of the whole file. */
export type CsvPagesOptions = {
  readonly batchSize?: number
  readonly limit?: number
}

/**
 * The ceiling reached in the middle of the stream: the set grew between the use case's count and the
 * last page. The status is already `200` by then, so the stream ends with an error and the download
 * fails, instead of a file cut short that looks complete.
 */
export class CsvExportLimitError extends Error {
  constructor(readonly limit: number) {
    super(`csv export: more than ${limit} rows`)
    this.name = 'CsvExportLimitError'
  }
}

/**
 * The server CSV export (`backend.md` §4.5): the whole filtered set, not the page the browser has, read
 * in pages and written as it is read, so ten thousand rows never sit in memory at once. Port of the
 * lowcodejs `CsvExportService` (exports of tables, rows, groups, the import template and the error
 * report) without `@json2csv`: the cell is the shared `CsvCell`, the same the browser export uses, so
 * both files escape the same way and the kit takes no dependency for it.
 *
 * The use case does, in this order: counts with the request's filters, refuses above `LIMIT` with
 * `CsvExportRefusal.limitExceeded` (`422` before any byte goes out), then hands `stream(columns,
 * pages(read))` to the controller, which answers with `CsvResponse.send` (`#core/response`).
 */
@inject()
export default class CsvExportService {
  /** Rows in one file. Above this the screen filters first: a spreadsheet of more is not read. */
  static readonly LIMIT = 100_000

  /** Rows per query while the file is written. */
  static readonly BATCH_SIZE = 1000

  /** The name prefix when the one given has nothing left after the cleanup. */
  private static readonly FALLBACK_PREFIX = 'export'

  constructor(private readonly clock: ClockContract) {}

  /** Whether the count is above the ceiling: the use case refuses before opening the stream. */
  exceedsLimit(total: number, limit: number = CsvExportService.LIMIT): boolean {
    return total > limit
  }

  /**
   * The file name: `<prefix>-YYYY-MM-DD.csv`, the day in the process time zone. The prefix goes to
   * lower case ASCII, letters, digits and `-` only (`Relatório de vendas` becomes
   * `relatorio-de-vendas`), so the name is the same in every browser and never breaks the header.
   */
  filename(prefix: string): string {
    const slug = prefix
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')

    const day = this.clock.now().toFormat('yyyy-LL-dd')
    return `${slug || CsvExportService.FALLBACK_PREFIX}-${day}.csv`
  }

  /**
   * The rows page after page until a page comes short. Above `limit` it throws
   * `CsvExportLimitError`: defense in depth, because the use case already counted.
   */
  async *pages<Row>(
    read: CsvPageReader<Row>,
    options: CsvPagesOptions = {},
  ): AsyncGenerator<Row> {
    const batchSize = options.batchSize ?? CsvExportService.BATCH_SIZE
    const limit = options.limit ?? CsvExportService.LIMIT
    let page = 1
    let emitted = 0

    while (true) {
      const batch = await read(page, batchSize)

      for (const row of batch) {
        if (emitted >= limit) throw new CsvExportLimitError(limit)
        emitted += 1
        yield row
      }

      if (batch.length < batchSize) return
      page += 1
    }
  }

  /**
   * The file as a stream: the byte order mark (Excel reads UTF-8 and keeps the accents) and the header
   * first, then one line per row, each cell through `CsvCell` (formula neutralised, RFC 4180 quoting),
   * the header too, because a label may be text a person typed. `Readable.from` turns the generator
   * into the stream and pauses it while the client reads slowly
   * (_doc-lib/nodejs.md#api/stream, https://nodejs.org/docs/latest-v24.x/api/stream.html,
   * `stream.Readable.from(iterable)`); an error in a page ends the stream with it.
   */
  stream<Row>(
    columns: ReadonlyArray<CsvColumn<Row>>,
    rows: AsyncIterable<Row> | Iterable<Row>,
  ): Readable {
    return Readable.from(this.lines(columns, rows), { objectMode: false })
  }

  private async *lines<Row>(
    columns: ReadonlyArray<CsvColumn<Row>>,
    rows: AsyncIterable<Row> | Iterable<Row>,
  ): AsyncGenerator<string> {
    const header = CsvCell.line(columns.map((column) => column.label))
    yield `${CsvCell.BYTE_ORDER_MARK}${header}${CsvCell.LINE_END}`

    for await (const row of rows) {
      const cells = columns.map((column) => column.read(row))
      yield `${CsvCell.line(cells)}${CsvCell.LINE_END}`
    }
  }
}
