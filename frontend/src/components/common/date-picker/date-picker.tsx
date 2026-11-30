import { CalendarBlankIcon, XIcon } from '@phosphor-icons/react'
import { DateTime } from 'luxon'
import type * as React from 'react'
import { useState } from 'react'

import { Calendar } from '#/components/ui/calendar'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '#/components/ui/input-group'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import { dayPickerLocale } from '#/lib/i18n'
import { digitsOnly, maskDate } from '#/lib/mask'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { Locale } from '#/paraglide/runtime'

/**
 * Converts `YYYY-MM-DD` to `Date` **without going through UTC**.
 *
 * `new Date('2026-07-31')` is interpreted as UTC midnight, and in any negative
 * offset - all of Brazil - that becomes 30 July in local time. Luxon's
 * `DateTime.fromISO` without `zone` builds the date in the local zone from the
 * components (_doc-lib/luxon.md#zones), which is what keeps the field from always showing
 * one day less than what was saved.
 */
export function fromWire(value: string | null | undefined): Date | undefined {
  if (!value) return undefined

  const parsed = DateTime.fromISO(value.slice(0, 10))
  if (!parsed.isValid) return undefined

  return parsed.toJSDate()
}

/** The inverse of `fromWire`: the local `Date`'s day as `YYYY-MM-DD`. */
export function toWire(day: Date): string {
  return DateTime.fromJSDate(day).toISODate() ?? ''
}

/**
 * The day as typed in each language. `maskDate` groups 2/2/4 digits with `/`, which fits all three;
 * only the order of day and month changes. The text is read back with the same format, so what the
 * person sees is what is parsed (_doc-lib/luxon.md#parsing, https://moment.github.io/luxon/#/parsing).
 */
const TYPED_FORMAT = {
  'pt-BR': 'dd/MM/yyyy',
  es: 'dd/MM/yyyy',
  en: 'MM/dd/yyyy',
} satisfies Record<Locale, string>

/** The separator of the two days of a typed range. */
const RANGE_SEPARATOR = ' - '

/** A period: the two days as `YYYY-MM-DD`, empty when open on that side. */
export type DateRangeValue = {
  readonly from: string
  readonly to: string
}

/** A typed day, both ways: the wire value to the text of the field and the text back to the wire. */
export class TypedDay {
  /** `YYYY-MM-DD` as the field shows it in the current language; empty for no day. */
  static format(value: string | null | undefined): string {
    const day = fromWire(value)
    if (!day) return ''

    return DateTime.fromJSDate(day).toFormat(TYPED_FORMAT[getLocale()])
  }

  /** The complete text of the field as `YYYY-MM-DD`, or `null` while incomplete or not a real day. */
  static parse(text: string): string | null {
    if (text.length !== 10) return null

    const parsed = DateTime.fromFormat(text, TYPED_FORMAT[getLocale()])
    if (!parsed.isValid) return null

    return parsed.toISODate()
  }

  /** What was typed in a day field, masked. */
  static mask(value: string): string {
    return maskDate(value)
  }

  /** What was typed in a period field, masked as two days. */
  static maskRange(value: string): string {
    const digits = digitsOnly(value)
    const start = maskDate(digits.slice(0, 8))
    const end = digits.slice(8, 16)
    if (!end) return start

    return start.concat(RANGE_SEPARATOR, maskDate(end))
  }

  /** Focuses the text field of the picker that holds `control` (the clear button). */
  static focusField(control: HTMLElement): void {
    control
      .closest('[data-slot="input-group"]')
      ?.querySelector('input')
      ?.focus()
  }

  /** The range as the field shows it: one day, or the two with the separator. */
  static formatRange(value: DateRangeValue | null | undefined): string {
    const start = TypedDay.format(value?.from)
    const end = TypedDay.format(value?.to)
    if (!end || end === start) return start

    return start.concat(RANGE_SEPARATOR, end)
  }

