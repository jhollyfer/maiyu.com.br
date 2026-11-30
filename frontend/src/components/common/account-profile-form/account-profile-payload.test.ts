import { expect, test } from 'vitest'

import { AccountProfilePayload } from './account-profile-payload'
import type { AccountProfileFormValues } from './account-profile-payload'

const VALUES: AccountProfileFormValues = {
  name: 'Ana Maria',
  phone: '',
  password: '',
  passwordConfirmation: '',
  currentPassword: 'SenhaAtual#1',
  avatarId: null,
}

const PHOTO = '0b9f3c1e-6d2a-4f6b-9a51-2c7e8d4f1a33'
const OTHER = '1c0a4d2f-7e3b-4a7c-8b62-3d8f9e5a2b44'

test('o que ficou em branco fica fora do corpo: nome e senha atual vão sempre', () => {
  expect(AccountProfilePayload.of(VALUES, null)).toEqual({
    name: 'Ana Maria',
    currentPassword: 'SenhaAtual#1',
  })
})

test('celular e senha nova entram quando preenchidos, a senha com a confirmação', () => {
  expect(
    AccountProfilePayload.of(
      {
        ...VALUES,
        phone: '97991234567',
        password: 'NovaSenha#2026',
        passwordConfirmation: 'NovaSenha#2026',
      },
      null,
    ),
  ).toEqual({
    name: 'Ana Maria',
    phone: '97991234567',
    password: 'NovaSenha#2026',
    passwordConfirmation: 'NovaSenha#2026',
    currentPassword: 'SenhaAtual#1',
  })
})

test('a foto só entra no corpo quando mudou: a mesma fica de fora', () => {
  expect(
    AccountProfilePayload.of({ ...VALUES, avatarId: PHOTO }, PHOTO),
  ).not.toHaveProperty('avatarId')
  expect(AccountProfilePayload.of(VALUES, null)).not.toHaveProperty('avatarId')
})

test('foto nova manda o id dela, e tirar a foto manda null', () => {
  expect(
    AccountProfilePayload.of({ ...VALUES, avatarId: OTHER }, PHOTO).avatarId,
  ).toBe(OTHER)
  expect(
    AccountProfilePayload.of({ ...VALUES, avatarId: PHOTO }, null).avatarId,
  ).toBe(PHOTO)
  expect(AccountProfilePayload.of(VALUES, PHOTO).avatarId).toBeNull()
})

test('o validator aceita o formulário com foto e sem foto', () => {
  expect(
    AccountProfilePayload.Validator.safeParse({ ...VALUES, avatarId: PHOTO })
      .success,
  ).toBe(true)
  expect(AccountProfilePayload.Validator.safeParse(VALUES).success).toBe(true)
})

test('o validator do shared aceita o formulário só com o nome e a senha atual', () => {
  expect(AccountProfilePayload.Validator.safeParse(VALUES).success).toBe(true)
})

test('sem a senha atual o erro cai no campo dela, pela regra única do shared', () => {
  const result = AccountProfilePayload.Validator.safeParse({
    ...VALUES,
    currentPassword: '',
  })

  expect(result.success).toBe(false)
  expect(result.error?.issues.map((issue) => issue.path)).toContainEqual([
    'currentPassword',
  ])
})

test('nome em branco é erro no campo do nome', () => {
  const result = AccountProfilePayload.Validator.safeParse({
    ...VALUES,
    name: '',
  })

  expect(result.error?.issues.map((issue) => issue.path)).toContainEqual([
    'name',
  ])
})

test('senha nova sem a confirmação igual é erro na confirmação', () => {
  const result = AccountProfilePayload.Validator.safeParse({
    ...VALUES,
    password: 'NovaSenha#2026',
    passwordConfirmation: 'Outra#2026x',
  })

  expect(result.error?.issues.map((issue) => issue.path)).toContainEqual([
    'passwordConfirmation',
  ])
})
