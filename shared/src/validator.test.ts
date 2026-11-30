import { afterEach, describe, expect, it } from 'vitest'

import { LOCALE, LOCALES } from './enums/locale.js'
import * as shared from './index.js'
import { PROJECT_FIELD_LABELS } from './records/field-labels.js'
import { PROJECT_RULE_MESSAGES } from './records/rule-messages.js'
import { ValidationFixture } from './validation-fixtures.js'
import { FIELD_LABELS_EN, RULE_MESSAGES_EN } from './validator.en.js'
import { FIELD_LABELS_ES, RULE_MESSAGES_ES } from './validator.es.js'
import {
  FIELD_LABELS,
  INTEGER_MAX,
  KIT_FIELD_LABELS,
  PageValidator,
  PaginationValidator,
  ReorderValidator,
  Rule,
  RULE_MESSAGES,
  ValidationMessage,
  z,
} from './validator.js'
import { FIELD_LABELS_PT_BR, RULE_MESSAGES_PT_BR } from './validator.pt-BR.js'

/**
 * Every request validator the package exports (`*Validator`), read from `index.ts`, the
 * package's public surface (`_standards/architecture.md` §9): a new validator enters the audit
 * without anyone registering it here. `Client*Validator` is left out: it proves data the client
 * keeps in `localStorage`, which never shows a message to anyone.
 */
const schemas = Object.entries(shared).flatMap(([name, schema]) => {
  if (!(schema instanceof z.ZodType)) return []
  return [{ name, schema }]
})

const validators = schemas.filter(
  ({ name }) => name.endsWith('Validator') && !name.startsWith('Client'),
)

/**
 * The schemas whose fields a label may name: the validators above plus the ones that never show a
 * message but still name a field the interface labels. `Client*Validator` (what the client keeps
 * in `localStorage`) and `*Params` (the segments of a route, `city` and `store`, which the
 * backend validates and the frontend reads from the URL). A label is an orphan only when none of
 * them has the field.
 */
const labelOwners = schemas.filter(
  ({ name }) => name.endsWith('Validator') || name.endsWith('Params'),
)

/**
 * The JSON Schema of a validator, on the output side: a preprocess (`Rule.optional`) is read by
 * the schema it feeds, and what JSON Schema cannot say (a transform) becomes `{}`
 * (_doc-lib/zod.md#json-schema, https://zod.dev/json-schema).
 */
function jsonSchemaOf(schema: z.ZodType): unknown {
  return z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' })
}

/** The child of `node` at `key`, always as a list, so the walk does not branch. */
function branch(node: unknown, key: string): Array<unknown> {
  if (typeof node !== 'object' || node === null) return []

  const value: unknown = Reflect.get(node, key)

  if (value === undefined) return []
  if (Array.isArray(value)) return value

  return [value]
}

/** Every field path of the schema (`parts.etag`), with its node. */
function fieldsOf(schema: unknown, prefix = ''): Array<[string, unknown]> {
  const found: Array<[string, unknown]> = []

  for (const each of branch(schema, 'anyOf'))
    found.push(...fieldsOf(each, prefix))
  for (const each of branch(schema, 'items'))
    found.push(...fieldsOf(each, prefix))

  for (const properties of branch(schema, 'properties')) {
    if (typeof properties !== 'object' || properties === null) continue

    for (const [name, child] of Object.entries(properties)) {
      const path = [prefix, name].filter(Boolean).join('.')

      found.push([path, child], ...fieldsOf(child, path))
    }
  }

  return found
}

const fields = validators.flatMap(({ name, schema }) =>
  fieldsOf(jsonSchemaOf(schema)).map(([path, node]) => ({ name, path, node })),
)

const labelFields = labelOwners.flatMap(({ schema }) =>
  fieldsOf(jsonSchemaOf(schema)).map(([path]) => path),
)

/** The last segment of a path: `parts.etag` is `etag`. */
function leaf(path: string): string {
  return path.slice(path.lastIndexOf('.') + 1)
}

afterEach(() => {
  ValidationMessage.setLocale(LOCALE.PT_BR)
})

/**
 * The project's field labels (`records/field-labels.ts`) against the kit's. Neither
 * mistake breaks a build: a label missing in one language only shows the raw name
 * in that language, and a project key that repeats a kit key is silently dropped by
 * the merge, so the project believes it renamed a field it did not.
 */
