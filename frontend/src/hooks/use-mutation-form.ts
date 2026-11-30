import { zodResolver } from '@hookform/resolvers/zod'
import type { UseMutationResult } from '@tanstack/react-query'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import type {
  DefaultValues,
  FieldPath,
  FieldValues,
  UseFormReturn,
} from 'react-hook-form'
import { toast } from 'sonner'

import { useSingleFlightSubmit } from '#/hooks/use-single-flight-submit'
import { useUnsavedChangesBlocker } from '#/hooks/use-unsaved-changes-blocker'
import type {
  HTTPError,
  MutationProps,
} from '#/integrations/tanstack-query/http'
import { useInvalidate } from '#/integrations/tanstack-query/invalidate'
import type { Resource } from '#/integrations/tanstack-query/invalidate'
import { fireAndForget } from '#/lib/fire-and-forget'
import { applyMutationError } from '#/lib/form-errors'
import type { z } from '@maiyu/shared'

/**
 * The resource's mutation hook, as the form receives it.
 *
 * All the ones in `integrations/tanstack-query/mutations/` have this shape: they
 * accept `MutationProps` (`useMutation`'s options minus `mutationFn`, which they
 * supply themselves). That is what allows passing the hook as an argument instead of
 * calling it in the form's file.
 */
export type ResourceMutation<TRecord, TPayload> = (
  options?: MutationProps<TRecord, TPayload>,
) => UseMutationResult<TRecord, HTTPError, TPayload>

/**
 * `TValues` is what the fields hold (the validator's **input**), `TOutput` what the validation hands
 * to `payload` (its **output**). They differ when the schema transforms: `blankAsNull` turns the
 * empty text field into `null`, `z.coerce.number()` the typed text into a number. With one type for
 * both, `z.ZodType<TValues, TValues>` refused every such schema. React Hook Form carries the pair in
 * its third generic (`useForm<TFieldValues, TContext, TTransformedValues>`), and the resolver returns
 * the output (_doc-lib/react-hook-form.md#docs/useform,
 * https://react-hook-form.com/docs/useform; lowcodejs `hooks/use-mutation-form.ts`). Without a
 * transform, `TOutput` defaults to `TValues` and nothing changes for the caller.
 */
export type UseMutationFormOptions<
  TValues extends FieldValues,
  TRecord,
  TPayload,
  TOutput extends FieldValues = TValues,
> = Readonly<{
  /** The Zod validator from `@maiyu/shared`, the same one the backend uses. */
  validator: z.ZodType<TOutput, TValues>
  /** The empty form. */
  defaults?: DefaultValues<TValues>
  /**
   * The loaded record, when editing. `values` and not `defaultValues`: the
   * record arrives after the first render, and `defaultValues` is only read
   * once.
   */
  values?: TValues
  /** The fields the backend may flag, so the error lands in the right place. */
  fields: ReadonlyArray<FieldPath<TValues>>
  mutation: ResourceMutation<TRecord, TPayload>
  /**
   * The resource the write changes, by name (`'administrator.posts'`), invalidated with its
   * dependents on success, before the notice and `onSuccess` (`invalidate.ts`). Never a key array:
   * the map of `_query-keys.ts` decides what goes stale with it.
   */
  invalidate?: Resource
  /** The success toast text. A function when it cites the saved record. */
  success?: string | ((record: TRecord) => string)
  /**
   * The id of the "Tentar de novo" notice, when resending is safe. The criterion
   * is in `applyMutationError`: an edit always can, a create only where the
   * use-case refuses the duplicate with 409.
   */
  retry?: string
  /**
   * What goes to the API. A create whose fields match the body one to one passes
   * `(values) => values`: it is the identity that makes the compiler check that
   * the form **is** the payload.
   */
  payload: (values: TOutput) => TPayload
  /** What the screen does after saving: close the dialog, navigate. */
  onSuccess?: (record: TRecord, payload: TPayload) => Promise<void> | void
}>

export type UseMutationFormReturn<
  TValues extends FieldValues,
  TRecord,
  TPayload,
  TOutput extends FieldValues = TValues,
> = Readonly<{
  form: UseFormReturn<TValues, unknown, TOutput>
  mutation: UseMutationResult<TRecord, HTTPError, TPayload>
  onValid: (values: TOutput) => Promise<void>
  /**
   * The `<form>`'s `onSubmit`, ready: `handleSubmit(onValid)` returns a promise,
   * and the JSX attribute expects `void`. It runs one at a time (`useSingleFlightSubmit`).
   */
  onSubmit: (event?: React.BaseSyntheticEvent) => void
}>

