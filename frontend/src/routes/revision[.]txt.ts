import { createFileRoute } from '@tanstack/react-router'

import { Revision } from '#/lib/revision'
import { readRuntimeEnv } from '#/lib/server-env'

/**
 * A server route like `robots.txt`, and not a `public/` file stamped by the build: `GIT_COMMIT` is
 * read inside the handler, so the image built without the argument still answers the commit the
 * hosting panel gives it (`GIT_COMMIT=$SOURCE_COMMIT` on Coolify), as the API's `GET /version`
 * does (`_standards/architecture.md` §7, _doc-lib/tanstack-start.md#guide/server-routes).
 */
export const Route = createFileRoute('/revision.txt')({
  server: {
    handlers: {
      GET: () => Revision.response(readRuntimeEnv(process.env).commit),
    },
  },
})
