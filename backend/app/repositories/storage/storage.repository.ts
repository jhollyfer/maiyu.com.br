import type {
  Paginated,
  SortDirection,
  StoragesFileShowResponse,
  UploadStatus,
} from '@maiyu/shared'

import type { Storage } from '#domain/storage/storage.entity'

/**
 * The file record in the response shape, without the `url`: signing belongs to the use case, through the
 * bucket contract (`_standards/architecture.md` §2, `StorageContract.withUrl`).
 */
export type StorageFileRead = Omit<StoragesFileShowResponse, 'url'>

export type StorageListCriteria = {
  readonly page: number
  readonly perPage: number
  readonly search?: string
  readonly status?: UploadStatus
  readonly mimetype?: string
  readonly sort: 'originalName' | 'mimetype' | 'size' | 'createdAt'
  readonly direction: SortDirection
}

/**
 * How the file library reads (`CustomerScoped.readable`, `TenantScope.readsOwned`): the platform's
 * own files are read by the whole platform team (DECISIONS.md #803).
 */
export const STORAGE_READ = { platformOwn: true } as const

/**
 * The file persistence, by intent (`_standards/domain.md` §5.1). A customer table
 * (`CustomerScoped`, DECISIONS.md #397): the end customer reaches the files it uploaded, in any
 * tenant, and the tenant's members every file of the tenant. The
 * single writer of the `storages` table; it reads the columns that point to it only
 * to say where the file is in use.
 */
export abstract class StorageRepository {
  /**
   * The live file, in any upload state, among the ones the request reads: a file of another
   * tenant reads as absent (DECISIONS.md #390).
   */
  abstract findById(id: string): Promise<Storage | null>
  /**
   * The same file, only when the request writes it: its own tenant, never a child tenant the
   * parent reads. Deleting and confirming go through here.
   */
  abstract findWritable(id: string): Promise<Storage | null>
  /**
   * The file a public route may serve (DECISIONS.md #582): live, confirmed (`UPLOADED`), a row of a
   * tenant (`tenant_id` never null) owned by nobody (`customer_id` null), among the ones the
   * request reads. The global catalog's files are the platform's rows and read as absent here
   * for every caller, the platform owner and a system process included: the 404 of a missing file.
   */
  abstract findPublic(id: string): Promise<Storage | null>
  /** Lightweight read: the record in the response shape, without the URL. */
  abstract detail(id: string): Promise<StorageFileRead | null>
  /** The same record for several ids at once; an id without a live file is left out. */
  abstract detailsOf(ids: ReadonlyArray<string>): Promise<StorageFileRead[]>
  /**
   * All the ids are live, confirmed (`UPLOADED`) files the request writes and that `uploadedBy`
   * itself uploaded: a parent never attaches a child's file, and a member never wears another
   * member's (or a customer's) file.
   */
  abstract areAttachable(
    ids: ReadonlyArray<string>,
    uploadedBy: string,
  ): Promise<boolean>
  /**
   * All the ids are live, confirmed (`UPLOADED`) files that belong to the TENANT of the session
   * itself: the tenant writes them (never a child's) and `customer_id` is null, so a file an end
   * customer sent (a Pix proof) is never one of them, even in the same tenant. For what the store
   * owns, not what an account owns: a product photo. A file of one's own account is
   * `areAttachable`.
   */
  abstract areAttachableByTenant(ids: ReadonlyArray<string>): Promise<boolean>
  /** Where the file is in use, in readable labels; empty means orphan. */
  abstract usedBy(id: string): Promise<string[]>
  abstract save(storage: Storage): Promise<void>
  /** Deletes the row for good: `storages` has no trash. */
  abstract delete(storage: Storage): Promise<void>
  /**
   * Writes the confirmed file (status and key, the sealed copy of DECISIONS.md #951)
   * only while its row is still `PENDING`, in a single
   * conditional write (`UPDATE ... WHERE status = 'PENDING'`). Of two concurrent
   * `complete` calls, one gets the file back and the other gets `null`, rereads
   * the row and answers with the winner (`_standards/backend.md` §5.4).
   */
  abstract claimCompletion(storage: Storage): Promise<Storage | null>
  /**
   * Deletes the row only while it is still `PENDING`, in a single conditional
   * write, the mirror of `claimCompletion`. `false` means it is gone or a
   * concurrent `complete` marked it first, and then the row is that call's
   * answer: cancelling must not take it away.
   */
  abstract deletePending(id: string): Promise<boolean>
  /**
   * The live, confirmed file by id, as `findById` reads it: the read of the `optimize-image` job
   * (DECISIONS.md #968), which runs in the file's tenant (`TenantScope.of`, DECISIONS.md #1010) and
   * so finds no other tenant's file. The job rereads here before acting (`backend.md` §4.12).
   */
  abstract findUploaded(id: string): Promise<Storage | null>
  /**
   * Points the row to the web version only while it still points to `previousPath`, in a single
   * conditional write (`UPDATE ... WHERE path = previousPath`). Of two jobs for the same file, one
   * moves the row and the other gets `false` and discards the object it wrote; a file deleted in
   * between also answers `false` (`_standards/backend.md` §4.11).
   */
  abstract claimOptimization(
    storage: Storage,
    previousPath: string,
  ): Promise<boolean>
  /** The uploads opened before `before` that never reached `complete`, oldest first. */
  abstract findAbandoned(before: Date): Promise<Storage[]>
  /**
   * The files confirmed before `before` that no column of `STORAGE_REFERENCES`
   * points to, oldest first. The age is the confirmation's (`updatedAt`), not
   * the opening's: a resumed upload opened long ago and confirmed now may be the
   * file a form is about to attach.
   */
  abstract findOrphans(before: Date): Promise<Storage[]>
  /**
   * The file library. The staff of the tenant lists every file it reads; any other account lists
   * only what it uploaded itself, the same rule as `StoragePolicy.show` (DECISIONS.md #803).
   */
  abstract paginate(
    criteria: StorageListCriteria,
  ): Promise<Paginated<StorageFileRead>>
}
