import router from '@adonisjs/core/services/router'

/** A registered route as the router lists it. */
export type RegisteredRoute = ReturnType<typeof router.toJSON>[string][number]

/**
 * The routes of the application as a spec walks them. A class with statics: a kit fixture has a
 * home like any other function (`_standards/typescript.md` §6).
 */
export class RouterFixtures {
  /**
   * Every registered route, the kit's and the project's, of every domain. `toJSON()` only lists
   * what was committed: the HTTP server commits when it boots (the functional suite), and the unit
   * suite starts none, so the routes are committed here. `commit()` does nothing the second time
   * (`scripts/openapi/emit.ts` calls it for the same reason).
   */
  static routes(): ReadonlyArray<RegisteredRoute> {
    router.commit()

    return Object.values(router.toJSON()).flat()
  }
}
