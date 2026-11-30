import { TextListField } from '#/components/common/text-list-field/text-list-field'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '#/components/ui/field'
import { useFieldValidation } from '#/integrations/react-hook-form/use-field-validation'

type FieldTextListProps = {
  readonly label: string
  readonly placeholder?: string
  readonly description?: React.ReactNode
  readonly rows?: number
}

/**
 * `TextListField` bound to `AppField`, like the kit's `field/` pieces: label, one-item-per-line
 * box and the error. The ceilings (item count and length) are the validator's and show up in
 * `FieldError`.
 */
export function FieldTextList({
  label,
  placeholder,
  description,
  rows = 4,
}: FieldTextListProps): React.JSX.Element {
  const { field, controlId, isInvalid, errors, errorId, describedBy } =
    useFieldValidation<ReadonlyArray<string> | null>('FieldTextList')

  const { ref, name, value, onChange, onBlur } = field

  return (
    <Field data-slot="field-text-list" data-invalid={isInvalid}>
      <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
      <TextListField
        ref={ref}
        id={controlId}
        name={name}
        value={value}
        onValueChange={onChange}
        onBlur={onBlur}
        rows={rows}
        placeholder={placeholder}
        aria-invalid={isInvalid}
        aria-describedby={describedBy}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </Field>
  )
}
