import { left, right } from '../either.js'
import type { Either } from '../either.js'
import { CheckDigits } from './check-digits.js'

export type CpfError = { readonly code: 'CPF_INVALID' }

/**
 * CPF: valid at birth by the check digit, stored as the 11 digits; the mask is the screen's
 * (`format`, `display`). The schema rule is `Rule.cpf()` in `validator.ts` and its VineJS pair in the
 * backend's `#core/validator`, both calling the predicates here, so the rule exists in one place
 * (`_standards/domain.md` §3). Port of the lowcodejs `shared/src/value-objects/cpf.ts`.
 */
export class Cpf {
  /** The screen mask: `000.000.000-00`. */
  static readonly MASK = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/

  /** What is stored: the 11 digits. */
  static readonly STORED = /^\d{11}$/

  /** The ceiling of what is typed, before the normalization: the mask (14) fits, a pasted text does not. */
  static readonly INPUT_MAX_LENGTH = 14

  private constructor(readonly value: string) {}

  static create(raw: string): Either<CpfError, Cpf> {
    const stored = Cpf.normalize(raw.trim())
    if (!Cpf.isValid(stored)) return left({ code: 'CPF_INVALID' })
    return right(new Cpf(stored))
  }

  // The predicates are arrow properties, not methods: they are passed loose (`refine(Cpf.isValid)`,
  // `.filter(Cpf.isStored)`) without losing the binding (typescript-eslint.io/rules/unbound-method).

  /** Whether the text is in the stored form, the 11 digits, whatever the check digit says. */
  static readonly isStored = (raw: string): boolean => Cpf.STORED.test(raw)

  /**
   * What was typed, in the stored form: the masked CPF becomes the digits; anything else returns as
   * it came, and `isValid` refuses it (`123.456.78900` is neither the mask nor the digits).
   */
  static readonly normalize = (raw: string): string => {
    if (!Cpf.MASK.test(raw)) return raw
    return CheckDigits.only(raw)
  }

  /**
   * The 11 digits with the check digit right: decreasing weight and `(sum * 10) % 11`, with 10
   * becoming 0. The mask alone let `123.456.789-00` through.
   */
  static readonly isValid = (raw: string): boolean => {
    if (!Cpf.isStored(raw)) return false
    return CheckDigits.matches({
      value: raw,
      length: 11,
      digitFor: (digits: string, upTo: number) => Cpf.digitFor(digits, upTo),
    })
  }

  /** The stored value in the screen mask; what is not a stored CPF goes out as it came. */
  static readonly display = (raw: string): string => {
    if (!Cpf.isStored(raw)) return raw
    return new Cpf(raw).format()
  }

  private static digitFor(digits: string, upTo: number): number {
    let sum = 0
    for (let i = 0; i < upTo; i += 1) {
      sum += Number(digits[i]) * (upTo + 1 - i)
    }
    const rest = (sum * 10) % 11
    if (rest === 10) return 0
    return rest
  }

  format(): string {
    const v = this.value
    return `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9)}`
  }

  equals(other: Cpf): boolean {
    return this.value === other.value
  }
}
