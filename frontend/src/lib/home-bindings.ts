import type { HomeBindingLoader } from '#/lib/home-binding'

/**
 * Os vínculos de domínio que decidem a casa da conta, lidos por `HomeBinding` (`lib/home-binding.ts`)
 * nas guardas de sessão e de área, na sidebar do painel e no cabeçalho do cliente. É ponto de
 * extensão do projeto (KIT.md §3.4, DECISIONS.md #855): o sync cria este esqueleto se faltar e nunca o
 * sobrescreve, porque quais papéis têm tela de trabalho própria é do produto. Vazio por padrão: sem
 * vínculo o `homeOf` recebe a conta como é e a casa não muda.
 *
 * Cada item vira um campo da conta que o `homeOf` lê. O `load` é a query do recurso que prova o
 * vínculo (a mesma que o `layout.tsx` da área carrega) e devolve `null` quando o vínculo não está
 * aprovado: 403 e 404 também são "sem vínculo", mas um recurso que responde 200 a qualquer conta
 * (o `/courier/me` que devolve o perfil do entregador, aprovado ou não) daria o vínculo a todo
 * morador, então o `load` confere o status aprovado antes de devolver o valor:
 *
 *   { key: 'courier', load: async (queryClient) => {
 *       const courier = await queryClient.query({ ...courierMeQueryOptions(), staleTime: 'static' })
 *       return courier.status === COURIER_STATUS.APPROVED ? courier : null
 *   } }
 *
 * e no `lib/areas.ts`, `if ('courier' in account) return { to: '/courier' }`.
 */
export const HOME_BINDINGS: ReadonlyArray<HomeBindingLoader> = []
