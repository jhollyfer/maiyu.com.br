import { PROJECT_STORAGE_TYPES } from './storage-mimetype.project.js'
import {
  Signature,
  STORAGE_SIGNATURE_FAMILY,
  type ByteSequence,
  type StorageSignature,
  type StorageType,
} from './storage-signature.js'

export { PROJECT_STORAGE_TYPES, Signature, STORAGE_SIGNATURE_FAMILY }
export type { ByteSequence, StorageSignature, StorageType }

/**
 * The file types the kit accepts, each with the extension it gets in the object key and its
 * signature: one table, so a type never has one without the other
 * (`_standards/backend.md` §5.2, §5.4).
 *
 * The extension comes from the declared `mimetype`, not from the sent name: the name is
 * a third-party label, and `foto.png` can be a pdf. `image/svg+xml` is left out on
 * purpose: SVG carries `<script>`, and the browser would run it in the storage
 * origin.
 */
export const KIT_STORAGE_TYPES = {
  'image/jpeg': {
    extension: 'jpg',
    signature: [[Signature.bytes([0xff, 0xd8, 0xff])]],
  },
  'image/png': {
    extension: 'png',
    signature: [
      [Signature.bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ],
  },
  'image/webp': {
    extension: 'webp',
    signature: [[Signature.ascii('RIFF'), Signature.ascii('WEBP', 8)]],
  },
  'image/gif': {
    extension: 'gif',
    signature: [[Signature.ascii('GIF87a')], [Signature.ascii('GIF89a')]],
  },
  'application/pdf': {
    extension: 'pdf',
    signature: [[Signature.ascii('%PDF-')]],
  },
  'audio/mpeg': {
    extension: 'mp3',
    signature: [
      [Signature.ascii('ID3')],
      [Signature.bytes([0xff, 0xfb])],
      [Signature.bytes([0xff, 0xf3])],
      [Signature.bytes([0xff, 0xf2])],
    ],
  },
  'audio/mp4': {
    extension: 'm4a',
    signature: [[Signature.ascii('ftyp', 4)]],
  },
  'audio/ogg': { extension: 'ogg', signature: [[Signature.ascii('OggS')]] },
  'audio/wav': {
    extension: 'wav',
    signature: [[Signature.ascii('RIFF'), Signature.ascii('WAVE', 8)]],
  },
} as const satisfies Readonly<Record<string, StorageType>>

/**
 * Everything the upload accepts: the kit's types and then the project's
 * (`storage-mimetype.project.ts`, a point of extension that is born empty).
 */
const STORAGE_TYPES = { ...KIT_STORAGE_TYPES, ...PROJECT_STORAGE_TYPES }

export type StorageMimetype = keyof typeof STORAGE_TYPES

/**
 * What the catalog answers about a type, and the rule a type of the project answers to
 * (`_standards/backend.md` §5.4: the allowlist is kit + project, and every added type brings its
 * signature).
 */
export class StorageTypeCatalog {
  /** `type/subtype`, in lowercase, as the browser sends it in `File.type`. */
  static readonly MIMETYPE = /^[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/

  /** The extension of the object key: letters and digits, no dot and no separator. */
  static readonly EXTENSION = /^[a-z0-9]{1,10}$/

  /**
   * The types a browser runs or renders as a document: served from the storage origin they
   * would execute there, whatever the signature says.
   */
  static readonly ACTIVE =
    /(?:^text\/html$|[/+]xml$|(?:java|ecma)script$|^application\/x-httpd)/

  /** The fewest bytes a signature may check: one byte matches one file in 256. */
  static readonly SIGNATURE_MIN_BYTES = 2

  /** Narrows a text from outside (`File.type`, a stored row) to a type the upload accepts. */
  static isMimetype(value: string): value is StorageMimetype {
    return Object.hasOwn(STORAGE_TYPES, value)
  }

  /** The extension of the object key of an accepted type. */
  static extension(mimetype: StorageMimetype): string {
    return STORAGE_TYPES[mimetype].extension
  }

  /** The signature of a type; empty for a type the upload does not accept, which never confirms. */
  static signature(mimetype: string): StorageSignature {
    if (!StorageTypeCatalog.isMimetype(mimetype)) return []

    return STORAGE_TYPES[mimetype].signature
  }

  /** How many bytes at the start of the object are enough to check every signature of `types`. */
  static signatureBytes(types: Readonly<Record<string, StorageType>>): number {
    return Math.max(
      0,
      ...Object.values(types).flatMap((type) =>
        type.signature.flatMap((alternative) =>
          alternative.map(
            (sequence) => sequence.offset + sequence.bytes.length,
          ),
        ),
      ),
    )
  }

  /**
   * What is wrong with each type of `types`, as `<mimetype>: <problem>`, in the order declared.
   * The kit's test requires an empty list for the project's file; `kit` is the catalog a type may
   * not repeat.
   */
  static problems(
    types: Readonly<Record<string, StorageType>>,
    kit: Readonly<Record<string, StorageType>> = KIT_STORAGE_TYPES,
  ): Array<string> {
    return Object.entries(types).flatMap(([mimetype, type]) => {
      const problem = StorageTypeCatalog.problem(mimetype, type, kit)
      if (problem === null) return []

      return [`${mimetype}: ${problem}`]
    })
  }

  /**
   * Stops the module from loading when a type of the project's file breaks the rule: the process
   * (the API, the build of the frontend, the test run) fails to start and says which type and why.
   * Without it only the project's own test run would catch an active type or a one-byte signature,
   * and a deploy that skipped the tests would accept the upload.
   */
  static assertValid(types: Readonly<Record<string, StorageType>>): void {
    const problems = StorageTypeCatalog.problems(types)
    if (problems.length === 0) return

    throw new Error(`storage-mimetype.project.ts: ${problems.join('; ')}`)
  }

  /** The first problem of one type, or `null`. */
  private static problem(
    mimetype: string,
    type: StorageType,
    kit: Readonly<Record<string, StorageType>>,
  ): string | null {
    if (Object.hasOwn(kit, mimetype)) return 'already in the kit'
    if (!StorageTypeCatalog.MIMETYPE.test(mimetype)) return 'malformed mimetype'
    if (StorageTypeCatalog.ACTIVE.test(mimetype)) return 'active type'
    if (!StorageTypeCatalog.EXTENSION.test(type.extension))
      return 'malformed extension'
    if (!StorageTypeCatalog.inRange(type.signature))
      return 'signature out of range'
    if (!StorageTypeCatalog.proves(type.signature)) return 'no signature'

    return null
  }

  /** Every offset is a position and every byte is a byte. */
  private static inRange(signature: StorageSignature): boolean {
    return signature.every((alternative) =>
      alternative.every(
        (sequence) =>
          Number.isInteger(sequence.offset) &&
          sequence.offset >= 0 &&
          sequence.bytes.every(
            (byte) => Number.isInteger(byte) && byte >= 0 && byte <= 0xff,
          ),
      ),
    )
  }

  /** There is an alternative, and each one checks at least `SIGNATURE_MIN_BYTES` bytes. */
  private static proves(signature: StorageSignature): boolean {
    if (signature.length === 0) return false

    return signature.every(
      (alternative) =>
        alternative.reduce(
          (total, sequence) => total + sequence.bytes.length,
          0,
        ) >= StorageTypeCatalog.SIGNATURE_MIN_BYTES,
    )
  }
}

// Checked where the table is put together: a project's type that breaks the rule fails the boot.
StorageTypeCatalog.assertValid(PROJECT_STORAGE_TYPES)

/** The kit's types, in the order of the table. */
const KIT_STORAGE_MIMETYPES = Object.keys(KIT_STORAGE_TYPES).filter(
  (mimetype) => StorageTypeCatalog.isMimetype(mimetype),
)

/** Every accepted type: what the validators and the pickers (`accept`) read. */
export const STORAGE_MIMETYPES: ReadonlyArray<StorageMimetype> = Object.keys(
  STORAGE_TYPES,
).filter((mimetype) => StorageTypeCatalog.isMimetype(mimetype))

/**
 * What a Pix receipt can be: what a bank app exports, a screenshot or the PDF. It is cut from
 * the kit's types (never typed twice), so a type the upload stops accepting leaves the receipt
 * with it, and a type the project adds for its own screens does not become a receipt by accident.
 * The payer's picker (`accept`) and the receipt route both read this one list.
 */
export const RECEIPT_MIMETYPES = KIT_STORAGE_MIMETYPES.filter(
  (mimetype) => mimetype.startsWith('image/') || mimetype === 'application/pdf',
)

/**
 * How many bytes at the start of the object are enough to check the type: where the
 * longest signature ends (WebP and WAV, `RIFF....WEBP`, end at byte 12).
 */
export const STORAGE_SIGNATURE_BYTES =
  StorageTypeCatalog.signatureBytes(STORAGE_TYPES)
