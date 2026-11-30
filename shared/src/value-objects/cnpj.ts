import { left, right } from '../either.js'
import type { Either } from '../either.js'
import { CheckDigits } from './check-digits.js'

export type CnpjError = { readonly code: 'CNPJ_INVALID' }

/**
 * CNPJ: valid at birth by the check digit, stored as the 14 characters without the mask. Since July
 * 2026 the root and the branch may carry uppercase letters (the alphanumeric CNPJ of the Receita
 * Federal, IN RFB 2.229/2024): the first 12 are `0-9A-Z`, the last two stay digits, and each
 * character weighs its ASCII code minus 48 (`0` is 0, `A` is 17), with the same weights and remainder
 * as before. A numeric CNPJ reads the same as it always did. The schema rule is `Rule.cnpj()` and its
 * VineJS pair (`_standards/domain.md` §3). Port of the lowcodejs `shared/src/value-objects/cnpj.ts`,
 * widened to the alphanumeric form.
 */
export class Cnpj {
  /** The screen mask: `00.000.000/0000-00`, letters allowed in the first 12. */
  static readonly MASK =
    /^[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}$/

  /** What is stored: 12 characters `0-9A-Z` and the two check digits. */
  static readonly STORED = /^[0-9A-Z]{12}\d{2}$/

  /** The ceiling of what is typed, before the normalization: the mask (18) fits, a pasted text does not. */
  static readonly INPUT_MAX_LENGTH = 18

  private static readonly WEIGHTS: Readonly<
    Record<number, ReadonlyArray<number>>
  > = {
    12: [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    13: [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  }

  private constructor(readonly value: string) {}

  static create(raw: string): Either<CnpjError, Cnpj> {
    const stored = Cnpj.normalize(raw.trim())
    if (!Cnpj.isValid(stored)) return left({ code: 'CNPJ_INVALID' })
    return right(new Cnpj(stored))
  }

  /** Whether the text is in the stored form, whatever the check digit says. */
  static readonly isStored = (raw: string): boolean => Cnpj.STORED.test(raw)

  /**
   * What was typed, in the stored form: uppercase, and the masked CNPJ without the mask; anything
   * else returns as it came (uppercased), and `isValid` refuses it.
   */
  static readonly normalize = (raw: string): string => {
    const upper = raw.toUpperCase()
    if (!Cnpj.MASK.test(upper)) return upper
    return upper.replace(/[./-]/g, '')
  }

  /** The stored form with the check digits right: weight table and `11 - remainder`, below 2 is 0. */
  static readonly isValid = (raw: string): boolean => {
    if (!Cnpj.isStored(raw)) return false
    return CheckDigits.matches({
      value: raw,
      length: 14,
      digitFor: (value: string, upTo: number) => Cnpj.digitFor(value, upTo),
    })
  }

  /** The stored value in the screen mask; what is not a stored CNPJ goes out as it came. */
  static readonly display = (raw: string): string => {
    if (!Cnpj.isStored(raw)) return raw
    return new Cnpj(raw).format()
  }

  private static digitFor(value: string, upTo: number): number {
    const weights = Cnpj.WEIGHTS[upTo] ?? []
    let sum = 0
    for (let i = 0; i < upTo; i += 1) {
      sum += ((value.codePointAt(i) ?? 48) - 48) * (weights[i] ?? 0)
    }
    const rest = sum % 11
    if (rest < 2) return 0
    return 11 - rest
  }

  format(): string {
    const v = this.value
    return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8, 12)}-${v.slice(12)}`
  }

  equals(other: Cnpj): boolean {
    return this.value === other.value
  }
}
