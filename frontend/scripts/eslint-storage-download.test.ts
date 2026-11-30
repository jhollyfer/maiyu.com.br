import { ESLint, Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'

/**
 * A file download is an `<a href>` to `GET /storages/:id/download` (`StorageDownload.href(id)`),
 * never a `fetch` (_standards/frontend.md §4): the route answers `302` to the bucket, and `fetch`
 * would follow it and bring the binary into JavaScript, where the original name is lost. The ban
 * lives in `eslint.config.js` (`STORAGE_DOWNLOAD`); this suite holds what it reports and where.
 */
const Restricted = z.object({
  rules: z.object({
    'no-restricted-syntax': z
      .tuple([z.union([z.string(), z.number()])])
      .rest(z.object({ selector: z.string(), message: z.string() })),
  }),
})

const eslint = new ESLint({ overrideConfigFile: 'eslint.enforce.config.js' })

// The first read loads the whole config (plugins, parser), which alone can pass a test's five
// seconds on a busy machine: it is paid here, once, with room.
beforeAll(async () => {
  await eslint.calculateConfigForFile('src/routes/page.tsx')
}, 60_000)

/** What the download ban reports on `code` written in `path`, one message per hit. */
async function downloadHits(code: string, path = 'src/routes/page.tsx') {
  const config: unknown = await eslint.calculateConfigForFile(path)
  const [, ...selectors] =
    Restricted.parse(config).rules['no-restricted-syntax']
  const messages = new Linter().verify(
    code,
    [
      {
        files: ['**/*.{ts,tsx}'],
        languageOptions: { parser: tseslint.parser },
        rules: { 'no-restricted-syntax': ['error', ...selectors] },
      },
    ],
    { filename: path },
  )

  return messages
    .filter((each) => each.message.includes('StorageDownload.href'))
    .map((each) => each.message)
}

describe('STORAGE_DOWNLOAD: the download never goes through fetch', () => {
  it.each([
    "await fetch('/storages/1/download')",
    'await fetch(`${BASE_URL}/storages/${id}/download`)',
    "await request(Schema, (api) => api.get('/storages/:id/download', { params: { id } }))",
    "await send((api) => api.get('/storages/:id/download', { params: { id } }))",
  ])('reports %s', async (code) => {
    expect(
      await downloadHits(`export const run = async () => { ${code} }`),
    ).toHaveLength(1)
  })

  it.each([
    'src/routes/_private/storages/index.tsx',
    'src/components/common/table/table-grid.tsx',
    'src/hooks/use-download.ts',
    'src/lib/files.ts',
  ])('charges %s', async (path) => {
    expect(
      await downloadHits(
        "export const run = async () => { await fetch('/storages/1/download') }",
        path,
      ),
    ).toHaveLength(1)
  })

  it.each([
    'await fetch(`${BASE_URL}/reports/${id}/download`)',
    'await fetch(`${origin}/download`)',
    "await fetch('/reports/1/download')",
    'await fetch(`${BASE_URL}/storages/${id}`)',
  ])(
    'does not report %s: only the storage download is banned',
    async (code) => {
      expect(
        await downloadHits(`export const run = async () => { ${code} }`),
      ).toEqual([])
    },
  )

  it('does not report the link, nor a fetch of anything else', async () => {
    expect(
      await downloadHits(
        'export const A = ({ id }) => <Button render={<a href={StorageDownload.href(id)} download />}>Baixar</Button>',
      ),
    ).toEqual([])
    expect(
      await downloadHits(
        "export const run = async () => { await fetch('/storages/1') }",
      ),
    ).toEqual([])
    expect(
      await downloadHits(
        "export const run = () => request(Schema, (api) => api.get('/storages/:id', { params: { id } }))",
      ),
    ).toEqual([])
  })
})
