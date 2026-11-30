// @vitest-environment jsdom

import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { putPart as sendPart } from '#/lib/upload-transport'
import { m } from '#/paraglide/messages'

import { useMultipartUpload } from './use-multipart-upload'

const request = vi.fn<(...args: ReadonlyArray<unknown>) => Promise<unknown>>()
const send = vi.fn<(...args: ReadonlyArray<unknown>) => Promise<void>>()
const putPart = vi.fn<typeof sendPart>()

vi.mock('#/integrations/tanstack-query/http', () => ({
  HTTPError: class HTTPError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message)
    }
  },
  request: (...args: ReadonlyArray<unknown>) => request(...args),
  send: (...args: ReadonlyArray<unknown>) => send(...args),
}))
vi.mock('#/lib/upload-transport', () => ({
  putPart: (...args: Parameters<typeof putPart>) => putPart(...args),
}))

const PART_SIZE = 10

/** The second argument of `request`: the Tuyau call, run here against a client that only records. */
function isTuyauCall(
  value: unknown,
): value is (client: {
  post?: (...args: ReadonlyArray<unknown>) => unknown
  delete?: (...args: ReadonlyArray<unknown>) => unknown
}) => unknown {
  return typeof value === 'function'
}

/** The `DELETE` calls the hook made, each as `[route, options]`. */
function deletes(): ReadonlyArray<ReadonlyArray<unknown>> {
  const remove = vi.fn()

  for (const [call] of send.mock.calls) {
    if (isTuyauCall(call)) call({ delete: remove })
  }

  return remove.mock.calls
}

/** A `PUT` that stays in flight until its signal aborts, as the real transport rejects. */
function hangingParts(): void {
  putPart.mockImplementation(
    (_url, _body, options) =>
      new Promise((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'))
        })
      }),
  )
}

/** Lets the microtasks of the upload run until the parts are in flight. */
async function partsInFlight(): Promise<void> {
  await vi.waitFor(() => {
    expect(putPart).toHaveBeenCalled()
  })
}

function plan(overrides: Record<string, unknown> = {}) {
  return {
    storage: { id: 's1', status: 'PENDING' },
    uploadId: 'u1',
    partSize: PART_SIZE,
    parts: [1, 2, 3].map((partNumber) => ({
      partNumber,
      url: `https://bucket/part-${partNumber}`,
    })),
    uploaded: [],
    ...overrides,
  }
}

function pngOf(size: number): File {
  return new File([new Uint8Array(size)], 'a.png', { type: 'image/png' })
}

