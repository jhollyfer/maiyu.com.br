import { inspect } from 'node:util'

import app from '@adonisjs/core/services/app'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import { test } from '@japa/runner'

import { SEALED_SECRET_COLUMN } from '#core/column'
import { SecretCryptoContract } from '#services/secret-crypto/secret-crypto.contract'
import { SecretCryptoFake } from '#services/secret-crypto/secret-crypto.fake'
import SecretCryptoService from '#services/secret-crypto/secret-crypto.service'

const PLAIN = 'sk_live_third-party-key-0123456789'
const PURPOSE = 'payment_accounts.api_key:tenant-a'

/** Each variant of `sealed` with one character of one `.`/`:` part changed. */
class SecretCryptoSpec {
  static tamper(sealed: string): Array<string> {
    let separator = ':'
    if (sealed.includes('.')) separator = '.'
    const parts = sealed.split(separator)

    return parts.map((part, index) => {
      let first = 'A'
      if (part.startsWith('A')) first = 'B'
      return parts
        .toSpliced(index, 1, `${first}${part.slice(1)}`)
        .join(separator)
    })
  }
}

/** A model with the sealed column, only to see what its serialization keeps. */
class SealedRow extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column(SEALED_SECRET_COLUMN)
  declare apiKey: string
}

/**
 * The same contract against the framework's `encryption` and against the double (`domain.md` §9,
 * L): a use case that receives one or the other cannot tell them apart.
 */
test.group('secret-crypto > contrato', () => {
  const implementations = {
    service: async (): Promise<SecretCryptoContract> =>
      app.container.make(SecretCryptoContract),
    fake: (): Promise<SecretCryptoContract> =>
      Promise.resolve(new SecretCryptoFake()),
  }

  for (const [name, make] of Object.entries(implementations)) {
    test(`${name}: o texto cifrado não é legível e volta com o mesmo purpose`, async ({
      assert,
    }) => {
      const crypto = await make()

      const sealed = crypto.encrypt(PLAIN, PURPOSE)

      assert.notInclude(sealed, PLAIN)
      assert.notInclude(sealed, Buffer.from(PLAIN).toString('base64'))
      assert.equal(crypto.decrypt(sealed, PURPOSE)?.release(), PLAIN)
    })

    test(`${name}: outro purpose não decifra (outra coluna, outra loja)`, async ({
      assert,
    }) => {
      const crypto = await make()
      const sealed = crypto.encrypt(PLAIN, PURPOSE)

      assert.isNull(crypto.decrypt(sealed, 'payment_accounts.api_key:tenant-b'))
      assert.isNull(crypto.decrypt(sealed, 'smtp_settings.password:tenant-a'))
    })

    test(`${name}: valor adulterado ou estranho devolve null, sem lançar`, async ({
      assert,
    }) => {
      const crypto = await make()
      const sealed = crypto.encrypt(PLAIN, PURPOSE)

      // One character of every part swapped: payload, IV, tag, driver id.
      for (const tampered of SecretCryptoSpec.tamper(sealed))
        assert.isNull(crypto.decrypt(tampered, PURPOSE))
      assert.isNull(crypto.decrypt('not-a-ciphertext', PURPOSE))
      assert.isNull(crypto.decrypt('', PURPOSE))
    })

    test(`${name}: o valor aberto não aparece em log nem em JSON`, async ({
      assert,
    }) => {
      const crypto = await make()
      const opened = crypto.decrypt(crypto.encrypt(PLAIN, PURPOSE), PURPOSE)

      assert.isNotNull(opened)
      assert.notInclude(JSON.stringify({ opened }), PLAIN)
      assert.notInclude(String(opened), PLAIN)
      assert.notInclude(inspect({ opened }), PLAIN)
    })

    test(`${name}: purpose vazio é erro de programação`, async ({ assert }) => {
      const crypto = await make()

      assert.throws(() => crypto.encrypt(PLAIN, ' '), /purpose is required/)
    })
  }

  test('service: cifrar duas vezes o mesmo valor dá textos diferentes', async ({
    assert,
  }) => {
    const crypto = await app.container.make(SecretCryptoService)

    assert.notEqual(
      crypto.encrypt(PLAIN, PURPOSE),
      crypto.encrypt(PLAIN, PURPOSE),
    )
  })

  test('o container liga o contrato ao encryption do framework', async ({
    assert,
  }) => {
    assert.instanceOf(
      await app.container.make(SecretCryptoContract),
      SecretCryptoService,
    )
  })
})

test.group('secret-crypto > coluna cifrada', () => {
  test('a coluna com SEALED_SECRET_COLUMN fica fora do serialize e do toJSON', async ({
    assert,
  }) => {
    const crypto = await app.container.make(SecretCryptoContract)
    const row = new SealedRow()
    row.id = 'row-1'
    row.apiKey = crypto.encrypt(PLAIN, PURPOSE)

    assert.deepEqual(row.serialize(), { id: 'row-1' })
    assert.notProperty(row.toJSON(), 'apiKey')
    assert.notInclude(JSON.stringify(row), row.apiKey)
  })
})
