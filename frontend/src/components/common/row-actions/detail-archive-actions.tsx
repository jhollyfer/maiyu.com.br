import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  PencilSimpleIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import * as React from 'react'

import { ConfirmDialog } from '#/components/common/confirm-dialog/confirm-dialog'
import {
  ConfirmDialogCancel,
  ConfirmDialogConfirm,
  ConfirmDialogFooter,
} from '#/components/common/confirm-dialog/confirm-dialog-footer'
import {
  ConfirmDialogDescription,
  ConfirmDialogHeader,
  ConfirmDialogTitle,
} from '#/components/common/confirm-dialog/confirm-dialog-header'
import { Button, buttonVariants } from '#/components/ui/button'
import { useRequiredContext } from '#/hooks/use-required-context'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

type DetailArchiveContextValue = { readonly archived: boolean }

const DetailArchiveContext =
  React.createContext<DetailArchiveContextValue | null>(null)

function useDetailArchive(consumer: string): DetailArchiveContextValue {
  return useRequiredContext(
    DetailArchiveContext,
    consumer,
    'DetailArchiveActions',
  )
}

type DetailArchiveActionsProps = {
  /** The record is in the trash (`deletedAt` filled): it decides which parts show. */
  readonly archived: boolean
  /** The parts: `DetailArchiveEdit`, `DetailArchiveArchive`, `DetailArchiveUnarchive`, `DetailArchiveDelete`. */
  readonly children: React.ReactNode
}

/**
 * The actions in the header of a record's detail, the pair of the row menu (`RowActions` with
 * `RowActionsArchive`): edit and archive a live record, restore and delete an archived one. Each
 * screen used to write the three alerts and the four conditions by hand (seven copies in adacaibs,
 * `routes/_private/administrator/<resource>/-components/detail.tsx`; lowcodejs
 * `users/-components/user-detail-actions.tsx`).
 *
 * The root only holds `archived`; each part knows on which side it shows, so the screen lists the
 * parts and never repeats the condition. A part that does not apply is left out: delete for whoever
 * may not delete for good is not rendered (`frontend.md` §8, "liga por parte presente").
 *
 * Every alert has its own trigger button, so focus goes back to it on close (Base UI default). The
 * mutation is the screen's (`useArchiveActions`): `onAction` is its `mutateAsync` with the id. The
 * alert holds the confirm button while it runs, closes on success and stays open on refusal, where
 * the mutation's own notice speaks (`frontend.md` §6.2, §10.6).
 */
export function DetailArchiveActions({
  archived,
  children,
}: DetailArchiveActionsProps): React.JSX.Element {
  return (
    <DetailArchiveContext value={{ archived }}>{children}</DetailArchiveContext>
  )
}

type DetailArchiveEditProps = {
  /** The edit route. A route and not a callback: as a `Link` it opens in a new tab and on middle click. */
  readonly to: LinkProps['to']
  readonly params?: LinkProps['params']
}

/**
 * Edit, only on a live record: an archived one is restored first, as in the lowcodejs detail. The
 * edit form of something out of every list would save a record nobody sees. `Link` with
 * `buttonVariants`, never `Button render={<Link />}` (`DECISIONS.md` #440).
 */
export function DetailArchiveEdit({
  to,
  params,
}: DetailArchiveEditProps): React.JSX.Element | null {
  const { archived } = useDetailArchive('DetailArchiveEdit')
  if (archived) return null

  return (
    <Link
      to={to}
      params={params}
      data-slot="detail-archive-edit"
      className={buttonVariants({ variant: 'outline' })}
    >
      <PencilSimpleIcon data-icon="inline-start" />
      {m.kit_editable_card_edit_short()}
    </Link>
  )
}

type DetailArchiveConfirmProps = {
  /** The mutation with the id: `() => archive.mutateAsync(id)`. A rejection keeps the alert open. */
  readonly onAction: () => Promise<unknown>
  /** The same mutation's `isPending`. */
  readonly isPending: boolean
  /** Names the record ("Arquivar a notícia Março?"). Without it, the kit's generic sentence. */
  readonly title?: string
  readonly description?: string
}

