import { TrashIcon } from '@phosphor-icons/react'
import * as React from 'react'

import { MultiFileUpload } from '#/components/common/multi-file-upload/multi-file-upload'
import {
  MultiFileUploadContent,
  MultiFileUploadHeader,
  MultiFileUploadLabel,
  MultiFileUploadSummary,
  MultiFileUploadTrigger,
} from '#/components/common/multi-file-upload/multi-file-upload-header'
import { MultiFileUploadList } from '#/components/common/multi-file-upload/multi-file-upload-list'
import { Picture } from '#/components/common/picture/picture'
import { Button } from '#/components/ui/button'
import { ItemMedia } from '#/components/ui/item'
import { IMAGE_MIMETYPES } from '#/lib/mimetype'
import { m } from '#/paraglide/messages'
import { PlainObject } from '@maiyu/shared'

/** The `accept` of the `<input type="file">` is a string, not the list. */
const ACCEPT = IMAGE_MIMETYPES.join(',')

/** What the gallery needs of a stored file: the id the form keeps and the url of the preview. */
export type StoredImage = {
  readonly id: string
  readonly url?: string | null
}

export type StorageGalleryProps = {
  readonly value: ReadonlyArray<string>
  readonly onValueChange: (imageIds: Array<string>) => void
  /** The images already stored, for the preview of the record being edited. */
  readonly existing?: ReadonlyArray<StoredImage>
  /** The field label: "Imagens da notícia", "Fotos do álbum". */
  readonly label: string
  /** The text of the button that opens the picker; without it, `kit_storage_gallery_trigger`. */
  readonly triggerLabel?: string
  /** The `aria-label` of the button that removes an image; without it, `kit_storage_gallery_remove`. */
  readonly removeLabel?: string
  /**
   * I/O by prop (`KIT.md` §1, rule 7), the same contract as `FieldFiles`: the project's multipart
   * upload, with the progress each queue row shows and the signal its remove button aborts.
   */
  readonly upload: (
    file: File,
    onProgress: (percent: number) => void,
    signal: AbortSignal,
  ) => Promise<StoredImage>
  /** Deletes a file uploaded in this session and removed before saving; without it the backend prune sweeps it. */
  readonly discard?: (storageId: string) => Promise<unknown>
  /** The field wiring `FieldStorageGallery` passes: the trigger is the control the label and the error point at. */
  readonly controlId?: string
  readonly triggerRef?: React.Ref<HTMLButtonElement>
  readonly invalid?: boolean
  readonly describedBy?: string
}

/**
 * A record's image gallery: thumbnails of what the field holds, above the upload queue.
 *
 * The field stores **ids**, and the array order is the order the reader sees them in. Sending the
 * array replaces the whole gallery (`[]` empties it) and not sending leaves it as it is, so the
 * record being edited starts with the ids of what already exists.
 *
 * The upload happens when the file is chosen, not at submit: `POST /storages` is an operation of
 * its own, and the record only starts referencing a file after it exists.
 *
 * Its own state, not a piece of a form file: a `useState` in the middle of the fields would
 * re-render the whole form on every progress percentage.
 */
export function StorageGallery({
  value,
  onValueChange,
  existing,
  label,
  triggerLabel = m.kit_storage_gallery_trigger(),
  removeLabel = m.kit_storage_gallery_remove(),
  upload,
  discard,
  controlId,
  triggerRef,
  invalid,
  describedBy,
}: StorageGalleryProps): React.JSX.Element {
  // What was uploaded in this session. A map because the field only carries ids, and the preview
  // needs the `url`.
  const [uploaded, setUploaded] = React.useState<Record<string, string | null>>(
    {},
  )

  const previews = React.useMemo(() => {
    const byId: Record<string, string | null> = { ...uploaded }
    for (const image of existing ?? []) byId[image.id] = image.url ?? null
    return byId
  }, [uploaded, existing])

  // Uploads finish out of render, each closing over the value of the render that started it: two
  // in flight would both append to the same stale array and the first id would be lost. The ref
  // always holds the last committed list (the same as `FieldFiles`).
  const latest = React.useRef<ReadonlyArray<string>>(value)
  React.useEffect(() => {
    latest.current = value
  })

  function commit(next: Array<string>): void {
    latest.current = next
    onValueChange(next)
  }

  function onUploaded(storage: StoredImage): void {
    setUploaded((prev) => ({ ...prev, [storage.id]: storage.url ?? null }))
    commit([...latest.current, storage.id])
  }

  /**
   * Removes the image from the gallery and, when it was uploaded **in this session**, deletes the
   * file with it. Those that came from the server (`existing`) only leave the list: the saved
   * record still references them, and the `DELETE` would refuse until the submit stores the new
   * gallery. The delete is silent on purpose: it is cleanup, and failing leaves an orphan file,
   * which is the state from before.
   */
  function remove(id: string): void {
    // `hasOwn` and not `uploaded[id] !== undefined`: the question is about the key, not the value.
    if (Object.hasOwn(uploaded, id)) {
      discard?.(id).catch(() => undefined)
      setUploaded((prev) => PlainObject.omit(prev, [id]))
    }

    commit(latest.current.filter((item) => item !== id))
  }

  return (
    <div data-slot="storage-gallery" className="flex flex-col gap-3">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((id) => (
            <li key={id} className="relative">
              <ItemMedia
                variant="image"
                className="size-20 rounded-lg border border-border"
              >
                {previews[id] && (
                  <Picture
                    placement="fold"
                    width={80}
                    height={80}
                    src={previews[id]}
                    alt=""
                    className="size-full object-cover"
                  />
                )}
              </ItemMedia>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={removeLabel}
                onClick={() => remove(id)}
                className="absolute -top-2 -right-2 bg-background shadow"
              >
                <TrashIcon className="size-3" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <MultiFileUpload<StoredImage>
        controlId={controlId}
        accept={ACCEPT}
        onUpload={upload}
        onComplete={onUploaded}
        // The same image is in both lists, the thumbnails and the queue: removing from one removes
        // from the other, or the thumbnail would point at a file the record no longer wants.
        onRemove={(storage: StoredImage) => remove(storage.id)}
      >
        <MultiFileUploadHeader>
          <MultiFileUploadContent>
            <MultiFileUploadLabel>{label}</MultiFileUploadLabel>
            <MultiFileUploadSummary />
          </MultiFileUploadContent>
          <MultiFileUploadTrigger
            ref={triggerRef}
            aria-invalid={invalid}
            aria-describedby={describedBy}
          >
            {triggerLabel}
          </MultiFileUploadTrigger>
        </MultiFileUploadHeader>
        <MultiFileUploadList />
      </MultiFileUpload>
    </div>
  )
}
