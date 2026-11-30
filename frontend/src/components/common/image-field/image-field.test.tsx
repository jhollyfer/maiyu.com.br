// @vitest-environment jsdom

import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as React from 'react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ImageField } from '#/components/common/image-field/image-field'
import {
  ImageFieldActions,
  ImageFieldContent,
  ImageFieldDescription,
  ImageFieldRemove,
  ImageFieldUpload,
} from '#/components/common/image-field/image-field-actions'
import { useImageFieldContext } from '#/components/common/image-field/image-field-context'
import { ImageFieldPreview } from '#/components/common/image-field/image-field-preview'
import { ImageFieldProgress } from '#/components/common/image-field/image-field-progress'
import { m } from '#/paraglide/messages'

// O I/O entra por prop: o teste passa o envio e a limpeza do órfão no lugar da mutation.
const upload = vi.fn()
const discard = vi.fn(async () => undefined)

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

// jsdom has no object URLs: each chosen file gets the next `blob:local-N`.
const createObjectURL = vi.fn<(file: Blob) => string>()
const revokeObjectURL = vi.fn<(url: string) => void>()

beforeEach(() => {
  let made = 0
  createObjectURL.mockImplementation(() => {
    made += 1

    return `blob:local-${made}`
  })
  Object.assign(URL, { createObjectURL, revokeObjectURL })
})

afterEach(() => {
  vi.clearAllMocks()
})

/**
 * What the field shows, as text: Base UI's `AvatarImage` only mounts its `<img>` after the file
 * loads, which never happens in jsdom, so the preview is read from the context the parts read.
 */
function Shown() {
  const { shown } = useImageFieldContext('Shown')

  return <output data-testid="shown">{shown ?? 'none'}</output>
}

function shown(): string {
  return screen.getByTestId('shown').textContent
}

/** An upload that stays in flight: the test reports progress and settles it by hand. */
function pendingUpload() {
  let settle: {
    resolve: (storage: { id: string; url: string }) => void
    reject: (error: Error) => void
  } | null = null
  let progress: (percent: number) => void = () => undefined

  upload.mockImplementation(
    (
      _file: File,
      _signal: AbortSignal,
      onProgress: (percent: number) => void,
    ) =>
      new Promise((resolve, reject) => {
        progress = onProgress
        settle = { resolve, reject }
      }),
  )

  return {
    report: (percent: number) => {
      act(() => {
        progress(percent)
      })
    },
    resolve: async (storage: { id: string; url: string }) => {
      await act(async () => {
        settle?.resolve(storage)
        await Promise.resolve()
      })
    },
    reject: async (error: Error) => {
      await act(async () => {
        settle?.reject(error)
        await Promise.resolve()
      })
    },
  }
}

function saved(previewUrl: string | null | undefined): string | null {
  if (previewUrl) return 'saved'

  return null
}

function Harness({
  onValueChange,
  previewUrl,
}: Readonly<{
  onValueChange: (id: string | null) => void
  previewUrl?: string | null
}>) {
  const [value, setValue] = React.useState<string | null>(saved(previewUrl))
  return (
    <ImageField
      value={value}
      previewUrl={previewUrl}
      upload={upload}
      discard={discard}
      onValueChange={(id) => {
        setValue(id)
        onValueChange(id)
      }}
    >
      <ImageFieldPreview alt="Avatar">JR</ImageFieldPreview>
      <ImageFieldContent>
        <ImageFieldActions>
          <ImageFieldUpload>Enviar avatar</ImageFieldUpload>
          <ImageFieldRemove />
        </ImageFieldActions>
        <ImageFieldProgress />
        <ImageFieldDescription />
      </ImageFieldContent>
      <Shown />
    </ImageField>
  )
}

function fileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('o seletor nativo não foi renderizado')

  return input
}

const PHOTO = new File(['x'], 'foto.png', { type: 'image/png' })

