import React from 'react'

import { useFieldValidation } from '#/integrations/react-hook-form/use-field-validation'
import { SlugDraft } from '#/lib/slug-draft'

import { FieldText } from './field-text'

type FieldSlugProps = Readonly<{
  label: string
  /**
   * The text the slug follows (the resource name), read by the form with
   * `useWatch({ control, name: 'name' })` (_doc-lib/react-hook-form.md#docs/usewatch). While the
   * person has not typed in the slug, and it was born empty, every change of `follow` rewrites it;
   * after the first key in the slug, what they typed wins. Without it the field is a slug typed by
   * hand, normalized key by key.
   */
  follow?: string
  placeholder?: string
  disabled?: boolean
  required?: boolean
  description?: React.ReactNode
}>

/**
 * A URL slug bound to the form: `FieldText` with the `SlugDraft` normalization on every key, and
 * the optional following of another field. The rule that accepts it is `Rule.slug()` of
 * `@maiyu/shared`, in the resolver; this field only keeps the typed text near what will pass.
 *
 * It writes through `field.onChange`, the `Controller` binding (_doc-lib/react-hook-form.md#docs/usecontroller/controller,
 * https://react-hook-form.com/docs/usecontroller/controller), and not `setValue` on the parent
 * form: the field knows nothing of the form around it. The follow is a state of the field
 * instance, not `fieldState.isDirty`, because the follow itself changes the value and would make
 * it dirty after the first letter of the name.
 *
 * **Why an effect** (`frontend.md` §2, "Efeitos", asks for the handler): the change that moves the
 * slug happens in another field's handler, which this field does not own, and writing the form
 * during render (the "reset in render" technique) would update the `Controller` store while React
 * renders this component, which React refuses. So the follow is the one effect, keyed by the
 * primitive `follow`, and it never sets React state: `following` and `written` are refs, read only
 * inside the effect and the handler.
 *
 * The follow stops on the first key typed here, and also when a value arrives that this field did
 * not write (`reset()` with the loaded record, `setValue` from outside): that slug is the record's,
 * and a later name change must not overwrite it. A reset back to empty resumes the follow.
 *
 * Base: the "slug follows the name until edited" of `simple-hub` (`category/form-fields.tsx`) and
 * `lowcodejs` `lib/field-slug.ts`.
 */
export function FieldSlug({
  follow,
  ...props
}: FieldSlugProps): React.JSX.Element {
  const { field } = useFieldValidation<string | null>('FieldSlug')
  const { onChange, value } = field
  // Edit form: a slug that already exists is never rewritten by a rename.
  const following = React.useRef(!value)
  // The last value this field wrote; anything else in `value` came from outside.
  const written = React.useRef(value ?? '')

  React.useEffect(() => {
    if (!following.current || follow === undefined) return
    const current = value ?? ''
    if (current !== written.current) {
      if (current !== '') {
        following.current = false
        return
      }
      written.current = ''
    }
    const next = SlugDraft.from(follow)
    if (next === current) return
    written.current = next
    onChange(next)
  }, [follow, value, onChange])

  return (
    <FieldText
      {...props}
      slot="field-slug"
      autoComplete="off"
      onChangeTransform={(raw) => {
        following.current = false
        return SlugDraft.typed(raw)
      }}
    />
  )
}
