import { fromAny } from '@total-typescript/shoehorn'

import type { Resource } from './invalidate'

/**
 * The resource the kit's own tests name. `Resource` is the set of families of the **project's**
 * `_query-keys.ts`, which the kit does not know: a literal here would only compile in the project
 * that has that family. Every test that uses it mocks the map or the invalidation, so the name only
 * has to be a string that travels unchanged; `fromAny` says so once, here
 * (`_standards/frontend.md` §11.1).
 */
export const TEST_RESOURCE = fromAny<Resource, string>('account')
