import { NumberField } from '@base-ui/react/number-field'

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '#/components/ui/field'
import { InputGroup, InputGroupInput } from '#/components/ui/input-group'
import { useFieldValidation } from '#/integrations/react-hook-form/use-field-validation'

import { FieldRequiredMark } from './field-required-mark'

type FieldNumberKind = 'integer' | 'decimal' | 'currency'

/**
 * `useGrouping: false` is what lets pt-BR take both `1,5` and `1.5`: without a group
 * separator in the format, Base UI does not strip the `.` the way it strips a thousands
 * separator (`1.5` would become `15`). `maximumFractionDigits: 20` keeps every digit the
 * person typed on screen and in the value; the validator decides what is too many.
 */
const KIND = {
  integer: {
    inputMode: 'numeric',
    step: 1,
    format: { useGrouping: false, maximumFractionDigits: 20 },
  },
  decimal: {
    inputMode: 'decimal',
    step: 1,
    format: { useGrouping: false, maximumFractionDigits: 20 },
  },
  currency: {
    inputMode: 'decimal',
    step: 0.01,
    format: {
      useGrouping: false,
      style: 'currency',
      minimumFractionDigits: 2,
      maximumFractionDigits: 20,
    },
  },
} as const satisfies Record<
  FieldNumberKind,
  {
    readonly inputMode: 'numeric' | 'decimal'
    readonly step: number
    readonly format: Intl.NumberFormatOptions
  }
>

type FieldNumberProps = {
  /**
   * `integer` (default) is a count or an amount in cents; `decimal` takes a fraction;
   * `currency` takes an amount in the main unit (reais) and shows the symbol. The kind only
   * chooses the keyboard, the step of the currency and the display: whether `1.5` is acceptable is the validator's call.
   */
  readonly kind?: FieldNumberKind
  /** ISO 4217 code; only for `kind="currency"`. */
  readonly currency?: string
  readonly label: string
  readonly placeholder?: string
  readonly description?: React.ReactNode
  readonly disabled?: boolean
  readonly required?: boolean
  readonly min?: number
  readonly max?: number
  readonly step?: number
  /** Merged over the `kind` format, then goes to the Base UI `format` (`Intl.NumberFormatOptions`). */
  readonly format?: Intl.NumberFormatOptions
  /** Without it Base UI reads the runtime locale; the server and the browser may differ. */
  readonly locale?: Intl.LocalesArgument
}

/**
 * A number bound to `AppField`: the form keeps `number | null`, never the text.
 *
 * Base UI `NumberField` because shadcn has no pair and `<input type="number">`
 * hands a string and takes `e` and `+` (`_doc-lib/base-ui.md#react/components/number-field`,
 * https://base-ui.com/react/components/number-field). The input is the shadcn
 * `InputGroupInput` through `render`, so it keeps the kit look.
 *
 * It never rewrites what was typed to fit `min`/`max`: Base UI clamps typed text on blur
 * unless `allowOutOfRange` is on (`_doc-lib/base-ui.md#react/components/number-field`), and a
 * silent 0 -> 1 or 10001 -> 10000 on a money field is a wrong charge. With it on, only the
 * arrows and the buttons stay inside the bounds, and the Zod schema refuses the rest with its
 * message. The form around it is `noValidate` for the same reason: the hidden input carries
 * `min`/`max`, and the browser's own bubble would block the submit with no message.
 */
export function FieldNumber({
  kind = 'integer',
  currency = 'BRL',
  label,
  placeholder,
  description,
  disabled,
  required,
  min,
  max,
  step,
  format,
  locale,
}: FieldNumberProps): React.JSX.Element {
  const { field, controlId, isInvalid, errors, errorId, describedBy } =
    useFieldValidation<number | null>('FieldNumber')
  const { ref: fieldRef } = field
  const preset = KIND[kind]

  return (
    <Field data-slot="field-number" data-invalid={isInvalid}>
      <FieldLabel htmlFor={controlId}>
        {label}
        {required && <FieldRequiredMark />}
      </FieldLabel>
      <NumberField.Root
        render={<InputGroup />}
        id={controlId}
        name={field.name}
        disabled={disabled}
        min={min}
        max={max}
        step={step ?? preset.step}
        allowOutOfRange
        format={{ ...preset.format, currency, ...format }}
        locale={locale}
        // RHF default values come as `undefined` before the first edit; Base UI
        // would treat it as uncontrolled.
        value={field.value ?? null}
        onValueChange={(next) => field.onChange(next)}
      >
        <NumberField.Input
          render={<InputGroupInput />}
          ref={fieldRef}
          inputMode={preset.inputMode}
          placeholder={placeholder}
          onBlur={field.onBlur}
          aria-invalid={isInvalid}
          aria-required={required || undefined}
          aria-describedby={describedBy}
        />
      </NumberField.Root>
      {description && <FieldDescription>{description}</FieldDescription>}
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </Field>
  )
}
