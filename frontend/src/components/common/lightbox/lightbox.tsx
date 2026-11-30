import { CaretLeftIcon, CaretRightIcon, XIcon } from '@phosphor-icons/react'
import * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

import { LightboxContext, useLightboxContext } from './lightbox-context'
import type { LightboxContextValue, LightboxImage } from './lightbox-context'

type LightboxProps = Readonly<
  Merge<
    React.ComponentProps<typeof Dialog>,
    {
      /** The photos of the album, in the order they pass. */
      images: ReadonlyArray<LightboxImage>
    }
  >
>

/**
 * A photo of an album opened large, with the others one arrow away.
 *
 * ```tsx
 * <Lightbox images={photos}>
 *   {photos.map((photo, index) => (
 *     <LightboxTrigger key={photo.src} index={index}>
 *       <Picture {...thumbnailOf(photo)} placement="fold" />
 *     </LightboxTrigger>
 *   ))}
 *   <LightboxContent title={album.title} />
 * </Lightbox>
 * ```
 *
 * It is the `Dialog` of `ui/` (Base UI), so the hard part is the primitive's: the focus stays inside
 * while it is open, `Esc` and the click outside close it, and the focus goes back to the photo that
 * opened it. What is this file's is the album: which photo is on screen, the keyboard that passes
 * them and what is said to whoever does not see (`frontend.md` §6, §10).
 *
 * The photos enter by prop, already with the URL the project resolved (`Picture` does not fetch).
 * Base: adacaibs `routes/_public/gallery/-components/lightbox.tsx`; the lowcodejs has no lightbox
 * (mapa 03 §9, `DECISIONS.md` #1217).
 */
export function Lightbox({
  images,
  children,
  ...props
}: LightboxProps): React.JSX.Element {
  const [index, setIndex] = React.useState(0)
  const total = images.length

  const value = React.useMemo<LightboxContextValue>(
    () => ({
      images,
      index,
      select: (next) => setIndex(Math.min(Math.max(next, 0), total - 1)),
      step: (direction) =>
        setIndex((current) => (current + direction + total) % total),
    }),
    [images, index, total],
  )

  return (
    <LightboxContext value={value}>
      <Dialog {...props}>{children}</Dialog>
    </LightboxContext>
  )
}

type LightboxTriggerProps = Readonly<
  Merge<
    React.ComponentProps<typeof DialogTrigger>,
    {
      /** The position, in `images`, of the photo this trigger opens. */
      index: number
    }
  >
>

/**
 * What opens the album on one photo: the thumbnail in the grid. It is the `DialogTrigger`, a button,
 * and takes `render` like it (a `Button` of `ui/` around the thumbnail).
 */
export function LightboxTrigger({
  index,
  onClick,
  ...props
}: LightboxTriggerProps): React.JSX.Element {
  const { select } = useLightboxContext('LightboxTrigger')

  return (
    <DialogTrigger
      onClick={(event) => {
        select(index)
        onClick?.(event)
      }}
      {...props}
    />
  )
}

type LightboxContentProps = Readonly<
  Merge<
    React.ComponentProps<typeof DialogContent>,
    {
      /** The name of the album: with the position, it names the dialog ("Encontro anual: foto 2 de 12"). */
      title: string
    }
  >
>

/**
 * The frame: the photo, the two arrows and the count.
 *
 * - **Keyboard**: `←` and `→` pass, `Home` and `End` go to the ends. The keys are read on the popup,
 *   where the focus is held, so they work whatever button has it and do nothing with the album closed.
 * - **Name**: the dialog has no visible title (the photo takes the frame), so the title is for
 *   whoever listens: the album and the position. The count on screen is `aria-hidden`, the same
 *   words would be read twice.
 * - **Change**: the position goes to a `role="status"` region, read once, politely, at each photo.
 * - **Motion**: no transition between photos, and the entrance of the dialog is off under
 *   `prefers-reduced-motion`.
 *
 * - **Close**: its own button, filled like the arrows. The ghost one of `ui/dialog` sits over the
 *   photo, and on a dark photo it disappears.
 *
 * With one photo there are no arrows and no count: there is nothing to pass.
 */
export function LightboxContent({
  title,
  className,
  onKeyDown,
  ...props
}: LightboxContentProps): React.JSX.Element {
  const { images, index, select, step } = useLightboxContext('LightboxContent')
  const total = images.length
  const image = images[index]
  const many = total > 1
  const label = m.kit_lightbox_position({ title, current: index + 1, total })

  const keys: Record<string, (() => void) | undefined> = {
    ArrowRight: () => step(1),
    ArrowLeft: () => step(-1),
    Home: () => select(0),
    End: () => select(total - 1),
  }

  return (
    <DialogContent
      className={cn(
        // The entrance and the exit of `ui/dialog` hang on `data-open` and `data-closed`: the
        // reduced-motion classes take the same state, or the animation of the state would win.
        'p-2 motion-reduce:data-closed:animate-none motion-reduce:data-open:animate-none sm:max-w-5xl',
        className,
      )}
      showCloseButton={false}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        const action = keys[event.key]
        if (!many || !action || event.defaultPrevented) return

        event.preventDefault()
        action()
      }}
      {...props}
    >
      <DialogHeader className="sr-only">
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>{m.kit_lightbox_description()}</DialogDescription>
      </DialogHeader>
      <div className="relative">
        {image && (
          <Picture
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            placement="fold"
            className="max-h-[80dvh] w-full rounded-lg object-contain"
          />
        )}
        <DialogClose
          render={
            <Button
              variant="secondary"
              size="icon-lg"
              aria-label={m.kit_ui_close()}
              className="absolute top-2 right-2"
            />
          }
        >
          <XIcon aria-hidden="true" />
        </DialogClose>
        {many && (
          <>
            <Button
              variant="secondary"
              size="icon-lg"
              aria-label={m.kit_lightbox_previous()}
              onClick={() => step(-1)}
              className="absolute top-1/2 left-2 -translate-y-1/2"
            >
              <CaretLeftIcon aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="icon-lg"
              aria-label={m.kit_lightbox_next()}
              onClick={() => step(1)}
              className="absolute top-1/2 right-2 -translate-y-1/2"
            >
              <CaretRightIcon aria-hidden="true" />
            </Button>
            <span
              aria-hidden="true"
              data-slot="lightbox-count"
              className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-background px-2 py-1 text-caption font-medium text-foreground tabular-nums"
            >
              {index + 1} / {total}
            </span>
          </>
        )}
      </div>
      <p role="status" className="sr-only">
        {label}
      </p>
    </DialogContent>
  )
}
