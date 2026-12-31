import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { cn } from '#/lib/cn'
import { SERVICES } from '#/lib/services'
import type { ServiceScreen } from '#/lib/services'

export const HERO_SCREENS = SERVICES.flatMap((service) => {
  if (service.screen?.device === 'desktop') return [service.screen]

  return []
}).slice(0, 2)

/** Reserve one frame for the pair, including before either image loads. */
const PAIR = [
  'absolute top-0 left-0 w-[90%]',
  'absolute right-0 bottom-0 w-[82%]',
] as const

type HeroScreensProps = Readonly<{
  screens: readonly ServiceScreen[]
}>

/** Real screens of the systems. */
export function HeroScreens({ screens }: HeroScreensProps): React.JSX.Element {
  return (
    <div
      data-slot="home-hero-screens"
      className={cn(
        'relative mx-auto w-full max-w-xl min-w-0 lg:col-span-6',
        screens.length > 1 && 'aspect-[1.3]',
      )}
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
            'h-auto object-contain shadow-header border border-border bg-card',
            screens.length > 1 && PAIR[index],
            screens.length === 1 && 'mx-auto w-full',
            screen.device === 'mobile' && 'max-w-52',
          )}
        />
      ))}
    </div>
  )
}
