import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { cn } from '#/lib/cn'
import type { ServiceScreen } from '#/lib/services'

/**
 * Where each screen sits, by its device and its order: on a wide screen they overlap
 * on opposite corners; on a phone they stack.
 */
const FRAME = {
  desktop: [
    'lg:absolute lg:top-0 lg:left-0 lg:w-[92%] lg:max-w-none',
    'lg:absolute lg:bottom-0 lg:right-0 lg:w-[84%] lg:max-w-none',
  ],
  mobile: [
    'mx-auto w-1/2 max-w-64 lg:absolute lg:top-4 lg:left-1/4 lg:max-w-none lg:w-[44%]',
    'mx-auto w-1/2 max-w-64 lg:absolute lg:top-24 lg:left-[58%] lg:max-w-none lg:w-[40%]',
  ],
} as const

type HeroScreensProps = Readonly<{
  screens: readonly ServiceScreen[]
}>

/** Real screens of the systems. */
export function HeroScreens({ screens }: HeroScreensProps): React.JSX.Element {
  return (
    <div
      data-slot="home-hero-screens"
      className="relative grid gap-4 sm:grid-cols-2 lg:block lg:col-span-6 lg:aspect-[1.3] lg:w-full"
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
            'h-auto rounded-photo border border-border bg-card',
            FRAME[screen.device][index],
          )}
        />
      ))}
    </div>
  )
}