  /** The typed range as wire values; one complete day is a one-day period. `null` while incomplete. */
  static parseRange(text: string): DateRangeValue | null {
    const [startText = '', endText = ''] = text.split(RANGE_SEPARATOR)
    const from = TypedDay.parse(startText)
    if (!from) return null
    if (endText === '') return { from, to: from }

    const to = TypedDay.parse(endText)
    if (!to) return null
    // Typed backwards (the end before the start): the period is the same, in order.
    if (to < from) return { from: to, to: from }

    return { from, to }
  }
}

type DatePickerProps = {
  /** The date as `YYYY-MM-DD`, or empty. It is what goes in the payload. */
  readonly value: string | null | undefined
  readonly onValueChange: (value: string) => void
  /** Forwarded to the input: the forms here validate on `onTouched`. */
  readonly onBlur?: () => void
  /** On the input, the focusable element: the invalid submit focuses it. */
  readonly ref?: React.Ref<HTMLInputElement>
  readonly id?: string
  readonly placeholder?: string
  readonly disabled?: boolean
  readonly 'aria-invalid'?: boolean
  readonly 'aria-describedby'?: string
  readonly className?: string
}

/**
 * The date field: the day is typed (with the mask of the language) or picked in the calendar, and
 * the "x" clears it (DECISIONS.md #897). Typing is what a birth date or a due date a year away
 * needs: the calendar alone made the person page through dozens of months. Design of lowcodejs's
 * `Datepicker` (`components/common/datepicker/`), on top of the `Popover` + `Calendar` composition
 * this piece already was. It is the registry's "Input" composition (`InputGroupInput` with the
 * calendar in an `InputGroupButton` popover, ArrowDown opens it); there is no `date-picker` to
 * install (_doc-lib/shadcn.md#date-picker, https://ui.shadcn.com/docs/components/base/date-picker.md).
 *
 * The value going in and out is always the `YYYY-MM-DD` string the API exchanges. While the text is
 * incomplete the form keeps the last whole day; on blur an incomplete or impossible text (31/02) goes
 * back to it, so the field never shows one day and holds another. Emptying the text clears the value.
 */
export function DatePicker({
  value,
  onValueChange,
  onBlur,
  ref,
  id,
  placeholder = m.kit_date_picker_placeholder(),
  disabled,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
  className,
}: DatePickerProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(() => TypedDay.format(value))
  // The value changed outside (a pick, a reset of the form): the text follows it.
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    setText(TypedDay.format(value))
  }

  const selected = fromWire(value)

  return (
    <InputGroup className={className}>
      <InputGroupInput
        ref={ref}
        id={id}
        value={text}
        placeholder={placeholder}
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          const next = TypedDay.mask(event.target.value)
          setText(next)
          if (next === '') {
            onValueChange('')
            return
          }

          const wire = TypedDay.parse(next)
          if (wire) onValueChange(wire)
        }}
        onKeyDown={(event) => {
          // ArrowDown opens the calendar, as in the registry's "Input" example.
          if (event.key !== 'ArrowDown') return
          event.preventDefault()
          setOpen(true)
        }}
        onBlur={() => {
          if (TypedDay.parse(text) === null) setText(TypedDay.format(value))
          onBlur?.()
        }}
      />
      <InputGroupAddon align="inline-end">
        {selected && !disabled && (
          <InputGroupButton
            type="button"
            size="icon-xs"
            aria-label={m.kit_date_picker_clear()}
            onClick={(event) => {
              // The button leaves with the value: the focus goes back to the field, not to `body`.
              TypedDay.focusField(event.currentTarget)
              onValueChange('')
            }}
          >
            <XIcon />
          </InputGroupButton>
        )}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <InputGroupButton
                type="button"
                size="icon-xs"
                disabled={disabled}
                aria-label={m.kit_date_picker_open()}
              />
            }
          >
            <CalendarBlankIcon />
          </PopoverTrigger>
          {/* `PopoverContent` has fixed `w-72` and `p-2.5`, and the calendar has its own width. */}
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar
              mode="single"
              locale={dayPickerLocale()}
              captionLayout="dropdown"
              // eslint-disable-next-line jsx-a11y/no-autofocus -- opening the popover moves focus to the calendar; DayPicker's own `autoFocus`
              autoFocus
              selected={selected}
              defaultMonth={selected}
              onSelect={(day) => {
                // No day chosen means clearing the field, and empty is `''` because it is
                // what the rest of the forms store.
                if (!day) {
                  onValueChange('')
                  return
                }

                onValueChange(toWire(day))
                setOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
    </InputGroup>
  )
}

