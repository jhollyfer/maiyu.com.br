import { StarIcon } from '@phosphor-icons/react'
import * as React from 'react'

import { RadioGroup, RadioGroupItem } from '#/components/ui/radio-group'
import { cn } from '#/lib/cn'
import { formatNumber, formatRating } from '#/lib/i18n'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

/** The scale: whole stars from 1 to 5. */
const STARS = [1, 2, 3, 4, 5] as const

export type RatingValue = (typeof STARS)[number]

const MAX = STARS.length

/** The scale's own reading: which star is lit, and whether a value is one of the scale. */
export class RatingScale {
  static isValue(value: unknown): value is RatingValue {
    return STARS.some((star) => star === value)
  }

  /**
   * Lit by comparison with the rounded value, never half a star: the stored rating is a whole
   * number, and the average rounds to the nearest star. A half star over a whole datum suggests a
   * precision that does not exist (base: adacaibs and simple-hub `rating-stars.tsx`).
   */
  static isLit(star: RatingValue, value: number): boolean {
    return star <= Math.round(value)
  }
}

/**
 * One star of the drawing: filled with the theme's `warning` when lit, outlined in `muted-foreground`
 * otherwise; the same tokens as the lowcodejs evaluation cell (`table-row-evaluation-cell.tsx`).
 */
function RatingStar({
  lit,
  className,
}: Readonly<{ lit: boolean; className?: string }>): React.JSX.Element {
  if (lit)
    return (
      <StarIcon
        aria-hidden="true"
        weight="fill"
        className={cn('size-4 text-warning', className)}
      />
    )

  return (
    <StarIcon
      aria-hidden="true"
      weight="regular"
      className={cn('size-4 text-muted-foreground', className)}
    />
  )
}

type RatingStarsProps = Readonly<
  Merge<
    Omit<React.ComponentProps<'span'>, 'children' | 'role'>,
    {
      /** The rating or the average, from 0 to 5; the drawing rounds it, the name keeps one decimal. */
      value: number
    }
  >
>

/**
 * Reading a rating: the five stars as one image whose name is the number ("Nota 4,5 de 5"), so
 * the reader hears the value once and not five icons. The number on screen, when the screen
 * shows it, comes from `formatRating`.
 */
export function RatingStars({
  value,
  className,
  ...props
}: RatingStarsProps): React.JSX.Element {
  return (
    <span
      data-slot="rating-stars"
      role="img"
      aria-label={m.kit_rating_value({
        value: formatRating(value),
        max: formatNumber(MAX),
      })}
      className={cn('inline-flex items-center gap-0.5', className)}
      {...props}
    >
      {STARS.map((star) => (
        <RatingStar key={star} lit={RatingScale.isLit(star, value)} />
      ))}
    </span>
  )
}

type RatingStarsInputProps = Readonly<
  Merge<
    Omit<
      React.ComponentProps<typeof RadioGroup>,
      'value' | 'defaultValue' | 'onValueChange' | 'children'
    >,
    {
      /** `null` while nothing is chosen. */
      value: RatingValue | null
      onValueChange: (value: RatingValue) => void
    }
  >
>

/**
 * Choosing a rating: a `RadioGroup` of `components/ui` with one radio per star, so the arrows
 * move between the values and each one is announced by its number ("Nota 3 de 5"). The radio
 * covers its star and stays transparent; the star shows the focus ring (`peer-focus-visible`)
 * and lights up to the chosen value, or to the one under the pointer as a preview. A radio group
 * and not the lowcodejs's five `Button`s: one tab stop instead of five, the arrows between values
 * and the chosen one announced as checked (_doc-lib/base-ui.md#react/components/radio-group). The group's name comes from the caller (`aria-label` or the
 * field's label by `aria-labelledby`), as any `RadioGroup`.
 */
export function RatingStarsInput({
  value,
  onValueChange,
  className,
  onPointerLeave,
  ...props
}: RatingStarsInputProps): React.JSX.Element {
  // The pointer over a star previews the rating the click will save (base: lowcodejs
  // `table-row-evaluation-cell.tsx`); leaving the group shows the chosen value again.
  const [hovered, setHovered] = React.useState<RatingValue | null>(null)
  const shown = hovered ?? value

  return (
    <RadioGroup
      data-slot="rating-stars-input"
      value={value}
      onValueChange={(next: unknown) => {
        if (RatingScale.isValue(next)) onValueChange(next)
      }}
      className={cn('flex w-auto gap-1', className)}
      {...props}
      // After the spread: the caller's handler runs too, and never erases the preview's reset.
      onPointerLeave={(event) => {
        setHovered(null)
        onPointerLeave?.(event)
      }}
    >
      {STARS.map((star) => (
        <span key={star} className="relative inline-flex">
          <RadioGroupItem
            value={star}
            aria-label={m.kit_rating_value({
              value: formatNumber(star),
              max: formatNumber(MAX),
            })}
            className="absolute inset-0 size-full cursor-pointer opacity-0 after:inset-0"
            onPointerEnter={() => {
              if (!props.disabled) setHovered(star)
            }}
          />
          <RatingStar
            lit={shown !== null && RatingScale.isLit(star, shown)}
            className="pointer-events-none size-7 rounded-sm peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-data-disabled:opacity-50"
          />
        </span>
      ))}
    </RadioGroup>
  )
}
