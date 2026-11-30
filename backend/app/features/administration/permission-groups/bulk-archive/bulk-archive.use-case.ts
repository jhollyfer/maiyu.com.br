import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type Actor,
  type AdministrationPermissionGroupBulkArchiveResponse,
  type Either,
  type Merge,
} from '@maiyu/shared'

import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import type { PermissionGroupSlugTaken } from '#domain/permission-group/permission-group.errors'
import HTTPException from '#exceptions/http.exception'
import { PermissionSecurity } from '#features/_shared.permission-security'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { ClockContract } from '#services/clock/clock.contract'
import type { AdministrationPermissionGroupBulkArchivePayload } from '#validators/administration/permission-groups.validator'

type Payload = Merge<
  AdministrationPermissionGroupBulkArchivePayload,
  { actor: Actor }
>
type Response = Either<
  HTTPException,
  AdministrationPermissionGroupBulkArchiveResponse
>

/**
 * Many groups to the trash at once (DECISIONS.md #1165). A batch never refuses as a whole
 * (`_standards/backend.md` §4.8): it skips, one by one, what the single `archive` would refuse
 * (`PermissionGroup.archivableBy`, the same rule as `PermissionGroupPolicy`), so "select all" never
 * archives a system group, a group above the session, nor the group that gives the session its
 * management. An id of no live group is skipped too; `modified` counts only what went.
 *
 * The groups are judged in the order of `ids`, each against the session's groups that are left: of
 * two groups that both give the session its management, the first goes and the second stays.
 *
 * The lock every permission change takes (`lockForChange`), the reads, the judgement and every
 * write go in one unit of work (`_standards/domain.md` §6, DECISIONS.md #1169, #1170): all the
 * groups go to the trash or none does, and a second batch or a single change, of this session or of
 * another manager, waits and is judged over what this one left. Two batches with the same ids in
 * opposite order never hold each other's rows: the second starts after the first ended.
 */
@inject()
export default class AdministrationPermissionGroupBulkArchiveUseCase {
  constructor(
    private readonly groups: PermissionGroupRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {}

  async execute({ actor, ids }: Payload): Promise<Response> {
    try {
      const now = this.clock.now().toJSDate()
      const order = [...new Set(ids)]

      const written = await this.unitOfWork.run<
        PermissionGroupSlugTaken,
        ReadonlyArray<PermissionGroup>
      >(async () => {
        await this.groups.lockForChange()
        let held = await this.groups.heldBy(actor.id)
        const manager = PermissionGroup.capability(actor, held)
        const found = await this.groups.findManyWritable(order)
        const candidates = found.toSorted(
          (one, other) => order.indexOf(one.id) - order.indexOf(other.id),
        )

        const targets: Array<PermissionGroup> = []
        for (const group of candidates) {
          if (group.archivableBy(manager, held).isLeft()) continue
          if (group.archive(now).isLeft()) continue

          const saved = await this.groups.save(group)
          if (saved.isLeft()) return left(saved.value)

          held = held.filter((mine) => mine.id !== group.id)
          targets.push(group)
        }

        return right(targets)
      })
      if (written.isLeft()) return left(this.failure(written.value))

      for (const group of written.value)
        PermissionSecurity.group(
          group.id,
          PermissionSecurity.REASONS.GROUP_ARCHIVED,
        )

      return right({ modified: written.value.length })
    } catch (error) {
      return left(this.failure(error))
    }
  }

  private failure(cause: unknown): HTTPException {
    HttpContext.getOrFail().logger.error(
      { err: cause },
      '[administration/permission-groups > bulk-archive][error]',
    )

    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_PERMISSION_GROUP_BULK_ARCHIVE_ERROR',
    )
  }
}