const EMPTY_RANGE: DateRangeValue = { from: '', to: '' }

type DateRangePickerProps = {
  readonly value: DateRangeValue | null | undefined
  readonly onValueChange: (value: DateRangeValue) => void
  readonly onBlur?: () => void
  readonly ref?: React.Ref<HTMLInputElement>
  readonly id?: string
  readonly placeholder?: string
  readonly disabled?: boolean
  readonly 'aria-invalid'?: boolean
  readonly 'aria-describedby'?: string
  readonly className?: string
}

/**
 * The period field (DECISIONS.md #897): the two days typed in one mask ("01/07/2026 - 31/07/2026")
 * or picked in the calendar in `range` mode, with the "x" that clears both. A report or a list
 * filter by period uses it; the value is the pair of `YYYY-MM-DD` the API exchanges. Design of
 * lowcodejs's `RangeDatepicker`.
 */
export function DateRangePicker({
  value,
  onValueChange,
  onBlur,
  ref,
  id,
  placeholder = m.kit_date_range_picker_placeholder(),
  disabled,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
  className,
}: DateRangePickerProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(() => TypedDay.formatRange(value))
  // Compared by the two days, not by reference: a parent that builds `{ from, to }` on every
  // render (from the route search) would wipe what is being typed.
  const shown = TypedDay.formatRange(value)
  const [seen, setSeen] = useState(shown)
  if (seen !== shown) {
    setSeen(shown)
    setText(shown)
  }

  const from = fromWire(value?.from)
  const to = fromWire(value?.to)
  let selectedRange: { from: Date; to: Date | undefined } | undefined
  if (from) selectedRange = { from, to }

  return (
    <InputGroup className={className}>
      <InputGroupInput
        ref={ref}
        id={id}
        value={text}
        placeholder={placeholder}
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          const next = TypedDay.maskRange(event.target.value)
          setText(next)
          if (next === '') {
            onValueChange(EMPTY_RANGE)
            return
          }

          // Only a complete range goes out while typing; one day alone waits for the blur.
          const range = TypedDay.parseRange(next)
          if (range && next.includes(RANGE_SEPARATOR)) onValueChange(range)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return
          event.preventDefault()
          setOpen(true)
        }}
        onBlur={() => {
          const range = TypedDay.parseRange(text)
          // Only a change goes out: a filter tied to the URL would navigate on every blur.
          if (range && TypedDay.formatRange(range) !== shown)
            onValueChange(range)
          if (!range && text !== '') setText(shown)
          onBlur?.()
        }}
      />
      <InputGroupAddon align="inline-end">
        {from && !disabled && (
          <InputGroupButton
            type="button"
            size="icon-xs"
            aria-label={m.kit_date_range_picker_clear()}
            onClick={(event) => {
              TypedDay.focusField(event.currentTarget)
              onValueChange(EMPTY_RANGE)
            }}
          >
            <XIcon />
          </InputGroupButton>
        )}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <InputGroupButton
                type="button"
                size="icon-xs"
                disabled={disabled}
                aria-label={m.kit_date_picker_open()}
              />
            }
          >
            <CalendarBlankIcon />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar
              mode="range"
              locale={dayPickerLocale()}
              captionLayout="dropdown"
              // eslint-disable-next-line jsx-a11y/no-autofocus -- opening the popover moves focus to the calendar; DayPicker's own `autoFocus`
              autoFocus
              selected={selectedRange}
              defaultMonth={from}
              onSelect={(range) => {
                if (!range?.from) {
                  onValueChange(EMPTY_RANGE)
                  return
                }

                const start = toWire(range.from)
                if (!range.to) {
                  onValueChange({ from: start, to: '' })
                  return
                }

                const end = toWire(range.to)
                onValueChange({ from: start, to: end })
                // The second click closes it: the period is complete.
                if (end !== start) setOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
    </InputGroup>
  )
}
