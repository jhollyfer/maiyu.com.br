import { test } from '@japa/runner'

import SendEmailJob from '#jobs/send-email.job'

const compiledMessage = {
  mailMessage: {
    message: {
      to: [{ address: 'customer@example.test', name: '' }],
      html: '<p>temporary-token</p>',
    },
    views: {},
  },
  config: {},
  mailerName: 'smtp',
}

test.group('jobs > send-email (unit)', () => {
  test('the persisted payload contains only ciphertext and the worker restores the message', ({
    assert,
  }) => {
    const payload = SendEmailJob.seal(compiledMessage)

    assert.sameMembers(Object.keys(payload), ['encryptedMessage'])
    assert.notInclude(JSON.stringify(payload), 'customer@example.test')
    assert.notInclude(JSON.stringify(payload), 'temporary-token')
    assert.deepEqual(SendEmailJob.open(payload), compiledMessage)
  })

  test('pending Redis jobs from before encryption remain readable', ({
    assert,
  }) => {
    assert.deepEqual(SendEmailJob.open(compiledMessage, true), compiledMessage)
  })

  test('PostgreSQL rejects a plaintext payload', ({ assert }) => {
    assert.throws(
      () => SendEmailJob.open(compiledMessage),
      'Could not decrypt a queued e-mail',
    )
  })

  test('a corrupted payload fails with a redacted error', ({ assert }) => {
    assert.throws(
      () => SendEmailJob.open({ encryptedMessage: 'temporary-token' }),
      'Could not decrypt a queued e-mail',
    )
  })

  test('when the mailer is in the config, it passes with the type mail.use() accepts', ({
    assert,
  }) => {
    assert.equal(SendEmailJob.knownMailer('smtp'), 'smtp')
  })

  test('when the mailer is not in the config, it fails loudly instead of sending through the wrong one', ({
    assert,
  }) => {
    assert.throws(
      () => SendEmailJob.knownMailer('ses'),
      'Unknown mailer in a queued e-mail',
    )
    assert.throws(() => SendEmailJob.knownMailer('toString'), /Unknown mailer/)
  })

  test('when the job is declared, it retries three times with a growing delay on the default queue', ({
    assert,
  }) => {
    assert.equal(SendEmailJob.options.retry?.maxRetries, 3)
    assert.isFunction(SendEmailJob.options.retry?.backoff)
    assert.isUndefined(SendEmailJob.options.queue)
  })
})
