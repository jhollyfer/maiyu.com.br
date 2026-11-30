import { describe, expect, it } from 'vitest'

import { Revision } from './revision'

const COMMIT = '4f2c0d9e8b7a6c5d4e3f2a1b0c9d8e7f6a5b4c3d'

describe('Revision > response', () => {
  it('when the build has a commit, answers it as the whole body, one line', async () => {
    const response = Revision.response(COMMIT)

    expect(response.status).toBe(200)
    expect(await response.text()).toBe(`${COMMIT}\n`)
  })

  it('when the build has a commit, the answer is plain text and never cached', () => {
    const response = Revision.response(COMMIT)

    expect(response.headers.get('Content-Type')).toBe(
      'text/plain; charset=utf-8',
    )
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })

  it('when the build has no commit, answers 404 and no body that could pass for one', async () => {
    const response = Revision.response(undefined)

    expect(response.status).toBe(404)
    expect(await response.text()).toBe('Not found')
  })
})
