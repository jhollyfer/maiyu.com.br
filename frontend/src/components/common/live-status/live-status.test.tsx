// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LiveStatus } from '#/components/common/live-status/live-status'

describe('LiveStatus', () => {
  it('is a polite, atomic status region', () => {
    render(<LiveStatus message="Novo pedido" />)
    const region = screen.getByRole('status')

    expect(region.getAttribute('aria-live')).toBe('polite')
    expect(region.getAttribute('aria-atomic')).toBe('true')
    expect(region.textContent).toBe('Novo pedido')
  })

  it('is screen-reader only by default and drawn when visible', () => {
    const { rerender } = render(<LiveStatus message="Novo pedido" />)

    expect(screen.getByRole('status').className).toContain('sr-only')

    rerender(<LiveStatus message="Novo pedido" visible />)

    expect(screen.getByRole('status').className).not.toContain('sr-only')
  })

  it('keeps the same node when the message changes, so the change is announced', () => {
    const { rerender } = render(<LiveStatus message="Pedido 1" />)
    const region = screen.getByRole('status')

    rerender(<LiveStatus message="Pedido 2" />)

    expect(screen.getByRole('status')).toBe(region)
    expect(region.textContent).toBe('Pedido 2')
  })

  it('without a message it stays mounted and empty', () => {
    render(<LiveStatus />)

    expect(screen.getByRole('status').textContent).toBe('')
  })
})
