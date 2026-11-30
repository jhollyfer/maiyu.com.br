import type { Readable } from 'node:stream'
import { buffer } from 'node:stream/consumers'

import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import CsvExportService, {
  CsvExportLimitError,
  type CsvColumn,
} from './csv-export.service.ts'

import { ClockFake } from '#services/clock/clock.fake'

type Row = { readonly name: string; readonly amount: number }

const COLUMNS: ReadonlyArray<CsvColumn<Row>> = [
  { label: 'Nome', read: (row) => row.name },
  { label: 'Quantia', read: (row) => row.amount },
]

/** A fake listing: the rows of `total`, cut in pages the way the repository's `paginate` cuts them. */
class PagedRows {
  readonly calls: Array<{ page: number; perPage: number }> = []

  constructor(private readonly total: number) {}

  read = async (page: number, perPage: number): Promise<Row[]> => {
    this.calls.push({ page, perPage })
    const start = (page - 1) * perPage
    const end = Math.min(start + perPage, this.total)
    const rows: Row[] = []
    for (let index = start; index < end; index += 1) {
      rows.push({ name: `row-${index}`, amount: index })
    }
    return rows
  }
}

/**
 * The bytes of the file as text, BOM included: `stream/consumers` `text()` decodes with a `TextDecoder`
 * that drops the BOM, and the BOM is what is under test.
 */
async function fileText(stream: Readable): Promise<string> {
  return new TextDecoder('utf-8', { ignoreBOM: true }).decode(
    await buffer(stream),
  )
}

async function collect<Row>(rows: AsyncIterable<Row>): Promise<Row[]> {
  const all: Row[] = []
  for await (const row of rows) all.push(row)
  return all
}

const service = () =>
  new CsvExportService(
    new ClockFake(DateTime.fromISO('2026-11-28T10:00:00.000-05:00')),
  )

test.group('services > csv-export (unit)', () => {
  test('the file starts with the BOM and the header, one CRLF line per row, every cell escaped', async ({
    assert,
  }) => {
    const csv = await fileText(
      service().stream(COLUMNS, [
        { name: '=HYPERLINK("http://evil.test")', amount: -5 },
        { name: 'Ana, Maria', amount: 3 },
      ]),
    )

    assert.isTrue(csv.startsWith('﻿'))
    assert.equal(
      csv.slice(1),
      'Nome,Quantia\r\n' +
        `"'=HYPERLINK(""http://evil.test"")",-5\r\n` +
        '"Ana, Maria",3\r\n',
    )
  })

  test('a header label typed by a person is escaped too', async ({
    assert,
  }) => {
    const csv = await fileText(
      service().stream([{ label: '@cmd', read: () => 'x' }], [{}]),
    )

    assert.equal(csv.slice(1), "'@cmd\r\nx\r\n")
  })

  test('the pages are read until one comes short, never all at once', async ({
    assert,
  }) => {
    const rows = new PagedRows(5)

    const read = await collect(service().pages(rows.read, { batchSize: 2 }))

    assert.deepEqual(
      read.map((row) => row.amount),
      [0, 1, 2, 3, 4],
    )
    assert.deepEqual(rows.calls, [
      { page: 1, perPage: 2 },
      { page: 2, perPage: 2 },
      { page: 3, perPage: 2 },
    ])
  })

  test('an exact multiple of the page asks once more and stops on the empty page', async ({
    assert,
  }) => {
    const rows = new PagedRows(4)

    const read = await collect(service().pages(rows.read, { batchSize: 2 }))

    assert.lengthOf(read, 4)
    assert.lengthOf(rows.calls, 3)
  })

  test('a set that grew past the ceiling during the export throws, and the stream ends with the error', async ({
    assert,
  }) => {
    const csv = service()
    const stream = csv.stream(
      COLUMNS,
      csv.pages(new PagedRows(5).read, { batchSize: 2, limit: 3 }),
    )

    await assert.rejects(() => fileText(stream), CsvExportLimitError)
  })

  test('the count is compared with the ceiling before the stream opens', ({
    assert,
  }) => {
    assert.isFalse(service().exceedsLimit(CsvExportService.LIMIT))
    assert.isTrue(service().exceedsLimit(CsvExportService.LIMIT + 1))
    assert.isTrue(service().exceedsLimit(11, 10))
  })

  test('the file name is the ASCII prefix and the day of the clock', ({
    assert,
  }) => {
    assert.equal(
      service().filename('Relatório de Vendas!'),
      'relatorio-de-vendas-2026-11-28.csv',
    )
    assert.equal(service().filename('"; rm -rf'), 'rm-rf-2026-11-28.csv')
    assert.equal(service().filename('***'), 'export-2026-11-28.csv')
  })
})
