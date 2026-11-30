import type {
  StoragesFilePublicResponse,
  StoragesFileUploadResponse,
} from '@maiyu/shared'

import type { Storage } from '#domain/storage/storage.entity'
import type {
  PresignedPart,
  UploadedPart,
} from '#services/multipart/multipart.contract'

/** What the client needs to upload the file, before becoming a response. */
export type FileUploadPlan = {
  readonly storage: Storage
  /** The read URL; absent when the record has just been born. */
  readonly url?: string
  readonly uploadId: string | null
  readonly partSize: number
  readonly totalParts: number
  readonly parts: ReadonlyArray<PresignedPart>
  readonly uploaded: ReadonlyArray<UploadedPart>
}

/**
 * A file already signed for reading (`StorageContract.withUrl`): what the public projection reads
 * from it. The staff record and the entity snapshot with its `url` both fit.
 */
export type SignedFile = {
  readonly id: string
  readonly originalName: string
  readonly mimetype: string
  readonly size: number
  readonly url: string
}

/**
 * The upload plan in the shape of the `shared/` response (`_standards/architecture.md`
 * §10): the presenter is typed by the same schema that OpenAPI and the frontend read.
 * It is the same shape in `POST /storages` and in `GET /storages/:id/parts`: starting and
 * resuming an upload are the same question.
 */
export class FilePresenter {
  /**
   * The file as a public route answers it (`StoragesFilePublicResponse`): field by field, so
   * what the source carries besides the allowlist (`path`, `filename`, `uploadId`) never crosses.
   * One projection for every public presenter: a copy per resource is where one of them starts
   * leaking the `path`. `null` stays `null`, for the optional cover.
   */
  static public(file: SignedFile): StoragesFilePublicResponse
  static public(file: SignedFile | null): StoragesFilePublicResponse | null
  static public(file: SignedFile | null): StoragesFilePublicResponse | null {
    if (!file) return null

    return {
      id: file.id,
      originalName: file.originalName,
      mimetype: file.mimetype,
      size: file.size,
      url: file.url,
    }
  }

  /** The gallery reduced, in the order it came (`Positions.pivotIds`). */
  static publicList(
    files: ReadonlyArray<SignedFile>,
  ): StoragesFilePublicResponse[] {
    return files.map((file) => FilePresenter.public(file))
  }

  static upload(plan: FileUploadPlan): StoragesFileUploadResponse {
    const file = plan.storage.snapshot()

    return {
      storage: {
        id: file.id,
        filename: file.filename,
        originalName: file.originalName,
        mimetype: file.mimetype,
        size: file.size,
        path: file.path,
        status: file.status,
        uploadId: file.uploadId,
        partSize: file.partSize,
        createdAt: file.createdAt?.toISOString() ?? null,
        updatedAt: file.updatedAt?.toISOString() ?? null,
        deletedAt: file.deletedAt?.toISOString() ?? null,
        url: plan.url,
      },
      uploadId: plan.uploadId,
      partSize: plan.partSize,
      totalParts: plan.totalParts,
      parts: [...plan.parts],
      uploaded: [...plan.uploaded],
    }
  }
}
