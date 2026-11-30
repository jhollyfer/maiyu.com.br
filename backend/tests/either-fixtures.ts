import type { Either } from '@maiyu/shared'

/**
 * The right side of the result; a `left` in the arrangement or the assertion fails the test.
 *
 * It lives apart from the storage fixtures because every use case returns an `Either`: a spec
 * that only reads the result does not have to load the bucket and repository doubles to do it.
 */
export function rightOf<L, R>(result: Either<L, R>): R {
  if (result.isLeft())
    throw new Error(
      `esperava right, veio left: ${JSON.stringify(result.value)}`,
    )

  return result.value
}

/**
 * The left side of the result, the pair of `rightOf`: a `right` fails the test. The refusal spec
 * reads the `HTTPException` (status, code) without an `if (result.isRight())` before each assert.
 */
export function leftOf<L, R>(result: Either<L, R>): L {
  if (result.isRight())
    throw new Error(
      `esperava left, veio right: ${JSON.stringify(result.value)}`,
    )

  return result.value
}
