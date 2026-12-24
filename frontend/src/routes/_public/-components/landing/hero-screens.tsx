import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { cn } from '#/lib/cn'
import type { ServiceScreen } from '#/lib/services'

/**
 * Where each screen sits, by its device and its order: on a wide screen they leave the panel
 * through the right and the bottom edge, as ClickSoft's hero does; on a phone they stack.
 */
const FRAME = {
  desktop: [
    'lg:absolute lg:top-0 lg:left-0 lg:w-[118%] lg:max-w-none',
    'lg:absolute lg:top-52 lg:left-20 lg:w-[110%] lg:max-w-none',
  ],
  mobile: [
    'mx-auto w-1/2 max-w-64 lg:absolute lg:top-4 lg:left-1/4 lg:max-w-none lg:w-[44%]',
    'mx-auto w-1/2 max-w-64 lg:absolute lg:top-24 lg:left-[58%] lg:max-w-none lg:w-[40%]',
  ],
} as const

type HeroScreensProps = Readonly<{
  screens: readonly ServiceScreen[]
}>

/** Real screens of the systems, bleeding out of the hero panel. Nothing here is drawn. */
export function HeroScreens({ screens }: HeroScreensProps): React.JSX.Element {
  return (
    <div
      data-slot="home-hero-screens"
      className="relative flex flex-col gap-4 lg:col-span-6 lg:-mr-14 lg:-mb-14 lg:h-[34rem]"
    >
      {screens.map((screen, index) => (
        <Picture
          key={screen.src}
          src={screen.src}
          alt={screen.caption()}
          width={screen.width}
          height={screen.height}
          placement="lcp"
          className={cn(
            'h-auto rounded-2xl border border-border shadow-2xl',
            FRAME[screen.device][index],
          )}
        />
      ))}
    </div>
  )
}
