/**
 * The kit's rule messages and field labels in pt-BR, the source of the keys the other locales
 * follow (`validator.es.ts`, `validator.en.ts`; `_standards/i18n.md` §3): one file per language of
 * `LOCALES`, and `validator.ts` keeps the configured `z` and the `Rule`.
 */

/**
 * The messages per rule, in pt-BR. The lookup goes from the most specific to the most
 * generic - `field.rule`, then `rule` -, like VineJS's provider did,
 * so the generic rule covers the common case and only what deviates gets its own
 * line.
 *
 * `{{ field }}` is replaced by the label from `FIELD_LABELS`, and only appears where
 * the sentence starts with a verb; in the other rules the name is omitted, because the error is
 * rendered under the already labeled field.
 */
export const RULE_MESSAGES_PT_BR = {
  required: 'Informe {{ field }}',
  string: 'Informe {{ field }}',
  enum: 'Selecione {{ field }}',
  email: 'Informe um e-mail válido',
  number: 'Informe um número válido',
  boolean: 'Marque se {{ field }} vale ou não',
  array: 'Informe uma lista',
  object: 'Informe um objeto',
  richText: 'Informe um texto formatado válido',
  uuid: 'Selecione uma opção válida',
  url: 'Informe um link válido',
  minLength: 'Informe ao menos {{ min }} caracteres',
  maxLength: 'Informe no máximo {{ max }} caracteres',
  min: 'Informe um valor maior ou igual a {{ min }}',
  max: 'Informe um valor menor ou igual a {{ max }}',
  positive: 'Informe um valor maior que zero',
  withoutDecimals: 'Informe um número inteiro',
  'array.minLength': 'Informe ao menos {{ min }} itens',
  'array.maxLength': 'Informe no máximo {{ max }} itens',
  // The four `.regex()`es of `Rule.password()` stop at the first that fails on the
  // same key, so the message lists the four requirements at once.
  'password.regex':
    'A senha precisa de letra minúscula, maiúscula, número e caractere especial',
  'password.minLength': 'A senha deve ter ao menos {{ min }} caracteres',
  'password.maxLength': 'A senha deve ter no máximo {{ max }} caracteres',
  // The refinement runs on the object and points at the confirmation, which is where the error
  // needs to appear.
  'passwordConfirmation.confirmed': 'As senhas não são iguais',
  // The label must not carry C0, DEL or C1 characters (CWE-150).
  'fileName.regex': 'O nome do arquivo não pode ter caracteres de controle',
  // A pattern the project gives without a message of its own.
  regex: 'Informe {{ field }} no formato válido',
  // A slug is a URL segment: lowercase, digits and hyphen, and never a word the router already
  // reads there (a language prefix, DECISIONS.md #390).
  'slug.regex': 'Use só letras minúsculas, números e hífen no slug',
  'slug.notIn': 'Este slug é reservado, escolha outro',
  'state.regex': 'Informe a UF com duas letras maiúsculas',
  timeZone: 'Selecione um fuso horário válido',
  phone: 'Informe um celular válido, com DDD',
  anyPhone: 'Informe um telefone válido, com DDD',
  cpf: 'Informe um CPF válido',
  cnpj: 'Informe um CNPJ válido',
  cep: 'Informe o CEP com 8 dígitos',
  // A destination the user writes becomes an `href`: only these schemes or a path of the site.
  safeHref: 'Informe um link http, https ou mailto, ou um caminho do site',
  dateRange: 'Informe uma data final igual ou posterior à inicial',
  // An update with nothing to change: the error has no field, it goes on the form (`root`).
  atLeastOneField: 'Informe ao menos um campo para alterar',
} as const

export type RuleMessageKey = keyof typeof RULE_MESSAGES_PT_BR

/**
 * The friendly name of each field the kit itself validates (session, storage, user,
 * listing), in pt-BR, in the form that fits well after "Informe". A field outside the
 * map appears with its raw name; the backend's `validator.unit.spec.ts` walks the
 * validators and demands the whole list.
 *
 * Only the kit's fields live here: this file is overwritten by the sync, so a
 * resource's label (title, gallery, presenters) would be one project's domain leaking
 * into every other. The project adds its own in `records/field-labels.ts`
 * (`PROJECT_FIELD_LABELS`, KIT.md §3.4).
 *
 * The key is the field path and nothing more: the message is global and does not know which
 * validator is running. The label swaps only the **displayed** text; the error
 * path remains the field name, and it is what the form uses to mark
 * the right input.
 */
export const FIELD_LABELS_PT_BR = {
  // Identity and account
  name: 'o nome',
  email: 'o e-mail',
  phone: 'o celular',
  login: 'o e-mail ou o celular',
  password: 'a senha',
  passwordConfirmation: 'a confirmação da senha',
  currentPassword: 'a senha atual',
  token: 'o código',
  role: 'o papel',
  platformRole: 'o papel na plataforma',
  status: 'o status',
  avatarId: 'o avatar',
  id: 'o identificador',
  slug: 'o slug',

  // File
  fileName: 'o nome do arquivo',
  mimetype: 'o tipo do arquivo',
  size: 'o tamanho',
  parts: 'as partes',
  partNumber: 'o número da parte',
  etag: 'o ETag',

  // Listing
  page: 'a página',
  perPage: 'o total por página',
  search: 'a busca',
  sort: 'a ordenação',
  direction: 'a direção da ordenação',
  trashed: 'o filtro de arquivados',

  // City and tenant (DECISIONS.md #390)
  state: 'a UF',
  timeZone: 'o fuso horário',
  latitude: 'a latitude',
  longitude: 'a longitude',
  south: 'o limite sul',
  west: 'o limite oeste',
  north: 'o limite norte',
  east: 'o limite leste',
  isDefault: 'a cidade padrão',
  tenantId: 'o cliente',
  type: 'o tipo',
  cityId: 'a cidade',
  city: 'a cidade',
  parentId: 'o cliente pai',
  userId: 'a conta',

  // Receipt and its review (labels the kit's upload and review fields share)
  storageId: 'o comprovante',
  receiptId: 'o comprovante conferido',
  reason: 'o motivo',

  // Audit trail filters (DECISIONS.md #840)
  actorId: 'a conta',
  action: 'a ação',
  resource: 'o tipo de registro',
  resourceId: 'o registro',

  // Brazilian address (`Rule.addressFields()`); `city` and `state` are above
  cep: 'o CEP',
  street: 'o logradouro',
  number: 'o número',
  complement: 'o complemento',
  neighborhood: 'o bairro',

  // Period filter and bulk selection (`Rule.dateRangeFields()`, `Rule.bulkIds()`)
  dateFrom: 'a data inicial',
  dateTo: 'a data final',
  // The audit trail's period (`administration/audit-logs`, paginate and stats).
  from: 'a data inicial',
  to: 'a data final',
  ids: 'os itens selecionados',
  // The permission groups and the groups of an account (DECISIONS.md #1165).
  description: 'a descrição',
  permissions: 'as permissões',
  groupIds: 'os grupos',

  // Payment gateway notice (DECISIONS.md #922)
  event: 'o evento',
  payment: 'o pagamento',
  value: 'o valor',
} as const

export type FieldLabelKey = keyof typeof FIELD_LABELS_PT_BR
