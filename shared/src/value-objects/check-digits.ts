/**
 * The common skeleton of CPF and CNPJ: the stored form at its exact length, a repeated run refused
 * (it closes the math and is no document) and the last two characters checked. `digitFor(value, n)`
 * is the expected digit over the first `n` characters; the weights and the remainder belong to each
 * document. Port of the lowcodejs `shared/src/value-objects/check-digits.ts`.
 */
export class CheckDigits {
  static matches(input: {
    readonly value: string
    readonly length: number
    readonly digitFor: (value: string, upTo: number) => number
  }): boolean {
    const { value, length } = input
    if (value.length !== length) return false
    if (/^(.)\1+$/.test(value)) return false

    return (
      input.digitFor(value, length - 2) === Number(value[length - 2]) &&
      input.digitFor(value, length - 1) === Number(value[length - 1])
    )
  }

  /** The document without the mask: the digits alone. */
  static only(value: string): string {
    return value.replace(/\D/g, '')
  }
}
