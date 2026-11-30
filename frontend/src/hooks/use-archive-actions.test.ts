// @vitest-environment jsdom

import type {
  MutationFunctionContext,
  UseMutationResult,
} from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { fromPartial } from '@total-typescript/shoehorn'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { HTTPError } from '#/integrations/tanstack-query/http'
import { TEST_RESOURCE } from '#/integrations/tanstack-query/invalidate.fixtures'

import { useArchiveActions } from './use-archive-actions'
import type { RecordMutation } from './use-archive-actions'

const invalidate = vi.fn()
const notifyError = vi.fn<(...args: Array<unknown>) => void>()

vi.mock('#/integrations/tanstack-query/invalidate', () => ({
  useInvalidate: () => invalidate,
}))

vi.mock('#/lib/form-errors', () => ({
  notifyError: (...args: Array<unknown>) => notifyError(...args),
}))

/** The resource by name: `invalidate.ts` resolves it to its family and dependents. */
const RESOURCE = TEST_RESOURCE

type Options = Parameters<RecordMutation>[0]

function spyMutation(): { hook: RecordMutation; options: () => Options } {
  let captured: Options

  const hook: RecordMutation = (options) => {
    captured = options
    return fromPartial<UseMutationResult<void, HTTPError, string>>({})
  }

  return { hook, options: () => captured }
}

function failure(): HTTPError {
  return new HTTPError({ message: 'boom', status: 500, code: 'E_BOOM' })
}

const context = fromPartial<MutationFunctionContext>({})

beforeEach(() => {
  vi.clearAllMocks()
  invalidate.mockResolvedValue(undefined)
})

function setup(onRemoved?: () => void): {
  archive: ReturnType<typeof spyMutation>
  unarchive: ReturnType<typeof spyMutation>
  remove: ReturnType<typeof spyMutation>
} {
  const archive = spyMutation()
  const unarchive = spyMutation()
  const remove = spyMutation()

  renderHook(() =>
    useArchiveActions({
      archive: archive.hook,
      unarchive: unarchive.hook,
      remove: remove.hook,
      resource: RESOURCE,
      toastId: 'notice',
      onRemoved,
    }),
  )

  return { archive, unarchive, remove }
}

describe('useArchiveActions', () => {
  it('when archiving or restoring succeeds, the resource is invalidated', async () => {
    const { archive, unarchive } = setup()

    await archive.options()?.onSuccess?.(undefined, 'id', undefined, context)
    await unarchive.options()?.onSuccess?.(undefined, 'id', undefined, context)

    expect(invalidate).toHaveBeenCalledTimes(2)
    expect(invalidate).toHaveBeenCalledWith(RESOURCE)
  })

  it('when archiving fails, the error toast uses the archive id', () => {
    const { archive } = setup()
    const error = failure()

    archive.options()?.onError?.(error, 'id', undefined, context)

    expect(notifyError).toHaveBeenCalledWith(error, { id: 'notice-archive' })
  })

  it('when deleting fails, the error toast uses the delete id', () => {
    const { remove } = setup()
    const error = failure()

    remove.options()?.onError?.(error, 'id', undefined, context)

    expect(notifyError).toHaveBeenCalledWith(error, { id: 'notice-delete' })
  })

  it('when deleting succeeds, it invalidates and then calls onRemoved', async () => {
    const onRemoved = vi.fn()
    const { remove } = setup(onRemoved)

    await remove.options()?.onSuccess?.(undefined, 'id', undefined, context)

    expect(invalidate).toHaveBeenCalledWith(RESOURCE)
    expect(onRemoved).toHaveBeenCalledOnce()
  })
})
