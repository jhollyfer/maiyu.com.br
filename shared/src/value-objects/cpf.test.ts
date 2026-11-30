import { describe, expect, it } from 'vitest'

import { Cpf } from './cpf.js'

// A CPF that closes the check digit, and the same with the last digit swapped.
const VALID = '52998224725'
const WRONG_DIGIT = '52998224724'

describe('Cpf', () => {
  it('when the digits close the check digit, it is born with the digits', () => {
    const result = Cpf.create(VALID)

    expect(result.isRight()).toBe(true)
    if (result.isRight()) expect(result.value.value).toBe(VALID)
  })

  it('when it comes masked, it is born with the digits alone', () => {
    const result = Cpf.create(' 529.982.247-25 ')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) expect(result.value.format()).toBe('529.982.247-25')
  })

  it('when the check digit does not close, it is CPF_INVALID', () => {
    const result = Cpf.create(WRONG_DIGIT)

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) expect(result.value.code).toBe('CPF_INVALID')
  })

  it('when it is a repeated run, it is refused even though the math closes', () => {
    expect(Cpf.isValid('11111111111')).toBe(false)
  })

  it('when the mask is half applied or has letters, it is refused', () => {
    expect(Cpf.isValid(Cpf.normalize('529.982.24725'))).toBe(false)
    expect(Cpf.isValid(Cpf.normalize('cpf 52998224725'))).toBe(false)
  })

  it('when displayed, the stored value gets the mask and anything else stays', () => {
    expect(Cpf.display(VALID)).toBe('529.982.247-25')
    expect(Cpf.display('abc')).toBe('abc')
  })

  it('when two have the same digits, they are equal', () => {
    const a = Cpf.create(VALID)
    const b = Cpf.create('529.982.247-25')

    expect(a.isRight() && b.isRight() && a.value.equals(b.value)).toBe(true)
  })
})
