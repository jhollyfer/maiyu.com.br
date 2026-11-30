import { describe, expect, it } from 'vitest'

import { CsvFile } from './csv-file.js'

describe('CsvFile.disposition', () => {
  it('a plain name goes as it is, in both forms', () => {
    expect(CsvFile.disposition('trilha-2026-11-28.csv')).toBe(
      `attachment; filename="trilha-2026-11-28.csv"; filename*=UTF-8''trilha-2026-11-28.csv`,
    )
  })

  it('a name with a quote, a line break or an accent never closes the header', () => {
    expect(CsvFile.disposition('relatório "x"\r\n; a=b.csv')).toBe(
      `attachment; filename="relat_rio_x__a_b.csv"; filename*=UTF-8''relat%C3%B3rio%20x%3B%20a%3Db.csv`,
    )
    expect(CsvFile.disposition("it's (1).csv")).toBe(
      `attachment; filename="it_s__1_.csv"; filename*=UTF-8''it%27s%20%281%29.csv`,
    )
  })

  it('a name with nothing left is the fallback', () => {
    expect(CsvFile.disposition('\r\n')).toBe(
      `attachment; filename="export.csv"; filename*=UTF-8''export.csv`,
    )
  })
})
