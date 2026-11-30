import { left, right, Rule, SlugText, type Either } from '@maiyu/shared'

/**
 * What the slug refuses, as a fact (`_standards/domain.md` §2), with no status or screen text: the
 * refusal of each resource translates it (422 on the field that carried it).
 * - `SLUG_EMPTY`: nothing is left after the normalization, no letter or digit to build a URL from;
 * - `SLUG_RESERVED`: the slug is a fixed segment of the frontend (`Rule.RESERVED_SLUGS`).
 */
export type SlugEmpty = { readonly code: 'SLUG_EMPTY' }
export type SlugReserved = { readonly code: 'SLUG_RESERVED' }
export type SlugFact = SlugEmpty | SlugReserved

/**
 * The URL identifier of an aggregate, backend side (`architecture.md` §3, `domain/shared/`): the
 * normalization is `SlugText` of the `shared`, the same the screen preview runs, with the
 * `Rule.SLUG_MAX_LENGTH` ceiling of the validators (DECISIONS.md #965).
 *
 * The slug has two policies, and picking the wrong one is a silent bug:
 * - **typed** by the person (`create`): a repeat is a conflict. The use case asks the repository
 *   (`slugTaken`) and answers 409 on the field (`errorField`); breaking the tie on its own would
 *   publish a URL nobody asked for;
 * - **derived** by the system from a name (`firstFree`): a repeat resolves itself with a `-2`,
 *   `-3` suffix. Two "Padaria Central" in the same city are the common case, and refusing the
 *   sign-up over a URL detail would refuse a person for what the system can solve. The occupied
 *   slugs come from one query of the repository (`slugsStartingWith(Slug.base(name))`), never
 *   one per attempt.
 *
 * A logically removed record keeps holding its slug: the `UNIQUE` covers the whole table, so the
 * repository lists the trashed rows too. The `UNIQUE` is still the last word under a race: the
 * use case that loses it gets the 409 of the constraint (`_standards/backend.md` §4.2).
 *
 * Base: simple-hub `features/_shared.slug.ts` (`base`, `firstFree`, `errorField`), adacaibs
 * `domain/shared/slug.value-object.ts` (born valid or refused), lowcodejs `services/slug/`.
 */
export class Slug {
  /** Room for the derived slug's tie-breaking suffix: `-999999` fits under the ceiling. */
  private static readonly SUFFIX_RESERVE = 7

  private constructor(readonly value: string) {}

  /** A slug the person typed (or the name, when the field came empty), normalized; never reserved. */
  static create(raw: string): Either<SlugFact, Slug> {
    const slug = SlugText.from(raw)
    if (slug.length === 0) return left({ code: 'SLUG_EMPTY' })
    if (Rule.RESERVED_SLUGS.includes(slug))
      return left({ code: 'SLUG_RESERVED' })

    return right(new Slug(slug))
  }

  /**
   * The base of the slug derived from `source`, shortened below the ceiling so the suffix fits: a
   * base already at 80 would overflow exactly in the case the suffix exists for. It is the prefix
   * the repository is asked for (`slugsStartingWith`).
   */
  static base(source: string): string {
    return SlugText.from(source, Rule.SLUG_MAX_LENGTH - Slug.SUFFIX_RESERVE)
  }

  /**
   * The base of `source` or its first free suffix among `occupied`, the slugs the repository found
   * starting with the base. A reserved base counts as occupied, so "Dashboard" becomes
   * `dashboard-2` instead of being swallowed by the panel route.
   */
  static firstFree(
    source: string,
    occupied: ReadonlyArray<string>,
  ): Either<SlugEmpty, Slug> {
    const base = Slug.base(source)
    if (base.length === 0) return left({ code: 'SLUG_EMPTY' })

    const taken = new Set([...occupied, ...Rule.RESERVED_SLUGS])
    if (!taken.has(base)) return right(new Slug(base))

    let attempt = 2
    while (taken.has(`${base}-${attempt}`)) attempt += 1

    return right(new Slug(`${base}-${attempt}`))
  }

  /**
   * Which payload field gets the duplicate or refused slug: the lookup is always by `slug`, but the
   * slug may have come from the name. Marking the field the person left empty would put the message
   * under an empty input.
   */
  static errorField<T extends string>(
    provided: string | null | undefined,
    fallback: T,
  ): 'slug' | T {
    if (provided) return 'slug'

    return fallback
  }

  equals(other: Slug): boolean {
    return this.value === other.value
  }
}