type DetailArchiveAlertProps = Merge<
  DetailArchiveConfirmProps,
  {
    readonly slot: string
    readonly trigger: React.ReactElement
    readonly destructive: boolean
    readonly title: string
    readonly description: string
    readonly confirmLabel: string
  }
>

function DetailArchiveAlert({
  slot,
  trigger,
  destructive,
  onAction,
  isPending,
  title,
  description,
  confirmLabel,
}: DetailArchiveAlertProps): React.JSX.Element {
  // The refusal is the mutation's notice (`useArchiveActions`); the alert only stays open.
  const confirm = async (close: () => void): Promise<void> => {
    try {
      await onAction()
      close()
    } catch {
      return
    }
  }

  return (
    <ConfirmDialog
      data-slot={slot}
      render={trigger}
      destructive={destructive}
      isPending={isPending}
      onConfirm={(close) => {
        void confirm(close)
      }}
    >
      <ConfirmDialogHeader>
        <ConfirmDialogTitle>{title}</ConfirmDialogTitle>
        <ConfirmDialogDescription>{description}</ConfirmDialogDescription>
      </ConfirmDialogHeader>
      <ConfirmDialogFooter>
        <ConfirmDialogCancel />
        <ConfirmDialogConfirm>{confirmLabel}</ConfirmDialogConfirm>
      </ConfirmDialogFooter>
    </ConfirmDialog>
  )
}

/** Archive, only on a live record. Reversible, so the confirm button is not red. */
export function DetailArchiveArchive({
  title = m.kit_detail_archive_title(),
  description = m.kit_detail_archive_description(),
  ...rest
}: DetailArchiveConfirmProps): React.JSX.Element | null {
  const { archived } = useDetailArchive('DetailArchiveArchive')
  if (archived) return null

  return (
    <DetailArchiveAlert
      slot="detail-archive-archive"
      destructive={false}
      title={title}
      description={description}
      confirmLabel={m.kit_archive()}
      trigger={
        <Button variant="outline">
          <ArchiveIcon data-icon="inline-start" />
          {m.kit_archive()}
        </Button>
      }
      {...rest}
    />
  )
}

/** Restore, only on an archived record. */
export function DetailArchiveUnarchive({
  title = m.kit_detail_unarchive_title(),
  description = m.kit_detail_unarchive_description(),
  ...rest
}: DetailArchiveConfirmProps): React.JSX.Element | null {
  const { archived } = useDetailArchive('DetailArchiveUnarchive')
  if (!archived) return null

  return (
    <DetailArchiveAlert
      slot="detail-archive-unarchive"
      destructive={false}
      title={title}
      description={description}
      confirmLabel={m.kit_restore()}
      trigger={
        <Button variant="outline">
          <ArrowCounterClockwiseIcon data-icon="inline-start" />
          {m.kit_restore()}
        </Button>
      }
      {...rest}
    />
  )
}

/**
 * Delete for good, only on an archived record: the use-case refuses a live one with `409
 * <RESOURCE>_NOT_ARCHIVED`, and offering it outside that is offering an error. Whoever may not delete
 * for good does not render this part.
 */
export function DetailArchiveDelete({
  title = m.kit_row_remove_title(),
  description = m.kit_row_remove_description(),
  ...rest
}: DetailArchiveConfirmProps): React.JSX.Element | null {
  const { archived } = useDetailArchive('DetailArchiveDelete')
  if (!archived) return null

  return (
    <DetailArchiveAlert
      slot="detail-archive-delete"
      destructive
      title={title}
      description={description}
      confirmLabel={m.kit_delete()}
      trigger={
        <Button variant="destructive">
          <TrashIcon data-icon="inline-start" />
          {m.kit_delete()}
        </Button>
      }
      {...rest}
    />
  )
}
