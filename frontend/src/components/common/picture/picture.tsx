import * as React from 'react'

import { cn } from '#/lib/cn'
import type { Merge } from '@maiyu/shared'

/**
 * The position decides the loading (`frontend.md` §9.6): an LCP image is never
 * `lazy`, and below the fold it always is. A lookup, and not a condition on the screen.
 *
 * `top` is what is visible on arrival without being the LCP (the logo, the header icon): `eager`,
 * so it does not wait for the viewport check, at normal priority, so it does not compete with the
 * LCP. Every position decodes off the main thread (`decoding: 'async'`). From the lowcodejs
 * `lib/image-loading.ts`.
 */
const IMAGE_LOADING = {
  lcp: { loading: 'eager', fetchPriority: 'high', decoding: 'async' },
  top: { loading: 'eager', fetchPriority: 'auto', decoding: 'async' },
  fold: { loading: 'lazy', fetchPriority: 'auto', decoding: 'async' },
} as const satisfies Record<
  string,
  Pick<React.ComponentProps<'img'>, 'loading' | 'fetchPriority' | 'decoding'>
>

export type PicturePlacement = keyof typeof IMAGE_LOADING

/** An `.svg` file (with or without a query or hash) or an inline SVG data URL. */
const SVG_SOURCE = /\.svg(?:[?#]|$)|^data:image\/svg\+xml/i

type PictureProps = Readonly<
  Merge<
    Omit<
      React.ComponentProps<'img'>,
      | 'src'
      | 'alt'
      | 'width'
      | 'height'
      | 'loading'
      | 'fetchPriority'
      | 'decoding'
    >,
    {
      /** Absent (a file still without a URL) draws the fallback, never a broken `<img>`. */
      src: string | undefined
      /** Empty only for a decorative image; one that informs carries text (§10.4). */
      alt: string
      /** The intrinsic dimension, which reserves the space and avoids layout shift. */
      width: number
      height: number
      /**
       * `lcp` is the largest area above the fold; `top`, what else is visible on arrival (logo,
       * header icon); `fold`, what stays below.
       */
      placement: PicturePlacement
      /**
       * What takes the image's place when there is no `src` or the file fails to load. Absent, a
       * neutral block of the same ratio; `null` draws nothing (a decorative image over its own
       * background).
       */
      fallback?: React.ReactNode
    }
  >
>

/**
 * The house `<img>`: every image has `width`/`height` and `alt`, and the position
 * chooses `loading` and `fetchPriority`. No screen writes a raw `<img>`.
 * _doc-lib/vitejs.md#assets.
 *
 * Without `src` or with a file that fails, the fallback takes its place: the page never shows the
 * browser's broken-image icon (base: adacaibs `common/picture/picture.tsx`). `key={src}` resets
 * the failure when the image changes.
 */
export function Picture({ src, ...props }: PictureProps): React.JSX.Element {
  return <PictureImage key={src} src={src} {...props} />
}

function PictureImage({
  src,
  alt,
  width,
  height,
  placement,
  fallback,
  className,
  onError,
  ...props
}: PictureProps): React.JSX.Element {
  const [failed, setFailed] = React.useState(false)

  // A file can fail before hydration (SSR), when `onError` is not attached yet: `complete` with no
  // `naturalWidth` is the mark. Only on `eager`: a `lazy` image not yet requested also reports
  // `complete` with zero width, and taking it for broken would swap it before the request.
  // An SVG without an intrinsic size also loads with zero `naturalWidth`: it is never read as
  // broken here, and a real failure still arrives by `onError`.
  const markIfBroken = React.useCallback((node: HTMLImageElement | null) => {
    if (
      node?.loading === 'eager' &&
      node.complete &&
      node.naturalWidth === 0 &&
      !SVG_SOURCE.test(node.currentSrc || node.src)
    )
      setFailed(true)
  }, [])

  if (failed || !src) {
    if (fallback !== undefined) return <>{fallback}</>

    return (
      <PictureFallback
        alt={alt}
        width={width}
        height={height}
        className={className}
      />
    )
  }

  return (
    <img
      ref={markIfBroken}
      data-slot="picture"
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
      onError={(event) => {
        setFailed(true)
        onError?.(event)
      }}
      {...props}
      {...IMAGE_LOADING[placement]}
    />
  )
}

type PictureFallbackProps = Readonly<{
  alt: string
  width: number
  height: number
  className: string | undefined
}>

/**
 * The neutral block in the image's place: the same ratio (no layout shift) on the `muted`
 * surface. It keeps the `alt` as the name of an image (`role="img"`), so the reader still hears
 * what was there; a decorative image (`alt=""`) leaves the accessibility tree.
 */
function PictureFallback({
  alt,
  width,
  height,
  className,
}: PictureFallbackProps): React.JSX.Element {
  const name = alt.trim()
  const ratio = { aspectRatio: `${width} / ${height}` }

  if (!name)
    return (
      <div
        data-slot="picture-fallback"
        aria-hidden="true"
        style={ratio}
        className={cn('bg-muted', className)}
      />
    )

  return (
    <div
      data-slot="picture-fallback"
      role="img"
      aria-label={name}
      style={ratio}
      className={cn('bg-muted', className)}
    />
  )
}
