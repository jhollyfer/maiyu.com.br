import type { OpenAPIResponse, SchemaObject } from '#core/openapi/types'

/**
 * The failure responses.
 *
 * The API has a single error body - `HTTPExceptionPayload`, in
 * `app/exceptions/http.exception.ts` - and that is what comes out of here. What varies between
 * one failure and another is the `code`, and the `code` is exactly what the client uses to
 * decide what to do. So each status becomes a schema with the `code`
 * restricted by `enum` to the values that operation really returns: the failure
 * list is exhaustive instead of decorative.
 *
 * When the operation declares no code for a status, the `code` comes out as a
 * free string. An empty enum would be a lie, and an invented enum would be worse.
 */

/** Named because `forbiddenDescription` composes it without going through the index. */
const FORBIDDEN_DESCRIPTION = 'Acesso negado'

const DESCRIPTIONS: Record<number, string> = {
  400: 'Requisição inválida',
  401: 'Não autenticado',
  403: FORBIDDEN_DESCRIPTION,
  404: 'Recurso não encontrado',
  409: 'Conflito com o estado atual',
  422: 'Payload recusado pela validação',
  429: 'Tentativas em excesso',
  500: 'Erro interno do servidor',
}

/**
 * The per-field `errors` only exists on a validation failure and on a uniqueness
 * conflict. Declaring it required where it does not come would make the client treat
 * its absence as an error.
 */
const REQUIRES_FIELD_ERRORS = 422

/**
 * Name of the component that describes a failure.
 *
 * The error body is always the same; what changes is the `code` `enum`. Naming by the
 * status plus the codes makes operations that fail the same way share a single
 * component - the document shrinks, and whoever generates a typed client gets a type
 * named per failure instead of an anonymous object repeated in every endpoint.
 */
export function errorComponentName(status: number, codes: string[]): string {
  const suffix = [...codes]
    .sort()
    .map((code) =>
      code
        .split('_')
        .filter(Boolean)
        .map(function (part) {
          return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
        })
        .join(''),
    )
    .join('')

  return `Error${status}${suffix}`
}

export function errorSchema(status: number, codes: string[]): SchemaObject {
  const code: SchemaObject = {
    type: 'string',
    description: 'Identificador de máquina da falha.',
  }

  if (codes.length > 0) {
    code.enum = [...codes].sort()
  }

  const required = ['message', 'status', 'code']

  if (status === REQUIRES_FIELD_ERRORS) required.push('errors')

  return {
    type: 'object',
    properties: {
      message: {
        type: 'string',
        description:
          'Mensagem no idioma do `Accept-Language`, exibível ao usuário.',
      },
      status: { type: 'integer', enum: [status] },
      code,
      errors: {
        type: 'object',
        additionalProperties: { type: 'string' },
        description:
          'Mensagem por campo, quando a falha é atribuível a campos do payload.',
      },
    },
    required,
  }
}

export function errorResponse(
  status: number,
  reference: string,
  description?: string,
): OpenAPIResponse {
  return {
    description: description ?? DESCRIPTIONS[status] ?? 'Falha',
    content: { 'application/json': { schema: { $ref: reference } } },
  }
}

// ---------------------------------------------------------------------------
// Automatic failures
// ---------------------------------------------------------------------------

/**
 * Codes that come from no use case: they are produced by the middleware or by the
 * global handler, and so hold for every route that goes through them. No
 * controller needs to declare them.
 */
export const AUTOMATIC_CODES = {
  /** `HttpExceptionHandler` translates the guard's `E_UNAUTHORIZED_ACCESS`. */
  unauthenticated: 'AUTHENTICATION_REQUIRED',
  /** `can()`, `owner()` and the role middlewares refuse the account. */
  forbidden: 'ACCESS_DENIED',
  /** `HttpExceptionHandler` translates VineJS's `E_VALIDATION_ERROR`. */
  validation: 'VALIDATION_ERROR',
  /** `HttpExceptionHandler` translates the limiter's `E_TOO_MANY_REQUESTS`. */
  rateLimited: 'TOO_MANY_REQUESTS',
} as const

/** Who the middleware chain lets through, as `readProtection` reads it (`scripts/openapi/emit.ts`). */
export type Guard = {
  /** Any one of these roles (`role()`, `staff()`, `platform()`, `customer()`). */
  readonly roles: ReadonlyArray<string>
  /** Every one of these permissions (`can()`, on the group and on the route). */
  readonly permissions: ReadonlyArray<string>
  /** Only the platform owner (`owner()`). */
  readonly owner: boolean
}

/** The chain refuses a signed-in account: the 403 `ACCESS_DENIED` is part of the contract. */
export function isGuarded(guard: Guard): boolean {
  return guard.owner || guard.roles.length > 0 || guard.permissions.length > 0
}

export function forbiddenDescription(guard: Guard): string {
  const requirements: string[] = []

  if (guard.owner) requirements.push('Exige a conta dona da plataforma')
  if (guard.permissions.length > 0)
    requirements.push(`Exige a permissão: ${guard.permissions.join(' e ')}`)
  if (guard.roles.length > 0)
    requirements.push(`Exige um destes papéis: ${guard.roles.join(', ')}`)

  if (requirements.length === 0) return FORBIDDEN_DESCRIPTION

  return `${FORBIDDEN_DESCRIPTION}. ${requirements.join('. ')}.`
}
