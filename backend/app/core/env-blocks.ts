import EnvSecrets, { type EnvSecretKey } from '#core/env-secrets'

/**
 * The blocks of `.env.example` that a project switches on by value (DECISIONS.md #417). Every
 * project has every key of the catalog; a block it does not use stays with empty values. A block
 * is on when its trigger key has a value, and then the rest of its keys must have one too.
 *
 * Why here and not in the schema: the schema only knows each key alone, and every key of a block
 * is optional there, because empty is the right value of a block that is off. Checked at boot, a
 * half-filled block stops the application naming the empty key, instead of failing on the first
 * e-mail (`_standards/backend.md` §6.2).
 */
const BLOCKS = [
  {
    name: 'mail',
    trigger: 'SMTP_HOST',
    required: ['SMTP_FROM', 'SMTP_PORT'],
  },
  {
    // The payment gateway (DECISIONS.md #921): a key with no webhook token would take money that
    // nothing confirms, and a split with no platform wallet has no guard against paying itself.
    name: 'asaas',
    trigger: 'ASAAS_API_KEY',
    required: [
      'ASAAS_ENVIRONMENT',
      'ASAAS_WEBHOOK_TOKEN',
      'ASAAS_PLATFORM_WALLET_ID',
    ],
  },
] as const

type Block = (typeof BLOCKS)[number]

export type EnvBlockKey =
  Block['trigger'] | Block['required'][number] | EnvSecretKey

/**
 * `unknown` back because `APP_KEY` comes as the schema's `Secret`; each check narrows what it reads.
 * The project passes `(key) => env.get(key)`, and that call keeps compiling.
 */
export type EnvBlockReader = (key: EnvBlockKey) => unknown

export default class EnvBlocks {
  /** One line per empty key of a block that is on; empty list when the catalog is consistent. */
  static problems(read: EnvBlockReader): readonly string[] {
    return BLOCKS.flatMap((block) => {
      if (EnvBlocks.isEmpty(read(block.trigger))) {
        return []
      }

      return block.required
        .filter((key) => EnvBlocks.isEmpty(read(key)))
        .map(
          (key) =>
            `${block.name}: ${block.trigger} is set, so ${key} is required`,
        )
    })
  }

  /**
   * The boot gate every `start/env.ts` calls (`sync-to-project.mjs --check` keeps it there): the
   * incomplete blocks and the weak secrets (`core/env-secrets.ts`), all listed at once.
   */
  static assert(read: EnvBlockReader): void {
    const sections = [
      ['Incomplete environment blocks', EnvBlocks.problems(read)],
      ['Weak environment secrets', EnvSecrets.problems(read)],
    ] as const
    const message = sections
      .filter(([, problems]) => problems.length > 0)
      .map(([title, problems]) => `${title}:\n${problems.join('\n')}`)
      .join('\n')

    if (message !== '') throw new Error(message)
  }

  private static isEmpty(value: unknown): boolean {
    if (typeof value === 'number') return false
    if (typeof value !== 'string') return value === undefined || value === null

    return value.trim() === ''
  }
}