/**
 * A form that fires a mutation: `useForm` with the resolver of the `shared/`
 * validator, the mutation with the error carried to the fields
 * (`applyMutationError`), the invalidation, the success notice and an `onValid`
 * that clears the `root` before resending.
 *
 * It is the base of `useResourceForm` (the create/edit screen, which still
 * navigates back) and serves on its own anyone who is not a screen: score dialog,
 * draw, inline creation, login.
 */
export function useMutationForm<
  TValues extends FieldValues,
  TRecord,
  TPayload,
  TOutput extends FieldValues = TValues,
>({
  validator,
  defaults,
  values,
  fields,
  mutation: useResourceMutation,
  invalidate,
  success,
  retry,
  payload: toPayload,
  onSuccess,
}: UseMutationFormOptions<
  TValues,
  TRecord,
  TPayload,
  TOutput
>): UseMutationFormReturn<TValues, TRecord, TPayload, TOutput> {
  const invalidateResource = useInvalidate()

  const form = useForm<TValues, unknown, TOutput>({
    resolver: zodResolver(validator),
    mode: 'onTouched',
    defaultValues: defaults,
    values,
  })

  /**
   * One send, the same for the submit and for the "Tentar de novo" of the notice: the `root` is
   * cleared first (it holds the previous attempt's error; without clearing it, a resolved 409 stays
   * in the footer while the second attempt is in flight), and the mutation is awaited, so whoever
   * calls it stays busy until it settles.
   *
   * `mutateAsync` and not `mutate`: with `mutate` the single-flight gate around `handleSubmit` opened
   * right after validating and a double click sent the payload twice (two identical store
   * applications, delivery audit; DECISIONS.md #851), and the retry of the notice ran beside a
   * `formState` that never knew it was submitting. The rejection is already in the form (`onError`
   * of the mutation), so the `catch` has nothing left to handle
   * (_doc-lib/tanstack-query.md#guides/mutations,
   * https://raw.githubusercontent.com/tanstack/query/main/docs/framework/react/guides/mutations.md,
   * "Promises").
   */
  async function send(sent: TPayload): Promise<void> {
    form.clearErrors('root')

    try {
      await mutation.mutateAsync(sent)
    } catch {
      // `applyMutationError` ran in the mutation's `onError`.
    }
  }

  function retryOption(sent: TPayload) {
    if (!retry) return undefined

    return { id: retry, onClick: fireAndForget(() => send(sent)) }
  }

  const mutation = useResourceMutation({
    onError: function (error, sent) {
      applyMutationError({ form, error, fields, retry: retryOption(sent) })
    },
    async onSuccess(record, sent) {
      if (invalidate !== undefined) await invalidateResource(invalidate)

      if (typeof success === 'string') toast.success(success)
      else if (success) toast.success(success(record))

      await onSuccess?.(record, sent)
    },
  })

  // What was saved becomes the form's baseline, so the form that stays on screen (dialog, inline
  // edit) stops asking "sair sem salvar" over a saved record and the next change is a new unsaved one.
  // In an effect and never inside the submit handler: "`handleSubmit` updates `isSubmitted`,
  // `isSubmitSuccessful` and `submitCount` after your handler finishes, so a `reset` there clears the
  // values but not the submission state. Reset in a `useEffect` when `formState.isSubmitSuccessful`
  // becomes `true`" (_doc-lib/react-hook-form.md#docs/useform/reset, `react-hook-form#34`,
  // https://react-hook-form.com/docs/useform/reset; DECISIONS.md #320). `isSubmitSuccessful` alone
  // is not the save: the handler swallows the mutation's rejection (the error is already in the
  // fields), so the effect also waits for the mutation's own success, which covers the "Tentar de
  // novo" of the notice too. `getValues()` and not the payload: it is what the fields hold.
  const { isSubmitSuccessful } = form.formState
  const isSaved = mutation.isSuccess
  const { reset, getValues } = form
  React.useEffect(() => {
    if (isSubmitSuccessful && isSaved) reset(getValues())
  }, [isSubmitSuccessful, isSaved, reset, getValues])

  // Typed change not yet sent: leaving the screen asks first. While the save is in flight the
  // navigation passes, and that includes the screen's `onSuccess`, which runs before the mutation
  // leaves `isPending` (_doc-lib/tanstack-query.md#guides/mutations); after it, the effect above
  // clears `isDirty`.
  useUnsavedChangesBlocker(form.formState.isDirty && !mutation.isPending)

  async function onValid(submitted: TOutput): Promise<void> {
    await send(toPayload(submitted))
  }

  // One submit at a time, from the click until the mutation settles: a double click starts two
  // `handleSubmit` (the validation is async) before `isPending` renders.
  const onSubmit = useSingleFlightSubmit(form.handleSubmit(onValid))

  return { form, mutation, onValid, onSubmit }
}
