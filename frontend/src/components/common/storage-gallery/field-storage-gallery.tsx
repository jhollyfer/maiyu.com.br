import { StorageGallery } from '#/components/common/storage-gallery/storage-gallery'
import type { StorageGalleryProps } from '#/components/common/storage-gallery/storage-gallery'
import { FieldError, FieldLegend, FieldSet } from '#/components/ui/field'
import { useFieldValidation } from '#/integrations/react-hook-form/use-field-validation'

type FieldStorageGalleryProps = Omit<
  StorageGalleryProps,
  'value' | 'onValueChange'
> & {
  readonly legend: string
}

/**
 * `StorageGallery` bound to `AppField`: the legend, the thumbnails with the upload queue and the
 * error. A `FieldSet` and not a `Field`, because what it names is a group of controls. `field.ref`
 * and the error go on the upload trigger, the control an invalid submit focuses.
 */
export function FieldStorageGallery({
  legend,
  ...gallery
}: FieldStorageGalleryProps): React.JSX.Element {
  const { field, controlId, isInvalid, errors, errorId, describedBy } =
    useFieldValidation<Array<string> | null>('FieldStorageGallery')

  const { ref, value, onChange, onBlur } = field

  return (
    <FieldSet data-slot="field-storage-gallery" data-invalid={isInvalid}>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <StorageGallery
        {...gallery}
        controlId={controlId}
        triggerRef={ref}
        invalid={isInvalid}
        describedBy={describedBy}
        value={value ?? []}
        onValueChange={(imageIds) => {
          onChange(imageIds)
          onBlur()
        }}
      />
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </FieldSet>
  )
}
