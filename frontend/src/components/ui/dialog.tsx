import * as React from 'react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
// casa: Tab stays inside the popup
import { PopupKeys } from '#/lib/popup-keys'
import { cn } from '#/lib/cn'
// casa: translated labels, the registry ships English
import { m } from '#/paraglide/messages'

import { Button } from '#/components/ui/button.tsx'
import { XIcon } from '@phosphor-icons/react'

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
        className,
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        // casa: a key from a dnd-kit sortable handle skips the Base UI handler, which stops the arrows before the dnd-kit sensor on the window; a caller's own `onKeyDown` composes with `PopupKeys.keyDown(own)` (lib/popup-keys.ts, DECISIONS.md #991)
        onKeyDown={PopupKeys.keyDown()}
        // casa: Tab stays inside the modal popup, also in a burst: the Base UI guard sends focus back a frame late and a fast Tab reached the page behind (lib/popup-keys.ts, DECISIONS.md #991)
        onKeyDownCapture={PopupKeys.trapTab}
        data-slot="dialog-content"
        className={cn(
          // casa: a long dialog (7 opening-hours rows, a 500-character description) scrolls inside the popup instead of overflowing the viewport: the Save button stays reachable on a phone (frontend.md §6.2, DECISIONS.md #851)
          'fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden overscroll-contain gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-2 right-2"
                size="icon-sm"
              />
            }
          >
            <XIcon />
            {/* casa: translated label */}
            <span className="sr-only">{m.kit_ui_close()}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      // casa: the title stays in view while the body scrolls (DECISIONS.md #851)
      className={cn(
        'flex flex-col sticky top-0 z-10 -mx-4 -mt-4 bg-popover px-4 pt-4 pb-2 gap-2',
        className,
      )}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        // casa: the footer actions stay in view while the body scrolls; opaque, because a translucent one would show the fields under it (DECISIONS.md #851)
        '-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl sticky bottom-0 z-10 bg-muted border-t p-4 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-base leading-none font-medium', className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        'text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
        className,
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
