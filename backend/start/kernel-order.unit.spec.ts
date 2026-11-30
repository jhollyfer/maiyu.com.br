import { readFileSync } from 'node:fs'

import { test } from '@japa/runner'

/**
 * The order of the HTTP chain (`_standards/backend.md` §4.10, "Ordem da cadeia"), read from the
 * text of `start/kernel.ts`, the one place that declares it. The order is checked as a
 * subsequence: a step another batch adds or removes in between does not fail here, a step that
 * changes places does. The framework runs `server.use` first and then `router.use`, each in the
 * order of its array (_doc-lib/adonisjs.md#guides/basics/middleware,
 * https://docs.adonisjs.com/guides/basics/middleware, "Middleware stacks").
 */
const KERNEL = readFileSync(new URL('./kernel.ts', import.meta.url), 'utf8')

/** Security headers before CORS, and the cache refusal after it (§5.7 item 8, DECISIONS.md #339). */
const SERVER_ORDER = [
  '#middleware/force-json-response.middleware',
  '#middleware/container-bindings.middleware',
  '@adonisjs/shield/shield_middleware',
  '@adonisjs/cors/cors_middleware',
  '#middleware/private-cache.middleware',
] as const

/**
 * The language before every refusal, the origin before the body and before every I/O, the route
 * parameter guard before anything binds it (DECISIONS.md #967), the deny-by-default guard before
 * the body (DECISIONS.md #1112), and the session after the body.
 */
const ROUTER_ORDER = [
  '#middleware/detect-user-locale.middleware',
  '#middleware/origin.middleware',
  '#middleware/route-params.middleware',
  '#middleware/session-required.middleware',
  '@adonisjs/core/bodyparser_middleware',
  '@adonisjs/auth/initialize_auth_middleware',
  '#middleware/silent-auth.middleware',
  '#middleware/initialize-bouncer.middleware',
] as const

/**
 * What may run before the origin check: none of these reads the database, Redis or the body. A
 * step that does (the tenant resolved by a query, as lowcodejs does) costs a forged write one
 * round trip before it is refused, so it goes after the origin (mapa 04 §4.1).
 */
const BEFORE_ORIGIN = new Set<string>([
  '#middleware/tenant-request.middleware',
  ...SERVER_ORDER,
  '#middleware/detect-user-locale.middleware',
])

class Kernel {
  /** The specifiers of the `import()` calls inside `<stack>.use([...])`, in the order written. */
  static stackOf(stack: 'server' | 'router'): ReadonlyArray<string> {
    const block = new RegExp(`${stack}\\.use\\(\\[([\\s\\S]*?)\\]\\)`).exec(
      KERNEL,
    )
    if (!block) throw new Error(`start/kernel.ts has no ${stack}.use([...])`)

    return [...(block[1] ?? '').matchAll(/import\('([^']+)'\)/g)].map(
      (match) => match[1] ?? '',
    )
  }

  /** Whether `expected` appears in `actual` in the same relative order, gaps allowed. */
  static isSubsequence(
    expected: ReadonlyArray<string>,
    actual: ReadonlyArray<string>,
  ): boolean {
    let cursor = 0
    for (const step of actual) if (step === expected[cursor]) cursor += 1

    return cursor === expected.length
  }
}

test.group('start > kernel order (unit)', () => {
  test('the server stack keeps the security headers, CORS and the cache refusal in order', ({
    assert,
  }) => {
    const server = Kernel.stackOf('server')

    assert.isTrue(
      Kernel.isSubsequence(SERVER_ORDER, server),
      `server.use is out of order: ${server.join(' → ')}`,
    )
  })

  test('the router stack keeps locale, origin, route params, the door guard, body and session in order', ({
    assert,
  }) => {
    const router = Kernel.stackOf('router')

    assert.isTrue(
      Kernel.isSubsequence(ROUTER_ORDER, router),
      `router.use is out of order: ${router.join(' → ')}`,
    )
  })

  test('nothing that can do I/O runs before the origin check', ({ assert }) => {
    const router = Kernel.stackOf('router')
    const origin = router.indexOf('#middleware/origin.middleware')
    const before = [...Kernel.stackOf('server'), ...router.slice(0, origin)]

    assert.isAbove(origin, -1)
    assert.deepEqual(
      before.filter((step) => !BEFORE_ORIGIN.has(step)),
      [],
    )
  })

  test('the subsequence reading fails a swapped pair and accepts a step in between', ({
    assert,
  }) => {
    assert.isFalse(Kernel.isSubsequence(['a', 'b'], ['b', 'a']))
    assert.isTrue(Kernel.isSubsequence(['a', 'b'], ['a', 'x', 'b']))
  })
})
