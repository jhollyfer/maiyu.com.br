import { SealCheckIcon } from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'

import logoDark from '#/assets/brand/logo-dark.svg'
import logoLight from '#/assets/brand/logo-light.svg'
import type { BrandLogoSource } from '#/lib/brand-logo'

/**
 * The product's mark, read by `BrandMark` (`components/common/brand-mark/`) and by
 * `scripts/generate-icons.mjs`. It is the project's file (KIT.md §3.4): the sync creates this
 * skeleton when it is missing and never overwrites it, because the symbol is the product's.
 *
 * `icon` is the Phosphor symbol, drawn `fill` on a `bg-brand` disc, so the colors are the theme's
 * (`--brand` and `--brand-foreground`, or `--primary` and `--primary-foreground` while the theme
 * declares no brand color) and the app icons come out of the same two tokens. The name is
 * `brand_name` in the project's messages, not repeated here.
 *
 * `logo` is the project's own logo (imports from `assets/brand/`), for when the owner supplies one:
 * it replaces the disc and the symbol on screen. One file, `{ light, dark }` for a file per theme,
 * or `{ mask }` for a monochrome SVG drawn in the current color (`lib/brand-logo.ts`). Maiyu has
 * one, the round symbol.
 */
export type Brand = Readonly<{ icon: Icon; logo?: BrandLogoSource }>

export const BRAND: Brand = {
  icon: SealCheckIcon,
  logo: { light: logoLight, dark: logoDark },
}
