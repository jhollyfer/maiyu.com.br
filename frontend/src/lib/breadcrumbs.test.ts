import { expect, test } from 'vitest'

import { Breadcrumbs } from './breadcrumbs'

const route = (pathname: string, label: string) => ({
  pathname,
  staticData: { crumb: () => label },
})

test('os pais viram link e a tela, a última, é só texto', () => {
  const crumbs = Breadcrumbs.of([
    { pathname: '/' },
    route('/orders', 'Pedidos'),
    route('/orders/42', 'Detalhe'),
  ])

  expect(crumbs).toEqual([
    { label: 'Pedidos', to: '/orders' },
    { label: 'Detalhe' },
  ])
})

test('rota sem crumb não entra na trilha', () => {
  expect(
    Breadcrumbs.of([{ pathname: '/x' }, { pathname: '/y', staticData: {} }]),
  ).toEqual([])
})

test('o rótulo é lido a cada chamada, na língua do momento', () => {
  let label = 'Pedidos'
  const matches = [{ pathname: '/orders', staticData: { crumb: () => label } }]

  expect(Breadcrumbs.of(matches)).toEqual([{ label: 'Pedidos' }])
  label = 'Orders'
  expect(Breadcrumbs.of(matches)).toEqual([{ label: 'Orders' }])
})

test('o título é o nome da tela, e vazio sem trilha', () => {
  expect(
    Breadcrumbs.title(Breadcrumbs.of([route('/a', 'A'), route('/a/b', 'B')])),
  ).toBe('B')
  expect(Breadcrumbs.title([])).toBe('')
})

type Post = { readonly id: string; readonly title: string }

const postCrumb = Breadcrumbs.record<Post>((post) => post.title)

test('o segmento dinâmico mostra o nome do registro que o loader devolveu, nunca o id', () => {
  const crumbs = Breadcrumbs.of([
    route('/posts', 'Posts'),
    {
      pathname: '/posts/42',
      loaderData: { id: '42', title: 'Enchente no rio' },
      staticData: { crumb: postCrumb },
    },
  ])

  expect(crumbs).toEqual([
    { label: 'Posts', to: '/posts' },
    { label: 'Enchente no rio' },
  ])
  expect(Breadcrumbs.title(crumbs)).toBe('Enchente no rio')
})

test('enquanto o loader não devolveu o registro (pendente, 404, erro), o segmento é o rótulo de detalhe', () => {
  const crumbs = Breadcrumbs.of([
    route('/posts', 'Posts'),
    { pathname: '/posts/42', staticData: { crumb: postCrumb } },
  ])

  expect(crumbs).toEqual([
    { label: 'Posts', to: '/posts' },
    { label: Breadcrumbs.detail() },
  ])
})

test('o pai com registro vira link com o nome: a tela de editar fica abaixo dele', () => {
  const crumbs = Breadcrumbs.of([
    {
      pathname: '/posts/42',
      loaderData: { id: '42', title: 'Enchente no rio' },
      staticData: { crumb: postCrumb },
    },
    route('/posts/42/edit', 'Editar'),
  ])

  expect(crumbs).toEqual([
    { label: 'Enchente no rio', to: '/posts/42' },
    { label: 'Editar' },
  ])
})

test('registro sem o nome (campo nulo, vazio, ou loader que devolve outra forma) cai no rótulo de detalhe, nunca em vazio', () => {
  type Draft = { readonly id: string; readonly title: string | null }
  const draftCrumb = Breadcrumbs.record<Draft>((draft) => draft.title)
  const crumbOf = (loaderData: unknown) =>
    Breadcrumbs.of([
      { pathname: '/drafts/7', loaderData, staticData: { crumb: draftCrumb } },
    ])

  expect(crumbOf({ id: '7', title: null })).toEqual([
    { label: Breadcrumbs.detail() },
  ])
  expect(crumbOf({ id: '7', title: '' })).toEqual([
    { label: Breadcrumbs.detail() },
  ])
  // O tipo do registro é declarado na rota e não conferido contra o `loader`: se ele devolver outra
  // forma, o campo não existe em execução.
  expect(crumbOf({ id: '7' })).toEqual([{ label: Breadcrumbs.detail() }])
  expect(Breadcrumbs.title(crumbOf({ id: '7' }))).toBe(Breadcrumbs.detail())
})
