import encryption from '@adonisjs/core/services/encryption'
import mail from '@adonisjs/mail/services/main'
import type {
  MessageBodyTemplates,
  NodeMailerMessage,
} from '@adonisjs/mail/types'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

import { mailers } from '#config/mail'
import { queueAdapter } from '#config/queue'

type CompiledEmail = {
  mailMessage: { message: NodeMailerMessage; views: MessageBodyTemplates }
  // `unknown` because it is what `MailerMessenger.queue` hands over and what `sendCompiled`
  // accepts; narrowing would claim a shape the package does not promise.
  config: unknown
  mailerName: string
}

type SealedEmail = { encryptedMessage: string }
type SendEmailPayload = SealedEmail | CompiledEmail

const MAIL_JOB_PURPOSE = 'mail-queue:compiled-message'

/**
 * Delivers an already compiled e-mail (optional block, KIT.md e-mail and queue).
 *
 * The messenger gets the compiled message from the mail package. The queue stores a
 * purpose-bound ciphertext because the message may contain a recipient and a temporary token
 * (_doc-lib/adonisjs.md#guides/security/encryption,
 * https://docs.adonisjs.com/guides/security/encryption).
 *
 * Idempotency: a repeat sends a second copy, and the queue repeats by design when SMTP fails.
 * A second copy in the inbox costs less than an invitation that never arrives, so there is no
 * job id of its own.
 */
export default class SendEmailJob extends Job<SendEmailPayload> {
  static override options: JobOptions = {
    // No named queue on purpose: the default queue is the one `node ace queue:work` reads without
    // a flag. A named queue needs `--queue=<name>` on the worker, and forgetting it fails silently.
    //
    // SMTP fails by transient unavailability far more than by an invalid message, so the retries
    // wait 1s, 2s, 4s instead of burning out against the same server; the cap keeps the last one
    // from waiting minutes.
    retry: {
      maxRetries: 3,
      backoff: exponentialBackoff({ baseDelay: '1s', maxDelay: '30s' }),
    },
  }

  async execute(): Promise<void> {
    const { mailMessage, config, mailerName } = SendEmailJob.open(
      this.payload,
      queueAdapter === 'redis',
    )
    const mailer = SendEmailJob.knownMailer(mailerName)

    try {
      await mail.use(mailer).sendCompiled(mailMessage, config)
    } catch {
      // SMTP replies can include the recipient. Keep retries without logging the reply.
      throw new Error('Could not send a queued e-mail')
    }
  }

  static seal(message: CompiledEmail): SealedEmail {
    return {
      encryptedMessage: encryption.encrypt(message, {
        purpose: MAIL_JOB_PURPOSE,
      }),
    }
  }

  static open(payload: unknown, allowLegacy = false): CompiledEmail {
    if (payload === null || typeof payload !== 'object')
      throw new Error('Could not decrypt a queued e-mail')

    if (
      'encryptedMessage' in payload &&
      typeof payload.encryptedMessage === 'string'
    ) {
      const message = encryption.decrypt<CompiledEmail>(
        payload.encryptedMessage,
        MAIL_JOB_PURPOSE,
      )
      if (message !== null) return message
    }

    // Old Redis jobs still use the compiled message as their payload.
    if (allowLegacy && SendEmailJob.isLegacy(payload)) return payload

    throw new Error('Could not decrypt a queued e-mail')
  }

  private static isLegacy(payload: object): payload is CompiledEmail {
    return (
      'mailerName' in payload &&
      typeof payload.mailerName === 'string' &&
      'mailMessage' in payload &&
      payload.mailMessage !== null &&
      typeof payload.mailMessage === 'object' &&
      'message' in payload.mailMessage &&
      payload.mailMessage.message !== null &&
      typeof payload.mailMessage.message === 'object' &&
      'views' in payload.mailMessage &&
      payload.mailMessage.views !== null &&
      typeof payload.mailMessage.views === 'object'
    )
  }

  /**
   * `mail.setMessenger` hands `mailer.name` over as `string`, while `mail.use()` takes only the
   * keys of `config/mail.ts`. A name outside the config is a deploy that removed a mailer with
   * jobs still queued: failing loud beats sending through the wrong one.
   */
  static knownMailer(name: string): keyof typeof mailers {
    if (SendEmailJob.isMailer(name)) return name

    throw new Error('Unknown mailer in a queued e-mail')
  }

  private static isMailer(name: string): name is keyof typeof mailers {
    return Object.hasOwn(mailers, name)
  }
}
