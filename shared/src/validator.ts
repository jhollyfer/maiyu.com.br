import * as z from 'zod'

import { ACTIVE_STATUSES } from './enums/active-status.js'
import type { ActiveStatus } from './enums/active-status.js'
import { LOCALE, LOCALES } from './enums/locale.js'
import type { Locale } from './enums/locale.js'
import { SORT_DIRECTIONS } from './enums/sort-direction.js'
import type { SortDirection } from './enums/sort-direction.js'
import { TRASHED_MODES } from './enums/trashed-mode.js'
import type { TrashedMode } from './enums/trashed-mode.js'
import { PlainObject } from './plain-object.js'
import { PROJECT_FIELD_LABELS } from './records/field-labels.js'
import { PROJECT_RULE_MESSAGES } from './records/rule-messages.js'
import { FIELD_LABELS_EN, RULE_MESSAGES_EN } from './validator.en.js'
import { FIELD_LABELS_ES, RULE_MESSAGES_ES } from './validator.es.js'
import {
  FIELD_LABELS_PT_BR,
  RULE_MESSAGES_PT_BR,
  type FieldLabelKey,
  type RuleMessageKey,
} from './validator.pt-BR.js'
import { Cnpj } from './value-objects/cnpj.js'
import { Cpf } from './value-objects/cpf.js'
import { Email } from './value-objects/email.js'

/**
 * The configured Zod, the rules that more than one resource uses, the merge of the rule
 * messages and labels of `validator.<locale>.ts` with the project's, and the global validators (`_standards/architecture.md`
 * §9). Each resource's validators live in
 * `validators/<module>/<resource>.validator.ts` and import from here.
 *
 * The `z` comes re-exported from this module for the same reason as the frontend's former
 * `vine`: the configuration below (`z.config`) is global, and whoever reads a schema
 * from here has already loaded this file. Every resource validator imports `Rule` or
 * `z` from this module, so `z.config` runs before the first parse.
 */
export { z }

/**
 * `Cpf`, `Cnpj`, `Email` and `PlainObject` leave the package through this module, and not through a
 * line of their own in `index.ts`: the rules below are built on them, the backend's VineJS pair reads the same
 * predicates, and `index.ts` is the project's file (KIT.md §3.4), which the sync never rewrites. A
 * project synced before them already exports this module, so the backend pair compiles there
 * without anyone touching its `index.ts`.
 */
export { Cnpj, Cpf, Email, PlainObject }

// ---------------------------------------------------------------------------
// Messages - one per rule, in the three languages
// ---------------------------------------------------------------------------

/**
 * Each language's messages, one file per locale (`validator.<locale>.ts`, `_standards/i18n.md` §3):
 * each satisfies the pt-BR keys, so a new rule in pt-BR without translation does not compile.
 */
const KIT_RULE_MESSAGES = {
  'pt-BR': RULE_MESSAGES_PT_BR,
  es: RULE_MESSAGES_ES,
  en: RULE_MESSAGES_EN,
} as const satisfies Record<Locale, Readonly<Record<RuleMessageKey, string>>>

/**
 * The kit's rule messages plus the project's (`records/rule-messages.ts`, KIT.md §3.4), in the
 * same order as `FIELD_LABELS`: the project spreads last, so a repeated key is a deliberate
 * rewording and the three locales must carry it (`validator.test.ts`).
 */
export const RULE_MESSAGES = {
  'pt-BR': {
    ...KIT_RULE_MESSAGES['pt-BR'],
    ...PROJECT_RULE_MESSAGES['pt-BR'],
  },
  es: { ...KIT_RULE_MESSAGES.es, ...PROJECT_RULE_MESSAGES.es },
  en: { ...KIT_RULE_MESSAGES.en, ...PROJECT_RULE_MESSAGES.en },
} as const satisfies Record<Locale, Readonly<Record<string, string>>>

/** The kit's labels alone, so a spec can tell them apart from the project's. */
export const KIT_FIELD_LABELS = {
  'pt-BR': FIELD_LABELS_PT_BR,
  es: FIELD_LABELS_ES,
  en: FIELD_LABELS_EN,
} as const satisfies Record<Locale, Readonly<Record<FieldLabelKey, string>>>

/**
 * The kit's labels plus the project's. The project spreads last: a project key that
 * repeats a kit key renames that field in every form, on purpose, because the word the user
 * reads is the product's (an ad's address, not "slug"). The repetition is deliberate and
 * the three locales must carry it (`validator.test.ts`).
 */
export const FIELD_LABELS = {
  'pt-BR': {
    ...KIT_FIELD_LABELS['pt-BR'],
    ...PROJECT_FIELD_LABELS['pt-BR'],
  },
  es: { ...KIT_FIELD_LABELS.es, ...PROJECT_FIELD_LABELS.es },
  en: { ...KIT_FIELD_LABELS.en, ...PROJECT_FIELD_LABELS.en },
} as const satisfies Record<Locale, Readonly<Record<string, string>>>

/**
 * Zod's locale for each language: it is the fallback for what `RULE_MESSAGES` does not
 * cover (unknown key, invalid union), in the docs' order of precedence -
 * global message (`customError`) first, locale after
 * (_doc-lib/zod.md#error-customization, https://zod.dev/error-customization).
 */
const ZOD_LOCALES = {
  'pt-BR': z.locales.ptBR,
  es: z.locales.es,
  en: z.locales.en,
} satisfies Record<Locale, () => { localeError: z.core.$ZodErrorMap }>

/** Where an issue sits: the keys its message and label are looked up by. */
type IssuePlace = {
  /** The whole path, dotted: `address.cep`, `items.0.name`. */
  readonly path: string
  /** The path with each list index as `*`: `items.*.name`. */
  readonly wildcard: string
  /** The last named segment: `cep`, `name`, and `tags` for `tags.0`. */
  readonly field: string
  /** The 1-based position when the issue is on a list item itself (`tags.0`), else `undefined`. */
  readonly item: number | undefined
}