beforeEach(() => {
  localStorage.clear()
  send.mockResolvedValue(undefined)
  putPart.mockImplementation((url) =>
    Promise.resolve(`etag-${url.split('-').at(-1) ?? ''}`),
  )
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('useMultipartUpload', () => {
  it('sends each PUT with the part at the exact Blob.slice size', async () => {
    request
      .mockResolvedValueOnce(plan())
      .mockResolvedValueOnce({ id: 's1', status: 'UPLOADED' })
    const { result } = renderHook(() => useMultipartUpload())

    await result.current.upload(
      pngOf(25),
      () => undefined,
      new AbortController().signal,
    )

    const sizes = putPart.mock.calls.map((call) => {
      const body: unknown = call[1]
      if (!(body instanceof Blob)) throw new Error('o corpo não é um Blob')

      return body.size
    })

    // Two full parts and the remainder: this is the Content-Length the backend signs.
    expect(sizes.sort((a, b) => b - a)).toEqual([10, 10, 5])
  })

  it('uploads a whole file with the type, which the URL signs; a multipart part, without', async () => {
    request
      .mockResolvedValueOnce(
        plan({
          uploadId: null,
          parts: [{ partNumber: 1, url: 'https://bucket/part-1' }],
        }),
      )
      .mockResolvedValueOnce({ id: 's1', status: 'UPLOADED' })
      .mockResolvedValueOnce(plan())
      .mockResolvedValueOnce({ id: 's1', status: 'UPLOADED' })
    const { result } = renderHook(() => useMultipartUpload())
    const signal = new AbortController().signal

    await result.current.upload(pngOf(5), () => undefined, signal)
    await result.current.upload(pngOf(25), () => undefined, signal)

    const types = putPart.mock.calls.map((call) => {
      const body: unknown = call[1]
      if (!(body instanceof Blob)) throw new Error('o corpo não é um Blob')

      return body.type
    })

    // XHR sends the Blob's `Content-Type`: without it the bucket refuses the
    // whole-file URL, and with it the bucket refuses the part, which signs no type.
    expect(types).toEqual(['image/png', '', '', ''])
  })

  it('confirms with the ETags of the three parts in order', async () => {
    request
      .mockResolvedValueOnce(plan())
      .mockResolvedValueOnce({ id: 's1', status: 'UPLOADED' })
    const { result } = renderHook(() => useMultipartUpload())

    await result.current.upload(
      pngOf(25),
      () => undefined,
      new AbortController().signal,
    )

    // A chamada do Tuyau roda contra um cliente falso que só anota rota e opções.
    const call = request.mock.calls.at(-1)?.[1]
    const post = vi.fn()
    if (isTuyauCall(call)) call({ post })

    expect(post).toHaveBeenCalledWith('/storages/:id/complete', {
      params: { id: 's1' },
      body: {
        parts: [
          { partNumber: 1, etag: 'etag-1' },
          { partNumber: 2, etag: 'etag-2' },
          { partNumber: 3, etag: 'etag-3' },
        ],
      },
    })
  })

  it('when the file is zero bytes, still sends an empty part', async () => {
    request
      .mockResolvedValueOnce(
        plan({ parts: [{ partNumber: 1, url: 'https://bucket/part-1' }] }),
      )
      .mockResolvedValueOnce({ id: 's1', status: 'UPLOADED' })
    const { result } = renderHook(() => useMultipartUpload())

    await result.current.upload(
      pngOf(0),
      () => undefined,
      new AbortController().signal,
    )

    expect(putPart).toHaveBeenCalledTimes(1)
  })

  it('refuses a type outside the list before spending a request', async () => {
    const { result } = renderHook(() => useMultipartUpload())
    const exe = new File(['x'], 'a.exe', { type: 'application/x-msdownload' })

    await expect(
      result.current.upload(exe, () => undefined, new AbortController().signal),
    ).rejects.toThrow(
      m.kit_upload_error_type({ type: 'application/x-msdownload' }),
    )
    expect(request).not.toHaveBeenCalled()
  })

  it('resends only what the server does not have (resume)', async () => {
    request
      .mockResolvedValueOnce(
        plan({
          parts: [{ partNumber: 3, url: 'https://bucket/part-3' }],
          uploaded: [
            { partNumber: 1, etag: 'etag-1', size: 10 },
            { partNumber: 2, etag: 'etag-2', size: 10 },
          ],
        }),
      )
      .mockResolvedValueOnce({ id: 's1', status: 'UPLOADED' })
    const { result } = renderHook(() => useMultipartUpload())

    await result.current.upload(
      pngOf(25),
      () => undefined,
      new AbortController().signal,
    )

    expect(putPart).toHaveBeenCalledTimes(1)
    expect(putPart.mock.calls[0]?.[0]).toBe('https://bucket/part-3')
  })

  it('cancel aborts the parts in flight and tells the server to drop the upload', async () => {
    hangingParts()
    request.mockResolvedValueOnce(plan())
    const { result } = renderHook(() => useMultipartUpload())
    const file = pngOf(25)

    const pending = result.current.upload(
      file,
      () => undefined,
      new AbortController().signal,
    )
    const settled = expect(pending).rejects.toThrow()
    await partsInFlight()

    result.current.cancel(file)
    await settled

    expect(putPart.mock.calls[0]?.[2]?.signal?.aborted).toBe(true)
    expect(deletes()).toEqual([['/storages/:id', { params: { id: 's1' } }]])
    // The resume is gone with it: choosing the same file again opens a new upload.
    expect(localStorage.length).toBe(0)
  })

  it("aborting the caller's signal does the same as cancel", async () => {
    hangingParts()
    request.mockResolvedValueOnce(plan())
    const { result } = renderHook(() => useMultipartUpload())
    const controller = new AbortController()

    const pending = result.current.upload(
      pngOf(25),
      () => undefined,
      controller.signal,
    )
    const settled = expect(pending).rejects.toThrow()
    await partsInFlight()

    controller.abort()
    await settled

    expect(deletes()).toEqual([['/storages/:id', { params: { id: 's1' } }]])
  })

  it('unmounting with an upload in flight aborts it and tells the server', async () => {
    hangingParts()
    request.mockResolvedValueOnce(plan())
    const { result, unmount } = renderHook(() => useMultipartUpload())

    const pending = result.current.upload(
      pngOf(25),
      () => undefined,
      new AbortController().signal,
    )
    const settled = expect(pending).rejects.toThrow()
    await partsInFlight()

    unmount()
    await settled

    expect(putPart.mock.calls[0]?.[2]?.signal?.aborted).toBe(true)
    expect(deletes()).toEqual([['/storages/:id', { params: { id: 's1' } }]])
  })

  it('cancelAll stops every upload in flight', async () => {
    hangingParts()
    request
      .mockResolvedValueOnce(plan({ storage: { id: 's1', status: 'PENDING' } }))
      .mockResolvedValueOnce(plan({ storage: { id: 's2', status: 'PENDING' } }))
    const { result } = renderHook(() => useMultipartUpload())
    const signal = new AbortController().signal
    const one = new File([new Uint8Array(25)], 'a.png', { type: 'image/png' })
    const two = new File([new Uint8Array(25)], 'b.png', { type: 'image/png' })

    const first = expect(
      result.current.upload(one, () => undefined, signal),
    ).rejects.toThrow()
    const second = expect(
      result.current.upload(two, () => undefined, signal),
    ).rejects.toThrow()
    await vi.waitFor(() => {
      expect(putPart.mock.calls.length).toBeGreaterThanOrEqual(2)
    })

    result.current.cancelAll()
    await Promise.all([first, second])

    expect(
      deletes()
        .map(([, options]) => options)
        .toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
    ).toEqual([{ params: { id: 's1' } }, { params: { id: 's2' } }])
  })

  it('giving up while the upload is still opening drops it as soon as the server answers', async () => {
    let answer: (value: unknown) => void = () => undefined
    request.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve
      }),
    )
    const { result } = renderHook(() => useMultipartUpload())
    const file = pngOf(25)

    const pending = result.current.upload(
      file,
      () => undefined,
      new AbortController().signal,
    )
    const settled = expect(pending).rejects.toThrow()

    result.current.cancel(file)
    // No id yet: there is nothing to delete until `POST /storages` answers.
    expect(send).not.toHaveBeenCalled()
    answer(plan())
    await settled

    expect(putPart).not.toHaveBeenCalled()
    expect(deletes()).toEqual([['/storages/:id', { params: { id: 's1' } }]])
  })

  it('does not delete while the confirmation is in flight: the file may already be whole', async () => {
    let confirm: (value: unknown) => void = () => undefined
    request.mockResolvedValueOnce(plan()).mockReturnValueOnce(
      new Promise((resolve) => {
        confirm = resolve
      }),
    )
    const { result } = renderHook(() => useMultipartUpload())
    const file = pngOf(25)

    const pending = result.current.upload(
      file,
      () => undefined,
      new AbortController().signal,
    )
    await vi.waitFor(() => {
      expect(request).toHaveBeenCalledTimes(2)
    })

    result.current.cancel(file)
    confirm({ id: 's1', status: 'UPLOADED' })

    await expect(pending).resolves.toEqual({ id: 's1', status: 'UPLOADED' })
    expect(send).not.toHaveBeenCalled()
  })

  it('cancelling a file that is not uploading does nothing', async () => {
    request
      .mockResolvedValueOnce(plan())
      .mockResolvedValueOnce({ id: 's1', status: 'UPLOADED' })
    const { result, unmount } = renderHook(() => useMultipartUpload())
    const file = pngOf(25)
    await result.current.upload(
      file,
      () => undefined,
      new AbortController().signal,
    )

    result.current.cancel(file)
    unmount()

    expect(send).not.toHaveBeenCalled()
  })

  it('a failed delete does not surface: the prune sweeps what is left', async () => {
    hangingParts()
    send.mockRejectedValue(new Error('offline'))
    request.mockResolvedValueOnce(plan())
    const { result } = renderHook(() => useMultipartUpload())
    const file = pngOf(25)

    const pending = result.current.upload(
      file,
      () => undefined,
      new AbortController().signal,
    )
    const settled = expect(pending).rejects.toThrow('aborted')
    await partsInFlight()

    result.current.cancel(file)

    await settled
  })
})
