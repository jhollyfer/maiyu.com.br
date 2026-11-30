/**
 * The `pattern:check` rules over the route table and the authorization of a controller
 * (DECISIONS.md #987): a controller that no route reaches and a per-record route without
 * `ctx.bouncer`. Apart from `pattern-check.rules.ts` only by size; the engine adds them to the
 * catalog, and the project still edits nothing here (its list is `BOUNCER_REQUIRED`, in
 * `scripts/pattern-check.config.ts`).
 */
import {
  PatternRules,
  type Rule,
  type SourceFile,
  type TreeRule,
} from './pattern-check.rules.ts'

const SPEC = /\.(unit|e2e)\.spec\.ts$|\.test\.tsx?$/
const CONTROLLER = /^backend\/app\/features\/.+\.controller\.ts$/

/**
 * A controller with a per-record rule that is not only ownership, so it answers only after the
 * policy's `ctx.bouncer` check (`backend.md` §4.6). The project lists its own in
 * `scripts/pattern-check.config.ts` (`BOUNCER_REQUIRED`), with the reason.
 */
export type BouncerRequiredEntry = {
  readonly file: string
  readonly reason: string
}

export class RouteRules {
  /**
   * The key of a controller in the index `#generated/controllers` builds from `app/features/`: every
   * folder in camel case and the file in Pascal case, without `.controller.ts`
   * (`account/profile/update/update.controller.ts` → `controllers.account.profile.update.Update`,
   * `health-check.controller.ts` → `controllers.HealthCheck`). `null` outside `app/features/`.
   */
  static controllerKey(path: string): string | null {
    const match = /^backend\/app\/features\/(.+)\.controller\.ts$/.exec(path)
    if (!match?.[1]) return null
    const parts = match[1].split('/')
    const file = parts.pop() ?? ''
    const camel = (segment: string) => {
      const pascal = PatternRules.pascal(segment)
      return pascal.charAt(0).toLowerCase() + pascal.slice(1)
    }

    return ['controllers', ...parts.map(camel), PatternRules.pascal(file)].join(
      '.',
    )
  }

  /**
   * The controllers of `app/features/` that no file of `start/` references by the generated key
   * (`backend.md` §1.2). An identifier boundary and not `includes`: `controllers.account.Show` would
   * match inside `controllers.account.ShowAll`, and a controller no route reaches would pass.
   */
  static unroutedControllers(
    files: ReadonlyArray<SourceFile>,
  ): ReadonlyArray<string> {
    const routes = files
      .filter((file) => /^backend\/start\/.+\.ts$/.test(file.path))
      .filter((file) => !SPEC.test(file.path))
      .map((file) => PatternRules.uncommented(file.text))
      .join('\n')
    if (!routes) return []

    return files
      .filter((file) => !SPEC.test(file.path))
      .flatMap((file) => {
        const key = RouteRules.controllerKey(file.path)
        if (!key) return []
        const reference = new RegExp(
          `${key.replace(/\./g, '\\.')}(?![A-Za-z0-9_$])`,
        )
        if (reference.test(routes)) return []

        return [file.path]
      })
  }

  /** The source authorizes through the Bouncer: `bouncer.with(...)` or a `bouncer.<check>(...)`. */
  static usesBouncer(text: string): boolean {
    return /\bbouncer\s*\.\s*(?:with\(|(?:authorize|allows|denies|execute)\()/.test(
      PatternRules.uncommented(text),
    )
  }

  /**
   * The kit controllers that authorize per record (the storage and the charge policies). Checked only
   * where the file exists: a block left off takes its controllers away (`kit-manifest.mjs`).
   */
  static readonly KIT_BOUNCER_REQUIRED: ReadonlyArray<BouncerRequiredEntry> = [
    ...['complete', 'parts', 'show', 'delete', 'download'].map((action) => ({
      file: `backend/app/features/storages/files/${action}/${action}.controller.ts`,
      reason: 'the StoragePolicy decides who reads or writes the file',
    })),
    ...['receipt', 'refund', 'reject', 'confirm'].map((action) => ({
      file: `backend/app/features/payments/charges/${action}/${action}.controller.ts`,
      reason: 'the ChargePolicy decides who attaches or reviews the charge',
    })),
  ]

  /**
   * The rule over the controllers that must call `ctx.bouncer` (`backend.md` §4.6): the kit's own and
   * the ones the project lists. The reason of the entry goes into the finding.
   */
  static bouncerRequired(
    entries: ReadonlyArray<BouncerRequiredEntry>,
  ): ReadonlyArray<Rule> {
    const all = [...RouteRules.KIT_BOUNCER_REQUIRED, ...entries]
    if (all.length === 0) return []
    const listed = (path: string) => all.find((entry) => entry.file === path)

    return [
      {
        id: 'bouncer-required',
        section: 'backend.md §4.6',
        message:
          'a route with a per-record rule authorizes in the controller with `ctx.bouncer.with(Policy).authorize(...)` before it answers',
        scope: CONTROLLER,
        exclude: SPEC,
        lines: (file) =>
          PatternRules.whole(
            listed(file.path) !== undefined &&
              !RouteRules.usesBouncer(file.text),
          ),
        detail: (file) => listed(file.path)?.reason ?? '',
      },
    ]
  }

  /** The whole-tree rule: what is missing is the route, so the finding names the controller. */
  static readonly CONTROLLER_WITHOUT_ROUTE: TreeRule = {
    id: 'controller-without-route',
    section: 'backend.md §1.2',
    message:
      'no file of `start/` references this controller by its `#generated/controllers` key: register the route, or delete the action folder (unreachable code drifts from the standard while nobody looks)',
    paths: (files) => RouteRules.unroutedControllers(files),
  }
}
