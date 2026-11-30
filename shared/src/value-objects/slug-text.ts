import { Rule } from '../validator.js'

/**
 * The text of a slug from any readable name: the one normalization of the system, run the same on
 * the screen (`frontend/src/lib/slug-draft.ts`, the preview) and in the backend (`Slug`, in
 * `domain/shared/slug.value-object.ts`, the final word). Two copies of the rule diverged on the
 * first fix, and the divergence showed up as a preview that promised one URL and a database that
 * kept another (`_standards/domain.md` §3: what runs the same on the front lives here).
 *
 * - `normalize('NFD')` plus the combining-mark range turns "Cerâmica" into `ceramica`, not
 *   `cer-mica`;
 * - `&` becomes "and": "Arte & Cia" is too common a name to lose the word;
 * - whatever is not `a-z0-9` becomes one hyphen, so the result is in the `Rule.SLUG` alphabet and
 *   never carries punctuation, a control byte or a NUL into a URL or a query;
 * - the cut is `Rule.SLUG_MAX_LENGTH` (or a smaller `max`, for the base a suffix goes after), and
 *   it never leaves a dangling hyphen: `padaria-` is not a slug.
 *
 * No library: `slugify` (behind Adonis's `string.slug`) translates `%` into `percent` and would
 * have to be installed in the frontend and in `domain/`, which does not import the framework.
 * Base: simple-hub `features/_shared.slug.ts`, adacaibs `domain/shared/slug.value-object.ts`,
 * lowcodejs `services/slug/slug.service.ts` (DECISIONS.md #965).
 */
export class SlugText {
  static from(value: string, max: number = Rule.SLUG_MAX_LENGTH): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, max)
      .replace(/-+$/, '')
  }
}
