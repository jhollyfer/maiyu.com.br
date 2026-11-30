// @vitest-environment jsdom
import { render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ConfirmDialog } from '#/components/common/confirm-dialog/confirm-dialog'
import {
  ConfirmDialogCancel,
  ConfirmDialogConfirm,
  ConfirmDialogFooter,
} from '#/components/common/confirm-dialog/confirm-dialog-footer'
import {
  ConfirmDialogDescription,
  ConfirmDialogHeader,
  ConfirmDialogTitle,
} from '#/components/common/confirm-dialog/confirm-dialog-header'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { createConfirmHandle } from '#/lib/dialog-handle'

import { useMenuDialog } from './use-menu-dialog'

function setup(): {
  readonly open: ReturnType<typeof vi.fn>
  readonly result: { readonly current: ReturnType<typeof useMenuDialog> }
} {
  const open = vi.fn()
  const { result } = renderHook(() => useMenuDialog(() => ({ open })))
  return { open, result }
}

function MenuButton(): React.JSX.Element {
  return (
    <button type="button" aria-haspopup="menu" aria-expanded="true">
      Conta
    </button>
  )
}

describe('useMenuDialog', () => {
  it('opens through the handle with no trigger', () => {
    const { open, result } = setup()
    result.current.open()
    expect(open).toHaveBeenCalledWith(null)
  })

  it('returns focus to the menu button that was open when the item was clicked', () => {
    render(<MenuButton />)
    const { result } = setup()
    result.current.open()
    expect(result.current.finalFocus()).toBe(
      screen.getByRole('button', { name: 'Conta' }),
    )
  })

  it('falls back to the Base UI default when no menu was open', () => {
    const { result } = setup()
    result.current.open()
    expect(result.current.finalFocus()).toBe(true)
  })

  it('falls back to the Base UI default when the menu button is gone', () => {
    const { unmount } = render(<MenuButton />)
    const { result } = setup()
    result.current.open()
    unmount()
    expect(result.current.finalFocus()).toBe(true)
  })

  it('keeps the same handle across renders', () => {
    const create = vi.fn(() => ({ open: vi.fn() }))
    const { result, rerender } = renderHook(() => useMenuDialog(create))
    const first = result.current.handle
    rerender()
    expect(result.current.handle).toBe(first)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('with the real menu and ConfirmDialog, Cancelar returns focus to the menu button', async () => {
    const user = userEvent.setup()
    function AccountMenu(): React.JSX.Element {
      const signOut = useMenuDialog(createConfirmHandle)
      return (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger>Conta</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={signOut.open}>Sair</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ConfirmDialog
            handle={signOut.handle}
            finalFocus={signOut.finalFocus}
            destructive={false}
            isPending={false}
            onConfirm={() => undefined}
          >
            <ConfirmDialogHeader>
              <ConfirmDialogTitle>Sair da conta?</ConfirmDialogTitle>
              <ConfirmDialogDescription>
                Voce volta ao login.
              </ConfirmDialogDescription>
            </ConfirmDialogHeader>
            <ConfirmDialogFooter>
              <ConfirmDialogCancel />
              <ConfirmDialogConfirm>Sair</ConfirmDialogConfirm>
            </ConfirmDialogFooter>
          </ConfirmDialog>
        </>
      )
    }
    render(<AccountMenu />)

    await user.click(screen.getByRole('button', { name: 'Conta' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sair' }))
    await screen.findByRole('alertdialog', { name: 'Sair da conta?' })
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Conta' }),
      ),
    )
  })
})