/** The word of the item suffix (`(item 2)`) in each language. */
const ITEM_WORDS = {
  'pt-BR': 'item',
  es: 'elemento',
  en: 'item',
} as const satisfies Record<Locale, string>

/**
 * The translation of a Zod issue into the house message.
 *
 * It lives in a class because it holds the active language, which is module state. The
 * language starts as pt-BR; the browser switches it with `ValidationMessage.setLocale(getLocale())`
 * (`frontend/src/router.tsx`). A server validates in the language of each request with
 * `ValidationMessage.options(locale)` on the parse: the module state is shared by parallel
 * requests, and the per-parse error map is above the global one in Zod's precedence
 * (_doc-lib/zod.md#error-customization, https://zod.dev/error-customization, "Per-parse error
 * customization" and "Error precedence"). Port of the lowcodejs `validationOptions`.
 */
export class ValidationMessage {
  private static locale: Locale = LOCALE.PT_BR

  /** Switches the messages' language and Zod's fallback locale. */
  static setLocale(locale: Locale): void {
    ValidationMessage.locale = locale
    z.config(ZOD_LOCALES[locale]())
  }

  /**
   * The parse options of one language: `schema.safeParse(data, ValidationMessage.options('es'))`.
   * What the house maps do not cover yields to Zod's locale of the same language, never to the
   * global one, so a Spanish request never reads a Portuguese fallback.
   */
  static options(locale: Locale): { readonly error: z.core.$ZodErrorMap } {
    const fallback = ZOD_LOCALES[locale]().localeError

    return {
      error: (issue) =>
        ValidationMessage.resolveIn(locale, issue) ?? fallback(issue),
    }
  }

  /**
   * The issue's message in the active language, or `undefined` to yield to Zod's locale -
   * the `customError` contract (_doc-lib/zod.md#error-customization).
   */
  static resolve(issue: z.core.$ZodRawIssue): string | undefined {
    return ValidationMessage.resolveIn(ValidationMessage.locale, issue)
  }

  /**
   * The issue's message in `locale`. The template goes from the most specific key to the most
   * generic, like VineJS's provider: the whole path (`address.cep.cep`), the path with `*` for a
   * list index (`items.*.name.required`), the field (`password.regex`), the rule. An issue on a
   * list item itself takes the list's label and ends with its position, `(item 2)`, so the form
   * says which of the values failed.
   */
  static resolveIn(
    locale: Locale,
    issue: z.core.$ZodRawIssue,
  ): string | undefined {
    const rule = ValidationMessage.rule(issue)
    if (!rule) return undefined

    const place = ValidationMessage.place(issue.path)
    const messages: Readonly<Record<string, string>> = RULE_MESSAGES[locale]
    // The chain is the rule, and not a fallback that hides a missing key.
    const template =
      messages[`${place.path}.${rule}`] ??
      messages[`${place.wildcard}.${rule}`] ??
      messages[`${place.field}.${rule}`] ??
      messages[rule]
    if (!template) return undefined

    const labels: Readonly<Record<string, string>> = FIELD_LABELS[locale]
    const values: Readonly<Record<string, string>> = {
      field: labels[place.path] ?? labels[place.field] ?? place.field,
      min: String(ValidationMessage.bound(issue, 'minimum')),
      max: String(ValidationMessage.bound(issue, 'maximum')),
    }
    const message = template.replace(
      /\{\{\s*(\w+)\s*\}\}/g,
      (_match, key: string) => values[key] ?? '',
    )

    if (place.item === undefined) return message
    return `${message} (${ITEM_WORDS[locale]} ${place.item})`
  }

  /**
   * The first message of each field, by its dotted path, and `root` for an issue on the object
   * itself (`Rule.atLeastOneField()`): the shape a form or an API error lists per input.
   */
  static fieldErrors(error: z.ZodError): Record<string, string> {
    const errors: Record<string, string> = {}

    for (const issue of error.issues) {
      const field = issue.path.map(String).join('.') || 'root'
      errors[field] ??= issue.message
    }

    return errors
  }

  /** The `RULE_MESSAGES` rule that the issue represents. */
  private static rule(issue: z.core.$ZodRawIssue): string | undefined {
    // An empty field is "required", whatever the rule that failed it: it is the
    // reading of the backend bodyparser's `convertEmptyStringsToNull`, where
    // `''` becomes `null` before validating.
    if (issue.input === undefined || issue.input === null) return 'required'
    if (issue.input === '') return 'required'

    switch (issue.code) {
      case 'invalid_type':
        if (issue.expected === 'int') return 'withoutDecimals'
        return issue.expected
      case 'too_small':
        return ValidationMessage.tooSmall(issue.origin, issue)
      case 'too_big':
        if (issue.origin === 'string') return 'maxLength'
        if (issue.origin === 'array') return 'array.maxLength'
        return 'max'
      case 'invalid_format':
        return issue.format
      case 'invalid_value':
        return 'enum'
      case 'custom':
        return ValidationMessage.customRule(issue.params)
      default:
        return undefined
    }
  }

  private static tooSmall(
    origin: string,
    issue: { readonly minimum: number | bigint; readonly inclusive?: boolean },
  ): string {
    if (origin === 'string') return 'minLength'
    if (origin === 'array') return 'array.minLength'
    if (issue.minimum === 0 && issue.inclusive === false) return 'positive'
    return 'min'
  }

  /** The house refinement names the rule in `params.rule`. */
  private static customRule(
    params: Readonly<Record<string, unknown>> | undefined,
  ): string | undefined {
    const rule = params?.rule
    if (typeof rule !== 'string') return undefined
    return rule
  }

  /** The keys of the issue's path: `tags[0]` is the field `tags`, item 1. */
  private static place(
    path: ReadonlyArray<PropertyKey> | undefined,
  ): IssuePlace {
    const segments = (path ?? []).map(String)
    const last = path?.at(-1)
    const named = (path ?? []).filter((each) => typeof each === 'string')
    let item: number | undefined
    if (typeof last === 'number') item = last + 1

    return {
      path: segments.join('.'),
      wildcard: (path ?? [])
        .map((each) => ValidationMessage.wildcard(each))
        .join('.'),
      field: named.at(-1) ?? '',
      item,
    }
  }

