// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { rememberListSearch } from '#/lib/list-search'

import { useHistoryBack } from './use-history-back'

const router = vi.hoisted(() => ({
  history: { canGoBack: vi.fn(), back: vi.fn() },
  navigate: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  useRouter: (): typeof router => router,
}))

describe('useHistoryBack', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    window.sessionStorage.clear()
  })

  it('undoes the history, keeping the search of the listing', () => {
    router.history.canGoBack.mockReturnValue(true)
    const { result } = renderHook(() => useHistoryBack('/administrator/posts'))

    result.current()

    expect(router.history.back).toHaveBeenCalledOnce()
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('on a direct entry, falls on the listing with the search it was left with', () => {
    router.history.canGoBack.mockReturnValue(false)
    rememberListSearch('/administrator/posts', '?page=2')
    const { result } = renderHook(() => useHistoryBack('/administrator/posts'))

    result.current()

    expect(router.history.back).not.toHaveBeenCalled()
    expect(router.navigate).toHaveBeenCalledWith({
      href: '/administrator/posts?page=2',
    })
  })

  it('on a direct entry with nothing kept, falls on the bare listing', () => {
    router.history.canGoBack.mockReturnValue(false)
    const { result } = renderHook(() => useHistoryBack('/administrator/posts'))

    result.current()

    expect(router.navigate).toHaveBeenCalledWith({
      href: '/administrator/posts',
    })
  })
})
