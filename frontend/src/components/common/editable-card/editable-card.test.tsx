// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Input } from '#/components/ui/input'
import { TooltipProvider } from '#/components/ui/tooltip'
import { m } from '#/paraglide/messages'

import { EditableCard, EditableCardGroup } from './editable-card'

function Block({
  id,
  title,
  onSave,
}: {
  readonly id: string
  readonly title: string
  readonly onSave: () => void
}): React.JSX.Element {
  return (
    <EditableCard
      id={id}
      title={title}
      view={<p>{title}: leitura</p>}
      edit={({ actions, done }) => (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            onSave()
            done()
          }}
        >
          <Input aria-label={`${title}: campo`} />
          {actions}
        </form>
      )}
    />
  )
}

function Screen({
  onSave = vi.fn(),
}: {
  readonly onSave?: () => void
}): React.JSX.Element {
  return (
    <TooltipProvider>
      <EditableCardGroup>
        <Block id="store" title="Loja" onSave={onSave} />
        <Block id="pix" title="Pix" onSave={onSave} />
      </EditableCardGroup>
    </TooltipProvider>
  )
}

describe('EditableCard', () => {
  it('editing one card focuses its first field and locks the "Editar" of the others', async () => {
    render(<Screen />)

    fireEvent.click(
      screen.getByRole('button', {
        name: m.kit_editable_card_edit({ title: 'Loja' }),
      }),
    )

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText('Loja: campo'))
    })
    const other = screen.getByRole('button', {
      name: m.kit_editable_card_edit({ title: 'Pix' }),
    })
    expect(other.getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByText('Pix: leitura')).toBeTruthy()
  })

  it('saving goes back to the read mode with the focus on "Editar"', async () => {
    const onSave = vi.fn()
    render(<Screen onSave={onSave} />)
    fireEvent.click(
      screen.getByRole('button', {
        name: m.kit_editable_card_edit({ title: 'Loja' }),
      }),
    )

    fireEvent.click(
      screen.getByRole('button', { name: m.kit_editable_card_save() }),
    )

    expect(onSave).toHaveBeenCalledOnce()
    const edit = await screen.findByRole('button', {
      name: m.kit_editable_card_edit({ title: 'Loja' }),
    })
    await waitFor(() => {
      expect(document.activeElement).toBe(edit)
    })
    expect(screen.getByText('Loja: leitura')).toBeTruthy()
  })

  it('cancel leaves the edit mode without saving', () => {
    const onSave = vi.fn()
    render(<Screen onSave={onSave} />)
    fireEvent.click(
      screen.getByRole('button', {
        name: m.kit_editable_card_edit({ title: 'Pix' }),
      }),
    )

    fireEvent.click(
      screen.getByRole('button', { name: m.kit_editable_card_cancel() }),
    )

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText('Pix: leitura')).toBeTruthy()
  })
})