  private static wildcard(segment: PropertyKey): string {
    if (typeof segment === 'number') return '*'
    return String(segment)
  }

  private static bound(
    issue: z.core.$ZodRawIssue,
    key: 'minimum' | 'maximum',
  ): unknown {
    if (!(key in issue)) return ''
    return Reflect.get(issue, key)
  }
}

// No `new Function`: Zod probes eval once to speed up objects, and the kit's CSP has no
// `unsafe-eval`, so every page would report a violation (_doc-lib/zod.md, `jitless`).
z.config({ jitless: true })
z.config(ZOD_LOCALES[LOCALE.PT_BR]())
z.config({ customError: (issue) => ValidationMessage.resolve(issue) })

// ---------------------------------------------------------------------------
// Shared rules
// ---------------------------------------------------------------------------

/** The Postgres `integer` ceiling: above it the column overflows and becomes a 500. */
export const INTEGER_MAX = 2_147_483_647

/**
 * A mark of the editor's JSON (`bold`, `link`...). Only the shape is checked here; which marks
 * exist is the extension list of `rich-text-schema.ts`, checked by the server.
 */
const RichTextMarkSchema = z.object({
  type: z.string(),
  attrs: z.record(z.string(), z.unknown()).optional(),
})

/** A node of the editor's JSON (ProseMirror): `type`, and what each kind of node may carry. */
export type RichTextNode = {
  type: string
  attrs?: Record<string, unknown> | undefined
  content?: Array<RichTextNode> | undefined
  marks?:
    | Array<{ type: string; attrs?: Record<string, unknown> | undefined }>
    | undefined
  text?: string | undefined
}

const RichTextNodeSchema: z.ZodType<RichTextNode, RichTextNode> = z
  .lazy(() =>
    z.object({
      type: z.string(),
      attrs: z.record(z.string(), z.unknown()).optional(),
      content: z.array(RichTextNodeSchema).optional(),
      marks: z.array(RichTextMarkSchema).optional(),
      text: z.string().optional(),
    }),
  )
  .meta({ id: 'RichTextNode' })

/**
 * The ceiling of the rich text, in characters of its serialized JSON. Editorial, like the 50
 * thousand characters the Markdown column had: the JSON carries the same text plus its structure.
 */
export const RICH_TEXT_MAX_LENGTH = 200_000

/**
 * The document the editor writes (`editor.getJSON()`): the shape of the Tiptap JSON, stored in a
 * `jsonb` column and read by the static renderer (`_standards/frontend.md` §8). Which nodes and
 * marks are allowed is `RICH_TEXT_EXTENSIONS` (`rich-text-schema.ts`); the server checks it.
 */
export const RichTextDocumentSchema = z
  .object({
    type: z.literal('doc'),
    content: z.array(RichTextNodeSchema).optional(),
  })
  .meta({ id: 'RichTextDocument' })

export type RichTextDocument = z.infer<typeof RichTextDocumentSchema>

/**
 * What `Rule.optional` returns: the field that may be missing, and for which `''` means missing
 * (the bodyparser's `convertEmptyStringsToNull` does the same on the API).
 */
type BlankableField<T extends z.ZodType> = z.ZodOptional<
  z.ZodPreprocess<z.ZodOptional<T>, z.input<T> | undefined>
>

/** What `Rule.nullable` returns: like `BlankableField`, and `''` becomes an explicit `null`. */
type NullableField<T extends z.ZodType> = z.ZodOptional<
  z.ZodPreprocess<z.ZodNullable<T>, z.input<T> | null | undefined>
>

/**
 * What `Rule.notNull` returns: a field that may be missing, but never `null` nor `''` (both become
 * the `required` message), the pair of `.optional().use(Rule.notNull())` on the API.
 */
type NotNullField<T extends z.ZodType> = z.ZodOptional<
  z.ZodPreprocess<T, z.input<T> | null | undefined>
>

/** The fields of `Rule.partial`: each one of the create, now optional. */
type PartialShape<TShape extends z.ZodRawShape> = {
  -readonly [K in keyof TShape]: z.ZodOptional<TShape[K]>
}

/** What `Rule.partial` returns: the update object, with `''` read as `null` before the fields. */
type PartialObject<TShape extends z.ZodRawShape> = z.ZodPreprocess<
  z.ZodObject<PartialShape<TShape>, z.core.$strip>,
  z.input<z.ZodObject<PartialShape<TShape>, z.core.$strip>>
>

/** The second argument of an object `.refine()`: where the error goes and when it runs. */
type ObjectRefinement = {
  path: Array<PropertyKey>
  params: { rule: string }
  when: (payload: z.core.ParsePayload) => boolean
}

/** The two ends that `Rule.dateRange()` compares, as `YYYY-MM-DD`. */
type DateRangePair = {
  readonly dateFrom?: string | undefined
  readonly dateTo?: string | undefined
}

/** The two fields that `Rule.confirmed()` compares. */
type PasswordPair = {
  readonly password?: string | undefined
  readonly passwordConfirmation?: string | undefined
}

/**
 * The rules that more than one resource uses (`_standards/typescript.md` §6).
 *
 * They are methods, not constants: reusing the same schema node in two
 * validators would share the node between them, and each call returns a new one.
 */
export class Rule {
  /** Whole string without a control character; the source of truth of both validator sides. */
  static readonly NO_CONTROL_CHARACTERS = /^\P{Cc}*$/u

  /**
   * An optional field with the backend's semantics: `''` counts as absent, as the
   * bodyparser's `convertEmptyStringsToNull` does before VineJS's `.optional()`.
   * Without this an optional email left blank would be refused as an invalid
   * email, and the API would accept it.
   *
   * The preprocessor's parameter is annotated so the schema's input stays
   * typed (`z.input`), which is where the `zodResolver` takes the form type from
   * (_doc-lib/zod.md#api, https://zod.dev/api#preprocess).
   */
  static optional<T extends z.ZodType>(schema: T): BlankableField<T> {
    return z
      .preprocess(
        (value: z.input<T> | undefined) => Rule.blankAs(value, undefined),
        schema.optional(),
      )
      .optional()
  }

