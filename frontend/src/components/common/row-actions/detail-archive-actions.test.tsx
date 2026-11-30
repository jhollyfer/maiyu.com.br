// @vitest-environment jsdom

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '#/lib/render-with-router'
import { m } from '#/paraglide/messages'

import {
  DetailArchiveActions,
  DetailArchiveArchive,
  DetailArchiveDelete,
  DetailArchiveEdit,
  DetailArchiveUnarchive,
} from './detail-archive-actions'

type HeaderProps = {
  readonly archived: boolean
  readonly canDelete?: boolean
  readonly onArchive?: () => Promise<unknown>
}

function Header({
  archived,
  canDelete = true,
  onArchive = () => Promise.resolve(),
}: HeaderProps) {
  return (
    <div data-testid="header">
      <DetailArchiveActions archived={archived}>
        <DetailArchiveEdit to="/health-check" />
        <DetailArchiveArchive
          onAction={onArchive}
          isPending={false}
          title="Arquivar a notícia Março?"
        />
        <DetailArchiveUnarchive
          onAction={() => Promise.resolve()}
          isPending={false}
        />
        {canDelete && (
          <DetailArchiveDelete
            onAction={() => Promise.resolve()}
            isPending={false}
          />
        )}
      </DetailArchiveActions>
    </div>
  )
}

/** The header inside a real router: `DetailArchiveEdit` is a `Link`. */
async function mount(props: HeaderProps): Promise<HTMLElement> {
  renderWithRouter([{ path: '/', component: () => <Header {...props} /> }], '/')
  return screen.findByTestId('header')
}

function buttonNames(): Array<string> {
  return screen.getAllByRole('button').map((button) => button.textContent ?? '')
}

describe('DetailArchiveActions', () => {
  it('on a live record, offers edit and archive only', async () => {
    await mount({ archived: false })

    expect(
      screen.getByRole('link', { name: m.kit_editable_card_edit_short() }),
    ).toBeTruthy()
    expect(buttonNames()).toEqual([m.kit_archive()])
  })

  it('on an archived record, offers restore and delete, and no edit', async () => {
    await mount({ archived: true })

    expect(screen.queryByRole('link')).toBeNull()
    expect(buttonNames()).toEqual([m.kit_restore(), m.kit_delete()])
  })

  it('leaves delete out for whoever may not delete for good', async () => {
    await mount({ archived: true, canDelete: false })

    expect(buttonNames()).toEqual([m.kit_restore()])
  })

  it('closes the alert when the action resolves', async () => {
    const onArchive = vi.fn(() => Promise.resolve())
    await mount({ archived: false, onArchive })

    await userEvent.click(screen.getByRole('button', { name: m.kit_archive() }))
    const alert = await screen.findByRole('alertdialog', {
      name: 'Arquivar a notícia Março?',
    })
    await userEvent.click(
      screen.getAllByRole('button', { name: m.kit_archive() }).at(-1) ?? alert,
    )

    expect(onArchive).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('keeps the alert open when the action is refused', async () => {
    const onArchive = vi.fn(() => Promise.reject(new Error('409')))
    await mount({ archived: false, onArchive })

    await userEvent.click(screen.getByRole('button', { name: m.kit_archive() }))
    const alert = await screen.findByRole('alertdialog')
    await userEvent.click(
      screen.getAllByRole('button', { name: m.kit_archive() }).at(-1) ?? alert,
    )

    await waitFor(() => expect(onArchive).toHaveBeenCalledOnce())
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  it('throws a named error for a part outside the root', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() =>
      render(
        <DetailArchiveUnarchive
          onAction={() => Promise.resolve()}
          isPending={false}
        />,
      ),
    ).toThrow(
      '`DetailArchiveUnarchive` must be used inside `DetailArchiveActions`',
    )
  })

  it('has no axe violation', async () => {
    const header = await mount({ archived: true })

    expect((await axe.run(header)).violations).toEqual([])
  })
})
