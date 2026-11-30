// @vitest-environment jsdom

import type { UseMutationResult } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { fromPartial } from '@total-typescript/shoehorn'
import type { UseFormReturn } from 'react-hook-form'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'

import type { HTTPError } from '#/integrations/tanstack-query/http'
import { Rule, z } from '@maiyu/shared'

import { useMutationForm } from './use-mutation-form'

/**
 * The validator whose input is not its output (`_standards/frontend.md` §4): the fields hold text,
 * the payload gets what the schema made of it. Here with the **real** `zodResolver`, which is the
 * subject: `use-mutation-form.test.ts` stubs it to test the wiring.
 */

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@tanstack/react-router', () => ({ useBlocker: vi.fn() }))
vi.mock('#/integrations/tanstack-query/invalidate', () => ({
  useInvalidate: () => vi.fn(),
}))

const ScoreValidator = z.object({
  goals: z.string().transform((value) => Number(value)),
  note: Rule.nullable(z.string().max(20)),
})

type ScoreInput = z.input<typeof ScoreValidator>
type ScoreOutput = z.output<typeof ScoreValidator>

function setup() {
  const mutateAsync = vi.fn<(payload: ScoreOutput) => Promise<void>>(() =>
    Promise.resolve(),
  )

  function useStub() {
    return fromPartial<UseMutationResult<void, HTTPError, ScoreOutput>>({
      mutateAsync,
      isPending: false,
    })
  }

  const { result } = renderHook(() =>
    useMutationForm({
      validator: ScoreValidator,
      defaults: { goals: '', note: '' },
      fields: ['goals', 'note'],
      mutation: useStub,
      payload: (values) => values,
    }),
  )

  return { result, mutateAsync }
}

describe('useMutationForm with a transforming validator', () => {
  it('types the fields by the input and the payload by the output', () => {
    const { result } = setup()

    expectTypeOf(result.current.form).toEqualTypeOf<
      UseFormReturn<ScoreInput, unknown, ScoreOutput>
    >()
    expectTypeOf(result.current.onValid)
      .parameter(0)
      .toEqualTypeOf<ScoreOutput>()
  })

  it('sends what the schema made of the fields: a number, and null for the blank text', async () => {
    const { result, mutateAsync } = setup()

    act(() => {
      result.current.form.setValue('goals', '3')
    })
    await act(async () => {
      result.current.onSubmit()
      await vi.waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    })

    expect(mutateAsync).toHaveBeenCalledWith({ goals: 3, note: null })
  })
})