  /**
   * A field that accepts an explicit `null` (removing the cover without replacing it) and may be missing
   * (do not touch). `''` becomes `null`, as in the bodyparser.
   */
  static nullable<T extends z.ZodType>(schema: T): NullableField<T> {
    return z
      .preprocess(
        (value: z.input<T> | null | undefined) => Rule.blankAs(value, null),
        schema.nullable(),
      )
      .optional()
  }

  /**
   * Optional free text (DECISIONS.md #402): absent stays absent, and blank or only spaces is an
   * explicit `null`, never `''`. The pair of `Rule.optionalText()` in the backend's `#core/validator`,
   * so a project does not repeat `trim`, the ceiling and the blank-to-null by field.
   */
  static optionalText(maxLength: number): NullableField<z.ZodString> {
    return Rule.nullable(z.string().trim().max(maxLength))
  }

  /**
   * A field of an update that may be missing (do not touch) but never `null` nor `''`: on the API
   * the bodyparser turns `''` into `null`, and `Rule.notNull()` refuses it with the `required`
   * message, so `{ title: null }` does not erase a required column (`_standards/backend.md` §4.4).
   * A field that accepts `null` on purpose is `Rule.nullable` instead.
   */
  static notNull<T extends z.ZodType>(schema: T): NotNullField<T> {
    return z
      .preprocess(
        (value: z.input<T> | null | undefined) => Rule.blankAs(value, null),
        schema,
      )
      .optional()
  }

  /**
   * The update of a resource from the same fields as its create (`postFields()`): every field
   * becomes optional, and `''` becomes `null` before them, so a required field left blank is the
   * `required` message and not an empty string that the API refuses later. A field built with
   * `Rule.nullable` keeps accepting `null`. The pair of `Rule.partial()` on the API, which does
   * the same with `.partial()` and `Rule.notNull()` (`_standards/backend.md` §4.4,
   * _doc-lib/zod.md#api, https://zod.dev/api#partial).
   */
  static partial<TShape extends z.ZodRawShape>(
    fields: TShape,
  ): PartialObject<TShape> {
    return z.preprocess(
      (value: z.input<z.ZodObject<PartialShape<TShape>, z.core.$strip>>) =>
        Rule.blankFieldsAsNull(value),
      z.object(fields).partial(),
    )
  }

  /**
   * A key-to-value map in which an invalid entry vanishes, instead of failing
   * the whole map. It is for outside data that the product can discard without warning
   * (a layout saved in `localStorage`): a corrupted width cannot erase the
   * user's other columns.
   */
  static lenientRecord<T extends z.ZodType>(
    item: T,
  ): z.ZodPipe<
    z.ZodRecord<z.ZodString, z.ZodUnknown>,
    z.ZodTransform<Record<string, z.output<T>>, Record<string, unknown>>
  > {
    return z.record(z.string(), z.unknown()).transform((entries) => {
      const kept: Record<string, z.output<T>> = {}

      for (const [key, value] of Object.entries(entries)) {
        const parsed = item.safeParse(value)
        if (parsed.success) kept[key] = parsed.data
      }

      return kept
    })
  }

  /**
   * The date as the API exchanges it: `YYYY-MM-DD`, the text that the `DatePicker`
   * keeps and that the body carries. The 40-character ceiling keeps the field from becoming
   * free text; the real format is checked on the server.
   */
  static wireDate(): z.ZodString {
    return z.string().trim().min(1).max(40)
  }

  /**
   * The editor's JSON document, within the editorial ceiling. The content of the nodes is the
   * server's to check (it holds the extension list); here the form refuses what is not a
   * document or is too big, with the same `richText` message the API answers.
   */
  static richText(): typeof RichTextDocumentSchema {
    return RichTextDocumentSchema.refine(
      (document) => JSON.stringify(document).length <= RICH_TEXT_MAX_LENGTH,
      { params: { rule: 'richText' } },
    )
  }

  /**
   * An e-mail address, trimmed and lowercase like the backend pair: `A@x.com` and `a@x.com` are one
   * account. The predicate is `Email.isValid` (`value-objects/email.ts`), the same the VineJS pair
   * calls, so the form and the API accept the same addresses (`_standards/domain.md` §3). The
   * `format` stays in the JSON Schema for the OpenAPI document (_doc-lib/zod.md#metadata).
   */
  static email(): z.ZodString {
    return z
      .string()
      .trim()
      .toLowerCase()
      .max(Email.MAX_LENGTH)
      .refine((value) => Email.isValid(value), { params: { rule: 'email' } })
      .meta({ format: 'email' })
  }

  /**
   * The schemes a destination the user writes may use (`_standards/frontend.md` §8): `javascript:`,
   * `data:`, `vbscript:` and an unknown scheme are refused, not listed one by one.
   */
  static readonly SAFE_HREF_SCHEMES: ReadonlyArray<string> = [
    'http',
    'https',
    'mailto',
  ]

  /** The ceiling of a destination: the length browsers and proxies keep without trouble. */
  static readonly HREF_MAX_LENGTH = 2048

  /**
   * Whether a destination the user writes can become an `href`. A relative address (`/x`, `./x`,
   * `#x`) has no scheme and passes. `new URL()` accepts `javascript:alert(1)`, so the scheme is read
   * here. Port of the lowcodejs `isSafeHref`.
   */
  static isSafeHref(value: string): boolean {
    // The browser drops tab, line feed and carriage return anywhere when it resolves the URL, so
    // `java\tscript:` clicks as `javascript:`: every control character and space goes before the
    // scheme is read.
    const normalized = Array.from(value)
      .filter((char) => (char.codePointAt(0) ?? 0) > 0x20)
      .join('')
      .toLowerCase()

    // No scheme is not the same as relative: `//evil.tld` takes the page's scheme, and the
    // backslash counts as a slash in the resolution, so `\\evil.tld` and `/\evil.tld` too.
    if (/^[/\\]{2}/.test(normalized)) return false

    const scheme = /^([a-z][a-z0-9+.-]*):/.exec(normalized)?.[1]
    if (scheme === undefined) return true
    return Rule.SAFE_HREF_SCHEMES.includes(scheme)
  }

