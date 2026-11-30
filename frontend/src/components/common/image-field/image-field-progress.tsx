import type * as React from 'react'

import { Progress } from '#/components/ui/progress'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

import { useImageFieldContext } from './image-field-context'

/**
 * The bar of the upload in flight, with the percentage beside it (`_standards/frontend.md` §4).
 * It only exists while the upload reports progress: before the first report the spinner on the
 * upload button already says the file is going, and a bar stuck at 0% would read as a stall.
 * Without it a large file looks frozen until the upload ends.
 */
export function ImageFieldProgress({
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'>): React.JSX.Element | null {
  const { progress } = useImageFieldContext('ImageFieldProgress')

  if (progress === null) return null

  return (
    <div
      data-slot="image-field-progress"
      className={cn('flex items-center gap-2', className)}
      {...props}
    >
      <Progress
        value={progress}
        aria-label={m.kit_upload_progress()}
        className="flex-1"
      />
      <span className="text-muted-foreground text-caption tabular-nums">
        {progress}%
      </span>
    </div>
  )
}