/** One file per language of `LOCALES` (`_standards/i18n.md` §3), each with the pt-BR keys and no other. */
describe('validator.<locale>.ts', () => {
  const FILES = {
    [LOCALE.PT_BR]: [RULE_MESSAGES_PT_BR, FIELD_LABELS_PT_BR],
    [LOCALE.ES]: [RULE_MESSAGES_ES, FIELD_LABELS_ES],
    [LOCALE.EN]: [RULE_MESSAGES_EN, FIELD_LABELS_EN],
  } as const

  it('every locale has its file', () => {
    expect(Object.keys(FILES).sort()).toEqual([...LOCALES].sort())
  })

  it.each(LOCALES)(
    '%s carries the pt-BR keys of the messages and labels',
    (locale) => {
      const [messages, labels] = FILES[locale]
      expect(Object.keys(messages).sort()).toEqual(
        Object.keys(RULE_MESSAGES_PT_BR).sort(),
      )
      expect(Object.keys(labels).sort()).toEqual(
        Object.keys(FIELD_LABELS_PT_BR).sort(),
      )
    },
  )
})

describe('FIELD_LABELS', () => {
  it('when the project adds a label, it has the label in the three languages', () => {
    const base = Object.keys(PROJECT_FIELD_LABELS[LOCALE.PT_BR]).sort()

    for (const locale of LOCALES) {
      expect(Object.keys(PROJECT_FIELD_LABELS[locale]).sort(), locale).toEqual(
        base,
      )
    }
  })

  it('when the project repeats a kit key, the project word wins', () => {
    for (const locale of LOCALES) {
      const projectLabels: Readonly<Record<string, string>> =
        PROJECT_FIELD_LABELS[locale]
      const merged: Readonly<Record<string, string>> = FIELD_LABELS[locale]
      for (const [key, label] of Object.entries(projectLabels)) {
        expect(merged[key], `${locale}.${key}`).toBe(label)
      }
    }
  })

  it('when the labels are merged, every kit and project key is present', () => {
    for (const locale of LOCALES) {
      expect(Object.keys(FIELD_LABELS[locale]).sort(), locale).toEqual(
        [
          ...new Set([
            ...Object.keys(KIT_FIELD_LABELS[locale]),
            ...Object.keys(PROJECT_FIELD_LABELS[locale]),
          ]),
        ].sort(),
      )
    }
  })
})

/** The project's rule messages (`records/rule-messages.ts`), with the same two traps. */
describe('RULE_MESSAGES', () => {
  it('when the project adds a message, it has the message in the three languages', () => {
    const base = Object.keys(PROJECT_RULE_MESSAGES[LOCALE.PT_BR]).sort()

    for (const locale of LOCALES) {
      expect(Object.keys(PROJECT_RULE_MESSAGES[locale]).sort(), locale).toEqual(
        base,
      )
    }
  })

  it('when the project repeats a kit rule, the project text wins', () => {
    for (const locale of LOCALES) {
      const project: Readonly<Record<string, string>> =
        PROJECT_RULE_MESSAGES[locale]
      const merged: Readonly<Record<string, string>> = RULE_MESSAGES[locale]
      for (const [key, text] of Object.entries(project)) {
        expect(merged[key], `${locale}.${key}`).toBe(text)
      }
    }
  })
})

/**
 * The friendly name of every field the package validates, in the three languages. A missing
 * label breaks nothing: the form only reads "Informe avatarId" instead of "Informe o avatar",
 * and because it breaks nothing it goes unnoticed. The full path or its last segment is enough,
 * the same reading `ValidationMessage` does.
 */
describe('validators > labels', () => {
  it('when a validator has a field, has a label in the three languages', () => {
    expect(validators.length).toBeGreaterThan(0)

    for (const locale of LOCALES) {
      const labels: Readonly<Record<string, string>> = FIELD_LABELS[locale]
      const unlabeled = fields
        .filter(({ path }) => !(path in labels) && !(leaf(path) in labels))
        .map(({ name, path }) => `${name}.${path}`)

      expect([...new Set(unlabeled)].sort(), locale).toEqual([])
    }
  })
})

/**
 * The size ceiling of every text field. A text without `max` crosses the form and reaches the
 * API, where the `varchar` column turns it into a 422 the user did not see coming, or a 500.
 */
