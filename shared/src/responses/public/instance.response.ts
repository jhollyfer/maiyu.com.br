import { z } from '../../validator.js'

/**
 * Which build is running (DECISIONS.md #963): the commit, the moment of the build and the environment,
 * the proof that a merge became the deploy (`_standards/tooling.md` §10.1). `null` where the image was
 * built without the value: the answer then says "unknown", never a made-up version. Port of the
 * lowcodejs `GET /version`.
 */
export const PublicInstanceVersionResponse = z.object({
  commit: z.string().nullable(),
  buildTime: z.string().nullable(),
  environment: z.string(),
})

export type PublicInstanceVersionResponse = z.infer<
  typeof PublicInstanceVersionResponse
>
