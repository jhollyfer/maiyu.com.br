/**
 * The `/revision.txt` of the frontend: the commit of the build that is answering, the pair of the
 * API's `GET /version` (`_standards/architecture.md` §7, DECISIONS.md #1146). The production check
 * (`scripts/prod-check.sh`) reads the **body** and compares it with the commit of the merge: the
 * previous container also answers 200, so a status alone does not prove the deploy.
 *
 * Its own module, with no `#/env` nor Paraglide, like `security-txt.ts`. Without a commit there is
 * no file: 404, and never a 200 with a placeholder a check could take for an answer. `no-store`,
 * because a cached revision is the one thing this route must never serve
 * (_doc-lib/tanstack-start.md#guide/server-routes,
 * https://raw.githubusercontent.com/tanstack/router/main/docs/start/framework/react/guide/server-routes.md).
 */
export class Revision {
  static response(commit: string | undefined): Response {
    if (!commit) return new Response('Not found', { status: 404 })

    return new Response(`${commit}\n`, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  }
}
