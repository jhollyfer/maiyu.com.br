import { left, right } from '../either.js'
import type { Either } from '../either.js'

export type MoneyError =
  | { readonly code: 'MONEY_INVALID' }
  | { readonly code: 'MONEY_NEGATIVE' }
  | { readonly code: 'MONEY_BPS_INVALID' }

/**
 * Money in whole cents, never a float (`_standards/backend.md`, "Dinheiro é inteiro em centavos"):
 * `0.1 + 0.2` is not `0.3`, and a price summed in reais loses a cent. Immutable and valid at birth;
 * an operation that would leave the safe integer range or go below zero answers `left` instead of
 * rounding in silence. The text for the screen is the frontend's (`formatCurrency` in `lib/i18n.ts`,
 * with `cents / 100`); the wire carries the integer (`Rule.cents()`).
 */
export class Money {
  /** 100% in basis points: a percentage is a whole number from 0 to 10000 (1200 is 12%). */
  static readonly MAX_BPS = 10_000

  private constructor(readonly cents: number) {}

  static ofCents(cents: number): Either<MoneyError, Money> {
    if (!Number.isSafeInteger(cents) || cents < 0)
      return left({ code: 'MONEY_INVALID' })
    return right(new Money(cents))
  }

  static zero(): Money {
    return new Money(0)
  }

  /** The basis points of a percentage (1200 = 12%): a whole number from 0 to `MAX_BPS`. */
  static checkBps(bps: number): Either<MoneyError, number> {
    if (!Number.isInteger(bps) || bps < 0 || bps > Money.MAX_BPS)
      return left({ code: 'MONEY_BPS_INVALID' })
    return right(bps)
  }

  add(other: Money): Either<MoneyError, Money> {
    return Money.ofCents(this.cents + other.cents)
  }

  subtract(other: Money): Either<MoneyError, Money> {
    if (other.cents > this.cents) return left({ code: 'MONEY_NEGATIVE' })
    return right(new Money(this.cents - other.cents))
  }

  /** This amount `quantity` times: a whole number of at least zero, and the product stays safe. */
  times(quantity: number): Either<MoneyError, Money> {
    if (!Number.isSafeInteger(quantity) || quantity < 0)
      return left({ code: 'MONEY_INVALID' })
    return Money.ofCents(this.cents * quantity)
  }

  /**
   * `bps` basis points of this amount, rounded half up to the cent: 1005 at 1250 is 125.625,
   * which is 126. The product is computed in `BigInt`, so no amount up to the safe limit loses a
   * cent, and the result never exceeds the amount. Port of the delivery's `Money.percentOf`.
   */
  percentOf(bps: number): Either<MoneyError, Money> {
    const checked = Money.checkBps(bps)
    if (checked.isLeft()) return left(checked.value)

    const product = BigInt(this.cents) * BigInt(checked.value)
    return right(new Money(Number((product + 5000n) / 10_000n)))
  }

  equals(other: Money): boolean {
    return this.cents === other.cents
  }
}
