import { defineConfig, services } from '@adonisjs/drive'
import type { InferDriveDisks } from '@adonisjs/drive/types'
import type { S3ClientConfig } from '@aws-sdk/client-s3'

import env from '#start/env'

/**
 * File storage: one S3-compatible bucket, MinIO in dev and in the e2e, and in
 * production whatever `STORAGE_ENDPOINT` points to (`_standards/backend.md` §5.4,
 * `DECISIONS.md` #349).
 *
 * The upload is presigned multipart, and multipart is S3 API - the `fs` driver
 * does not have it, nor signed URLs (_doc-lib/flydrive.md#services/fs). So the
 * upload flow runs on `s3` in every environment that exercises it, and `fs` is
 * there for what only writes and reads bytes (a command, a seed on a machine
 * without MinIO) and for `drive.fake()` in the unit test.
 *
 * The credentials come from `STORAGE_*`, not from a per-vendor prefix: what
 * the code depends on is the protocol. R2, S3, Spaces, Linode and MinIO swap
 * places by changing `STORAGE_ENDPOINT`.
 */
export const bucket = env.get('STORAGE_BUCKET')

/**
 * How long, in milliseconds, opening the connection to the bucket may take. Five seconds is
 * far above a healthy handshake, even between regions, and short enough that a bucket that does
 * not answer frees the request instead of holding it.
 */
export const CONNECTION_TIMEOUT = 5_000

/**
 * How long, in milliseconds, one call to the bucket may take from the request until the response
 * headers arrive, sending the request body included: in `@smithy/node-http-handler` the timer starts
 * with the request and is cleared when the response comes in (after the body was written), so it does
 * not cover reading the response body (a `GetObject` stream). Two minutes, and not seconds: a server
 * side copy of a large object (the sealed copy of the single-part upload) only answers when it ends,
 * and an upload of the processed image sends its whole body inside the window.
 */
export const REQUEST_TIMEOUT = 120_000

/**
 * The bucket connection, exported because it has **two** consumers: the
 * FlyDrive below, and the `MultipartService`, which talks to the AWS SDK
 * directly - FlyDrive does not expose multipart (`CreateMultipartUpload` and company).
 *
 * One constant and not two `env` reads: two places reading the same
 * variables is where one of them gets forgotten the day the connection changes.
 */
export const clientConfig: S3ClientConfig = {
  credentials: {
    accessKeyId: env.get('STORAGE_KEY'),
    secretAccessKey: env.get('STORAGE_SECRET'),
  },
  region: 'auto',
  endpoint: env.get('STORAGE_ENDPOINT'),
  forcePathStyle: env.get('STORAGE_FORCE_PATH_STYLE') ?? false,

  // The SDK default is `WHEN_SUPPORTED`, and it breaks signed URLs: in presign
  // there is no body, so the checksum that goes into the query is the one of **zero bytes**
  // (`x-amz-checksum-crc32=AAAAAA==`). The browser sends the real file,
  // the bucket checks it against that value and refuses the `PUT`. With `WHEN_REQUIRED`
  // the checksum only enters where the operation requires it, and none of ours does.
  requestChecksumCalculation: 'WHEN_REQUIRED',

  // Every call to the bucket has a time ceiling (`_standards/backend.md` §5.3, §5.4). The SDK
  // default is **no timeout** (`connectionTimeout` and `requestTimeout` are 0 in
  // `NodeHttpHandlerOptions`), so a slow or hung bucket would hold the request and the socket pool
  // until the process fell over. The options object is the short form of `requestHandler`, which the
  // client turns into its `NodeHttpHandler` (_doc-lib/aws-sdk-s3.md#supplemental-docs/CLIENTS,
  // https://github.com/aws/aws-sdk-js-v3/blob/main/supplemental-docs/CLIENTS.md, "Node.js
  // `requestHandler`"); it lives here, and not as a `signal` per `send`, because this one object is
  // shared and FlyDrive takes no signal per call (_doc-lib/flydrive.md#services/s3).
  requestHandler: {
    connectionTimeout: CONNECTION_TIMEOUT,
    requestTimeout: REQUEST_TIMEOUT,
    // Without it, exceeding `requestTimeout` only logs a warning and the call keeps waiting
    // (`NodeHttpHandlerOptions.throwOnRequestTimeout`); with it, the call rejects with `TimeoutError`.
    throwOnRequestTimeout: true,
  },
}

