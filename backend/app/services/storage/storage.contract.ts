import { posix } from 'node:path'

import type { StorageMimetype } from '@maiyu/shared'

/** What the bucket knows about an object: what the upload confirmation checks. */
export type StorageMetadata = {
  readonly contentLength: number
  readonly etag?: string
}

/** The file, only by what the bucket needs to sign the download URL. */
export type StorageDownload = {
  readonly path: string
  readonly mimetype: string
  readonly originalName: string
}

export type StorageTenant = {
  readonly slug: string
  readonly id: string
}

/**
 * The bucket contract (_standards/solid.md §2): external I/O.
 *
 * `abstract class` and not `type`: it serves as a container token and as a type at the same
 * time. The concrete one is `StorageService`, bound in `providers/storage.provider.ts`;
 * use cases depend only on this, and the unit test passes the `StorageFake`.
 *
 * It only talks about objects, by `path`. The `storages` row belongs to the `StorageRepository`.
 */
export abstract class StorageContract {
  /**
   * The key for a new object, under `tenant-slug/tenant-id/` or `platform/` (DECISIONS.md #390).
   * Existing objects are addressed by the path stored on their row.
   */
  abstract key(mimetype: StorageMimetype, tenant: StorageTenant | null): string
  /** What the bucket knows about the object: size and `ETag`. */
  abstract metadata(path: string): Promise<StorageMetadata>
  /**
   * The first bytes of the object (`STORAGE_SIGNATURE_BYTES`), to check the type by
   * content and not by what the client declared.
   */
  abstract head(path: string): Promise<Uint8Array>
  /**
   * The SHA-256 of the whole object, in lowercase hex: what tells two uploads of the same file apart
   * from two different files (a payment receipt pays one charge only, DECISIONS.md #400).
   */
  abstract sha256(path: string): Promise<string>
  /**
   * The whole object, in memory. Only for a file already bounded in size by whoever calls (the
   * `optimize-image` job reads only up to its own ceiling, DECISIONS.md #968): the upload itself
   * never passes the binary through the application.
   */
  abstract read(path: string): Promise<Uint8Array>
  /**
   * Writes an object the application produced (the web version of an image), replacing whatever
   * is at that key. It never writes the key of the original a row points to: the web key is the
   * original's plus `.web.webp`, the row moves to it afterwards, and two runs of the same file write
   * the same bytes to the same key, the one the winner's row points to (DECISIONS.md #968).
   */
  abstract write(
    path: string,
    bytes: Uint8Array,
    mimetype: string,
  ): Promise<void>
  /** Deletes the binary from the bucket. */
  abstract discard(path: string): Promise<void>
  /**
   * Copies the object to `destination` inside the same bucket. Rejects when the
   * source is missing and overwrites the destination
   * (_doc-lib/flydrive.md#disk_api, https://flydrive.dev/docs/disk_api).
   */
  abstract copy(source: string, destination: string): Promise<void>
  /** A fresh file name for a copy: never repeats, carries no extension. */
  protected abstract freshName(): string
  /** The signed read URL, derived from `path` on every read of the record. */
  abstract signedUrl(path: string): Promise<string>
  /** A temporary URL that delivers the file with the original name. */
  abstract signedDownload(file: StorageDownload): Promise<string>
  /** The `Content-Disposition` header of a download, with the original name. */
  abstract contentDisposition(originalName: string): string

  /**
   * Copies the object to a fresh key in the same folder, with the same extension,
   * and returns that key; the source stays (DECISIONS.md #951).
   *
   * The single-part URL signed on `POST /storages` keeps writing to the staged key
   * until it expires, so checking the bytes there and serving them from there lets
   * the client swap what was checked (a PNG confirmed, then HTML over it). The copy
   * is what `complete` checks and what the row keeps: no URL was ever signed for it.
   * Two concurrent callers each get their own copy; the claim decides which survives.
   */
  async seal(path: string): Promise<string> {
    const sealed = posix.join(
      posix.dirname(path),
      `${this.freshName()}${posix.extname(path)}`,
    )

    await this.copy(path, sealed)

    return sealed
  }

  protected prefix(tenant: StorageTenant | null): string {
    if (tenant === null) return 'platform'

    return `${tenant.slug}/${tenant.id}`
  }

  /**
   * The single point of read signing: the file record with the `url` beside
   * the `path`. The repository returns the read without `url` (`_standards/architecture.md`
   * §2: no service inside it) and the use case signs through here, on every read.
   */
  async withUrl<TFile extends { readonly path: string }>(
    file: TFile,
  ): Promise<TFile & { readonly url: string }> {
    return { ...file, url: await this.signedUrl(file.path) }
  }

  /** `withUrl` of the optional attachment (avatar): without a file, it stays `null`. */
  async withOptionalUrl<TFile extends { readonly path: string }>(
    file: TFile | null,
  ): Promise<(TFile & { readonly url: string }) | null> {
    if (!file) return null

    return this.withUrl(file)
  }
}
