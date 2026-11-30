import {
  StorageTypeCatalog,
  UPLOAD_STATUS,
  left,
  right,
  type Either,
  type UploadStatus,
} from '@maiyu/shared'

import type { StorageError } from './storage.errors.ts'

/**
 * The types whose web version replaces the upload (optional block `image-processing`,
 * DECISIONS.md #968). GIF stays out: re-encoding would drop the animation.
 */
export const OPTIMIZABLE_MIMETYPES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

/**
 * The end of the key of an object that is already the web version: the state that makes the
 * optimization idempotent without a column of its own (DECISIONS.md #968).
 */
const OPTIMIZED_SUFFIX = '.web.webp'

export type StorageProps = {
  readonly id: string
  /** The owner tenant (DECISIONS.md #390); `null` is the platform's. */
  readonly tenantId: string | null
  /**
   * The end customer who uploaded it (DECISIONS.md #397): a payment proof is the customer's and
   * the store's; `null` is a file of the tenant, shared by its members.
   */
  readonly customerId: string | null
  /**
   * The account that opened the upload. A profile photo (`avatarId`) is accepted only from the
   * account that uploaded it: the library is shared inside a tenant, and an id alone must not let
   * one member wear another member's file (or a served customer's). `null` for a file opened
   * outside a request, or whose uploader account is gone.
   */
  readonly uploadedBy: string | null
  /** The object key; it moves once, to the sealed copy, on `complete` (`relocate`). */
  filename: string
  readonly originalName: string
  readonly mimetype: string
  /** The size the client declared when opening the upload. */
  readonly size: number
  path: string
  status: UploadStatus
  uploadId: string | null
  readonly partSize: number | null
  readonly createdAt: Date | null
  updatedAt: Date | null
  readonly deletedAt: Date | null
}

/**
 * The file in the bucket: born `PENDING`, and only becomes `UPLOADED` when what
 * went up has the size the client declared (`_standards/domain.md` §1). Only
 * `UPLOADED` can be attached to anything.
 */
export class Storage {
  private constructor(private readonly props: StorageProps) {}

  /**
   * Birth: the record of an upload that is about to start. The id and the clock
   * come from outside; so does the object key, because the bucket is what draws it.
   *
   * A refusal is a fact, not a throw (`_standards/domain.md` §1): the validator
   * already filters size and type, and this is the invariant that holds whoever
   * calls. A type without a signature here could never be confirmed, so it is
   * refused before a URL is signed for it.
   */
  static open(input: {
    readonly id: string
    readonly tenantId: string | null
    readonly customerId: string | null
    readonly uploadedBy: string | null
    readonly key: string
    readonly originalName: string
    readonly mimetype: string
    readonly size: number
    readonly uploadId: string | null
    readonly partSize: number
    readonly now: Date
  }): Either<StorageError, Storage> {
    if (!Number.isSafeInteger(input.size) || input.size < 1)
      return left({ code: 'STORAGE_SIZE_INVALID', size: input.size })

    if (!StorageTypeCatalog.isMimetype(input.mimetype))
      return left({
        code: 'STORAGE_TYPE_UNSUPPORTED',
        mimetype: input.mimetype,
      })

    return right(
      new Storage({
        id: input.id,
        tenantId: input.tenantId,
        customerId: input.customerId,
        uploadedBy: input.uploadedBy,
        filename: input.key,
        originalName: input.originalName,
        mimetype: input.mimetype,
        size: input.size,
        path: input.key,
        status: UPLOAD_STATUS.PENDING,
        uploadId: input.uploadId,
        partSize: input.partSize,
        createdAt: input.now,
        updatedAt: input.now,
        deletedAt: null,
      }),
    )
  }

  /** Rehydration by the repository: the data passed through the rules when it was saved. */
  static restore(props: StorageProps): Storage {
    return new Storage({ ...props })
  }

  /**
   * Confirms the upload against what the bucket actually received. Calling again
   * on an already confirmed file returns the same file: a client that lost the
   * response resends the confirmation.
   */
  complete(
    received: { readonly contentLength: number; readonly head: Uint8Array },
    now: Date,
  ): Either<StorageError, Storage> {
    if (this.isUploaded()) return right(this)

    if (received.contentLength !== this.props.size)
      return left({
        code: 'STORAGE_SIZE_MISMATCH',
        declared: this.props.size,
        received: received.contentLength,
      })

    if (!this.matchesSignature(received.head))
      return left({
        code: 'STORAGE_CONTENT_MISMATCH',
        mimetype: this.props.mimetype,
      })

    this.props.status = UPLOAD_STATUS.UPLOADED
    // The upload is over: keeping the identifier would only keep alive a pointer
    // to a conversation the bucket has already closed.
    this.props.uploadId = null
    this.props.updatedAt = now

    return right(this)
  }

