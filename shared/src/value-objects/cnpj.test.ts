import { describe, expect, it } from 'vitest'

import { Cnpj } from './cnpj.js'

// The numeric CNPJ of the usual examples, and the alphanumeric one the Receita Federal publishes.
const NUMERIC = '11222333000181'
const ALPHANUMERIC = '12ABC34501DE35'

describe('Cnpj', () => {
  it('when the digits close the check digit, it is born with the 14 digits', () => {
    const result = Cnpj.create('11.222.333/0001-81')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) expect(result.value.value).toBe(NUMERIC)
  })

  it('when it is alphanumeric, the letters weigh their code and it is valid', () => {
    expect(Cnpj.isValid(ALPHANUMERIC)).toBe(true)

    const result = Cnpj.create('12.abc.345/01de-35')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.value).toBe(ALPHANUMERIC)
      expect(result.value.format()).toBe('12.ABC.345/01DE-35')
    }
  })

  it('when the check digit does not close, it is CNPJ_INVALID', () => {
    const result = Cnpj.create('11222333000182')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) expect(result.value.code).toBe('CNPJ_INVALID')
    expect(Cnpj.isValid('12ABC34501DE36')).toBe(false)
  })

  it('when it is a repeated run or a letter sits in the check digits, it is refused', () => {
    expect(Cnpj.isValid('00000000000000')).toBe(false)
    expect(Cnpj.isValid('12ABC34501DE3A')).toBe(false)
  })

  it('when displayed, the stored value gets the mask and anything else stays', () => {
    expect(Cnpj.display(NUMERIC)).toBe('11.222.333/0001-81')
    expect(Cnpj.display('abc')).toBe('abc')
  })
})
