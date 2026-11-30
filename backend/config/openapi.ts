/**
 * Configuration of the OpenAPI document.
 *
 * Only what cannot be derived from the code lives here. Route, method, path
 * parameters, authentication requirement and roles come from the router itself
 * at generation time (`scripts/openapi/emit.ts`); payload and response come
 * from the schemas. What is left is the identity of the document and the
 * human label of each tag.
 *
 * Extension point (KIT.md §3.4): the project names its API and adds one tag per
 * group of routes it registers; the kit tags below cover the kit routes.
 */

/**
 * The label of a group of operations in the reference sidebar. Matching is by
 * path prefix, not by route name, and the longest prefix wins.
 */
export type TagRule = {
  prefix: string
  name: string
  description: string
  /**
   * The resource noun, in the document language (pt-BR), used to build the summary of each
   * operation: `create` + `arquivo` becomes "Criar arquivo".
   */
  singular?: string
  plural?: string
}

const tags: TagRule[] = [
  {
    prefix: '/authentication',
    name: 'Autenticação',
    description:
      'Entrada, saída e renovação da sessão. O par de tokens viaja em cookies ' +
      '`httpOnly`, então estas rotas respondem `204` sem corpo.',
    singular: 'sessão',
    plural: 'sessões',
  },
  {
    prefix: '/storages',
    name: 'Arquivos',
    description:
      'Upload em três passos: o `POST` abre e assina as URLs das partes, o navegador ' +
      'manda os bytes direto ao bucket e o `complete` confirma.',
    singular: 'arquivo',
    plural: 'arquivos',
  },
  {
    prefix: '/authentication/tenants',
    name: 'Clientes da conta',
    description:
      'Os clientes (tenants) em que a conta tem papel e a escolha do cliente em que a ' +
      'sessão trabalha. O papel dentro de um cliente é do vínculo, conferido a cada requisição.',
    singular: 'cliente',
    plural: 'clientes',
  },
  {
    prefix: '/storefront/contacts',
    name: 'Contato (vitrine)',
    description:
      'O formulário de contato do site. É a única escrita sem sessão: guarda a mensagem para a ' +
      'equipe responder, com limite por IP e uma armadilha para robôs.',
    singular: 'contato',
    plural: 'contatos',
  },
  {
    prefix: '/administrator/contacts',
    name: 'Contatos (painel)',
    description:
      'A caixa de entrada do dono: lista as mensagens do site, abre uma, marca como respondida ' +
      'e apaga de vez. Exige sessão com papel de equipe.',
    singular: 'contato',
    plural: 'contatos',
  },
  {
    prefix: '/storefront',
    name: 'Cidades',
    description:
      'Catálogo público das cidades e dos clientes de cada uma: os segmentos que a URL pública ' +
      'leva depois do idioma (`/pt-br/<cidade>/<cliente>`).',
    singular: 'cidade',
    plural: 'cidades',
  },
  {
    prefix: '/account',
    name: 'Conta',
    description:
      'A conta de quem está na sessão: ler o nome, o e-mail, o celular e a foto, e trocar o nome, a ' +
      'senha, o celular ou a foto com a senha atual; pedir a troca do e-mail e confirmá-la com o ' +
      'código que chega ao endereço novo.',
    singular: 'conta',
    plural: 'contas',
  },
  {
    prefix: '/platform',
    name: 'Plataforma',
    description:
      'Área do dono da plataforma: o cadastro de cidades e a contagem de clientes e membros.',
    singular: 'cidade',
    plural: 'cidades',
  },
  {
    prefix: '/administration/users',
    name: 'Contas',
    description:
      'A equipe da plataforma cadastra, edita, arquiva e apaga contas; cada sessão só alcança conta de papel abaixo do seu.',
    singular: 'conta',
    plural: 'contas',
  },
  {
    prefix: '/administration/permission-groups',
    name: 'Grupos de permissão',
    description:
      'Quem tem `GROUPS_MANAGE` cria, edita, arquiva e apaga grupos; ninguém concede permissão que não tem nem tira de si a gestão.',
    singular: 'grupo de permissão',
    plural: 'grupos de permissão',
  },
  {
    prefix: '/administration/permissions',
    name: 'Catálogo de permissões',
    description:
      'As permissões do código, nas áreas da tela de grupos, com o que a sessão pode conceder.',
    singular: 'permissão',
    plural: 'permissões',
  },
  {
    prefix: '/lookup/permission-groups',
    name: 'Seletor de grupos',
    description:
      'Os grupos vivos por nome, com o que a sessão pode atribuir, para o campo de grupos da tela de contas.',
    singular: 'grupo',
    plural: 'grupos',
  },
  {
    prefix: '/lookup/users',
    name: 'Seletor de contas',
    description:
      'Só `id` e `name` dos membros do cliente da sessão, para os campos que escolhem uma conta.',
    singular: 'conta',
    plural: 'contas',
  },
  {
    prefix: '/version',
    name: 'Instância',
    description:
      'Qual build está no ar: commit, hora do build e ambiente, sem sessão. A prova de que o merge ' +
      'virou o deploy (conferência em produção).',
    singular: 'versão',
    plural: 'versões',
  },
]

const openapi = {
  info: {
    title: 'API',
    version: '1.0.0',
    description:
      'Toda falha devolve o mesmo corpo: `{ message, status, code, errors? }`, em que ' +
      '`code` é o identificador de máquina e `errors` liga campo a mensagem.',
  },

  /** Paths that never enter the document: they are not API operations. */
  ignore: ['/', '/documentation', '/openapi.json', '/health-check'],

  tags,
}

/**
 * A fixed summary for an action this project has that is not in the generator
 * table, keyed by the controller file name without the suffix. It wins over the
 * mechanism table and the group noun.
 */
export const ACTION_OVERRIDES: Record<string, string> = {
  answer: 'Marcar contato como respondido',
}

export default openapi
