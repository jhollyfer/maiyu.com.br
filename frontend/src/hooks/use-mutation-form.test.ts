// @vitest-environment jsdom

import { QueryClient, useMutation } from '@tanstack/react-query'
import type {
  MutationFunctionContext,
  UseMutationResult,
} from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { fromPartial } from '@total-typescript/shoehorn'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { HTTPError } from '#/integrations/tanstack-query/http'
import type { MutationProps } from '#/integrations/tanstack-query/http'
import { TEST_RESOURCE } from '#/integrations/tanstack-query/invalidate.fixtures'
import { applyMutationError } from '#/lib/form-errors'
import { z } from '@maiyu/shared'

import { useMutationForm } from './use-mutation-form'

/**
 * The wiring of the form that is not a screen (score dialog, draw, login):
 * invalidate, notify and only then call the screen's `onSuccess`. `typecheck` does
 * not see the swapped order or the forgotten notice (`frontend.md` §11.1). The
 * create/edit screen, which still navigates, has its test in `use-resource-form.test.ts`.
 */

// `vi.mock` is hoisted above the imports, so what its factories read is created with it.
const { invalidate, blocking } = vi.hoisted(() => ({
  invalidate: vi.fn<(resource: string) => Promise<void>>(),
  blocking: vi.fn<(isDirty: boolean) => void>(),
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('#/lib/form-errors', () => ({ applyMutationError: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate: vi.fn() }),
  // Navigation blocking is not the subject: it needs a mounted router.
  useBlocker: vi.fn(),
}))
vi.mock('#/integrations/tanstack-query/invalidate', () => ({
  useInvalidate: () => invalidate,
}))
// What the hook hands to the "sair sem salvar" guard on each render.
vi.mock('./use-unsaved-changes-blocker', () => ({
  useUnsavedChangesBlocker: blocking,
}))
vi.mock('@hookform/resolvers/zod', () => ({
  // The resolver is not the subject: it accepts whatever comes and returns no error.
  zodResolver: () => (values: unknown) => ({ values, errors: {} }),
}))

type Values = { name: string }
type SavedRecord = { id: string; name: string }

const NameValidator = z.object({ name: z.string() })

/** The callbacks' fourth argument; the hook does not read it. */
const CONTEXT = fromPartial<MutationFunctionContext>({})

const SAVED: SavedRecord = { id: '7', name: 'Ana' }

function setup(overrides: Record<string, unknown> = {}) {
  const mutate = vi.fn()
  const mutateAsync = vi.fn<(payload: Values) => Promise<SavedRecord>>(() =>
    Promise.resolve(SAVED),
  )
  type Options = MutationProps<SavedRecord, Values>
  let captured: Options | undefined

  function useStub(options?: Options) {
    captured = options

    return fromPartial<UseMutationResult<SavedRecord, HTTPError, Values>>({
      mutate,
      mutateAsync,
      isPending: false,
    })
  }

  const { result } = renderHook(() =>
    useMutationForm<Values, SavedRecord, Values>({
      validator: NameValidator,
      defaults: { name: '' },
      fields: ['name'],
      mutation: useStub,
      invalidate: TEST_RESOURCE,
      success: 'Placar salvo.',
      payload: (values) => values,
      ...overrides,
    }),
  )

  return { mutate, mutateAsync, result, options: () => captured }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useMutationForm', () => {
  it('invalidates the named resource before calling the screen onSuccess', async () => {
    const order: string[] = []
    invalidate.mockImplementation(() => {
      order.push('invalidate')
      return Promise.resolve()
    })
    const { options } = setup({
      onSuccess: () => {
        order.push('onSuccess')
      },
    })

    await options()?.onSuccess?.(SAVED, { name: 'Ana' }, undefined, CONTEXT)

    expect(order).toEqual(['invalidate', 'onSuccess'])
    expect(invalidate).toHaveBeenCalledWith(TEST_RESOURCE)
  })

  it('invalidates nothing when the form names no resource', async () => {
    const { options } = setup({ invalidate: undefined })

    await options()?.onSuccess?.(SAVED, { name: 'Ana' }, undefined, CONTEXT)

    expect(invalidate).not.toHaveBeenCalled()
  })

  /**
   * The real `useMutation`, which is the subject of the two tests below: `isPending` only goes
   * false after `onSuccess` resolved, and that is what lets the navigation of the screen's
   * `onSuccess` pass. `submitted` is read in the render, as a screen would read it.
   */
  function setupReal(onSuccess?: () => void) {
    const queryClient = new QueryClient()
    const settle: {
      finish?: (record: SavedRecord) => void
      fail?: (error: HTTPError) => void
    } = {}

    function useSave(options?: MutationProps<SavedRecord, Values>) {
      return useMutation(
        {
          mutationFn: () =>
            new Promise<SavedRecord>((resolve, reject) => {
              settle.finish = resolve
              settle.fail = reject
            }),
          ...options,
        },
        queryClient,
      )
    }

    const { result } = renderHook(() => {
      const wired = useMutationForm<Values, SavedRecord, Values>({
        validator: NameValidator,
        defaults: { name: '' },
        fields: ['name'],
        mutation: useSave,
        payload: (values) => values,
        onSuccess,
      })

      return { ...wired, submitted: wired.form.formState.isSubmitted }
    })

    return { result, settle }
  }

  it('after saving, leaving does not ask: not while the screen onSuccess navigates, not later on the form that stays (salvar não abre o sair sem salvar)', async () => {
    let asksWhenNavigating: boolean | undefined
    const { result, settle } = setupReal(() => {
      asksWhenNavigating = blocking.mock.lastCall?.[0]
    })

    act(() => {
      result.current.form.setValue('name', 'Bia', { shouldDirty: true })
    })
    expect(blocking).toHaveBeenLastCalledWith(true)

    await act(async () => {
      result.current.onSubmit()
      await vi.waitFor(() => expect(settle.finish).toBeDefined())
    })
    await act(async () => {
      settle.finish?.(SAVED)
      await vi.waitFor(() => expect(asksWhenNavigating).toBeDefined())
    })

    expect(asksWhenNavigating).toBe(false)
    await vi.waitFor(() => expect(blocking).toHaveBeenLastCalledWith(false))
    expect(result.current.form.formState.isDirty).toBe(false)
    expect(result.current.form.getValues()).toEqual({ name: 'Bia' })
    // The reset ran after `handleSubmit` wrote its own state, so it cleared the submission too: a
    // reset inside the submit handler leaves `isSubmitted` behind (react-hook-form#34).
    expect(result.current.submitted).toBe(false)
  })

  it('when the save fails, the form stays dirty and leaving still asks', async () => {
    const { result, settle } = setupReal()

    act(() => {
      result.current.form.setValue('name', 'Bia', { shouldDirty: true })
    })
    await act(async () => {
      result.current.onSubmit()
      await vi.waitFor(() => expect(settle.fail).toBeDefined())
    })
    await act(async () => {
      settle.fail?.(
        new HTTPError({
          message: 'Erro interno',
          status: 500,
          code: 'INTERNAL_ERROR',
        }),
      )
      await vi.waitFor(() => expect(applyMutationError).toHaveBeenCalled())
    })

    expect(blocking).toHaveBeenLastCalledWith(true)
    expect(result.current.form.formState.isDirty).toBe(true)
  })

  it('the "Tentar de novo" resends through mutateAsync, with the root cleared', async () => {
    const { result, options, mutate, mutateAsync } = setup({ retry: 'score' })
    const error = new HTTPError({
      message: 'Erro interno',
      status: 500,
      code: 'INTERNAL_ERROR',
    })

    options()?.onError?.(error, { name: 'Ana' }, undefined, CONTEXT)
    result.current.form.setError('root', { message: 'falhou' })
    const retry = vi.mocked(applyMutationError).mock.calls[0]?.[0].retry

    expect(retry?.id).toBe('score')
    await act(async () => {
      retry?.onClick()
      await vi.waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    })

    expect(mutateAsync).toHaveBeenCalledWith({ name: 'Ana' })
    expect(mutate).not.toHaveBeenCalled()
    expect(result.current.form.formState.errors.root).toBeUndefined()
  })

  it('notifies with the fixed text, or with the one citing the saved record', async () => {
    const fixed = setup()
    await fixed
      .options()
      ?.onSuccess?.(SAVED, { name: 'Ana' }, undefined, CONTEXT)

    const quoted = setup({
      success: (record: SavedRecord) => `${record.name} salva.`,
    })
    await quoted
      .options()
      ?.onSuccess?.(SAVED, { name: 'Ana' }, undefined, CONTEXT)

    expect(toast.success).toHaveBeenNthCalledWith(1, 'Placar salvo.')
    expect(toast.success).toHaveBeenNthCalledWith(2, 'Ana salva.')
  })

  it('does not notify when the form declares no success text', async () => {
    const { options } = setup({ success: undefined })

    await options()?.onSuccess?.(SAVED, { name: 'Ana' }, undefined, CONTEXT)

    expect(toast.success).not.toHaveBeenCalled()
  })

  it('clears the footer error and sends the transformed payload', async () => {
    const { result, mutateAsync } = setup({
      payload: (values: Values) => ({ name: values.name.toUpperCase() }),
    })

    result.current.form.setError('root', { message: 'já existe' })
    await act(async () => {
      await result.current.onValid({ name: 'Ana' })
    })

    expect(result.current.form.formState.errors.root).toBeUndefined()
    expect(mutateAsync).toHaveBeenCalledWith({ name: 'ANA' })
  })

  it('sends once when the submit fires twice before the validation resolves (double click)', async () => {
    const { result, mutateAsync } = setup()

    await act(async () => {
      result.current.onSubmit()
      result.current.onSubmit()
    })

    expect(mutateAsync).toHaveBeenCalledTimes(1)

    await act(async () => {
      result.current.onSubmit()
    })

    expect(mutateAsync).toHaveBeenCalledTimes(2)
  })

  it('keeps refusing the second click while the first request is still in flight', async () => {
    const { result, mutateAsync } = setup()
    let finish: (record: SavedRecord) => void = () => undefined
    mutateAsync.mockImplementationOnce(
      () =>
        new Promise<SavedRecord>((resolve) => {
          finish = resolve
        }),
    )

    // The first click validates and sends; the validation is over, the request is not.
    await act(async () => {
      result.current.onSubmit()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    await act(async () => {
      result.current.onSubmit()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(mutateAsync).toHaveBeenCalledTimes(1)

    await act(async () => {
      finish(SAVED)
      await new Promise((resolve) => setTimeout(resolve, 20))
      result.current.onSubmit()
    })

    expect(mutateAsync).toHaveBeenCalledTimes(2)
  })

  it('a rejected mutation does not leave an unhandled rejection and frees the next submit', async () => {
    const { result, mutateAsync } = setup()
    mutateAsync.mockRejectedValueOnce(new Error('500'))

    await act(async () => {
      await result.current.onValid({ name: 'Ana' })
    })
    await act(async () => {
      await result.current.onValid({ name: 'Ana' })
    })

    expect(mutateAsync).toHaveBeenCalledTimes(2)
  })

  it('carries the API error to the fields the form declares', () => {
    const { options } = setup()
    const error = new HTTPError({
      message: 'Erro interno',
      status: 500,
      code: 'INTERNAL_ERROR',
    })

    options()?.onError?.(error, { name: 'Ana' }, undefined, CONTEXT)

    const call = vi.mocked(applyMutationError).mock.calls[0]?.[0]
    expect(call?.fields).toEqual(['name'])
    expect(call?.error).toBe(error)
  })
})
