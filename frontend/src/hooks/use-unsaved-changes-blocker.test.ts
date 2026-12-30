// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LeaveProvider } from '#/components/common/form-shell/leave-provider'
import { m } from '#/paraglide/messages'

import { useUnsavedChangesBlocker } from './use-unsaved-changes-blocker'

type BlockerOptions = {
  shouldBlockFn: () => boolean | Promise<boolean>
  enableBeforeUnload: boolean
}

const useBlocker = vi.fn<(options: BlockerOptions) => void>()

vi.mock('@tanstack/react-router', () => ({
  useBlocker: (options: BlockerOptions) => useBlocker(options),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

function lastOptions(): BlockerOptions {
  const options = useBlocker.mock.lastCall?.[0]
  if (!options) throw new Error('useBlocker não foi chamado')

  return options
}

describe('useUnsavedChangesBlocker', () => {
  it('when the form is clean, neither blocks nor asks', () => {
    renderHook(() => useUnsavedChangesBlocker(false), {
      wrapper: LeaveProvider,
    })
    expect(lastOptions().shouldBlockFn()).toBe(false)
    expect(lastOptions().enableBeforeUnload).toBe(false)
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it.each([
    [m.kit_form_shell_leave_guard_keep_editing(), true],
    [m.kit_form_shell_leave_guard_leave_without_saving(), false],
  ] as const)(
    'waits for the choice %s and blocks duplicate attempts',
    async (name, block) => {
      renderHook(() => useUnsavedChangesBlocker(true), {
        wrapper: LeaveProvider,
      })
      expect(lastOptions().enableBeforeUnload).toBe(true)
      let decision: boolean | Promise<boolean> = false
      act(() => {
        decision = lastOptions().shouldBlockFn()
      })
      await expect(lastOptions().shouldBlockFn()).resolves.toBe(true)
      fireEvent.click(await screen.findByRole('button', { name }))
      await expect(decision).resolves.toBe(block)
    },
  )
})
