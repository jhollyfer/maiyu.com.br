import { createHash, randomUUID } from 'node:crypto'

import { inject } from '@adonisjs/core'
import drive from '@adonisjs/drive/services/main'
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

import {
  STORAGE_SIGNATURE_BYTES,
  StorageTypeCatalog,
  type StorageMimetype,
} from '@maiyu/shared'

import { bucket, URL_TTL } from '#config/drive'
import {
  StorageContract,
  type StorageDownload,
  type StorageMetadata,
  type StorageTenant,
} from '#services/storage/storage.contract'

/**
 * Everything involving the bucket: the key under which the file lives, what the
 * bucket knows about it, the signed URLs and how the binary leaves the scene. The row
 * in `storages` and whoever references it belong to the `StorageRepository`.
 *
 * The binary does **not** pass through here: it goes from the browser straight to the
 * bucket by signed URL. What crosses this layer is metadata.
 *
 * The S3 client comes from the container (`providers/storage.provider.ts`), the same one the
 * `MultipartService` uses: the read URL needs the presigner's `signingDate`, which FlyDrive's
 * `getSignedUrl` does not pass on (it forwards only `expiresIn`).
 */
@inject()
export default class StorageService extends StorageContract {
  constructor(private readonly client: S3Client) {
    super()
  }

  /**
   * The key under which the object will live in the bucket.
   *
   * A uuid plus the extension of the declared type. The name the user sent stays
   * only in `originalName`, as a label, and **never** becomes a path: it is
   * third-party text, and a path built from third-party text is how one writes
   * over somebody else's file.
   *
   * The extension comes from the `mimetype` and not from the sent name because the name is not
   * a trustworthy source - `foto.png` can be a pdf. The `mimetype` is the same value
   * the URL is signed with, so what the bucket accepts and what the key says
   * cannot diverge.
   */
  key(mimetype: StorageMimetype, tenant: StorageTenant | null): string {
    return `${this.prefix(tenant)}/${this.freshName()}.${StorageTypeCatalog.extension(mimetype)}`
  }

  protected freshName(): string {
    return randomUUID()
  }

  /**
   * `CopyObject` inside the bucket: the bytes never cross this application. It
   * throws when the source is missing and overwrites the destination
   * (_doc-lib/flydrive.md#disk_api, https://flydrive.dev/docs/disk_api).
   */
  async copy(source: string, destination: string): Promise<void> {
    await drive.use().copy(source, destination)
  }

  /**
   * What the bucket knows about the object: size, type, `ETag`.
   *
   * It is with this that the upload confirmation checks what **actually** went up
   * against what the client declared when asking for the URLs.
   */
  async metadata(path: string): Promise<StorageMetadata> {
    return drive.use().getMetaData(path)
  }

  /**
   * The first bytes of the object: reads the start of the stream and closes it, without downloading the
   * rest of the file.
   */
  async head(path: string): Promise<Uint8Array> {
    const stream = await drive.use().getStream(path)
    const chunks: Uint8Array[] = []
    let read = 0

    try {
      for await (const chunk of stream) {
        // The stream yields `any`; with no encoding set, Node hands over `Buffer`, a `Uint8Array`.
        const piece: unknown = chunk
        if (!(piece instanceof Uint8Array))
          throw new TypeError(`object ${path} streamed a non-binary chunk`)
        chunks.push(piece)
        read += piece.byteLength

        if (read >= STORAGE_SIGNATURE_BYTES) break
      }
    } finally {
      stream.destroy()
    }

    return Buffer.concat(chunks).subarray(0, STORAGE_SIGNATURE_BYTES)
  }

  /**
   * The SHA-256 of the object, streamed through the hash: the bytes pass through memory a chunk at a
   * time and are never held whole. Meant for small files (a receipt), since it reads all of it.
   */
  async sha256(path: string): Promise<string> {
    const stream = await drive.use().getStream(path)
    const hash = createHash('sha256')

    for await (const chunk of stream) {
      const piece: unknown = chunk
      if (!(piece instanceof Uint8Array))
        throw new TypeError(`object ${path} streamed a non-binary chunk`)
      hash.update(piece)
    }

    return hash.digest('hex')
  }