  /**
   * A navigation destination the user writes (a menu link, a button of a page): an absolute
   * `http`/`https`/`mailto` address or a path of the site. The backend pair is `Rule.safeHref()`.
   */
  static safeHref(max: number = Rule.HREF_MAX_LENGTH): z.ZodString {
    return z
      .string()
      .trim()
      .min(1)
      .max(max)
      .refine((value) => Rule.isSafeHref(value), {
        params: { rule: 'safeHref' },
      })
  }

  /**
   * The ceiling of a bulk operation: each id costs at least one query, so the client never picks
   * the cost. 500 covers a screen selection (a listing pages at most 100). From the lowcodejs.
   */
  static readonly BULK_IDS_MAX = 500

  /** The `ids` of a bulk operation: one or more uuids, up to `max`. The backend pair is `Rule.bulkIds()`. */
  static bulkIds(max: number = Rule.BULK_IDS_MAX): z.ZodArray<z.ZodUUID> {
    return z.array(z.uuid()).min(1).max(max)
  }

  /** A calendar date as text, `YYYY-MM-DD`: it compares in order as text, and is what a filter sends. */
  static readonly ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

  /**
   * The period filter of a history listing (`?dateFrom=&dateTo=`), each end optional. The order
   * between them is the object's rule, `Rule.dateRange()`. The backend pair is
   * `Rule.dateRangeFields()`, which carries the order on `dateTo`.
   */
  static dateRangeFields(): {
    dateFrom: BlankableField<z.ZodString>
    dateTo: BlankableField<z.ZodString>
  } {
    return {
      dateFrom: Rule.optional(z.string().trim().regex(Rule.ISO_DATE)),
      dateTo: Rule.optional(z.string().trim().regex(Rule.ISO_DATE)),
    }
  }

  /**
   * `dateTo` on or after `dateFrom` when both came, with the error on `dateTo`:
   * `z.object(Rule.dateRangeFields()).refine(...Rule.dateRange())`. It runs only when both ends
   * are well formed, like `Rule.confirmed()` (_doc-lib/zod.md#api, https://zod.dev/api#when).
   */
  static dateRange(): [
    check: (payload: DateRangePair) => boolean,
    params: ObjectRefinement,
  ] {
    return [
      (payload) =>
        payload.dateFrom === undefined ||
        payload.dateTo === undefined ||
        payload.dateFrom <= payload.dateTo,
      {
        path: ['dateTo'],
        params: { rule: 'dateRange' },
        when: (payload: z.core.ParsePayload) =>
          payload.issues.every(
            (issue) =>
              issue.path?.[0] !== 'dateFrom' && issue.path?.[0] !== 'dateTo',
          ),
      },
    ]
  }

  /**
   * `field` is required while none of `keys` came: "at least one of these", the pair of the backend's
   * `Rule.atLeastOneOf(keys)`, which goes on each field. Here the rule is the object's, because a
   * field schema does not see its siblings: `.refine(...Rule.atLeastOneOf('name', CHANGES))` once
   * per field that shows the error. A key counts when it is not `undefined`; `null` is a value (a
   * nullable field set to `null` is a change), as in the pair.
   */
  static atLeastOneOf(
    field: string,
    keys: ReadonlyArray<string>,
  ): [check: (payload: object) => boolean, params: ObjectRefinement] {
    return [(payload) => Rule.anyPresent(payload, keys), Rule.requiredOn(field)]
  }

  /**
   * `field` is required as soon as one of `keys` came (`null` counts): the pair of the backend's
   * `Rule.requiredIfAnyOf(keys)`. `.refine(...Rule.requiredIfAnyOf('currentPassword', CHANGES))`.
   */
  static requiredIfAnyOf(
    field: string,
    keys: ReadonlyArray<string>,
  ): [check: (payload: object) => boolean, params: ObjectRefinement] {
    return [
      (payload) =>
        !Rule.anyPresent(payload, keys) || Rule.anyPresent(payload, [field]),
      Rule.requiredOn(field),
    ]
  }

  /**
   * `field` is required when `matches` says so of the `trigger` value ("the CNPJ when the person
   * is a company"): the pair of VineJS's native `requiredWhen('type', '=', 'company')`
   * (_doc-lib/vinejs.md#conditional_validation, https://vinejs.dev/docs/conditional_validation).
   * Like VineJS's `required`, `null` is missing here.
   */
  static requiredWhen(
    field: string,
    trigger: string,
    matches: (value: unknown) => boolean,
  ): [check: (payload: object) => boolean, params: ObjectRefinement] {
    return [
      (payload) => {
        if (!matches(PlainObject.field(payload, trigger))) return true
        const value = PlainObject.field(payload, field)
        return value !== undefined && value !== null
      },
      Rule.requiredOn(field),
    ]
  }

  /**
   * An update must change something: a `PATCH` with an empty body answering 200 hides a broken
   * client. No field is guilty, so the error is the object's (`root` in
   * `ValidationMessage.fieldErrors`): `Rule.partial(fields).refine(...Rule.atLeastOneField())`.
   * The backend pair is `Rule.atLeastOneField()`, on the object. From the lowcodejs.
   */
  static atLeastOneField(): [
    check: (payload: object) => boolean,
    params: { params: { rule: string } },
  ] {
    return [
      (payload) => Object.values(payload).some((value) => value !== undefined),
      { params: { rule: 'atLeastOneField' } },
    ]
  }

