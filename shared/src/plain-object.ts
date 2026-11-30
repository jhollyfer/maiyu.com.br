/**
 * Reading and copying a plain object, for the code that holds `unknown` (a parsed JSON, a module
 * namespace, a Tiptap node) or a typed payload it must hand on without some keys. One home for the
 * guard the kit's scripts and components each wrote (`typescript.md` §2 and §6): narrowing by
 * `typeof`, never `as`.
 */
export class PlainObject {
  /** An object that is not `null` nor an array: its keys can be read as `unknown`. */
  static readonly is = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

  /** The value at `key` when `value` is an object; anything else is `undefined`. */
  static field(value: unknown, key: string): unknown {
    if (!PlainObject.is(value)) return undefined
    return value[key]
  }

  /**
   * A shallow copy of `value` without `keys`, with the precise type (`Omit<T, K>`).
   *
   * For the field the validator delivers and the model does not declare (`passwordConfirmation`)
   * and what the server decides on its own (`role`): Lucid's `merge` refuses a key the model does
   * not declare, and destructuring to discard a key leaves a variable no one reads, which
   * `no-unused-vars` reports. Port of the simple-hub `features/_shared.payload.ts`.
   */
  static omit<T extends object, K extends keyof T>(
    value: T,
    keys: ReadonlyArray<K>,
  ): Omit<T, K> {
    const copy: Omit<T, K> = { ...value }

    for (const key of keys) Reflect.deleteProperty(copy, key)

    return copy
  }
}
