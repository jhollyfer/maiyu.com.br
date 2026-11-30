import {
  AccountProfileUpdateValidator,
  z,
  type AccountProfileUpdatePayload,
} from '@maiyu/shared'

/** O que a pessoa digita: todo campo é texto, e o que ficou em branco é "não mexer". */
export type AccountProfileFormValues = {
  name: string
  phone: string
  password: string
  passwordConfirmation: string
  currentPassword: string
  /** A foto que o campo aponta agora: a salva, a recém-enviada, ou `null` sem foto. */
  avatarId: string | null
}

/**
 * O formulário de perfil sobre o validator do backend (`AccountProfileUpdateValidator`), que tem
 * todo campo opcional e trata `''` como ausente. A tela guarda texto em todos os campos (um input
 * sem valor vira não controlado), então este par traduz os dois lados: `of` monta o corpo e deixa
 * de fora o que está em branco, e `Validator` roda a regra única do `shared/` sobre esse corpo e
 * devolve cada erro no campo de mesmo nome, sem uma segunda cópia da regra de senha ou de celular.
 */
export class AccountProfilePayload {
  /**
   * O nome e a senha atual vão sempre: o validator exige a senha atual para qualquer mudança e o
   * nome em branco é o erro "obrigatório". Celular e senha nova só quando preenchidos; a senha nova
   * leva a confirmação junto, que o validator compara. A foto só entra quando mudou:
   * `savedAvatarId` é a que a conta tem agora (`null` sem foto), a mesma fica de fora ("não mexer"),
   * outra manda o id dela e nenhuma manda `null`, que remove (`DECISIONS.md` #442).
   */
  static of(
    values: AccountProfileFormValues,
    savedAvatarId: string | null,
  ): AccountProfileUpdatePayload {
    const payload: AccountProfileUpdatePayload = {
      name: values.name,
      currentPassword: values.currentPassword,
    }

    if (values.phone !== '') payload.phone = values.phone
    if (values.password !== '') {
      payload.password = values.password
      payload.passwordConfirmation = values.passwordConfirmation
    }
    if (values.avatarId !== savedAvatarId) payload.avatarId = values.avatarId

    return payload
  }

  /** Para o `zodResolver` do `useMutationForm`: entrada e saída são o texto dos campos. */
  static readonly Validator = z
    .object({
      name: z.string(),
      phone: z.string(),
      password: z.string(),
      passwordConfirmation: z.string(),
      currentPassword: z.string(),
      avatarId: z.string().nullable(),
    })
    .superRefine((values, context) => {
      // A foto é um id que o upload devolveu, sem regra de formulário: comparada com ela mesma,
      // fica fora do corpo conferido aqui.
      const parsed = AccountProfileUpdateValidator.safeParse(
        AccountProfilePayload.of(values, values.avatarId),
      )
      if (parsed.success) return

      for (const issue of parsed.error.issues) {
        context.addIssue({
          code: 'custom',
          path: issue.path,
          message: issue.message,
        })
      }
    })
}
