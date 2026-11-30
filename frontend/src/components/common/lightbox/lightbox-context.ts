import * as React from 'react'

import { useRequiredContext } from '#/hooks/use-required-context'

/** A photo of the album: what the `Picture` needs to reserve its space and to name it. */
export type LightboxImage = Readonly<{
  src: string
  /** What the photo shows. It is what whoever does not see it gets: never empty, never the file name. */
  alt: string
  width: number
  height: number
}>

/**
 * What the album shares: the photos, which one is on screen, and the two ways of changing it. Born
 * in the `Lightbox`, read by each `LightboxTrigger` (which says where to open) and by the
 * `LightboxContent` (which draws and passes).
 */
export type LightboxContextValue = {
  readonly images: ReadonlyArray<LightboxImage>
  /** The position of the photo on screen, from zero. */
  readonly index: number
  /** Goes to a position. */
  readonly select: (index: number) => void
  /** Passes forward (`1`) or back (`-1`); the ends meet. */
  readonly step: (direction: 1 | -1) => void
}

export const LightboxContext = React.createContext<LightboxContextValue | null>(
  null,
)

/** The contract of the album, for whoever is inside the `Lightbox`. */
export function useLightboxContext(consumer: string): LightboxContextValue {
  return useRequiredContext(LightboxContext, consumer, 'Lightbox')
}
