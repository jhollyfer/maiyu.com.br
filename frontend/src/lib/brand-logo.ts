/**
 * The owner's logo, as `BRAND.logo` of `lib/brand.ts` declares it (`frontend.md` §6, "A marca",
 * DECISIONS.md #1194):
 *
 * - one file (an import from `assets/brand/`): the same image in both themes;
 * - `{ light, dark }`: one file per theme, for a logo whose colors do not survive the other one;
 * - `{ mask }`: a monochrome SVG drawn by `mask-image` over `bg-current`, so it takes the color of
 *   whoever places it and follows the theme with one file.
 */
export type BrandLogoSource =
  | string
  | Readonly<{ light: string; dark: string }>
  | Readonly<{ mask: string }>

export type BrandLogoParts =
  | Readonly<{ kind: 'symbol' }>
  | Readonly<{ kind: 'image'; src: string }>
  | Readonly<{ kind: 'pair'; light: string; dark: string }>
  | Readonly<{ kind: 'mask'; src: string }>

export class BrandLogo {
  /** What `BrandMark` draws: the symbol while the project has no logo, or the logo in its form. */
  static parts(logo: BrandLogoSource | undefined): BrandLogoParts {
    if (logo === undefined) return { kind: 'symbol' }
    if (typeof logo === 'string') return { kind: 'image', src: logo }
    if ('mask' in logo) return { kind: 'mask', src: logo.mask }

    return { kind: 'pair', light: logo.light, dark: logo.dark }
  }
}
