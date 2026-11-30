import { Rule, SlugText } from '@maiyu/shared'

/**
 * The slug the screen shows before saving, from a readable name. The rule is `SlugText` of the
 * `shared`, the same the backend `Slug` value object runs when it saves, so the preview is the URL
 * the database keeps; `Rule.slug()` is what accepts or refuses a typed one (DECISIONS.md #965).
 *
 * Base: `simple-hub` and `academy` `lib/slug.ts` (the same function in both), plus `typed` from
 * `lowcodejs` `lib/field-slug.ts`. The file is `slug-draft.ts`, not `slug.ts`: the sync would
 * overwrite the projects' own `lib/slug.ts` (`slugify`, still imported there) and break them; the
 * migration is in `_standards/MIGRATIONS.md` (DECISIONS.md #901).
 */
export class SlugDraft {
  /** The slug of a whole name. */
  static from(value: string): string {
    return SlugText.from(value)
  }

  /**
   * The slug the person is typing by hand: the same rule, but one trailing hyphen stays, because
   * the next letter comes right after it. Stripping it on every key turned "meu-slug" into
   * "meuslug"; a hyphen left at the end fails `Rule.SLUG` on submit like any invalid slug.
   */
  static typed(value: string): string {
    const slug = SlugDraft.from(value)
    const endsInSeparator = /[^a-z0-9]$/i.test(value)
    if (slug && endsInSeparator && slug.length < Rule.SLUG_MAX_LENGTH)
      return `${slug}-`
    return slug
  }
}