  /**
   * A Brazilian mobile in E.164, the account's identity (DECISIONS.md #396): `+55`, the area code
   * (11 to 99), the leading 9 and eight digits. The only form stored, so the unique column and the
   * sign-in lookup compare one text.
   */
  static readonly PHONE = /^\+55[1-9][1-9]9\d{8}$/

  /**
   * A Brazilian landline or mobile in E.164 (`+55`, area code 11 to 99, then 9 and eight digits for
   * a mobile or 2 to 5 and seven digits for a landline), for the form that accepts either, such
   * as a registration where the contact may be a landline. The identity stays `PHONE`.
   */
  static readonly ANY_PHONE = /^\+55[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/

  /**
   * The ceiling of what is typed, before the normalization: the longest mask (`+55 (97) 99123-4567`,
   * 19 characters) fits and a pasted text does not reach the pattern (CWE-400).
   */
  static readonly PHONE_INPUT_MAX_LENGTH = 20

  /**
   * Whatever the person typed, as E.164: the digits alone, with `+55` added when it is missing.
   * The length tells the shapes apart (10 or 11 national, 12 or 13 with the country), so an area
   * code 55 is not read as the country. What fits no shape (or has letters) returns as it came, and the pattern
   * (`PHONE` or `ANY_PHONE`) refuses it.
   */
  static normalizePhone(raw: string): string {
    // Only what a mask holds: digits, spaces, parentheses, hyphen and `+`. Letters around the
    // digits ("ligue 97991234567") are not a phone, and stripping them would accept the text.
    if (!/^[\d\s()+-]+$/.test(raw)) return raw
    const digits = raw.replace(/\D/g, '')
    if (digits.length === 10 || digits.length === 11) return `+55${digits}`
    if (
      (digits.length === 12 || digits.length === 13) &&
      digits.startsWith('55')
    )
      return `+${digits}`

    return raw
  }

  /** The Brazilian mobile as E.164; the backend pair is `Rule.phone()`. */
  static phone(): z.ZodPipe<z.ZodString, z.ZodTransform<string, string>> {
    return z
      .string()
      .trim()
      .max(Rule.PHONE_INPUT_MAX_LENGTH)
      .transform((value) => Rule.normalizePhone(value))
      .refine((value) => Rule.PHONE.test(value), {
        params: { rule: 'phone' },
      })
  }

  /** A Brazilian landline or mobile as E.164; the backend pair is `Rule.anyPhone()`. */
  static anyPhone(): z.ZodPipe<z.ZodString, z.ZodTransform<string, string>> {
    return z
      .string()
      .trim()
      .max(Rule.PHONE_INPUT_MAX_LENGTH)
      .transform((value) => Rule.normalizePhone(value))
      .refine((value) => Rule.ANY_PHONE.test(value), {
        params: { rule: 'anyPhone' },
      })
  }

  /**
   * A CPF however it was typed (the 11 digits or the `000.000.000-00` mask), stored as the 11
   * digits and checked by the check digit. The predicates are `Cpf`'s
   * (`value-objects/cpf.ts`), so the rule exists once (`_standards/domain.md` §3,
   * _doc-lib/zod.md#api, https://zod.dev/api#refine); the backend pair is `Rule.cpf()`.
   */
  static cpf(): z.ZodPipe<z.ZodString, z.ZodTransform<string, string>> {
    return z
      .string()
      .trim()
      .max(Cpf.INPUT_MAX_LENGTH)
      .transform((value) => Cpf.normalize(value))
      .refine((value) => Cpf.isValid(value), { params: { rule: 'cpf' } })
  }

  /**
   * A CNPJ, numeric or alphanumeric (IN RFB 2.229/2024), with or without the mask, stored as the
   * 14 characters in uppercase and checked by the check digit (`value-objects/cnpj.ts`). The
   * backend pair is `Rule.cnpj()`.
   */
  static cnpj(): z.ZodPipe<z.ZodString, z.ZodTransform<string, string>> {
    return z
      .string()
      .trim()
      .max(Cnpj.INPUT_MAX_LENGTH)
      .transform((value) => Cnpj.normalize(value))
      .refine((value) => Cnpj.isValid(value), { params: { rule: 'cnpj' } })
  }

  /**
   * An amount of money as the wire carries it: whole cents from zero up to `max`, never reais with
   * a fraction (`Money`, `value-objects/money.ts`). The default ceiling is the Postgres `integer`
   * (`INTEGER_MAX`), the column the amount lands in; a smaller product ceiling (a price list)
   * passes its own. `z.int()` and not `z.number().int()`, as the v4 changelog asks
   * (_doc-lib/zod.md#api, https://zod.dev/api#integers). The backend pair is `Rule.cents()`.
   */
  static cents(max: number = INTEGER_MAX): z.ZodInt {
    return z.int().min(0).max(max)
  }

  /** What a CEP is stored as: the eight digits. */
  static readonly CEP = /^\d{8}$/

  /**
   * The typed CEP as the stored digits; like `normalizePhone`, only mask characters go, and a
   * text with letters returns as it came for the pattern to refuse.
   */
  static normalizeCep(raw: string): string {
    const trimmed = raw.trim()
    if (!/^[\d.\s-]+$/.test(trimmed)) return trimmed
    return trimmed.replace(/\D/g, '')
  }

  /**
   * A CEP as the eight digits; the backend pair is `Rule.cep()`. The ceiling is the pattern, read
   * after the normalization on both sides: a ceiling on the typed text would refuse a valid CEP
   * typed with extra punctuation (`1.2.3.4.5.6.7.8`) here and accept it in VineJS, or the reverse.
   * The normalization only reads mask characters, so a long paste costs a linear scan.
   */
  static cep(): z.ZodPipe<z.ZodString, z.ZodTransform<string, string>> {
    return z
      .string()
      .trim()
      .transform((value) => Rule.normalizeCep(value))
      .refine((value) => Rule.CEP.test(value), { params: { rule: 'cep' } })
  }

  /** A Brazilian state as stored: the two uppercase letters. */
  static readonly UF = /^[A-Z]{2}$/

  /**
   * The state of a Brazilian address, typed in any case and stored as the two uppercase letters.
   * The message is `state.regex`, the field's name in the kit. The backend pair is `Rule.uf()`.
   */
  static uf(): z.ZodString {
    return z.string().trim().toUpperCase().min(2).max(2).regex(Rule.UF)
  }

  /**
   * The fields of a Brazilian address, to spread into the resource's object (sign-up, the address
   * of a company, of a delivery): one shape, so the two forms never drift. `complement` is the only
   * optional one. The backend pair is `Rule.addressFields()`. From the simple-hub `addressObject`.
   */
  static addressFields(): {
    cep: ReturnType<typeof Rule.cep>
    street: z.ZodString
    number: z.ZodString
    complement: NullableField<z.ZodString>
    neighborhood: z.ZodString
    city: z.ZodString
    state: z.ZodString
  } {
    return {
      cep: Rule.cep(),
      street: z.string().trim().min(1).max(150),
      number: z.string().trim().min(1).max(20),
      complement: Rule.optionalText(100),
      neighborhood: z.string().trim().min(1).max(100),
      city: z.string().trim().min(1).max(100),
      state: Rule.uf(),
    }
  }

  /** What a URL segment may hold: lowercase words joined by a hyphen. */
  static readonly SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

  /** The slug's ceiling, one number for both validators and the screen preview (`frontend/src/lib/slug.ts`). */
  static readonly SLUG_MAX_LENGTH = 80

  /**
   * The first segment after the language that the frontend already owns (DECISIONS.md #399): a
   * city or tenant slug equal to one would be swallowed by the fixed route (`/pt-br/dashboard`
   * is the panel, never the city `dashboard`). The language prefixes are the lowercase locales of
   * the paraglide `urlPatterns`; the rest are the fixed routes of the kit (authentication,
   * account, panel, platform area) and the machine ones. The dotted names (`sitemap.xml`,
   * `robots.txt`, `.well-known`) already fail `Rule.SLUG`, and stay listed so the list is the whole
   * set of fixed segments. One list for both sides: `Rule.slug()` here and the VineJS pair.
   */
  static readonly RESERVED_SLUGS: ReadonlyArray<string> = [
    ...LOCALES.map((locale) => locale.toLowerCase()),
    'administrator',
    'sign-in',
    'sign-up',
    'dashboard',
    'platform',
    'account',
    'health-check',
    'sitemap.xml',
    'robots.txt',
    '.well-known',
  ]

  /** A slug that is a URL segment after the language. The backend pair is `Rule.slug()`. */
  static slug(): z.ZodString {
    return z
      .string()
      .trim()
      .min(1)
      .max(Rule.SLUG_MAX_LENGTH)
      .regex(Rule.SLUG)
      .refine((value) => !Rule.RESERVED_SLUGS.includes(value), {
        params: { rule: 'notIn' },
      })
  }

  /** A name of the IANA database the runtime knows (`America/Eirunepe`), never an offset. */
  static timeZone(): z.ZodString {
    return z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((value) => Rule.isTimeZone(value), {
        params: { rule: 'timeZone' },
      })
  }

  /** Whether `Intl` accepts the zone: `supportedValuesOf` leaves out aliases the runtime still reads. */
  static isTimeZone(value: string): boolean {
    try {
      return (
        Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions()
          .timeZone !== ''
      )
    } catch {
      return false
    }
  }

  /**
   * The label of an uploaded file: no control characters (Unicode `Cc`: C0, DEL and C1).
   * The name is client input that later reaches terminals and logs, where an escape
   * sequence is obeyed instead of shown (CWE-150). The backend pair is `fileName()`.
   */
  static fileName(): z.ZodString {
    return z.string().trim().min(1).max(255).regex(Rule.NO_CONTROL_CHARACTERS)
  }

  /**
   * Password strength: one `regex` per character class. The confirmation does not live
   * here: it is a rule between two fields, and goes on the object through `Rule.confirmed()`.
   */
  static password(): z.ZodString {
    return z
      .string()
      .min(8)
      .max(32)
      .regex(/[a-z]/)
      .regex(/[A-Z]/)
      .regex(/[0-9]/)
      .regex(/[^a-zA-Z0-9]/)
  }

  /**
   * `passwordConfirmation` equal to `password`, with the error pointed at the
   * confirmation, which is where the message needs to appear (`path`). `when` makes the
   * refinement run even with another field invalid, as long as the two
   * password fields are well formed (_doc-lib/zod.md#api, https://zod.dev/api#when).
   */
  static confirmed(): [
    check: (payload: PasswordPair) => boolean,
    params: {
      path: Array<PropertyKey>
      params: { rule: string }
      when: (payload: z.core.ParsePayload) => boolean
    },
  ] {
    return [
      (payload) => payload.password === payload.passwordConfirmation,
      {
        path: ['passwordConfirmation'],
        params: { rule: 'confirmed' },
        when: (payload: z.core.ParsePayload) =>
          payload.issues.every(
            (issue) =>
              issue.path?.[0] !== 'password' &&
              issue.path?.[0] !== 'passwordConfirmation',
          ),
      },
    ]
  }

  static activeStatus(): z.ZodEnum<{ [K in ActiveStatus]: K }> {
    return z.enum(ACTIVE_STATUSES)
  }

  /**
   * The page of a listing that has no text search. The `perPage` ceiling lives here, and
   * `paginationFields()` spreads it: a listing that does not filter by `search` does not accept
   * it (`_standards/backend.md` §4.4).
   */
  static pageFields(): {
    page: BlankableField<z.ZodNumber>
    perPage: BlankableField<z.ZodNumber>
  } {
    return {
      // Whole numbers with a ceiling: `page=1.5` or `page=1e308` would reach the offset (#382).
      page: Rule.optional(z.number().int().min(1).max(10_000)),
      perPage: Rule.optional(z.number().int().min(1).max(100)),
    }
  }

  /** The page plus `search`, only for the listing that really reads `payload.search`. */
  static paginationFields(): {
    page: BlankableField<z.ZodNumber>
    perPage: BlankableField<z.ZodNumber>
    search: BlankableField<z.ZodString>
  } {
    return {
      ...Rule.pageFields(),
      search: Rule.optional(z.string().trim().max(100)),
    }
  }

  /**
   * The trash slice, only for the listings that have something to restore. Outside
   * `paginationFields()` on purpose: the storefront never sees archived records.
   */
  static trashedField(): {
    trashed: BlankableField<z.ZodEnum<{ [K in TrashedMode]: K }>>
  } {
    return { trashed: Rule.optional(z.enum(TRASHED_MODES)) }
  }

  /**
   * A listing's order in two fields: `sort` (the column, from a list
   * closed per resource) and `direction`. A pair, and not an `order-<column>` per
   * column: two order parameters do not express precedence.
   */
  static sortFields<const TColumns extends readonly [string, ...Array<string>]>(
    columns: TColumns,
  ): {
    sort: BlankableField<z.ZodEnum<{ [K in TColumns[number]]: K }>>
    direction: BlankableField<z.ZodEnum<{ [K in SortDirection]: K }>>
  } {
    return {
      sort: Rule.optional(z.enum(columns)),
      direction: Rule.optional(z.enum(SORT_DIRECTIONS)),
    }
  }

  /**
   * The spellings `vine.boolean()` turns into a boolean, the same list and the same case
   * (`helpers.isTrue`/`isFalse` of `@vinejs/vine` 4.4; _doc-lib/vinejs.md#types/boolean,
   * https://vinejs.dev/docs/types/boolean). Anything else stays as it came and fails `z.boolean()`.
   */
  static readonly BOOLEAN_SPELLINGS: ReadonlyMap<unknown, boolean> = new Map<
    unknown,
    boolean
  >([
    [true, true],
    [1, true],
    ['1', true],
    ['true', true],
    ['on', true],
    [false, false],
    [0, false],
    ['0', false],
    ['false', false],
  ])

  /**
   * A yes-or-no filter of a listing (`available`, `pinned`): the router may hand a boolean or
   * a number and the query string hands text, and the result is `boolean | undefined`. The pair
   * on the API is `vine.boolean().optional()` (DECISIONS.md #766).
   *
   * It accepts exactly what `vine.boolean()` accepts: `true`, `1`, `'1'`, `'true'`, `'on'` and
   * `false`, `0`, `'0'`, `'false'`, case-sensitive. Not `z.stringbool()`
   * (_doc-lib/zod.md#api, https://zod.dev/api#stringbool): its defaults also take `yes`, `no`,
   * `y`, `n`, `off`, `enabled`, `disabled` in any case and refuse the number, and the union with
   * `z.boolean()` fails as `invalid_union`, which has no house message. Here a wrong value fails
   * `z.boolean()` with the same `boolean` message as the API. The one difference from VineJS:
   * only spaces is absent here (`Rule.optional`), and VineJS, which turns only `''` into `null`,
   * refuses it.
   */
  static queryBoolean(): BlankableField<
    z.ZodPreprocess<z.ZodBoolean, boolean | number | string>
  > {
    return Rule.optional(
      z.preprocess(
        (value: boolean | number | string) =>
          Rule.BOOLEAN_SPELLINGS.get(value) ?? value,
        z.boolean(),
      ),
    )
  }

  /** Whether some of `keys` is in `payload`, `null` included: the backend's `Rule.anyPresent`. */
  private static anyPresent(
    payload: unknown,
    keys: ReadonlyArray<string>,
  ): boolean {
    return keys.some((key) => PlainObject.field(payload, key) !== undefined)
  }

  /**
   * The refinement params that mark `field` with the `required` message. `when` runs it beside the
   * other fields' errors, so the form shows them all at once, but never on a body that is not an
   * object.
   */
  private static requiredOn(field: string): ObjectRefinement {
    return {
      path: [field],
      params: { rule: 'required' },
      when: (payload: z.core.ParsePayload) => PlainObject.is(payload.value),
    }
  }

  /** The bodyparser's `convertEmptyStringsToNull` on the top fields of an object. */
  private static blankFieldsAsNull<TValue>(value: TValue): TValue | object {
    if (!PlainObject.is(value)) return value

    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [
        key,
        Rule.blankAs(field, null),
      ]),
    )
  }

  private static blankAs<TValue, TBlank extends null | undefined>(
    value: TValue,
    blank: TBlank,
  ): TValue | TBlank {
    // Only spaces counts as blank too: the API trims the field (`vine.string().trim()`, DECISIONS.md
    // #402) and the form must read the same text the API does.
    if (typeof value === 'string' && value.trim() === '') return blank
    return value
  }
}

