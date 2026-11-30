import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { BRAND } from '#/lib/brand'
import { BrandLogo } from '#/lib/brand-logo'
import type { BrandLogoParts } from '#/lib/brand-logo'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

/**
 * The size is a variant of the root, and the parts read it from `data-size` through
 * `group-data-[size=...]/brand`: no context for a value the CSS already carries.
 */
const brandMarkVariants = cva(
  'group/brand flex items-center leading-none text-foreground',
  {
    variants: {
      size: { sm: 'gap-1.5', md: 'gap-2', lg: 'gap-3' },
    },
    defaultVariants: { size: 'md' },
  },
)

type BrandMarkProps = Readonly<
  React.ComponentProps<'span'> & VariantProps<typeof brandMarkVariants>
>

/**
 * The product's brand: a `bg-brand` disc with the symbol, and the name beside it. The symbol
 * comes from `lib/brand.ts` and the name from `brand_name` in the project's messages, both the
 * project's; the colors are the theme's tokens.
 *
 * Without children it draws the symbol and the name. With children the parts are the composition
 * (`<BrandMark><BrandMarkSymbol label="..." /></BrandMark>` for the symbol alone).
 *
 * It is not a link: whoever uses it decides where it leads.
 */
export function BrandMark({
  className,
  size,
  children,
  ...rest
}: BrandMarkProps): React.JSX.Element {
  return (
    <span
      data-slot="brand-mark"
      data-size={size ?? 'md'}
      {...rest}
      className={cn(brandMarkVariants({ size }), className)}
    >
      {children ?? (
        <>
          <BrandMarkSymbol />
          <BrandMarkName />
        </>
      )}
    </span>
  )
}

type BrandMarkSymbolProps = Readonly<
  Omit<React.ComponentProps<'span'>, 'children'> & {
    /** The accessible name, only when the symbol stands alone; beside the name it is decorative. */
    label?: string
  }
>

/** Decorative beside the name; an image with the name when the symbol stands alone. */
function a11yOf(label: string | undefined): React.ComponentProps<'span'> {
  if (label === undefined) {
    return { 'aria-hidden': true }
  }

  return { role: 'img', 'aria-label': label }
}

const LOGO_CLASS = 'size-full object-contain'

/** The logo in the form `BRAND.logo` declares it (`lib/brand-logo.ts`); nothing while it is the symbol. */
function BrandMarkLogo({
  parts,
}: {
  readonly parts: BrandLogoParts
}): React.JSX.Element | null {
  if (parts.kind === 'image') {
    return (
      <Picture
        src={parts.src}
        alt=""
        width={40}
        height={40}
        className={LOGO_CLASS}
        placement="top"
      />
    )
  }

  // One file per theme, each hidden in the other one: the CSS picks, so the server HTML is right
  // before any script and with the system's theme (`frontend.md` §6, "Tokens e tema").
  if (parts.kind === 'pair') {
    return (
      <>
        <Picture
          src={parts.light}
          alt=""
          width={40}
          height={40}
          className={cn(LOGO_CLASS, 'dark:hidden')}
          placement="top"
        />
        <Picture
          src={parts.dark}
          alt=""
          width={40}
          height={40}
          className={cn(LOGO_CLASS, 'hidden dark:block')}
          placement="top"
        />
      </>
    )
  }

  // A monochrome SVG as a mask over the current color: it takes the color of whoever places the
  // `BrandMark` and follows the theme with one file. The file name is data, so it goes by `style`.
  if (parts.kind === 'mask') {
    return (
      <span
        data-slot="brand-mark-mask"
        className="size-full bg-current"
        style={{
          maskImage: `url("${parts.src}")`,
          maskSize: 'contain',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
        }}
      />
    )
  }

  return null
}

/**
 * The disc with the symbol, or the project's own logo when `BRAND.logo` is set. Decorative by
 * default (the name beside it already says it); with `label` it is an image with that name.
 */
export function BrandMarkSymbol({
  className,
  label,
  ...rest
}: BrandMarkSymbolProps): React.JSX.Element {
  const SymbolIcon = BRAND.icon
  const parts = BrandLogo.parts(BRAND.logo)
  const isSymbol = parts.kind === 'symbol'

  return (
    <span
      data-slot="brand-mark-symbol"
      {...a11yOf(label)}
      {...rest}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full group-data-[size=sm]/brand:size-6 group-data-[size=md]/brand:size-8 group-data-[size=lg]/brand:size-10 group-data-[collapsible=icon]:size-7',
        isSymbol && 'bg-brand',
        className,
      )}
    >
      {isSymbol && (
        <SymbolIcon
          weight="fill"
          className="text-brand-foreground group-data-[size=sm]/brand:size-3 group-data-[size=md]/brand:size-4 group-data-[size=lg]/brand:size-5"
        />
      )}
      <BrandMarkLogo parts={parts} />
    </span>
  )
}

/**
 * The name in the root's color: `BrandMark` sets `text-foreground` and the name inherits it, so a
 * project that puts a color on the `BrandMark` (`className="text-white"` over a dark band) changes
 * the name with it, and the default stays `--foreground`. A fixed `text-foreground` here stayed
 * dark on a dark background. In the collapsed sidebar only the symbol is left: the name leaves
 * the screen, not the screen reader. Outside the sidebar the selector matches nothing.
 */
export function BrandMarkName({
  className,
  ...rest
}: Omit<React.ComponentProps<'span'>, 'children'>): React.JSX.Element {
  return (
    <span
      data-slot="brand-mark-name"
      {...rest}
      className={cn(
        'font-bold text-inherit group-data-[size=sm]/brand:text-body group-data-[size=md]/brand:text-lead group-data-[size=lg]/brand:text-subtitle group-data-[collapsible=icon]:sr-only',
        className,
      )}
    >
      {m.brand_name()}
    </span>
  )
}