  /**
   * The signed read URL, with a deadline: the disk is private, so no
   * record address authorizes anything on its own. It costs no network: the presigner
   * computes SigV4 locally.
   *
   * Stable inside the window (`_standards/backend.md` §5.4): it signs with the date rounded down
   * to a multiple of `URL_TTL` (`signingDate`) and lives until the end of the next window
   * (`expiresIn` counts from the signing date). Two reads of the same gallery inside the
   * window get the same URL, so the browser and the CDN serve the cached image instead of
   * downloading it again; the URL always has between one and two windows of life, which keeps
   * the client's `staleTime` below `URL_TTL` safe. The option is in the installed type
   * (`@smithy/types` `SigningArguments.signingDate`); the presigner's README
   * (_doc-lib/aws-sdk-s3.md#packages/s3-request-presigner,
   * https://github.com/aws/aws-sdk-js-v3/blob/main/packages/s3-request-presigner/README.md)
   * documents only `expiresIn` and the headers.
   */
  async signedUrl(path: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: bucket, Key: path }),
      { signingDate: this.windowStart(), expiresIn: 2 * URL_TTL },
    )
  }

  /** The start of the current signing window: `now()` rounded down to a multiple of `URL_TTL`. */
  private windowStart(): Date {
    const window = URL_TTL * 1000
    const now = this.now().getTime()

    return new Date(now - (now % window))
  }

  /** The clock of the window; a test stops it by overriding this method. */
  protected now(): Date {
    return new Date()
  }

  /** The whole object (_doc-lib/flydrive.md#disk_api, https://flydrive.dev/docs/disk_api, `getBytes`). */
  async read(path: string): Promise<Uint8Array> {
    return drive.use().getBytes(path)
  }

  /**
   * A new object with its type: the bucket serves it back with this `Content-Type`
   * (_doc-lib/flydrive.md#disk_api, `put` with `contentType`).
   */
  async write(
    path: string,
    bytes: Uint8Array,
    mimetype: string,
  ): Promise<void> {
    await drive.use().put(path, bytes, { contentType: mimetype })
  }

  /** Deletes the binary from the bucket. */
  async discard(path: string): Promise<void> {
    await drive.use().delete(path)
  }

  /**
   * A temporary URL that delivers the file with the original name.
   *
   * The `Content-Disposition` travels signed inside the URL itself, and it is the bucket
   * that returns it on download - which is why the binary does not need to cross this
   * application just to gain a header - if it crossed, each download would occupy
   * the application for the duration of the transfer.
   *
   * It expires in minutes because it is the address of an action, not of a resource: whoever
   * wants the file again asks for another.
   */
  async signedDownload(file: StorageDownload): Promise<string> {
    return drive.use().getSignedUrl(file.path, {
      expiresIn: '5 minutes',
      contentType: file.mimetype,
      contentDisposition: this.contentDisposition(file.originalName),
    })
  }

  /**
   * The `Content-Disposition` header of a download, with the original name.
   *
   * Two names in the same header because RFC 6266 asks for both: `filename=` only
   * carries ASCII and is what an old browser reads, and `filename*=UTF-8''` is what
   * preserves accents and cedillas. Sending only the second makes the file arrive with the
   * wrong name for whoever does not understand it; sending only the first loses the accent for
   * everyone.
   *
   * The ASCII fallback decomposes the accent and drops the diacritic (`ó` -> `o`) instead
   * of going through a slug normalization: a slug would swap the extension dot
   * for a hyphen, and `relatorio-2026-pdf` opens in no program.
   * Quotes and slash become `_` because they would escape the quoted header value.
   */
  contentDisposition(originalName: string): string {
    const ascii = originalName
      .normalize('NFD')
      // The diacritics NFD separated from the base letter.
      .replace(/[\u0300-\u036f]/g, '')
      // What is left outside printable ASCII, plus quotes and slash, which
      // would escape the quoted header value.
      .replace(/["\\]|[^\u0020-\u007e]/g, '_')

    return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(originalName)}`
  }
}
