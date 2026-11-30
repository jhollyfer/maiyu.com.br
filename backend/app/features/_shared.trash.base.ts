import { HttpContext } from '@adonisjs/core/http'

import {
  Left,
  TRASHED_MODE,
  left,
  right,
  type Either,
  type TrashedMode,
} from '@maiyu/shared'

import type { IdentifierPayload } from '#core/validator'
import type HTTPException from '#exceptions/http.exception'
import type { ClockContract } from '#services/clock/clock.contract'

/** The trash actions of `_standards/backend.md` §4.8 that act on one record. */
export const TRASH_ACTION = {
  ARCHIVE: 'archive',
  UNARCHIVE: 'unarchive',
  DELETE: 'delete',
} as const

export type TrashAction = (typeof TRASH_ACTION)[keyof typeof TRASH_ACTION]

/**
 * What the base needs from the entity: the three transitions, each holding its `Trash`
 * (`domain/shared/trash.value-object.ts`) and answering the refused fact as `left`.
 */
export type Trashable = {
  archive(at: Date): Either<unknown, unknown>
  unarchive(): Either<unknown, unknown>
  deletable(): Either<unknown, unknown>
}

/**
 * What the base needs from the resource repository. The lookup is `findWritable`, never
 * `findById` (`_standards/backend.md` §4.14): a parent tenant reads its children's rows and never
 * writes them, so a row the request may only read is a missing row here, the same 404. It
 * reaches both sides of the trash (`trashed`), or live and missing would fall into the same 404
 * and the 409 would never come.
 *
 * `save` is typed: a repository whose `save` answers a fact (`Promise<Either<Fact, void>>`, as
 * `UserRepository`) or nothing (`Promise<void>`) fits, and a `left` it answers is a write that did
 * not happen. `Promise<unknown>` does not fit: that is the shape that let a refused write answer
 * success. `delete` answers whether a row went: `false` (the row left between the lookup and the
 * delete) is the 404, never a 204 over nothing.
 */
export type TrashStore<Entity> = {
  findWritable(id: string, trashed: TrashedMode): Promise<Entity | null>
  save(entity: Entity): Promise<void | Either<unknown, unknown>>
  delete(entity: Entity): Promise<boolean>
}

/**
 * The `archive`, `unarchive` and `delete` of every resource with a trash, written once over the
 * repository and the entity (`_standards/backend.md` §4.8; template method, one inheritance
 * level, `_standards/domain.md` §11.1).
 *
 * The base keeps the flow: look the record up among the ones the request writes, on both sides of
 * the trash, let the entity decide, write, and log and translate the unexpected failure. Who may
 * call the action (the role, the policy) is not here: it stays in the controller and in the route
 * group (`delete` restricted by role, `_standards/backend.md` §4.8). The subclass of each action
 * injects the repository, the clock and the translator, names the `action`, and writes
 * `notFound()`, `conflict()` and `failure()` with literal arguments: that is where the OpenAPI
 * generator reads the `code` from. `output()` is
 * the response: the presenter for `archive`/`unarchive` (200 with the record), `null` for
 * `delete` (204).
 *
 * A write that did not happen never answers success: a `left` from `save` is `refused()`, which is
 * `failure()` (500) unless the subclass knows the fact, a thrown write is `failure()`, and a
 * `delete` that removed no row is `notFound()` (404).
 */
export abstract class TrashUseCaseBase<Entity extends Trashable, Output> {
  /** The entity transition of each action; `delete` asks whether the record may go. */
  private static readonly TRANSITIONS = {
    archive: (entity, at) => entity.archive(at),
    unarchive: (entity) => entity.unarchive(),
    delete: (entity) => entity.deletable(),
  } satisfies Record<
    TrashAction,
    (entity: Trashable, at: Date) => Either<unknown, unknown>
  >

  protected abstract readonly action: TrashAction
  /** `[<module>/<resource> > <action>][error]`. */
  protected abstract readonly logTag: string
  protected abstract readonly repository: TrashStore<Entity>
  protected abstract readonly clock: ClockContract

  protected abstract notFound(): HTTPException

  /** The 409 of the refused fact (`<RESOURCE>_ALREADY_ARCHIVED`, `<RESOURCE>_NOT_ARCHIVED`). */
  protected abstract conflict(): HTTPException

  protected abstract failure(): HTTPException

  protected abstract output(entity: Entity): Output

  async execute({
    id,
  }: IdentifierPayload): Promise<Either<HTTPException, Output>> {
    try {
      const entity = await this.repository.findWritable(id, TRASHED_MODE.WITH)
      if (!entity) return left(this.notFound())

      const moved = TrashUseCaseBase.TRANSITIONS[this.action](
        entity,
        this.clock.now().toJSDate(),
      )
      if (moved.isLeft()) return left(this.conflict())

      if (this.action === TRASH_ACTION.DELETE) {
        if (!(await this.repository.delete(entity)))
          return left(this.notFound())

        return right(this.output(entity))
      }

      const saved = await this.repository.save(entity)
      if (saved instanceof Left) return left(this.refused(saved.value))

      return right(this.output(entity))
    } catch (error) {
      HttpContext.getOrFail().logger.error({ err: error }, this.logTag)

      return left(this.failure())
    }
  }

  /**
   * The response when the repository answered the write with a fact: nothing was stored. By default
   * the fact is logged and the answer is `failure()` (500). The subclass of a resource whose natural
   * key is unique among the live ones overrides it for the `unarchive` that finds the key taken:
   * 409 `<RESOURCE>_<COL>_TAKEN` (`_standards/backend.md` §4.8), with literal arguments, and
   * `super.refused(fact)` for any other fact.
   */
  protected refused(fact: unknown): HTTPException {
    HttpContext.getOrFail().logger.error({ fact }, this.logTag)

    return this.failure()
  }
}
