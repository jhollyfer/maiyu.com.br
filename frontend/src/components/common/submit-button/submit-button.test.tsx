// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { SubmitButton } from '#/components/common/submit-button/submit-button'
import {
  UploadingProvider,
  useRegisterUpload,
} from '#/components/common/uploading-context/uploading-context'
import { m } from '#/paraglide/messages'

function Uploading(): null {
  useRegisterUpload(true)
  return null
}

describe('SubmitButton', () => {
  it('on pointer down, the field being edited gets its blur before the submit', () => {
    const onBlur = vi.fn()
    const onPointerDown = vi.fn()
    render(
      <form>
        <input aria-label="Nome" onBlur={onBlur} />
        <SubmitButton onPointerDown={onPointerDown}>Salvar</SubmitButton>
      </form>,
    )
    screen.getByLabelText('Nome').focus()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Salvar' }))

    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(onPointerDown).toHaveBeenCalledTimes(1)
  })

  it('when idle, it is an enabled submit button', () => {
    render(<SubmitButton>Salvar</SubmitButton>)

    const button = screen.getByRole('button', { name: 'Salvar' })
    expect(button.getAttribute('type')).toBe('submit')
    expect(button.hasAttribute('disabled')).toBe(false)
  })

  it('when the mutation is pending, it is disabled', () => {
    render(<SubmitButton isPending>Salvar</SubmitButton>)

    expect(
      screen.getByRole('button', { name: /Salvar/ }).hasAttribute('disabled'),
    ).toBe(true)
  })

  it('when the mutation is pending, the spinner is named in the locale, not "Loading"', () => {
    render(<SubmitButton isPending>Salvar</SubmitButton>)

    expect(screen.getByRole('status', { name: m.kit_loading() })).toBeTruthy()
    expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull()
  })

  it('when it is disabled by the caller, it stays disabled', () => {
    render(<SubmitButton disabled>Salvar</SubmitButton>)

    expect(
      screen.getByRole('button', { name: 'Salvar' }).hasAttribute('disabled'),
    ).toBe(true)
  })

  it('when a file is uploading, it is disabled until the upload ends', () => {
    const { rerender } = render(
      <UploadingProvider>
        <Uploading />
        <SubmitButton>Salvar</SubmitButton>
      </UploadingProvider>,
    )
    expect(
      screen.getByRole('button', { name: 'Salvar' }).hasAttribute('disabled'),
    ).toBe(true)

    rerender(
      <UploadingProvider>
        <SubmitButton>Salvar</SubmitButton>
      </UploadingProvider>,
    )
    expect(
      screen.getByRole('button', { name: 'Salvar' }).hasAttribute('disabled'),
    ).toBe(false)
  })
})
