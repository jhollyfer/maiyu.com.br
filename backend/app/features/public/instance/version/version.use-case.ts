import { inject } from '@adonisjs/core'

import {
  right,
  type Either,
  type PublicInstanceVersionResponse,
} from '@maiyu/shared'

import { InstanceConfig } from '#config/instance'
import type HTTPException from '#exceptions/http.exception'

type Response = Either<HTTPException, PublicInstanceVersionResponse>

/**
 * The build that is up (DECISIONS.md #963): the answer to "which version is running", which the image
 * tag cannot give when it is always `:latest`. It reads only the process configuration, no database
 * and no session, so it answers even when the rest is down. Port of the lowcodejs
 * `public/instance/version`.
 */
@inject()
export default class PublicInstanceVersionUseCase {
  constructor(private readonly instance: InstanceConfig) {}

  execute(): Promise<Response> {
    return Promise.resolve(
      right({
        commit: this.instance.commit,
        buildTime: this.instance.buildTime,
        environment: this.instance.environment,
      }),
    )
  }
}
