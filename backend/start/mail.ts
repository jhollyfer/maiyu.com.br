import mail from '@adonisjs/mail/services/main'

import { queueAdapter } from '#config/queue'
import SendEmailJob from '#jobs/send-email.job'

/**
 * Wires `mail.sendLater()` to the persistent adapter when the mail block is active. The
 * package's default messenger keeps messages in memory, so a restart would lose them
 * (_doc-lib/adonisjs.md#guides/digging-deeper/mail,
 * https://docs.adonisjs.com/guides/digging-deeper/mail, "Queueing emails").
 */
if (queueAdapter !== 'sync') {
  mail.setMessenger((mailer) => ({
    async queue(mailMessage, config) {
      await SendEmailJob.dispatch(
        SendEmailJob.seal({ mailMessage, config, mailerName: mailer.name }),
      )
    },
  }))
}
