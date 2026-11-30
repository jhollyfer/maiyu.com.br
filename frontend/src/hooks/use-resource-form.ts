import { useRouter } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import type { FieldValues } from 'react-hook-form'

import type { Resource } from '#/integrations/tanstack-query/invalidate'
import type { Merge } from '@maiyu/shared'

import { useMutationForm } from './use-mutation-form'
import type {
  UseMutationFormOptions,
  UseMutationFormReturn,
} from './use-mutation-form'

type UseResourceFormOptions<
  TValues extends FieldValues,
  TRecord,
  TPayload,
  TOutput extends FieldValues = TValues,
> = Merge<
  Omit<
    UseMutationFormOptions<TValues, TRecord, TPayload, TOutput>,
    'formId' | 'invalidate' | 'backTo' | 'backParams' | 'onSuccess'
  >,
  Readonly<{
    /** The `<form>` id, which links the header's `Salvar` to the scrolling form. */
    formId: string
    /**
     * The resource, by name (`'administrator.classrooms'`), invalidated on success with every
     * family that depends on it: a classroom's name shows up in the scoreboard, and the
     * `dependents` of `_query-keys.ts` say so once, not each form (`invalidate.ts`).
     */
    invalidate: Resource
    /** Where it goes back to after saving, and where the arrow and `Descartar` point. */
    backTo: LinkProps['to']
    backParams?: LinkProps['params']
    /**
     * What to do after saving, instead of going back to `backTo`. This is the
     * profile case: changing e-mail or password drops the session, and the
     * destination becomes the login.
     */
    onSuccess?: UseMutationFormOptions<
      TValues,
      TRecord,
      TPayload,
      TOutput
    >['onSuccess']
  }>
>

type UseResourceFormReturn<
  TValues extends FieldValues,
  TRecord,
  TPayload,
  TOutput extends FieldValues = TValues,
> = Merge<
  Omit<UseMutationFormReturn<TValues, TRecord, TPayload, TOutput>, 'shell'>,
  Readonly<{
    /** The `FormShell`'s five props, ready to spread. */
    shell: {
      readonly formId: string
      readonly backTo: LinkProps['to']
      readonly backParams?: LinkProps['params']
      readonly isPending: boolean
      readonly rootError: string | undefined
    }
  }>
>

/**
 * The wiring of a dashboard create or edit form: `useMutationForm` plus the
 * return to `backTo` and the `FormShell` props.
 *
 * It draws nothing: the visual shell remains `common/form-shell/`, and the
 * fields remain in each folder's `form-fields.tsx`.
 *
 * **Editing validates with the create validator, not the update one.** The
 * update one is all `.optional()` - right for the API, because `PUT` is
 * partial, and terrible as a screen rule: the user would erase the name, the
 * form would approve it, the API would read the empty field as "leave alone"
 * and the name would stay the old one with no warning at all. The payload
 * stays valid for `PUT` precisely because everything there is optional.
 */
export function useResourceForm<
  TValues extends FieldValues,
  TRecord,
  TPayload,
  TOutput extends FieldValues = TValues,
>({
  formId,
  invalidate,
  backTo,
  backParams,
  onSuccess,
  ...options
}: UseResourceFormOptions<
  TValues,
  TRecord,
  TPayload,
  TOutput
>): UseResourceFormReturn<TValues, TRecord, TPayload, TOutput> {
  const router = useRouter()

  // The navigation runs after `useMutationForm` reset the form to what was saved, so going back
  // to `backTo` never opens the "sair sem salvar" of a record that is already saved.
  const resource = useMutationForm<TValues, TRecord, TPayload, TOutput>({
    ...options,
    invalidate,
    async onSuccess(record, sent) {
      if (onSuccess) {
        await onSuccess(record, sent)
        return
      }

      await router.navigate({ to: backTo, params: backParams })
    },
  })

  return {
    ...resource,
    shell: {
      formId,
      backTo,
      backParams,
      isPending: resource.mutation.isPending,
      rootError: resource.form.formState.errors.root?.message,
    },
  }
}