describe('validators > text ceilings', () => {
  it('when a validator has a text field, has a size limit', () => {
    // `format` and `pattern` cover whoever already limits by another path (`Rule.email()`,
    // `z.uuid()`), and `enum` is not free text.
    const unbounded = fields
      .filter(({ node }) => {
        if (!branch(node, 'type').includes('string')) return false
        if (typeof node !== 'object' || node === null) return false

        return !['maxLength', 'format', 'pattern', 'enum', 'const'].some(
          (key) => key in node,
        )
      })
      .map(({ name, path }) => `${name}.${path}`)

    expect([...new Set(unbounded)].sort()).toEqual([])
  })
})

/**
 * The message network (`_standards/i18n.md` §4): what the label and message tables say must match
 * what the validators ask for, in both directions. Each mistake breaks nothing and is therefore
 * never noticed: a label left behind by a removed field, a message for a rule nobody calls, a
 * rule that fails and falls to Zod's generic English text.
 */
describe('validators > message network', () => {
  it('a label may name a field of a Client validator or of a *Params schema', () => {
    const owners = labelOwners.map(({ name }) => name)

    expect(owners).toContain('ClientTableLayoutValidator')
    expect(owners).not.toContain('Rule')
    expect(validators.some(({ name }) => name.startsWith('Client'))).toBe(false)
  })

  it('when a label exists, some validator has the field', () => {
    const known = new Set(labelFields.flatMap((path) => [path, leaf(path)]))

    for (const locale of LOCALES) {
      const orphans = Object.keys(PROJECT_FIELD_LABELS[locale]).filter(
        (key) => !known.has(key),
      )

      expect(orphans, locale).toEqual([])
    }
  })

  it('when a project message names a field, some validator has the field', () => {
    // The rule half of the key is checked in the backend's `lang.unit.spec.ts`, which can read
    // the source: `shared/` has no Node types on purpose.
    const known = new Set(fields.map(({ path }) => leaf(path)))

    for (const locale of LOCALES) {
      const orphans = Object.keys(PROJECT_RULE_MESSAGES[locale]).filter(
        (key) =>
          key.includes('.') && !known.has(key.slice(0, key.indexOf('.'))),
      )

      expect(orphans, locale).toEqual([])
    }
  })
})

describe('Rule.optional', () => {
  it("when the field is left blank, '' counts as absent, as on the API", () => {
    const schema = z.object({ email: Rule.optional(Rule.email()) })

    expect(schema.safeParse({ email: '' })).toEqual({
      success: true,
      data: { email: undefined },
    })
  })

  it('when the field has a value, the rule still holds', () => {
    const schema = z.object({ email: Rule.optional(Rule.email()) })

    expect(
      ValidationFixture.messages(schema.safeParse({ email: 'x' })),
    ).toEqual([{ field: 'email', message: 'Informe um e-mail válido' }])
  })
})

describe('Rule.optionalText', () => {
  const schema = z.object({ note: Rule.optionalText(10) })

  it('when the text is blank or only spaces, it is null; absent stays absent', () => {
    expect(schema.parse({ note: '' })).toEqual({ note: null })
    expect(schema.parse({ note: '   ' })).toEqual({ note: null })
    expect(schema.parse({ note: null })).toEqual({ note: null })
    expect(schema.parse({})).toEqual({})
  })

  it('when the text has a value, it is trimmed and keeps the ceiling', () => {
    expect(schema.parse({ note: ' oi ' })).toEqual({ note: 'oi' })
    expect(schema.safeParse({ note: 'x'.repeat(11) }).success).toBe(false)
  })
})

describe('Rule.email', () => {
  it('when the address comes in capitals, it is stored in lowercase', () => {
    expect(Rule.email().parse('Ana@Maiyu.COM.br')).toBe('ana@maiyu.com.br')
  })
})

describe('Rule.queryBoolean', () => {
  const Schema = z.object({ trashed: Rule.queryBoolean() })

  it('when it is a spelling of vine.boolean(), gives the boolean', () => {
    for (const raw of [true, 1, '1', 'true', 'on'])
      expect(Schema.parse({ trashed: raw })).toEqual({ trashed: true })
    for (const raw of [false, 0, '0', 'false'])
      expect(Schema.parse({ trashed: raw })).toEqual({ trashed: false })
  })

  it('when it is absent or blank, stays absent', () => {
    expect(Schema.parse({})).toEqual({})
    expect(Schema.parse({ trashed: '' })).toEqual({ trashed: undefined })
  })

  it('when it is another spelling, refuses it with the boolean message', () => {
    for (const raw of ['maybe', 'TRUE', 'yes', 'off', 2]) {
      expect(
        ValidationFixture.messages(Schema.safeParse({ trashed: raw })),
      ).toEqual([
        {
          field: 'trashed',
          message: 'Marque se o filtro de arquivados vale ou não',
        },
      ])
    }
  })
})

