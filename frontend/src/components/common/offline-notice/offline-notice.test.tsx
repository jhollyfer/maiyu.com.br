// @vitest-environment jsdom

import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { OfflineNotice } from '#/components/common/offline-notice/offline-notice'
import { m } from '#/paraglide/messages'

function setOnLine(value: boolean): void {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(value)
}

describe('OfflineNotice', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('when online, the status region exists and is empty', () => {
    setOnLine(true)
    render(<OfflineNotice />)

    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('when the browser starts offline, the notice is in the region', () => {
    setOnLine(false)
    render(<OfflineNotice />)

    expect(screen.getByRole('status').textContent).toContain(
      m.kit_offline_notice(),
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('when the connection drops and comes back, the notice appears and goes away', () => {
    setOnLine(true)
    render(<OfflineNotice />)
    const region = screen.getByRole('status')

    act(() => {
      setOnLine(false)
      window.dispatchEvent(new Event('offline'))
    })
    expect(region.textContent).toContain(m.kit_offline_notice())

    act(() => {
      setOnLine(true)
      window.dispatchEvent(new Event('online'))
    })
    expect(region.textContent).toBe('')
  })
})
