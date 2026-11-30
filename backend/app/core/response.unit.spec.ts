import { Readable } from 'node:stream'

import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import { CsvResponse, WireDate } from '#core/response'

test.group('core > response > WireDate (unit)', () => {
  test('the day of an instant is the calendar day in the process time zone, not in UTC', ({
    assert,
  }) => {
    // 01:30 UTC of the 29th is still the 28th in America/Eirunepe (UTC-5), the zone of the suite.
    const instant = new Date('2026-11-29T01:30:00.000Z')

    assert.equal(
      WireDate.day(instant),
      DateTime.fromJSDate(instant).toISODate(),
    )
    assert.match(WireDate.day(instant), /^\d{4}-\d{2}-\d{2}$/)
    assert.isNull(WireDate.dayOrNull(null))
  })

  test('a payload date becomes the Date the entity holds, from the vine DateTime or from ISO text', ({
    assert,
  }) => {
    const fromVine = DateTime.fromISO('2026-11-28T10:00:00.000-05:00')

    assert.equal(
      WireDate.fromPayload(fromVine).toISOString(),
      '2026-11-28T15:00:00.000Z',
    )
    assert.equal(
      WireDate.fromPayload('2026-11-28T10:00:00.000-05:00').toISOString(),
      '2026-11-28T15:00:00.000Z',
    )
    assert.isNull(WireDate.fromPayload(null))
    assert.isUndefined(WireDate.fromPayload(undefined))
  })

  test('an invalid payload text throws instead of becoming Invalid Date', ({
    assert,
  }) => {
    assert.throws(() => WireDate.fromPayload('31/02/2026'), RangeError)
  })

  test('a payload day is the stored YYYY-MM-DD, and absent stays absent', ({
    assert,
  }) => {
    assert.equal(WireDate.payloadDay('2026-11-28'), '2026-11-28')
    assert.equal(
      WireDate.payloadDay(DateTime.fromISO('2026-02-01')),
      '2026-02-01',
    )
    assert.isUndefined(WireDate.payloadDay(undefined))
  })
})

test.group('core > response > CsvResponse (unit)', () => {
  test('the export answers text/csv, attachment and no-store, and streams the body', async ({
    assert,
  }) => {
    const context = await testUtils.createHttpContext()

    CsvResponse.send(
      context.response,
      'trilha-2026-11-28.csv',
      Readable.from(['a,b\r\n']),
    )

    assert.equal(
      context.response.getHeader('content-type'),
      'text/csv; charset=utf-8',
    )
    assert.equal(
      context.response.getHeader('content-disposition'),
      `attachment; filename="trilha-2026-11-28.csv"; filename*=UTF-8''trilha-2026-11-28.csv`,
    )
    assert.equal(context.response.getHeader('cache-control'), 'no-store')
    assert.isTrue(context.response.hasStream)
  })
})