describe('Rule.anyPhone', () => {
  const MOBILE = '+5597991234567'
  const LANDLINE = '+559734123456'

  it('when it is a mobile or a landline, in any mask, it gives the same E.164', () => {
    for (const raw of ['(97) 99123-4567', '+55 97 99123-4567', '97991234567'])
      expect(Rule.anyPhone().parse(raw)).toBe(MOBILE)
    for (const raw of ['(97) 3412-3456', '9734123456', '+55 97 3412-3456'])
      expect(Rule.anyPhone().parse(raw)).toBe(LANDLINE)
  })

  it('when it is neither, refuses it with the anyPhone message', () => {
    const Schema = z.object({ phone: Rule.anyPhone() })

    for (const raw of [
      'abc',
      '979912345',
      '(97) 1234-5678',
      '+1 202 555 0100',
      'ligue 97991234567',
      '(97) 3412-3456 ramal',
    ]) {
      expect(
        ValidationFixture.messages(Schema.safeParse({ phone: raw })),
      ).toEqual([
        { field: 'phone', message: 'Informe um telefone válido, com DDD' },
      ])
    }
  })
})

describe('Rule.phone', () => {
  const MOBILE = '+5597991234567'

  it('when the text is longer than a formatted number, refuses it by the ceiling', () => {
    for (const rule of [Rule.phone(), Rule.anyPhone()])
      expect(
        ValidationFixture.messages(
          z.object({ phone: rule }).safeParse({ phone: '9'.repeat(30) }),
        ),
      ).toEqual([
        { field: 'phone', message: 'Informe no máximo 20 caracteres' },
      ])
  })

  it('when the number has a mask, spaces or the +55, it gives the same E.164', () => {
    for (const raw of [
      '(97) 99123-4567',
      '97991234567',
      '+55 97 99123-4567',
      '55 (97) 99123-4567',
      ' +5597991234567 ',
    ])
      expect(Rule.phone().parse(raw)).toBe(MOBILE)
  })

  it('when the area code is 55, the country code is not read twice', () => {
    expect(Rule.phone().parse('55991234567')).toBe('+5555991234567')
  })

  it('when it is not a Brazilian mobile, refuses it with the phone message', () => {
    const Schema = z.object({ phone: Rule.phone() })

    for (const raw of [
      'abc',
      '9799123456',
      '(97) 3412-3456',
      '+1 202 555 0100',
      'ligue 97991234567',
      '97991234567x',
    ])
      expect(
        ValidationFixture.messages(Schema.safeParse({ phone: raw })),
      ).toEqual([
        { field: 'phone', message: 'Informe um celular válido, com DDD' },
      ])
  })

  it('when the phone is blank, it is the required message, like every field', () => {
    const Schema = z.object({ phone: Rule.phone() })

    expect(ValidationFixture.messages(Schema.safeParse({ phone: '' }))).toEqual(
      [{ field: 'phone', message: 'Informe o celular' }],
    )
  })

  it('when read by Rule.normalizePhone, it leaves the invalid text as it came', () => {
    expect(Rule.normalizePhone('abc')).toBe('abc')
    expect(Rule.normalizePhone('tel 97991234567')).toBe('tel 97991234567')
    expect(Rule.normalizePhone('(97) 99123-4567')).toBe(MOBILE)
  })
})

describe('Rule.cpf', () => {
  const Schema = z.object({ document: Rule.cpf() })

  it('when it comes masked or as digits, it gives the 11 digits', () => {
    for (const raw of ['529.982.247-25', '52998224725', ' 529.982.247-25 '])
      expect(Rule.cpf().parse(raw)).toBe('52998224725')
  })

  it('when the check digit, the mask or the size is wrong, refuses it with the cpf message', () => {
    for (const raw of ['52998224724', '529.982.24725', '11111111111', 'abc'])
      expect(
        ValidationFixture.messages(Schema.safeParse({ document: raw })),
      ).toEqual([{ field: 'document', message: 'Informe um CPF válido' }])
  })

  it('when the text is longer than the mask, refuses it by the ceiling', () => {
    expect(
      ValidationFixture.messages(
        Schema.safeParse({ document: '5'.repeat(30) }),
      ),
    ).toEqual([
      { field: 'document', message: 'Informe no máximo 14 caracteres' },
    ])
  })
})

