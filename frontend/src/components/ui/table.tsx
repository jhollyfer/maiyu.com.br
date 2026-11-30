'use client'

import * as React from 'react'
import { cn } from '#/lib/cn'
// casa: translated labels, the registry ships English
import { m } from '#/paraglide/messages'

// casa: `containerScrolls={false}` when an outer element owns the scroll (the kit's `TableGrid`) or the table never scrolls, so the container is no extra tab stop; `label` names the region
function Table({
  className,
  containerScrolls = true,
  label = m.kit_table_region(),
  ...props
}: React.ComponentProps<'table'> & {
  readonly containerScrolls?: boolean
  readonly label?: string
}) {
  return (
    <div
      // casa: the region's name: the screen's `label`, else the kit's `kit_table_region` (DECISIONS.md #861)
      aria-label={containerScrolls ? label : undefined}
      // casa: a keyboard user reaches the wide table and scrolls it with the arrows (axe `scrollable-region-focusable`, serious; DECISIONS.md #861)
      tabIndex={containerScrolls ? 0 : undefined}
      // casa: the container scrolls sideways: a region, so its name is read (axe `scrollable-region-focusable`, DECISIONS.md #861)
      role={containerScrolls ? 'region' : undefined}
      data-slot="table-container"
      // casa: the focused region shows the theme's focus outline (WCAG 2.4.7; DECISIONS.md #861)
      className="relative w-full overflow-x-auto focus-ring"
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('[&_tr]:border-b', className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        'border-t bg-muted/50 font-medium [&>tr]:last:border-b-0',
        className,
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted',
        className,
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0',
        className,
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0',
        className,
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-4 text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
