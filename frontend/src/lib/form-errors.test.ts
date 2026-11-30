import { fromPartial } from '@total-typescript/shoehorn'
import type { UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { HTTPError, HTTPErrorCode } from '#/integrations/tanstack-query/http'
import { m } from '#/paraglide/messages'

import {
  applyHTTPErrorToForm,
  applyMutationError,
  httpErrorMessage,
  isRetrySafe,
  notifyError,
} from './form-errors'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

type FormValues = { name: string; position: string }

const FIELDS = ['name', 'position'] as const

/** Only `setError` is used; the rest of the form does not enter this calculation. */
function formStub() {
  const setError = vi.fn()

  return {
    setError,
    form: fromPartial<UseFormReturn<FormValues>>({ setError }),
  }
}

/** The 5xx text: the server's message is for the log, not for the screen. */
const SERVER_MESSAGE = 'O servidor não conseguiu concluir. Tente de novo.'

function httpError(errors?: Record<string, string>, status = 422) {
  return new HTTPError({
    message: 'Dados inválidos',
    status,
    code: HTTPErrorCode.VALIDATION_ERROR,
    errors,
  })
}

describe('applyHTTPErrorToForm', () => {
  it('marks the field the backend flagged', () => {
    const { form, setError } = formStub()

    const handled = applyHTTPErrorToForm({
      form,
      error: httpError({ name: 'O campo name deve ter no máximo 255 itens' }),
      fields: FIELDS,
    })

    expect(handled).toBe(true)
    expect(setError).toHaveBeenCalledWith('name', {
      message: 'O campo name deve ter no máximo 255 itens',
    })
  })

  it('carries `root` to the form, not to a field', () => {
    const { form, setError } = formStub()

    applyHTTPErrorToForm({
      form,
      error: httpError({ root: 'Credenciais inválidas' }),
      fields: FIELDS,
    })

    expect(setError).toHaveBeenCalledWith('root', {
      message: 'Credenciais inválidas',
    })
  })

  it('does not swallow an unknown key: it becomes a form message', () => {
    const { form, setError } = formStub()

    const handled = applyHTTPErrorToForm({
      form,
      error: httpError({ campoQueNinguemConhece: 'Valor inesperado' }),
      fields: FIELDS,
    })

    expect(handled).toBe(true)
    expect(setError).toHaveBeenCalledWith('root', {
      message: 'Valor inesperado',
    })
  })

  it('marks the known field and sends the unknown one to the footer', () => {
    const { form, setError } = formStub()

    const handled = applyHTTPErrorToForm({
      form,
      error: httpError({
        name: 'O campo name é obrigatório',
        campoNovo: 'Valor inesperado',
      }),
      fields: FIELDS,
    })

    expect(handled).toBe(true)
    expect(setError).toHaveBeenCalledWith('name', {
      message: 'O campo name é obrigatório',
    })
    expect(setError).toHaveBeenCalledWith('root', {
      message: 'Valor inesperado',
    })
  })

  it('returns false when nothing is assignable - then the screen decides', () => {
    const { form, setError } = formStub()

    const handled = applyHTTPErrorToForm({
      form,
      error: httpError(undefined, 500),
      fields: FIELDS,
    })

    expect(handled).toBe(false)
    expect(setError).not.toHaveBeenCalled()
  })
})

describe('applyMutationError', () => {
  beforeEach(() => {
    vi.mocked(toast.error).mockClear()
  })

  it('when it is a field error, stops there: neither notice nor footer message', () => {
    const { form, setError } = formStub()

    applyMutationError({
      form,
      error: httpError({ name: 'O campo name é obrigatório' }),
      fields: FIELDS,
      retry: { id: 'x', onClick: vi.fn() },
    })

    expect(setError).toHaveBeenCalledWith('name', {
      message: 'O campo name é obrigatório',
    })
    expect(setError).not.toHaveBeenCalledWith('root', expect.anything())
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('when editing, can always resend: 5xx with `retry` becomes a notice with the action', () => {
    const { form, setError } = formStub()
    const onClick = vi.fn()

    applyMutationError({
      form,
      error: httpError(undefined, 500),
      fields: FIELDS,
      retry: { id: 'testimonial-update-error', onClick },
    })

    expect(setError).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith(SERVER_MESSAGE, {
      id: 'testimonial-update-error',
      action: { label: 'Tentar de novo', onClick },
    })
  })

  it('when creating directly inserts, does not pass `retry`: the 5xx falls to the footer', () => {
    const { form, setError } = formStub()

    // `POST /administrator/testimonials` inserts without checking for duplicates, so a
    // 500 may have come after the write and the resend would create a second
    // testimonial. The caller simply does not pass `retry`.
    applyMutationError({
      form,
      error: httpError(undefined, 500),
      fields: FIELDS,
    })

    expect(toast.error).not.toHaveBeenCalled()
    expect(setError).toHaveBeenCalledWith('root', { message: SERVER_MESSAGE })
  })

  it("does not apply `retry` to an error that is not the server's", () => {
    const { form, setError } = formStub()

    applyMutationError({
      form,
      error: httpError(undefined, 403),
      fields: FIELDS,
      retry: { id: 'x', onClick: vi.fn() },
    })

    expect(toast.error).not.toHaveBeenCalled()
    expect(setError).toHaveBeenCalledWith('root', {
      message: 'Dados inválidos',
    })
  })

  it("when the network fails, is also the server's: offers the resend", () => {
    const { form } = formStub()
    const onClick = vi.fn()

    const error = new HTTPError({
      message: 'Não foi possível conectar ao servidor. Tente novamente.',
      status: 0,
      code: HTTPErrorCode.NETWORK_ERROR,
    })

    applyMutationError({
      form,
      error,
      fields: FIELDS,
      retry: { id: 'testimonial-update-error', onClick },
    })

    expect(toast.error).toHaveBeenCalledWith(
      'Não foi possível conectar ao servidor. Tente novamente.',
      expect.objectContaining({ id: 'testimonial-update-error' }),
    )
  })
})

/** 409 PROFILE_INCOMPLETE (DECISIONS.md #799): the keys of `errors` are the missing profile fields. */
function profileIncomplete() {
  return new HTTPError({
    message: 'Complete o seu perfil para usar este recurso',
    status: 409,
    code: HTTPErrorCode.PROFILE_INCOMPLETE,
    errors: { campoSemRotulo: 'Preencha este dado no seu perfil' },
  })
}

describe('PROFILE_INCOMPLETE', () => {
  it('the form footer lists the missing fields and no field is marked', () => {
    const { form, setError } = formStub()

    expect(
      applyHTTPErrorToForm({
        form,
        error: profileIncomplete(),
        fields: FIELDS,
      }),
    ).toBe(true)

    expect(setError).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith('root', {
      message: m.kit_profile_incomplete_error({ fields: 'campoSemRotulo' }),
    })
  })

  it('the message names the fields, whatever the language of the backend text', () => {
    expect(httpErrorMessage(profileIncomplete())).toBe(
      m.kit_profile_incomplete_error({ fields: 'campoSemRotulo' }),
    )
  })

  it('is not retry-safe: resending the same request is refused again', () => {
    expect(isRetrySafe(profileIncomplete())).toBe(false)
  })
})

describe('httpErrorMessage', () => {
  it('passes the 4xx text, which the backend writes for the screen', () => {
    expect(httpErrorMessage(httpError(undefined, 409))).toBe('Dados inválidos')
  })

  it('swaps the 5xx text for the generic one', () => {
    expect(httpErrorMessage(httpError(undefined, 500))).toBe(SERVER_MESSAGE)
  })

  it('writes the 403 and the 429 itself, the 429 with the wait the API announced', () => {
    const forbidden = new HTTPError({
      message: 'Acesso negado',
      status: 403,
      code: HTTPErrorCode.ACCESS_DENIED,
    })
    const limited = (retryAfter?: number) =>
      new HTTPError({
        message: 'x',
        status: 429,
        code: 'TOO_MANY_REQUESTS',
        retryAfter,
      })

    expect(httpErrorMessage(forbidden)).toBe(m.kit_error_forbidden())
    expect(httpErrorMessage(limited(3599))).toBe(
      m.kit_error_rate_limited_in({ minutes: 60 }),
    )
    expect(httpErrorMessage(limited(10))).toBe(
      m.kit_error_rate_limited_in({ minutes: 1 }),
    )
    expect(httpErrorMessage(limited())).toBe(m.kit_error_rate_limited())
  })

  it('tells the deadline and the cancellation apart from the server failure', () => {
    const local = (code: string) =>
      new HTTPError({ message: 'x', status: 0, code })

    expect(httpErrorMessage(local(HTTPErrorCode.REQUEST_TIMEOUT))).toBe(
      m.kit_error_timeout(),
    )
    expect(httpErrorMessage(local(HTTPErrorCode.REQUEST_ABORTED))).toBe(
      m.kit_error_aborted(),
    )
  })

  it('when the error did not come from the API, keeps its own text', () => {
    expect(httpErrorMessage(new Error('arquivo.zip não é aceito'))).toBe(
      'arquivo.zip não é aceito',
    )
  })
})

describe('isRetrySafe', () => {
  it('allows 409, 5xx and network to be resent', () => {
    expect(isRetrySafe(httpError(undefined, 409))).toBe(true)
    expect(isRetrySafe(httpError(undefined, 503))).toBe(true)
    expect(isRetrySafe(httpError(undefined, 0))).toBe(true)
  })

  it('does not allow 422, 403 and errors outside the API', () => {
    expect(isRetrySafe(httpError(undefined, 422))).toBe(false)
    expect(isRetrySafe(httpError(undefined, 403))).toBe(false)
    expect(isRetrySafe(new Error('x'))).toBe(false)
  })
})

describe('notifyError', () => {
  beforeEach(() => {
    vi.mocked(toast.error).mockClear()
  })

  it('offers "Tentar de novo" only when the error is retry-safe', () => {
    const retry = vi.fn()

    notifyError(httpError(undefined, 409), { id: 'a', retry })
    expect(toast.error).toHaveBeenLastCalledWith('Dados inválidos', {
      id: 'a',
      action: { label: 'Tentar de novo', onClick: retry },
    })

    notifyError(httpError(undefined, 422), { id: 'b', retry })
    expect(toast.error).toHaveBeenLastCalledWith('Dados inválidos', {
      id: 'b',
      action: undefined,
    })
  })
})
