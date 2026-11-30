import { describe, expect, it } from 'vitest'

import { Email } from './email.js'

describe('Email', () => {
  it('when the address is typed with spaces and capitals, it is born trimmed and lowercase', () => {
    const result = Email.create('  Ana@Example.COM ')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) expect(result.value.value).toBe('ana@example.com')
  })

  it('when the address has no domain dot, no at sign or a space, it is refused', () => {
    for (const raw of [
      'ana@example',
      'ana.example.com',
      'ana @x.com',
      '@x.com',
      'a@.com',
    ]) {
      expect(Email.create(raw).isLeft(), raw).toBe(true)
    }
  })

  it('when the domain has subdomains, it is accepted', () => {
    expect(Email.isValid('ana@mail.example.com.br')).toBe(true)
  })

  it('when the address passes 254 characters, it is refused before the pattern', () => {
    const local = 'a'.repeat(64)
    const domain = `${'b'.repeat(250 - local.length)}.com`

    expect(Email.isValid(`${local}@${domain}`)).toBe(false)
  })

  it('when a long text has no match, the pattern answers in linear time', () => {
    const started = Date.now()

    Email.PATTERN.test(`a@${'b'.repeat(50_000)}`)

    expect(Date.now() - started).toBeLessThan(100)
  })

  it('when two e-mails differ only in case, they are equal', () => {
    const first = Email.create('Ana@x.com')
    const second = Email.create('ana@X.com')

    expect(first.isRight() && second.isRight()).toBe(true)
    if (first.isRight() && second.isRight())
      expect(first.value.equals(second.value)).toBe(true)
  })
})
