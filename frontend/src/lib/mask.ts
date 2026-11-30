import type { Options } from 'use-mask-input'

/**
 * Os aliases que o kit aceita em `FieldMask` (`components/common/field/field-mask.tsx`).
 *
 * Lista fechada, e só de alias do motor: `use-mask-input@3.14` traz `cpf`, `cnpj`,
 * `phone-br`, `cep` e `brl-currency` prontos, inclusive o CNPJ alfanumérico
 * (`_doc-lib/use-mask-input.md#tutorial-basics/alias-mask`). Máscara estática escrita
 * à mão é desvio: o alias acerta os tamanhos variáveis e a régua de cursor que a
 * string fixa erra. Campo novo que precisa de outro formato entra aqui, no upstream.
 */
export const MASK_ALIASES = [
  'cpf',
  'cnpj',
  'phone-br',
  'cep',
  'brl-currency',
] as const

export type MaskAlias = (typeof MASK_ALIASES)[number]

/**
 * A máscara sem o molde à mostra.
 *
 * *Por quê:* o Inputmask mostra o molde inteiro ao focar e ao passar o mouse, e
 * preenche o que falta com `_`. Na tela de cadastro o aluno via
 * `33_.___.___-__`, que parece campo quebrado. Com `jitMasking` a pontuação só
 * entra quando o dígito seguinte chega (`33` → `333.1`), sem `_` nem traço
 * adiantado, e o `placeholder` do próprio `<input>` continua sendo o exemplo do
 * formato. As opções são as do motor (`_doc-lib/use-mask-input.md#api-reference`:
 * o tipo `Options` é o do Inputmask, https://robinherbots.github.io/Inputmask/).
 *
 * Constante de módulo, e não objeto por render: a biblioteca reaplica a
 * máscara quando a identidade das opções muda, e limparia o campo a cada tecla.
 *
 * Base: `academy/frontend/src/lib/mask.ts`.
 */
export const QUIET_MASK = {
  jitMasking: true,
  placeholder: '',
  showMaskOnHover: false,
  showMaskOnFocus: false,
} as const satisfies Options

/** Only the digits of a typed or pasted value (`123.456.789-09` -> `12345678909`). */
export function digitsOnly(value: string): string {
  return value.replaceAll(/\D/g, '')
}

const BR_COUNTRY_CODE = '55'
/** DDD (2) + number (8 or 9): the longest national phone, which is when a leading 55 can only be the country. */
const BR_NATIONAL_MAX = 11

/**
 * A Brazilian phone as the national digits the `phone-br` mask takes.
 *
 * *Por quê:* pasting `+55 97 98431-7149` into the mask read the country's `55` as the DDD and
 * saved `+5555979...`. The country code leaves before the DDD is read: always when the text
 * starts with `+55`, and, with no `+`, when there are more digits than a national phone has
 * (`5597984317149`). `55 98431-7149` is a DDD 55 phone and stays as it is.
 */
export class PhoneBr {
  /** `+55 97 98431-7149` / `5597984317149` / `(97) 98431-7149` -> `97984317149`; what exceeds 11 digits is cut. */
  static national(value: string): string {
    const digits = digitsOnly(value)
    const hasPlus = value.trim().startsWith('+')
    const hasCountry =
      digits.startsWith(BR_COUNTRY_CODE) &&
      (hasPlus || digits.length > BR_NATIONAL_MAX)
    if (!hasCountry) return digits.slice(0, BR_NATIONAL_MAX)

    return digits.slice(
      BR_COUNTRY_CODE.length,
      BR_COUNTRY_CODE.length + BR_NATIONAL_MAX,
    )
  }

  /**
   * A stored phone back to the mask the form shows: the E.164 that `Rule.phone()` and
   * `Rule.anyPhone()` write (`+5597991234567`, DECISIONS.md #396) or the national digits (10 for a
   * landline, 11 for a mobile, with the DDD): `(97) 99123-4567`, `(97) 3412-3456`. The `+55` only
   * leaves with its `+`, so a DDD 55 number is never read as the country. Anything else comes back
   * untouched: better to show what the database has than to invent a mask for it. The same in
   * every language: the number is Brazilian, not the reader.
   */
  static format(stored: string): string {
    let digits = stored
    if (/^\+55\d{10,11}$/.test(stored))
      digits = stored.slice(BR_COUNTRY_CODE.length + 1)
    if (!/^\d{10,11}$/.test(digits)) return stored

    const area = digits.slice(0, 2)
    const rest = digits.slice(2)
    const split = rest.length - 4

    return `(${area}) ${rest.slice(0, split)}-${rest.slice(split)}`
  }
}

/**
 * The mask options of each alias: `QUIET_MASK`, and for the phone the paste that drops the
 * country code first (`onBeforePaste` is the engine's hook: it returns the text that goes in,
 * https://robinherbots.github.io/Inputmask/). Constant for the same reason as `QUIET_MASK`.
 */
export const MASK_OPTIONS = {
  cpf: QUIET_MASK,
  cnpj: QUIET_MASK,
  'phone-br': {
    ...QUIET_MASK,
    onBeforePaste: (pasted: string) => PhoneBr.national(pasted),
  },
  cep: QUIET_MASK,
  'brl-currency': QUIET_MASK,
} as const satisfies Record<MaskAlias, Options>

/** Joins the digit groups with their separators; a group that has not started yet writes no separator. */
function group(
  digits: string,
  parts: ReadonlyArray<readonly [number, number, string]>,
): string {
  return parts
    .map(([start, end, separator], index) => {
      const chunk = digits.slice(start, end)
      if (chunk === '') return ''
      if (index === 0) return chunk

      return `${separator}${chunk}`
    })
    .join('')
}

/** A CPF in `000.000.000-00` while it is typed; what exceeds 11 digits is cut. For display and live text, `FieldMask` is the input. */
export function maskCpf(value: string): string {
  return group(digitsOnly(value), [
    [0, 3, ''],
    [3, 6, '.'],
    [6, 9, '.'],
    [9, 11, '-'],
  ])
}

/** A Brazilian date in `DD/MM/AAAA` while it is typed; what exceeds 8 digits is cut. */
export function maskDate(value: string): string {
  return group(digitsOnly(value), [
    [0, 2, ''],
    [2, 4, '/'],
    [4, 8, '/'],
  ])
}
