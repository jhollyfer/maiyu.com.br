// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { StorageGallery } from './storage-gallery'
import type { StoredImage } from './storage-gallery'

const upload =
  vi.fn<
    (
      file: File,
      onProgress: (percent: number) => void,
      signal: AbortSignal,
    ) => Promise<StoredImage>
  >()
const discard = vi.fn<(storageId: string) => Promise<unknown>>()

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const existing: ReadonlyArray<StoredImage> = [
  { id: 'a', url: null },
  { id: 'b', url: null },
]

function renderGallery(
  onValueChange: (ids: Array<string>) => void,
  value: ReadonlyArray<string> = ['a', 'b'],
): ReturnType<typeof render> {
  return render(
    <StorageGallery
      value={value}
      onValueChange={onValueChange}
      existing={existing}
      label="Imagens"
      upload={upload}
      discard={discard}
    />,
  )
}

function chooseFile(container: HTMLElement): void {
  const input = container.querySelector('input[type="file"]')
  if (!(input instanceof HTMLInputElement)) throw new Error('input missing')
  fireEvent.change(input, {
    target: { files: [new File(['x'], 'photo.png', { type: 'image/png' })] },
  })
}

describe('StorageGallery', () => {
  it('when images exist, it renders one remove button per image, named by the kit default', () => {
    renderGallery(vi.fn())

    expect(
      screen.getAllByRole('button', { name: m.kit_storage_gallery_remove() }),
    ).toHaveLength(2)
    // The trigger is named by the field label; its visible text is the kit default.
    expect(screen.getByRole('button', { name: 'Imagens' }).textContent).toBe(
      m.kit_storage_gallery_trigger(),
    )
  })

  it('when a saved image is removed, it leaves the list without deleting the file', () => {
    const onValueChange = vi.fn()
    renderGallery(onValueChange)

    const [first] = screen.getAllByRole('button', {
      name: m.kit_storage_gallery_remove(),
    })
    if (!first) throw new Error('remove button missing')
    fireEvent.click(first)

    expect(onValueChange).toHaveBeenCalledWith(['b'])
    expect(discard).not.toHaveBeenCalled()
  })

  it('when a file is chosen and uploaded, its id is appended through the upload prop', async () => {
    upload.mockResolvedValue({ id: 'c', url: null })
    const onValueChange = vi.fn()
    const { container } = renderGallery(onValueChange)

    chooseFile(container)

    await vi.waitFor(() =>
      expect(onValueChange).toHaveBeenCalledWith(['a', 'b', 'c']),
    )
    expect(upload).toHaveBeenCalledOnce()
  })

  it('when an image uploaded in this session is removed, it calls discard with its id', async () => {
    upload.mockResolvedValue({ id: 'c', url: null })
    discard.mockResolvedValue(undefined)
    const onValueChange = vi.fn()
    const { container, rerender } = renderGallery(onValueChange)

    chooseFile(container)
    await vi.waitFor(() => expect(onValueChange).toHaveBeenCalled())

    rerender(
      <StorageGallery
        value={['a', 'b', 'c']}
        onValueChange={onValueChange}
        existing={existing}
        label="Imagens"
        upload={upload}
        discard={discard}
      />,
    )
    const buttons = screen.getAllByRole('button', {
      name: m.kit_storage_gallery_remove(),
    })
    const last = buttons.at(2)
    if (!last) throw new Error('remove button missing')
    fireEvent.click(last)

    expect(discard).toHaveBeenCalledWith('c')
    expect(onValueChange).toHaveBeenLastCalledWith(['a', 'b'])
  })

  it('when two uploads finish together, both ids are kept', async () => {
    upload
      .mockResolvedValueOnce({ id: 'c', url: null })
      .mockResolvedValueOnce({ id: 'd', url: null })
    const onValueChange = vi.fn()
    const { container } = renderGallery(onValueChange)
    const input = container.querySelector('input[type="file"]')
    if (!(input instanceof HTMLInputElement)) throw new Error('input missing')

    fireEvent.change(input, {
      target: {
        files: [
          new File(['x'], 'one.png', { type: 'image/png' }),
          new File(['y'], 'two.png', { type: 'image/png' }),
        ],
      },
    })

    await vi.waitFor(() =>
      expect(onValueChange).toHaveBeenLastCalledWith(['a', 'b', 'c', 'd']),
    )
  })
})
