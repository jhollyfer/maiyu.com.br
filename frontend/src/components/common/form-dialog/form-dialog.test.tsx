// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { useMenuDialog } from '#/hooks/use-menu-dialog'
import { createDialogHandle } from '#/lib/dialog-handle'

import { FormDialog } from './form-dialog'
import { useFormDialog } from './form-dialog-context'
import { FormDialogFooter } from './form-dialog-footer'

function NameForm({
  save,
  mounted,
}: {
  readonly save: (name: string) => Promise<void>
  readonly mounted?: () => void
}): React.JSX.Element {
  const { close } = useFormDialog('NameForm')
  const [name, setName] = React.useState('')
  const [pending, setPending] = React.useState(false)
  React.useEffect(() => mounted?.(), [mounted])

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        setPending(true)
        const submit = async () => {
          await save(name)
          setPending(false)
          close()
        }
        void submit()
      }}
    >
      <label htmlFor="folder-name">Nome</label>
      <Input
        id="folder-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <FormDialogFooter isPending={pending}>Criar</FormDialogFooter>
    </form>
  )
}

describe('FormDialog', () => {
  it('is the trigger, mounts the form only while open and closes after saving', async () => {
    const user = userEvent.setup()
    const save = vi.fn(() => Promise.resolve())
    const mounted = vi.fn()
    render(
      <FormDialog
        render={<Button>Nova pasta</Button>}
        title="Nova pasta"
        description="A pasta agrupa os arquivos."
      >
        <NameForm save={save} mounted={mounted} />
      </FormDialog>,
    )
    expect(mounted).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Nova pasta' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nova pasta' })
    expect(mounted).toHaveBeenCalledTimes(1)
    expect((await axe.run(dialog)).violations).toEqual([])

    await user.type(
      screen.getByRole('textbox', { name: 'Nome' }),
      'Notas{Enter}',
    )
    expect(save).toHaveBeenCalledWith('Notas')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Nova pasta' }),
    )
  })

  it('discards the typed value on Cancelar: reopened, the form starts over', async () => {
    const user = userEvent.setup()
    render(
      <FormDialog
        render={<Button>Nova pasta</Button>}
        title="Nova pasta"
        description="d"
      >
        <NameForm save={() => Promise.resolve()} />
      </FormDialog>,
    )
    await user.click(screen.getByRole('button', { name: 'Nova pasta' }))
    await user.type(await screen.findByRole('textbox', { name: 'Nome' }), 'x')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.click(screen.getByRole('button', { name: 'Nova pasta' }))
    expect(await screen.findByRole('textbox', { name: 'Nome' })).toHaveProperty(
      'value',
      '',
    )
  })

  it('opens from a menu item through the handle, with no trigger, and returns focus to the menu button', async () => {
    const user = userEvent.setup()
    function Screen(): React.JSX.Element {
      const dialog = useMenuDialog(createDialogHandle)
      return (
        <>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded="true"
            onClick={dialog.open}
          >
            Acoes
          </button>
          <FormDialog
            handle={dialog.handle}
            finalFocus={dialog.finalFocus}
            title="Renomear"
            description="d"
          >
            <NameForm save={() => Promise.resolve()} />
          </FormDialog>
        </>
      )
    }
    render(<Screen />)
    expect(screen.getAllByRole('button')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Acoes' }))
    await screen.findByRole('dialog', { name: 'Renomear' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Acoes' }),
    )
  })

  it('tells which part was used outside the dialog', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<NameForm save={() => Promise.resolve()} />)).toThrow(
      '`NameForm` must be used inside `FormDialog`',
    )
  })

  it('has no nameless trigger: without `handle`, `render` is required by the type', () => {
    // Compile-time only: tsc fails this file if the union lets an empty trigger through.
    function _types(
      handle: ReturnType<typeof createDialogHandle>,
    ): React.JSX.Element {
      return (
        <>
          {/* @ts-expect-error no `handle` and no `render`: an empty, nameless trigger */}
          <FormDialog title="t" description="d">
            x
          </FormDialog>
          <FormDialog handle={handle} title="t" description="d">
            x
          </FormDialog>
          <FormDialog render={<Button>Abrir</Button>} title="t" description="d">
            x
          </FormDialog>
        </>
      )
    }
    expect(_types).toBeTypeOf('function')
  })
})