describe('Rule.cnpj', () => {
  const Schema = z.object({ document: Rule.cnpj() })

  it('when it is numeric or alphanumeric, masked or not, it gives the 14 characters in uppercase', () => {
    expect(Rule.cnpj().parse('11.222.333/0001-81')).toBe('11222333000181')
    expect(Rule.cnpj().parse('12.abc.345/01de-35')).toBe('12ABC34501DE35')
    expect(Rule.cnpj().parse('12abc34501de35')).toBe('12ABC34501DE35')
  })

  it('when the check digit or the shape is wrong, refuses it with the cnpj message', () => {
    for (const raw of ['11222333000182', '00000000000000', '52998224725'])
      expect(
        ValidationFixture.messages(Schema.safeParse({ document: raw })),
      ).toEqual([{ field: 'document', message: 'Informe um CNPJ válido' }])
  })
})

describe('Rule.cents', () => {
  const Schema = z.object({ amount: Rule.cents() })

  it('when the amount is whole cents from zero, it passes as it came', () => {
    expect(Rule.cents().parse(0)).toBe(0)
    expect(Rule.cents().parse(4990)).toBe(4990)
  })

  it('when the amount has a fraction, it is the whole-number message', () => {
    expect(
      ValidationFixture.messages(Schema.safeParse({ amount: 49.9 })),
    ).toEqual([{ field: 'amount', message: 'Informe um número inteiro' }])
  })

  it('when the amount is negative or past the ceiling, it is refused by the bound', () => {
    expect(ValidationFixture.fields(Schema.safeParse({ amount: -1 }))).toEqual([
      'amount',
    ])
    expect(
      ValidationFixture.fields(Schema.safeParse({ amount: INTEGER_MAX + 1 })),
    ).toEqual(['amount'])
    expect(Rule.cents(10_000).safeParse(10_001).success).toBe(false)
  })
})

describe('Rule.pageFields', () => {
  it('when a listing has no search, it does not accept `search`', () => {
    expect(Object.keys(PageValidator.shape).sort()).toEqual(['page', 'perPage'])
    expect(Object.keys(PaginationValidator.shape).sort()).toEqual([
      'page',
      'perPage',
      'search',
    ])
  })

  it('when the page size passes the ceiling, the page is refused', () => {
    expect(
      ValidationFixture.fields(PageValidator.safeParse({ perPage: 101 })),
    ).toEqual(['perPage'])
  })

  it('when the page is fractional or past the ceiling, it is refused before the offset', () => {
    for (const page of [1.5, 10_001, 1e308]) {
      expect(
        ValidationFixture.fields(PageValidator.safeParse({ page })),
        String(page),
      ).toEqual(['page'])
    }
  })
})

describe('Rule.notNull and Rule.partial', () => {
  const fields = () => ({
    name: z.string().trim().min(1).max(160),
    avatarId: Rule.nullable(z.uuid()),
  })

  it('when the update leaves a field out, it is valid', () => {
    expect(Rule.partial(fields()).safeParse({})).toEqual({
      success: true,
      data: {},
    })
  })

  it("when the update sends null or '' to a required field, it is `required`", () => {
    const schema = Rule.partial(fields())

    for (const name of [null, '']) {
      expect(
        ValidationFixture.messages(schema.safeParse({ name })),
        String(name),
      ).toEqual([{ field: 'name', message: 'Informe o nome' }])
    }
  })

  it('when the field was built with `Rule.nullable`, null still erases it', () => {
    expect(Rule.partial(fields()).safeParse({ avatarId: null })).toEqual({
      success: true,
      data: { avatarId: null },
    })
  })

  it("when a single field is `Rule.notNull`, null and '' are `required`", () => {
    const schema = z.object({ name: Rule.notNull(z.string().max(160)) })

    expect(schema.safeParse({}).success).toBe(true)
    for (const name of [null, '']) {
      expect(ValidationFixture.fields(schema.safeParse({ name }))).toEqual([
        'name',
      ])
    }
  })
})

/**
 * The language of the messages. The browser switches it with `ValidationMessage.setLocale`; a
 * rule `RULE_MESSAGES` does not cover yields to Zod's locale in the same language.
 */
