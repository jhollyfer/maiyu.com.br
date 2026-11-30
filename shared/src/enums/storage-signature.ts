/**
 * One sequence of bytes at a position of the object: `{ offset: 0, bytes: [0x89, 0x50] }` reads
 * "the object starts with 89 50".
 */
export type ByteSequence = {
  readonly offset: number
  readonly bytes: ReadonlyArray<number>
}

/**
 * The signature (magic bytes) of a file type: the `Content-Type` and the extension are the
 * client's declaration, and the content is what proves it (`_standards/backend.md` §5.4). A list of
 * alternatives; each alternative is a list of sequences that must **all** match, and the type
 * matches when some alternative does.
 */
export type StorageSignature = ReadonlyArray<ReadonlyArray<ByteSequence>>

/** A file type the upload accepts: the extension of its object key and the signature. */
export type StorageType = {
  readonly extension: string
  readonly signature: StorageSignature
}

/** The writing of a signature without a hand-typed byte table. */
export class Signature {
  /** `text` as bytes at `offset`: the readable part of a signature (`%PDF-`, `RIFF`). */
  static ascii(text: string, offset: number = 0): ByteSequence {
    return {
      offset,
      bytes: Array.from(text, (char) => char.charCodeAt(0)),
    }
  }

  /** The bytes as they are, at `offset`. */
  static bytes(bytes: ReadonlyArray<number>, offset: number = 0): ByteSequence {
    return { offset, bytes }
  }
}

/**
 * The signatures a whole family of formats shares, for the type the project adds in
 * `storage-mimetype.project.ts`: an Office Open XML or OpenDocument file (`.docx`, `.xlsx`,
 * `.pptx`, `.odt`) is a ZIP, and an old Office file (`.doc`, `.xls`, `.ppt`) is a Compound File.
 * The family proves the container, not what is inside it: enough to keep an HTML or an executable
 * from passing as a spreadsheet. From the lowcodejs `SIGNATURE_FAMILY`.
 */
export const STORAGE_SIGNATURE_FAMILY = {
  /** `PK\x03\x04`, the local file header a non-empty archive starts with. */
  ZIP: [[Signature.bytes([0x50, 0x4b, 0x03, 0x04])]],
  /** The Compound File Binary header. */
  CFB: [[Signature.bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])]],
} as const satisfies Readonly<Record<string, StorageSignature>>