  /**
   * Points the row at the sealed copy of the object (DECISIONS.md #951). The
   * single-part URL signed on `POST /storages` writes to the staged key until it
   * expires, so what `complete` checks is a copy under a fresh key, and the row
   * keeps that copy: a later `PUT` on the staged key changes nothing served.
   * Only a `PENDING` file moves; a confirmed one keeps the key it was checked at.
   */
  relocate(key: string): Storage {
    if (this.isUploaded()) return this

    this.props.filename = key
    this.props.path = key

    return this
  }

  /**
   * Whether the file can go. `PENDING` is an upload in progress and always can: it
   * cannot be referenced. `UPLOADED` in use, no: deleting would empty
   * whatever references it with no error at all, because the keys are `SET NULL`.
   */
  remove(usedBy: ReadonlyArray<string>): Either<StorageError, Storage> {
    if (this.isPending()) return right(this)
    if (usedBy.length > 0) return left({ code: 'STORAGE_IN_USE', usedBy })

    return right(this)
  }

  /**
   * Whether the confirmed file still waits for its web version: a live `UPLOADED` image of a
   * type in `OPTIMIZABLE_MIMETYPES` whose object is not the web version yet.
   *
   * A file an end customer sent (`customerId`) is kept byte for byte: it is what a Pix receipt is
   * (DECISIONS.md #397, #400), and the receipt is tied to one charge by the SHA-256 of its bytes.
   * Re-encoding it would give the same receipt a second digest, so it could pay two charges.
   */
  isOptimizable(): boolean {
    return (
      this.isUploaded() &&
      this.props.deletedAt === null &&
      this.props.customerId === null &&
      OPTIMIZABLE_MIMETYPES.has(this.props.mimetype) &&
      !this.props.path.endsWith(OPTIMIZED_SUFFIX)
    )
  }

  /**
   * The same file pointing to its web version, written beside the original under the original key
   * plus `.web.webp` (`acme/t-1/abc.png` -> `acme/t-1/abc.png.web.webp`). The original is untouched
   * until the row moves, so a read in between still gets a valid object; and the key is derived, so
   * a run that finds the row already moved still knows which original to delete
   * (`replacedPath`). `null` when there is nothing to optimize. The label keeps the user's name
   * with the extension of what is now served.
   */
  optimized(output: { readonly size: number }, now: Date): Storage | null {
    if (!this.isOptimizable()) return null

    const path = `${this.props.path}${OPTIMIZED_SUFFIX}`
    // The extension is what follows the last dot after the first character (`.hidden` has none).
    const base = this.props.originalName.replace(/(?<=.)\.[^.]*$/, '')

    return new Storage({
      ...this.props,
      filename: path,
      path,
      mimetype: 'image/webp',
      originalName: `${base}.webp`,
      size: output.size,
      updatedAt: now,
    })
  }

  /**
   * The key of the original a web version replaced, derived from its own key; `null` when the file
   * is not a web version. Deleting it is idempotent, so whoever finds the row already moved deletes
   * it again: a deletion that failed after the row moved does not leave the GPS copy behind.
   */
  replacedPath(): string | null {
    if (!this.props.path.endsWith(OPTIMIZED_SUFFIX)) return null

    return this.props.path.slice(0, -OPTIMIZED_SUFFIX.length)
  }

  /**
   * The start of the object matches the signature of the declared type: the content is what proves
   * the type, the `Content-Type` and the extension are the client's declaration
   * (_standards/backend.md §5.4). Each alternative is a list of byte sequences at a position, all
   * of which must match, and the type matches when some alternative does. The table is the
   * `shared/` catalog (`StorageTypeCatalog`, the kit's types plus the project's); a type outside
   * it has no signature and does not confirm.
   */
  private matchesSignature(head: Uint8Array): boolean {
    const alternatives = StorageTypeCatalog.signature(this.props.mimetype)

    return alternatives.some((rules) =>
      rules.every((rule) =>
        rule.bytes.every((byte, index) => head[rule.offset + index] === byte),
      ),
    )
  }

  isPending(): boolean {
    return this.props.status === UPLOAD_STATUS.PENDING
  }

  isUploaded(): boolean {
    return this.props.status === UPLOAD_STATUS.UPLOADED
  }

  get id(): string {
    return this.props.id
  }

  snapshot(): Readonly<StorageProps> {
    return { ...this.props }
  }
}