describe('ValidationMessage', () => {
  const schema = z.strictObject({ name: z.string().max(160) })

  it('when the language changes, the rule message and the label change with it', () => {
    ValidationMessage.setLocale(LOCALE.EN)

    expect(ValidationFixture.messages(schema.safeParse({}))).toEqual([
      { field: 'name', message: 'Enter the name' },
    ])

    ValidationMessage.setLocale(LOCALE.ES)

    expect(ValidationFixture.messages(schema.safeParse({}))).toEqual([
      { field: 'name', message: 'Ingrese el nombre' },
    ])
  })

  it.each([
    [LOCALE.PT_BR, 'Informe ao menos 1 itens'],
    [LOCALE.EN, 'Enter at least 1 items'],
    [LOCALE.ES, 'Ingrese al menos 1 elementos'],
  ])(
    'when a list has fewer items than the minimum, %s says so (array.minLength)',
    (locale, message) => {
      ValidationMessage.setLocale(locale)

      expect(
        ValidationFixture.messages(
          z
            .object({ tags: z.array(z.string()).min(1) })
            .safeParse({ tags: [] }),
        ).map((each) => each.message),
      ).toEqual([message])
    },
  )

  it("when the rule has no house message, Zod's locale answers in the active language", () => {
    // An unknown key has no line in `RULE_MESSAGES`: `ValidationMessage.resolve` returns
    // `undefined` and the configured locale writes the message (`customError` contract,
    // _doc-lib/zod.md#error-customization, https://zod.dev/error-customization).
    const input = { name: 'Ana', extra: true }
    const portuguese = ValidationFixture.messages(schema.safeParse(input))

    ValidationMessage.setLocale(LOCALE.EN)
    const english = ValidationFixture.messages(schema.safeParse(input))

    expect(english).toEqual([
      { field: '', message: 'Unrecognized key: "extra"' },
    ])
    expect(portuguese).toEqual([
      { field: '', message: 'Chave inválida: "extra"' },
    ])
  })
})

describe('Rule.cep', () => {
  const Schema = z.object({ zip: Rule.cep() })

  it('when it comes masked or as digits, it gives the eight digits', () => {
    for (const raw of ['69630-000', '69630000', ' 69.630-000 '])
      expect(Rule.cep().parse(raw)).toBe('69630000')
  })

  it('when the punctuation makes the typed text long, the ceiling is read after normalizing', () => {
    expect(Rule.cep().parse('1.2.3.4.5.6.7.8')).toBe('12345678')
  })

  it('when it is short or has letters, refuses it with the cep message', () => {
    for (const raw of ['696', '69630-00a', 'cep 6963'])
      expect(
        ValidationFixture.messages(Schema.safeParse({ zip: raw })),
      ).toEqual([{ field: 'zip', message: 'Informe o CEP com 8 dígitos' }])
  })
})

/** Any well-formed uuid: the rules below only read its shape. */
const UUID = '0b9f3c1e-6d2a-4f6b-9a51-2c7e8d4f1a33'

describe('ValidationMessage.options', () => {
  const Schema = z.object({ name: z.string().min(3) })

  it('when a parse names the language, the message is in it while the module stays pt-BR', () => {
    const spanish = Schema.safeParse(
      { name: 'ab' },
      ValidationMessage.options(LOCALE.ES),
    )
    const portuguese = Schema.safeParse({ name: 'ab' })

    expect(ValidationFixture.messages(spanish)).toEqual([
      { field: 'name', message: 'Ingrese al menos 3 caracteres' },
    ])
    expect(ValidationFixture.messages(portuguese)).toEqual([
      { field: 'name', message: 'Informe ao menos 3 caracteres' },
    ])
  })

  it('when the house maps do not cover the issue, it yields to the Zod locale of the same language', () => {
    const result = z
      .strictObject({})
      .safeParse({ extra: 1 }, ValidationMessage.options(LOCALE.EN))

    expect(ValidationFixture.messages(result)).toEqual([
      { field: '', message: 'Unrecognized key: "extra"' },
    ])
  })
})

describe('ValidationMessage.resolveIn', () => {
  it('when an item of a list fails, the message takes the list label and the item position', () => {
    const result = z
      .object({ ids: z.array(z.uuid()) })
      .safeParse({ ids: [UUID, 'x'] })

    expect(ValidationFixture.messages(result)).toEqual([
      { field: 'ids.1', message: 'Selecione uma opção válida (item 2)' },
    ])
  })

  it('when a field inside a list item fails, the wildcard key and the field label answer', () => {
    const result = z
      .object({ rows: z.array(z.object({ email: Rule.email() })) })
      .safeParse({ rows: [{ email: 'a@x.com' }, { email: 'no' }] })

    expect(ValidationFixture.messages(result)).toEqual([
      { field: 'rows.1.email', message: 'Informe um e-mail válido' },
    ])
  })
})

