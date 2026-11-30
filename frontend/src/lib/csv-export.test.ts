import { describe, expect, it } from 'vitest'

import { csvBlob } from './csv-export'

describe('csvBlob', () => {
  it('is UTF-8 CSV that starts with the byte order mark, so Excel keeps the accents', async () => {
    const blob = csvBlob([['ação']])
    const bytes = new Uint8Array(await blob.arrayBuffer())

    expect(blob.type).toBe('text/csv;charset=utf-8')
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder().decode(bytes.slice(3))).toBe('ação')
  })
})

describe('csvBlob cells', () => {
  it('neutralises a formula through the shared CsvCell, the rule the server export uses', async () => {
    const text = new TextDecoder().decode(
      new Uint8Array(await csvBlob([['=cmd', -3]]).arrayBuffer()).slice(3),
    )

    expect(text).toBe("'=cmd,-3")
  })
})