describe('ImageField', () => {
  it('when there is no image, shows the initials, the description and no Remover', () => {
    render(<Harness onValueChange={() => undefined} />)

    expect(screen.getByText('JR')).toBeTruthy()
    expect(screen.getByText(m.kit_image_formats())).toBeTruthy()
    expect(screen.queryByRole('button', { name: m.kit_remove() })).toBeNull()
  })

  it('when a file is chosen, uploads it and hands the attachment id to the parent', async () => {
    upload.mockResolvedValue({ id: 'storage-1', url: 'https://x/foto.png' })
    const onValueChange = vi.fn()
    const { container } = render(<Harness onValueChange={onValueChange} />)

    await userEvent.upload(fileInput(container), PHOTO)

    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith('storage-1'))
    expect(
      await screen.findByRole('button', { name: m.kit_remove() }),
    ).toBeTruthy()
  })

  it('when the type is not accepted, refuses before any request', async () => {
    const onValueChange = vi.fn()
    const { container } = render(<Harness onValueChange={onValueChange} />)
    const pdf = new File(['x'], 'ficha.pdf', { type: 'application/pdf' })

    await userEvent.upload(fileInput(container), pdf, { applyAccept: false })

    expect(toast.error).toHaveBeenCalledWith(
      m.kit_file_type_not_accepted({ name: 'ficha.pdf' }),
      { id: 'storage-create-error' },
    )
    expect(upload).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('when Remover is clicked, clears the value and deletes only the file the field uploaded', async () => {
    upload.mockResolvedValue({ id: 'storage-1', url: 'https://x/foto.png' })
    const onValueChange = vi.fn()
    const { container } = render(<Harness onValueChange={onValueChange} />)

    await userEvent.upload(fileInput(container), PHOTO)
    await userEvent.click(
      await screen.findByRole('button', { name: m.kit_remove() }),
    )

    expect(onValueChange).toHaveBeenLastCalledWith(null)
    await waitFor(() => expect(discard).toHaveBeenCalledTimes(1))
    expect(discard).toHaveBeenCalledWith('storage-1')
  })

  it('when the attachment is already saved, drops it from the screen without deleting it on the server', async () => {
    render(
      <Harness
        onValueChange={() => undefined}
        previewUrl="https://x/salvo.png"
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: m.kit_remove() }))

    expect(discard).not.toHaveBeenCalled()
  })

  it('shows the chosen image at once, from the local file, before the upload answers', async () => {
    const flight = pendingUpload()
    const { container } = render(<Harness onValueChange={() => undefined} />)

    await userEvent.upload(fileInput(container), PHOTO)

    expect(createObjectURL).toHaveBeenCalledWith(PHOTO)
    expect(shown()).toBe('blob:local-1')

    await flight.resolve({ id: 'storage-1', url: 'https://x/foto.png' })

    // The local file stays on screen: swapping to the signed URL would download the image again.
    expect(shown()).toBe('blob:local-1')
    expect(revokeObjectURL).not.toHaveBeenCalled()
  })

  it('shows the progress the upload reports, and takes the bar away when it ends', async () => {
    const flight = pendingUpload()
    const { container } = render(<Harness onValueChange={() => undefined} />)

    await userEvent.upload(fileInput(container), PHOTO)
    // Nothing reported yet: the spinner on the button says it is uploading, and no bar at 0%.
    expect(screen.queryByRole('progressbar')).toBeNull()

    flight.report(40)

    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '40',
    )
    expect(screen.getByText('40%')).toBeTruthy()

    await flight.resolve({ id: 'storage-1', url: 'https://x/foto.png' })

    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('replacing the image revokes the local file it replaces', async () => {
    upload.mockResolvedValue({ id: 'storage-1', url: 'https://x/foto.png' })
    const { container } = render(<Harness onValueChange={() => undefined} />)
    const other = new File(['y'], 'outra.png', { type: 'image/png' })

    await userEvent.upload(fileInput(container), PHOTO)
    await waitFor(() => expect(shown()).toBe('blob:local-1'))
    await userEvent.upload(fileInput(container), other)

    await waitFor(() => expect(shown()).toBe('blob:local-2'))
    expect(revokeObjectURL).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:local-1')
  })

  it('leaving the screen revokes the local file', async () => {
    upload.mockResolvedValue({ id: 'storage-1', url: 'https://x/foto.png' })
    const { container, unmount } = render(
      <Harness onValueChange={() => undefined} />,
    )
    await userEvent.upload(fileInput(container), PHOTO)
    await waitFor(() => expect(shown()).toBe('blob:local-1'))

    unmount()

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:local-1')
  })

  it('Remover revokes the local file and shows nothing', async () => {
    upload.mockResolvedValue({ id: 'storage-1', url: 'https://x/foto.png' })
    const { container } = render(<Harness onValueChange={() => undefined} />)
    await userEvent.upload(fileInput(container), PHOTO)

    await userEvent.click(
      await screen.findByRole('button', { name: m.kit_remove() }),
    )

    expect(shown()).toBe('none')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:local-1')
  })

  it('when the upload fails, goes back to the saved image and revokes the local one', async () => {
    const flight = pendingUpload()
    const onValueChange = vi.fn()
    const { container } = render(
      <Harness
        onValueChange={onValueChange}
        previewUrl="https://x/salvo.png"
      />,
    )

    await userEvent.upload(fileInput(container), PHOTO)
    expect(shown()).toBe('blob:local-1')
    flight.report(70)
    await flight.reject(new Error('recusado'))

    expect(shown()).toBe('https://x/salvo.png')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:local-1')
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('a file that is not an image gets no local preview', async () => {
    upload.mockResolvedValue({ id: 'storage-1', url: 'https://x/audio.mp3' })
    const audio = new File(['x'], 'episodio.mp3', { type: 'audio/mpeg' })
    const onValueChange = vi.fn()
    const { container } = render(
      <ImageField
        value={null}
        accept={['audio/mpeg']}
        upload={upload}
        onValueChange={onValueChange}
      >
        <ImageFieldUpload>Enviar áudio</ImageFieldUpload>
      </ImageField>,
    )

    await userEvent.upload(fileInput(container), audio)

    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith('storage-1'))
    expect(createObjectURL).not.toHaveBeenCalled()
  })

  it('when a part is outside ImageField, says which one is without a provider', () => {
    expect(() => render(<ImageFieldRemove />)).toThrow('ImageFieldRemove')
  })
})