/**
 * How long a read URL is valid.
 *
 * The disk is private, so there is no permanent address for an object: every
 * read comes out signed. Fifteen minutes covers the life of an open page without
 * leaving an address in circulation - a copied link expires before serving whoever
 * should not see it.
 *
 * It is also the signing window: `StorageService.signedUrl` signs with the date rounded down to
 * a multiple of this period, so every read inside the window gets the same URL and the browser
 * and the CDN reuse the cached image (`_standards/backend.md` §5.4). The URL expires at the end
 * of the next window, so it always lives between one and two periods.
 *
 * **This value has a counterpart in the frontend, and nothing links the two.** The signed
 * `url` travels inside the response, so the client cache stores it along: a query
 * with `staleTime` above this period serves an avatar with an expired URL, and the failure
 * shows up as a broken image, with no error anywhere. Today the client ceiling
 * is five minutes (`accountQueryOptions`), with the global at one. Lowering this
 * TTL, or raising that one, requires touching both - which is why the number is
 * written in both places instead of only here.
 */
/** In seconds, the unit of the presigner's `expiresIn`. */
export const URL_TTL = 15 * 60

/**
 * The per-file ceiling, in bytes. It comes from the environment and has no default: without the
 * variable the application does not even start (`start/env.ts`). The `size` column is
 * `bigint` precisely so as not to impose here a ceiling the operator did not ask for. Read here,
 * because ENV is read only in `config/` (`domain.md` §11.1, DECISIONS.md #314).
 */
export const UPLOAD_MAX_SIZE = env.get('UPLOAD_MAX_SIZE')

/**
 * `DRIVE_DISK` picks the disk, with no default in the code: which one an
 * environment uses is the operator's choice, and the boot stops without it
 * (_doc-lib/adonisjs.md#guides/digging-deeper/drive,
 * https://docs.adonisjs.com/guides/digging-deeper/drive). Every service any
 * environment uses is registered here, so switching is only the variable
 * (_doc-lib/flydrive.md#drive_manager).
 */
const driveConfig = defineConfig({
  default: env.get('DRIVE_DISK'),

  services: {
    // `private`, and therefore there is no `cdnUrl`: with the private disk FlyDrive's
    // `getUrl` no longer works, and every read is signed. Without this,
    // every object in the bucket is readable by whoever knows the address - including the
    // not yet confirmed upload and the file no row references.
    //
    // `supportsACL: false`: R2 does not implement the per-object ACL commands, and the
    // bucket being private is what keeps objects closed, not an ACL on each one
    // (_doc-lib/flydrive.md#services/s3, https://flydrive.dev/docs/services/s3).
    s3: services.s3({
      ...clientConfig,
      bucket,
      visibility: 'private',
      supportsACL: false,
    }),

    // Under `tmp/`, which the project never commits. No `serveFiles`: the files
    // are private, and the `fs` driver has no signed URL to read them by. A URL from this file
    // and not `app.tmpPath()`: `validators:check` imports the config outside the boot, where
    // `app` does not exist yet (_doc-lib/flydrive.md#services/fs, https://flydrive.dev/docs/services/fs).
    fs: services.fs({
      location: new URL('../tmp/uploads', import.meta.url),
      visibility: 'private',
      serveFiles: false,
    }),
  },
})

export default driveConfig

declare module '@adonisjs/drive/types' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type -- declaration merging requires `interface`, which adds no members here
  export interface DriveDisks extends InferDriveDisks<typeof driveConfig> {}
}
