import { BASE_URL } from '#/integrations/tanstack-query/http'

/**
 * A file's download address, for an `<a href>` (`_standards/frontend.md` §4).
 *
 * **Never by `fetch`**: `GET /storages/:id/download` answers `302` to a temporary bucket URL, and
 * `fetch` would follow the redirect and bring the binary into JavaScript, where it could only
 * become a `blob:` and a synthetic click, with the original name lost along the way. Leaving the
 * navigation to the browser is what makes the bucket's `Content-Disposition` apply. The lint
 * refuses the `fetch` (`STORAGE_DOWNLOAD` in `eslint.config.js`).
 *
 * The route requires a session, and the `<a href>` keeps working because same-site navigation
 * sends the cookie; on a page without a session the click answers 401, which is the correct
 * behavior. One address for every screen that links a file (the listing, the detail, an
 * attachment row): two copies diverge at the first change to the path. From the adacaibs
 * `storages/-download.ts`.
 */
export class StorageDownload {
  static href(id: string): string {
    return `${BASE_URL}/storages/${encodeURIComponent(id)}/download`
  }
}
