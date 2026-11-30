import { readFile } from 'node:fs/promises'

import app from '@adonisjs/core/services/app'
import router from '@adonisjs/core/services/router'
import { test } from '@japa/runner'

import openapi from '#config/openapi'

/**
 * The committed OpenAPI document.
 *
 * The generator **derives** the document from the controllers' AST, which is exactly
 * why it can silently lose an operation: renaming a validator export without
 * touching the controller does not break the build, `loadValidator` swallows the
 * import failure and the operation leaves the document without a single error.
 *
 * The guard against that is `node ace openapi:generate --check`. This file is the
 * second half of the guard: it checks that the repository's `openapi.json` describes
 * the real router, comparing with `router.toJSON()` instead of a hand-written
 * list - a new route falls into the comparison by construction.
 */

type Documento = {
  paths: Record<
    string,
    Record<
      string,
      {
        operationId: string
        parameters?: unknown[]
        responses: Record<string, unknown>
      }
    >
  >
}

let document: Documento | undefined

async function readDocument(): Promise<Documento> {
  if (document) return document

  const read: unknown = JSON.parse(
    await readFile(app.makePath('openapi.json'), 'utf-8'),
  )
  if (!isDocument(read)) throw new Error('openapi.json has no `paths` object')

  document = read
  return read
}

/** The committed file is outside input: `paths` is checked before the tests read it. */
function isDocument(value: unknown): value is Documento {
  if (typeof value !== 'object' || value === null) return false
  if (!('paths' in value)) return false

  return typeof value.paths === 'object' && value.paths !== null
}

/**
 * `/administrator/notices/:id` -> `/administrator/notices/{id}`, which is the form
 * OpenAPI uses. The conversion is the same as `document.ts`; repeating it here is
 * what allows comparing the two sources without importing the generator.
 */
function toOpenApiPath(pattern: string): string {
  return pattern.replace(/:(\w+)/g, '{$1}')
}

/**
 * Routes a spec registers on the global router for itself live under this reserved prefix
 * (`/__test/...`); they are not part of the API, so the comparison skips them. Only the spec
 * registers them: no controller or `start/routes.ts` may use the prefix.
 */
const TEST_ROUTE_PREFIX = '/__test/'

/** Every registered operation: path and verb, without the `HEAD`s the framework generates. */
function registeredOperations(): Array<{ path: string; method: string }> {
  const operations: Array<{ path: string; method: string }> = []

  for (const route of Object.values(router.toJSON()).flat()) {
    const path = toOpenApiPath(route.pattern)

    if (route.pattern.startsWith(TEST_ROUTE_PREFIX)) continue
    if (openapi.ignore.includes(path) || openapi.ignore.includes(route.pattern))
      continue

    for (const method of route.methods) {
      if (method === 'HEAD') continue

      operations.push({ path, method: method.toLowerCase() })
    }
  }

  return operations
}

test.group('documentation > the document describes the router', () => {
  test('every registered route is in the document', async ({ assert }) => {
    const { paths } = await readDocument()
    const missing = registeredOperations().filter(
      ({ path, method }) => !paths[path]?.[method],
    )

    // The message lists what is missing instead of just failing: whoever breaks this
    // by renaming a validator needs to know which operation vanished, and `--check`
    // alone only says the file diverged.
    assert.deepEqual(
      missing,
      [],
      `operações registered e absent do openapi.json: ${missing
        .map(({ method, path }) => `${method.toUpperCase()} ${path}`)
        .join(', ')}. Run \`node ace openapi:generate\`.`,
    )
  })

  test('the document does not describe a route that does not exist', async ({
    assert,
  }) => {
    const { paths } = await readDocument()
    const registered = new Set(
      registeredOperations().map(({ path, method }) => `${method} ${path}`),
    )

    const extra: string[] = []

    for (const [path, operations] of Object.entries(paths)) {
      for (const method of Object.keys(operations)) {
        if (!registered.has(`${method} ${path}`))
          extra.push(`${method} ${path}`)
      }
    }

    assert.deepEqual(
      extra,
      [],
      `the document promises what the router does not serve: ${extra.join(', ')}`,
    )
  })

  test('no operation is left without a described response', async ({
    assert,
  }) => {
    const { paths } = await readDocument()
    const silent: string[] = []

    for (const [path, operations] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        // Only success responses count: the failure ones the generator builds
        // on its own from the route protection, so their being there proves nothing
        // about the contract of whoever called and succeeded.
        const success = Object.keys(operation.responses).filter(
          (status) => Number(status) < 400,
        )

        if (success.length === 0) silent.push(`${method.toUpperCase()} ${path}`)
      }
    }

    assert.deepEqual(
      silent,
      [],
      `operations with no success response described: ${silent.join(', ')}`,
    )
  })

  test('the routes behind `can()` declare the 403 the permission answers', async ({
    assert,
  }) => {
    // The generator derives the 403 only from `role()`; until it reads `can()` (the batch that
    // moves every kit route to it), each of these controllers declares it in `docs.errors`
    // (DECISIONS.md #1165).
    const guarded = [
      '/administration/permission-groups',
      '/administration/permissions',
      '/administration/users/{id}/groups',
    ]
    const { paths } = await readDocument()
    const operations = Object.entries(paths)
      .filter(([path]) => guarded.some((prefix) => path.startsWith(prefix)))
      .flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, operation]) => ({
          name: `${method.toUpperCase()} ${path}`,
          responses: Object.keys(operation.responses),
        })),
      )
    const silent = operations
      .filter((operation) => !operation.responses.includes('403'))
      .map((operation) => operation.name)

    assert.lengthOf(operations, 11)
    assert.deepEqual(silent, [], `no 403 declared: ${silent.join(', ')}`)
  })

  test('each operation identifier is unique', async ({ assert }) => {
    const { paths } = await readDocument()
    const seen = new Map<string, string>()
    const repeated: string[] = []

    for (const [path, operations] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        const previous = seen.get(operation.operationId)

        // `operationId` is what becomes a function name in a generated client. Two
        // equal ones do not break the document, they break the client - silently,
        // overwriting one of the two.
        if (previous)
          repeated.push(
            `${operation.operationId}: ${previous} e ${method} ${path}`,
          )

        seen.set(operation.operationId, `${method} ${path}`)
      }
    }

    assert.deepEqual(
      repeated,
      [],
      `operationId repetido: ${repeated.join(', ')}`,
    )
  })

  test('each operation points to the Accept-Language parameter', async ({
    assert,
  }) => {
    const { paths } = await readDocument()
    const reference = '#/components/parameters/AcceptLanguage'
    const without: string[] = []

    // The message language is a contract of every route (`_standards/i18n.md`): an
    // operation without the header in the document hides it from whoever reads the reference.
    for (const [path, operations] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        const points = (operation.parameters ?? []).some(
          (parameter) =>
            typeof parameter === 'object' &&
            parameter !== null &&
            '$ref' in parameter &&
            parameter.$ref === reference,
        )

        if (!points) without.push(`${method.toUpperCase()} ${path}`)
      }
    }

    assert.deepEqual(
      without,
      [],
      `operations without Accept-Language: ${without.join(', ')}`,
    )
  })
})
