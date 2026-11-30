import { createHash } from 'node:crypto'

import type { StorageMimetype } from '@maiyu/shared'

import {
  StorageContract,
  type StorageDownload,
  type StorageMetadata,
  type StorageTenant,
} from '#services/storage/storage.contract'

const PNG_HEAD = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
])

/**
 * The in-memory bucket, for the unit test. It honors the same contract as
 * `StorageService`: the test arranges what the bucket "received" with `put` and reads
 * what was deleted in `discarded`.
 */
export class StorageFake extends StorageContract {
  readonly discarded: string[] = []
  /** What the application wrote (`write`), by key: the test reads the bytes and the type. */
  readonly written = new Map<
    string,
    { readonly bytes: Uint8Array; readonly mimetype: string }
  >()
  private readonly contents = new Map<string, Uint8Array>()
  /** The keys `copy` wrote, in order: the sealed copies of `complete`. */
  readonly copied: string[] = []
  private readonly objects = new Map<string, StorageMetadata>()
  private readonly heads = new Map<string, Uint8Array>()
  private keys = 0

  /**
   * Test arrangement: the object the client uploaded. Without `head`, the content is a
   * PNG, the type of the test files.
   */
  put(
    path: string,
    metadata: StorageMetadata,
    head: Uint8Array = PNG_HEAD,
  ): this {
    this.objects.set(path, metadata)
    this.heads.set(path, head)
    return this
  }

  /** Test arrangement: the whole content of an object, what `read` returns. */
  putBytes(path: string, bytes: Uint8Array): this {
    this.objects.set(path, { contentLength: bytes.byteLength })
    this.heads.set(path, bytes.subarray(0, 12))
    this.contents.set(path, bytes)
    return this
  }

  read(path: string): Promise<Uint8Array> {
    const bytes = this.contents.get(path)
    if (!bytes)
      return Promise.reject(
        new Error(`object missing from the bucket: ${path}`),
      )

    return Promise.resolve(bytes)
  }

  write(path: string, bytes: Uint8Array, mimetype: string): Promise<void> {
    this.written.set(path, { bytes, mimetype })
    this.putBytes(path, bytes)

    return Promise.resolve()
  }

  head(path: string): Promise<Uint8Array> {
    const head = this.heads.get(path)
    if (!head)
      return Promise.reject(
        new Error(`object missing from the bucket: ${path}`),
      )

    return Promise.resolve(head)
  }

  /** The digest of what `put` stored as the start of the object, the whole content of a test file. */
  sha256(path: string): Promise<string> {
    const head = this.heads.get(path)
    if (!head)
      return Promise.reject(
        new Error(`object missing from the bucket: ${path}`),
      )

    return Promise.resolve(createHash('sha256').update(head).digest('hex'))
  }

  key(_mimetype: StorageMimetype, tenant: StorageTenant | null): string {
    this.keys += 1

    return `${this.prefix(tenant)}/fake-${this.keys}.bin`
  }

  metadata(path: string): Promise<StorageMetadata> {
    const metadata = this.objects.get(path)
    if (!metadata)
      return Promise.reject(
        new Error(`object missing from the bucket: ${path}`),
      )

    return Promise.resolve(metadata)
  }

  protected freshName(): string {
    this.keys += 1

    return `sealed-${this.keys}`
  }

  /** Like `CopyObject`: rejects on a missing source, keeps it, overwrites the destination. */
  copy(source: string, destination: string): Promise<void> {
    const metadata = this.objects.get(source)
    const head = this.heads.get(source)
    if (!metadata || !head)
      return Promise.reject(
        new Error(`object missing from the bucket: ${source}`),
      )

    this.copied.push(destination)
    this.objects.set(destination, metadata)
    this.heads.set(destination, head)
    const bytes = this.contents.get(source)
    if (bytes) this.contents.set(destination, bytes)

    return Promise.resolve()
  }

  discard(path: string): Promise<void> {
    this.discarded.push(path)
    this.objects.delete(path)
    this.contents.delete(path)

    return Promise.resolve()
  }

  signedUrl(path: string): Promise<string> {
    return Promise.resolve(`https://bucket.test/${path}?signed`)
  }

  signedDownload(file: StorageDownload): Promise<string> {
    return Promise.resolve(
      `https://bucket.test/${file.path}?download=${encodeURIComponent(file.originalName)}`,
    )
  }

  contentDisposition(originalName: string): string {
    return `attachment; filename="${originalName}"`
  }
}
