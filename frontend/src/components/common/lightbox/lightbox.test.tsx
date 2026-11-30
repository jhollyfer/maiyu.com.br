// @vitest-environment jsdom

import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'

import {
  Lightbox,
  LightboxContent,
  LightboxTrigger,
} from '#/components/common/lightbox/lightbox'
import type { LightboxImage } from '#/components/common/lightbox/lightbox-context'
import { m } from '#/paraglide/messages'

afterEach(cleanup)

const PHOTOS: ReadonlyArray<LightboxImage> = [
  { src: '/a.jpg', alt: 'Abertura do encontro', width: 1600, height: 1200 },
  { src: '/b.jpg', alt: 'Mesa de debate', width: 1600, height: 1200 },
  { src: '/c.jpg', alt: 'Encerramento', width: 1600, height: 1200 },
]

const TITLE = 'Encontro anual'

function Album({
  images = PHOTOS,
}: Readonly<{ images?: ReadonlyArray<LightboxImage> }>): React.JSX.Element {
  return (
    <Lightbox images={images}>
      <ul>
        {images.map((image, index) => (
          <li key={image.src}>
            <LightboxTrigger index={index}>{image.alt}</LightboxTrigger>
          </li>
        ))}
      </ul>
      <LightboxContent title={TITLE} />
    </Lightbox>
  )
}

function position(current: number, total: number = PHOTOS.length): string {
  return m.kit_lightbox_position({ title: TITLE, current, total })
}

async function open(index: number): Promise<{
  user: ReturnType<typeof userEvent.setup>
  trigger: HTMLElement
  dialog: HTMLElement
}> {
  const user = userEvent.setup()
  const photo = PHOTOS[index]
  if (!photo) throw new Error('no such photo')
  const trigger = screen.getByRole('button', { name: photo.alt })

  await user.click(trigger)
  const dialog = await screen.findByRole('dialog')
  // The primitive moves the focus into the popup a tick after it mounts, and the keys of the album
  // are read on the popup: a key pressed before that goes to the page behind and is lost. Under load
  // the tick is long enough to lose it, so the helper waits for the real condition.
  await waitFor(() =>
    expect(dialog.contains(document.activeElement)).toBe(true),
  )

  return { user, trigger, dialog }
}

describe('Lightbox', () => {
  it('opens on the photo that was pressed, named by the album and the position', async () => {
    render(<Album />)

    const { dialog } = await open(1)

    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: position(2) })).toBe(dialog)
    expect(
      within(dialog).getByRole('img', { name: 'Mesa de debate' }),
    ).toBeTruthy()
  })

  it('the arrows of the keyboard pass the photos, and the ends meet', async () => {
    render(<Album />)
    const { user, dialog } = await open(0)

    await user.keyboard('{ArrowRight}')
    expect(
      within(dialog).getByRole('img', { name: 'Mesa de debate' }),
    ).toBeTruthy()

    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(
      within(dialog).getByRole('img', { name: 'Encerramento' }),
    ).toBeTruthy()
    expect(screen.getByRole('dialog', { name: position(3) })).toBe(dialog)

    await user.keyboard('{ArrowRight}')
    expect(
      within(dialog).getByRole('img', { name: 'Abertura do encontro' }),
    ).toBeTruthy()
  })

  it('Home and End go to the first and to the last photo', async () => {
    render(<Album />)
    const { user, dialog } = await open(1)

    await user.keyboard('{End}')
    expect(
      within(dialog).getByRole('img', { name: 'Encerramento' }),
    ).toBeTruthy()

    await user.keyboard('{Home}')
    expect(
      within(dialog).getByRole('img', { name: 'Abertura do encontro' }),
    ).toBeTruthy()
  })

  it('the two buttons do the same for whoever uses the pointer', async () => {
    render(<Album />)
    const { user, dialog } = await open(0)

    await user.click(
      within(dialog).getByRole('button', { name: m.kit_lightbox_next() }),
    )
    expect(
      within(dialog).getByRole('img', { name: 'Mesa de debate' }),
    ).toBeTruthy()

    await user.click(
      within(dialog).getByRole('button', { name: m.kit_lightbox_previous() }),
    )
    expect(
      within(dialog).getByRole('img', { name: 'Abertura do encontro' }),
    ).toBeTruthy()
  })

  it('the change of photo is announced once, in a polite live region', async () => {
    render(<Album />)
    const { user, dialog } = await open(0)

    await user.keyboard('{ArrowRight}')

    const live = within(dialog).getByRole('status')
    expect(live.textContent).toBe(position(2))
  })

  it('while it is open the page behind is out of reach: hidden from the reader and never focused', async () => {
    render(<Album />)
    const { user, trigger } = await open(0)
    const behind = trigger.closest('[aria-hidden="true"]')

    // The dialog is modal: Base UI takes the rest of the page out of the accessibility tree. The
    // wrap of the focus at the ends is the browser's work with the primitive's guards, which the
    // jsdom does not reproduce; what is checked here is that no Tab lands behind the dialog.
    expect(behind).not.toBeNull()

    await user.tab()
    expect(behind?.contains(document.activeElement)).toBe(false)
    await user.tab()
    expect(behind?.contains(document.activeElement)).toBe(false)
    await user.tab({ shift: true })
    expect(behind?.contains(document.activeElement)).toBe(false)
  })

  it('the close button closes and gives the focus back to the photo that opened it', async () => {
    render(<Album />)
    const { user, trigger, dialog } = await open(1)

    await user.click(
      within(dialog).getByRole('button', { name: m.kit_ui_close() }),
    )

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('Esc closes and gives the focus back to the photo that opened it', async () => {
    render(<Album />)
    const { user, trigger } = await open(2)

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('with one photo there is nothing to pass: no arrows and no count', async () => {
    const [only] = PHOTOS
    if (!only) throw new Error('no photo')
    render(<Album images={[only]} />)
    const { user, dialog } = await open(0)

    expect(
      within(dialog).queryByRole('button', { name: m.kit_lightbox_next() }),
    ).toBeNull()
    expect(dialog.querySelector('[data-slot="lightbox-count"]')).toBeNull()

    await user.keyboard('{ArrowRight}')
    expect(
      within(dialog).getByRole('img', { name: 'Abertura do encontro' }),
    ).toBeTruthy()
  })

  it('does not animate for whoever asked for less motion', async () => {
    render(<Album />)
    const { dialog } = await open(0)

    // What the browser computes is checked in the browser (the PR's proof); here, that the classes
    // of the two states are on the popup.
    expect(dialog.className).toContain('motion-reduce:data-open:animate-none')
    expect(dialog.className).toContain('motion-reduce:data-closed:animate-none')
  })

  it('has no axe violation, closed or open', async () => {
    render(<Album />)
    const rules = { 'color-contrast': { enabled: false } }

    const closed = await axe.run(document.body, { rules })
    expect(closed.violations.map((violation) => violation.id)).toEqual([])

    await open(1)

    const opened = await axe.run(document.body, { rules })
    expect(opened.violations.map((violation) => violation.id)).toEqual([])
  })
})