describe('ValidationMessage.fieldErrors', () => {
  it('when several issues fail, keeps the first per dotted path and uses root for the object', () => {
    const Schema = z
      .object({
        name: z.string().min(3).regex(/^\d+$/),
        tags: z.array(z.uuid()),
      })
      .refine(() => false, { params: { rule: 'atLeastOneField' } })
    const result = Schema.safeParse({ name: 'ab', tags: ['x'] })

    expect(result.success).toBe(false)
    if (!result.success)
      expect(ValidationMessage.fieldErrors(result.error)).toEqual({
        name: 'Informe ao menos 3 caracteres',
        'tags.0': 'Selecione uma opção válida (item 1)',
        root: 'Informe ao menos um campo para alterar',
      })
  })

  it('when only the object fails, the error is on root', () => {
    const result = Rule.partial({ name: z.string() })
      .refine(...Rule.atLeastOneField())
      .safeParse({})

    expect(result.success).toBe(false)
    if (!result.success)
      expect(ValidationMessage.fieldErrors(result.error)).toEqual({
        root: 'Informe ao menos um campo para alterar',
      })
  })
})

describe('Rule.email and Email', () => {
  it('when the address comes with spaces, it is trimmed before the check', () => {
    expect(Rule.email().parse('  Ana@X.com ')).toBe('ana@x.com')
  })

  it('when the address fails the Email value object, it is the email message', () => {
    const result = z.object({ email: Rule.email() }).safeParse({ email: 'a@b' })

    expect(ValidationFixture.messages(result)).toEqual([
      { field: 'email', message: 'Informe um e-mail válido' },
    ])
  })

  it('when the JSON Schema is read, the field keeps the email format', () => {
    expect(z.toJSONSchema(Rule.email())).toMatchObject({
      type: 'string',
      format: 'email',
      maxLength: 254,
    })
  })
})

describe('Rule.safeHref', () => {
  it('when it is http, https, mailto or a path of the site, it passes', () => {
    for (const href of [
      'https://example.com/page',
      'http://example.com',
      'mailto:ana@example.com',
      '/tables',
      './detail',
      '#section',
    ])
      expect(Rule.isSafeHref(href), href).toBe(true)
  })

  it('when the scheme runs on click or is unknown, it is refused, in any case', () => {
    for (const href of [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'tel:+5511999999999',
    ])
      expect(Rule.isSafeHref(href), href).toBe(false)
  })

  it('when a control character or a space hides the scheme, it is refused', () => {
    for (const href of [
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
      ' javascript:alert(1)',
    ])
      expect(Rule.isSafeHref(href), JSON.stringify(href)).toBe(false)
  })

  it('when it starts with two slashes or backslashes, the other host is refused', () => {
    for (const href of [
      '//evil.tld',
      '\\\\evil.tld',
      '/\\evil.tld',
      '\\/evil.tld',
    ])
      expect(Rule.isSafeHref(href), href).toBe(false)
  })

  it('when the field is refused, it is the safeHref message, and blank is required', () => {
    const Schema = z.object({ href: Rule.safeHref() })

    expect(
      ValidationFixture.messages(Schema.safeParse({ href: 'javascript:x' })),
    ).toEqual([
      {
        field: 'href',
        message: 'Informe um link http, https ou mailto, ou um caminho do site',
      },
    ])
    expect(ValidationFixture.fields(Schema.safeParse({ href: '' }))).toEqual([
      'href',
    ])
  })
})

describe('Rule.bulkIds', () => {
  it('when the list is empty, has a non-uuid or passes the ceiling, it is refused', () => {
    const ids = Array.from({ length: Rule.BULK_IDS_MAX + 1 }, () => UUID)

    expect(Rule.bulkIds().safeParse([]).success).toBe(false)
    expect(Rule.bulkIds().safeParse(['x']).success).toBe(false)
    expect(Rule.bulkIds().safeParse(ids).success).toBe(false)
    expect(Rule.bulkIds().safeParse(ids.slice(1)).success).toBe(true)
  })

  it('when the caller passes its own ceiling, it holds', () => {
    expect(Rule.bulkIds(1).safeParse([UUID, UUID]).success).toBe(false)
  })
})