// ---------------------------------------------------------------------------
// Global validators
// ---------------------------------------------------------------------------

/** The identifier in the URL. The PK is a uuid in every table. */
export const IdentifierValidator = z.object({ id: z.uuid() })

/**
 * The body of every `PATCH /reorder`: the **whole** list of ids in the new order, each one once.
 * The server writes the position of each as its index and refuses the list that leaves a row out
 * or brings one of another parent (`422` on `ids`).
 */
export const ReorderValidator = z.object({ ids: Rule.bulkIds() })

/** The listing without text search (`Rule.pageFields()`). */
export const PageValidator = z.object(Rule.pageFields())

export const PaginationValidator = z.object(Rule.paginationFields())

/**
 * The pagination of resources that have a trash: the `PaginationValidator` plus
 * `trashed`. A schema of its own because the storefront listings stay without it.
 */
export const TrashablePaginationValidator = z.object({
  ...Rule.paginationFields(),
  ...Rule.trashedField(),
})

export type IdentifierPayload = z.infer<typeof IdentifierValidator>
export type ReorderPayload = z.infer<typeof ReorderValidator>
export type PagePayload = z.infer<typeof PageValidator>
export type PaginationPayload = z.infer<typeof PaginationValidator>
export type TrashablePaginationPayload = z.infer<
  typeof TrashablePaginationValidator
>
