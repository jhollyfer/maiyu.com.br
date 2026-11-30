/**
 * The color the browser paints its own bars with (`<meta name="theme-color">`), one per theme: the
 * `--background` of `styles.css`, light and dark, as `#rrggbb` (a meta takes no `var()`).
 *
 * Written by `node scripts/generate-icons.mjs`, together with the app icons, and versioned; run it
 * again when the theme's background changes (`theme-color.test.ts` fails while this file is behind
 * the theme). It is the project's file: the sync creates it when it is missing and never overwrites
 * it (`frontend.md` §6, "Contraste provado", DECISIONS.md #1196).
 */
export const THEME_COLOR = { light: '#f6f2ea', dark: '#07120e' } as const
