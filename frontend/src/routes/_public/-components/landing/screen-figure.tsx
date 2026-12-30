import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import type { PicturePlacement } from '#/components/common/picture/picture'
import { cn } from '#/lib/cn'
import type { ServiceScreen } from '#/lib/services'

/** The frame of each kind of screen: a phone is drawn narrow and centred, never stretched. */
const DEVICE_FRAME = {
  desktop: 'w-full',
  mobile: 'mx-auto w-1/2 max-w-64',
} satisfies Record<ServiceScreen['device'], string>

type ScreenFigureProps = Readonly<{
  screen: ServiceScreen
  placement: PicturePlacement
  className?: string
}>

/**
 * A real screen of a Maiyu system with its caption: the 1 px line of the house as the border, no
 * drawn laptop or phone around it (`docs/DESIGN.md` §11). The caption names the system and the
 * screen, so the image is never anonymous.
 */
export function ScreenFigure({
  screen,
  placement,
  className,
}: ScreenFigureProps): React.JSX.Element {
  return (
    <figure data-slot="screen-figure" className={className}>
      <div className="bg-secondary p-0">
        <Picture
          src={screen.src}
          alt={screen.caption()}
          width={screen.width}
          height={screen.height}
          placement={placement}
          className={cn(
            'h-auto rounded-photo border border-border',
            DEVICE_FRAME[screen.device],
          )}
        />
      </div>
      <figcaption className="mt-3 text-small text-muted-foreground">
        {screen.caption()}
      </figcaption>
    </figure>
  )
}
