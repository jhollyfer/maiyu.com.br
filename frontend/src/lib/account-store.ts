import { forgetListSearches } from './list-search'
import { localKeys, removeLocalItem } from './local-store'
import { UPLOAD_RESUME_PREFIX } from './upload-resume'

/** Every key under it belongs to the signed-in account, and leaves with it. */
const PREFIX = 'account:'

/**
 * The kit's own families that carry data of the account under a key born before this file: the
 * upload resume keeps the file name, its size and an open multipart.
 */
const KIT_PREFIXES: ReadonlyArray<string> = [UPLOAD_RESUME_PREFIX]

/**
 * What `localStorage` keeps of the **signed-in account**, as opposed to the device.
 *
 * Theme, an open panel, the columns of a table are the device's and survive the sign-out. A chat
 * history, a draft, the resume of an upload, a filter keyed by a record tell the next person at
 * this browser what the previous one opened: they are the account's, and the sign-out removes them
 * (`mutations/account.ts`). The `QueryClient.clear()` there already empties the memory; this
 * empties the disk, and the `sessionStorage` of the tab with it (the search each listing was left
 * with, `lib/list-search.ts`).
 *
 * **Every change of account calls `clear()`, not only the sign-out**: the session that expires in
 * the middle of the use (`routes/_private/-use-session-expiry-redirect.ts`) and the sign-in, before
 * the new account is read. Whoever lets the session expire never clicked "Sair", and the next person
 * at the browser would find the drafts of the previous one.
 *
 * The family is known by the **key**, not by a registry filled when a module loads: the store of a
 * screen the person did not open in this page load would not have registered itself, and its key,
 * written yesterday, would stay. So a key of the account is born from `AccountStore.key()`, and
 * `clear()` removes the prefix whole (base: lowcodejs `lib/local-store.ts`, `clearAccountStore`,
 * which lists the families by hand; `DECISIONS.md` #1211).
 */
export class AccountStore {
  /** `account:<family>`, or `account:<family>:<suffix>` for one key per record. */
  static key(family: string, suffix?: string): string {
    const base = PREFIX.concat(family)
    if (suffix === undefined) return base

    return `${base}:${suffix}`
  }

  /** Removes every key of the account. The sign-out, the expired session and the sign-in call it. */
  static clear(): void {
    for (const prefix of [PREFIX, ...KIT_PREFIXES]) {
      for (const key of localKeys(prefix)) removeLocalItem(key)
    }
    forgetListSearches()

    AccountStore.#announce()
  }

  /**
   * A `LocalStore` this tab already read keeps the value in memory, and the sign-out navigates
   * without a reload: the browser only fires `storage` in the **other** tabs, so this one gets the
   * event by hand. `key: null` is what the platform sends for a cleared storage, and every
   * subscribed store reads again (`LocalStore.#onStorage`).
   */
  static #announce(): void {
    try {
      globalThis.window.dispatchEvent(
        new StorageEvent('storage', { key: null }),
      )
    } catch {
      // No `window` (SSR, a script): there is no store subscribed to tell.
    }
  }
}
