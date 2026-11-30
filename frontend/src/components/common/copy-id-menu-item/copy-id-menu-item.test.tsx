// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { m } from '#/paraglide/messages'

import { CopyIdMenuItem } from './copy-id-menu-item'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

function renderOpenMenu(id: string): void {
  render(
    <DropdownMenu open>
      <DropdownMenuTrigger>Ações</DropdownMenuTrigger>
      <DropdownMenuContent>
        <CopyIdMenuItem id={id} />
      </DropdownMenuContent>
    </DropdownMenu>,
  )
}

describe('CopyIdMenuItem', () => {
  it('when the item is chosen, the id goes to the clipboard and a toast confirms it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    renderOpenMenu('abc-123')

    fireEvent.click(
      await screen.findByRole('menuitem', { name: m.kit_copy_id() }),
    )

    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledOnce()
    })
    expect(writeText).toHaveBeenCalledWith('abc-123')
    expect(toast.success).toHaveBeenCalledWith(m.kit_copy_id_done(), {
      id: 'copy-id',
    })
  })

  it('when the clipboard refuses, a toast says so instead of a rejected promise', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    renderOpenMenu('abc-123')

    fireEvent.click(
      await screen.findByRole('menuitem', { name: m.kit_copy_id() }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        m.kit_copy_id_failed(),
        expect.objectContaining({ id: 'copy-id' }),
      )
    })
    expect(toast.success).not.toHaveBeenCalled()
  })
})
