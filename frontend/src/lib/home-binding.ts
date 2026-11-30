import type { QueryClient } from '@tanstack/react-query'

import { HTTPError, HTTPStatus } from '#/integrations/tanstack-query/http'
import type { AreaAccount } from '#/lib/area-capability'
import { HOME_BINDINGS } from '#/lib/home-bindings'

/**
 * Um vínculo de domínio que decide a casa da conta (o entregador aprovado, o vendedor): a `key` é o
 * nome que o `homeOf` do projeto lê na conta (`account.courier`) e `load` é a leitura do recurso que
 * prova o vínculo (`GET /courier/me`), pela query do projeto, a mesma que o layout da área carrega
 * (DECISIONS.md #836, `frontend.md` §3.4).
 */
export type HomeBindingLoader = {
  readonly key: string
  readonly load: (queryClient: QueryClient) => Promise<unknown>
}

/**
 * A conta da sessão mais os vínculos que existem, cada um na chave do seu loader. É o que o `homeOf`
 * recebe: sem loader no projeto (o padrão do kit) é a própria conta, e a casa é a de sempre.
 */
export type HomeAccount = AreaAccount & Readonly<Record<string, unknown>>

/**
 * Lê os vínculos do projeto (`lib/home-bindings.ts`) e monta a conta que o `homeOf` recebe, para a
 * casa de quem tem trabalho próprio ser a tela dele e não a vitrine. O perfil do kit não ganha campo
 * de domínio: o vínculo vem de um recurso do projeto, lido por aqui.
 *
 * Classe e não funções: a casa da regra fica no nome (`typescript.md` §6).
 */
export class HomeBinding {
  /**
   * Um vínculo: o valor do recurso, ou `null` quando a conta não o tem (403 e 404 são "sem vínculo").
   * Falha de servidor ou de rede sobe: tratar como "sem vínculo" mandaria o entregador à vitrine a
   * cada queda da API.
   */
  static async load(
    queryClient: QueryClient,
    loader: HomeBindingLoader,
  ): Promise<unknown> {
    try {
      return (await loader.load(queryClient)) ?? null
    } catch (error) {
      const failure = HTTPError.from(error)
      if (
        failure.status === HTTPStatus.FORBIDDEN ||
        failure.status === HTTPStatus.NOT_FOUND
      )
        return null

      throw failure
    }
  }

  /**
   * Junta a conta e os vínculos achados (`null` e `undefined` ficam de fora). Os campos da conta
   * vencem: um loader nunca troca `platformRole` nem `tenant`.
   */
  static compose(
    account: AreaAccount,
    found: ReadonlyArray<{ readonly key: string; readonly value: unknown }>,
  ): HomeAccount {
    const bindings = Object.fromEntries(
      found
        .filter(({ value }) => value !== null && value !== undefined)
        .map(({ key, value }) => [key, value]),
    )

    return { ...bindings, ...account }
  }

  /** Para as guardas (`beforeLoad`): lê todos os vínculos e devolve a conta para o `homeOf`. */
  static async resolve(
    queryClient: QueryClient,
    account: AreaAccount,
    loaders: ReadonlyArray<HomeBindingLoader> = HOME_BINDINGS,
  ): Promise<HomeAccount> {
    const found = await Promise.all(
      loaders.map(async (loader) => ({
        key: loader.key,
        value: await HomeBinding.load(queryClient, loader),
      })),
    )

    return HomeBinding.compose(account, found)
  }
}