describe('ReorderValidator', () => {
  it('takes the whole list of ids and refuses the empty one and the non-uuid', () => {
    expect(ReorderValidator.safeParse({ ids: [UUID] }).success).toBe(true)
    expect(ReorderValidator.safeParse({ ids: [] }).success).toBe(false)
    expect(ReorderValidator.safeParse({ ids: ['x'] }).success).toBe(false)
    expect(ReorderValidator.safeParse({}).success).toBe(false)
  })
})

describe('Rule.dateRange', () => {
  const Schema = z.object(Rule.dateRangeFields()).refine(...Rule.dateRange())

  it('when the ends are absent, one or both, or in order, it passes', () => {
    for (const range of [
      {},
      { dateFrom: '2026-01-01' },
      { dateTo: '2026-01-01' },
      { dateFrom: '2026-01-01', dateTo: '2026-01-01' },
      { dateFrom: '2026-01-01', dateTo: '2026-02-01' },
    ])
      expect(Schema.safeParse(range).success, JSON.stringify(range)).toBe(true)
  })

  it('when the end comes before the start, the error is on dateTo', () => {
    expect(
      ValidationFixture.messages(
        Schema.safeParse({ dateFrom: '2026-02-01', dateTo: '2026-01-01' }),
      ),
    ).toEqual([
      {
        field: 'dateTo',
        message: 'Informe uma data final igual ou posterior à inicial',
      },
    ])
  })

  it('when an end is not YYYY-MM-DD, only its format fails', () => {
    expect(
      ValidationFixture.fields(
        Schema.safeParse({ dateFrom: '01/02/2026', dateTo: '2026-01-01' }),
      ),
    ).toEqual(['dateFrom'])
  })
})

describe('Rule.atLeastOneOf and Rule.requiredIfAnyOf', () => {
  const CHANGES = ['name', 'avatarId'] as const
  const Schema = Rule.partial({
    name: z.string(),
    avatarId: z.uuid().nullable(),
    currentPassword: z.string(),
  })
    .refine(...Rule.atLeastOneOf('name', CHANGES))
    .refine(...Rule.requiredIfAnyOf('currentPassword', CHANGES))

  it('when no change came, the marked field is required', () => {
    expect(ValidationFixture.messages(Schema.safeParse({}))).toEqual([
      { field: 'name', message: 'Informe o nome' },
    ])
  })

  it('when a change came without the password, the password is required', () => {
    expect(ValidationFixture.fields(Schema.safeParse({ name: 'Ana' }))).toEqual(
      ['currentPassword'],
    )
  })

  it('when null is the change, it counts, as in the VineJS pair', () => {
    expect(
      Schema.safeParse({ avatarId: null, currentPassword: 'x' }).success,
    ).toBe(true)
  })
})

describe('Rule.requiredWhen', () => {
  const Schema = z
    .object({
      type: z.enum(['person', 'company']),
      cnpj: Rule.optional(Rule.cnpj()),
    })
    .refine(...Rule.requiredWhen('cnpj', 'type', (type) => type === 'company'))

  it('when the trigger matches and the field is missing, the field is required', () => {
    expect(
      ValidationFixture.fields(Schema.safeParse({ type: 'company', cnpj: '' })),
    ).toEqual(['cnpj'])
  })

  it('when the trigger does not match, the field may be missing', () => {
    expect(Schema.safeParse({ type: 'person' }).success).toBe(true)
  })
})

describe('Rule.uf and Rule.addressFields', () => {
  const Address = z.object(Rule.addressFields())
  const address = {
    cep: '69630-000',
    street: 'Rua Principal',
    number: '10',
    neighborhood: 'Centro',
    city: 'Benjamin Constant',
    state: 'am',
  }

  it('when the address is whole, the CEP is the digits, the UF uppercase and no complement is null-free', () => {
    expect(Address.parse(address)).toEqual({
      ...address,
      cep: '69630000',
      state: 'AM',
    })
  })

  it('when the UF is not two letters, it is the state.regex message', () => {
    expect(
      ValidationFixture.messages(
        Address.safeParse({ ...address, state: 'A1' }),
      ),
    ).toEqual([
      { field: 'state', message: 'Informe a UF com duas letras maiúsculas' },
    ])
  })

  it('when a required part is blank, it is required', () => {
    expect(
      ValidationFixture.fields(Address.safeParse({ ...address, street: ' ' })),
    ).toEqual(['street'])
  })
})
