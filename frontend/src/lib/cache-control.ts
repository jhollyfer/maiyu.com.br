/**
 * O que toda resposta do servidor do app (HTML do SSR, server function, server route) diz aos caches
 * quando o handler não disse nada (DECISIONS.md #897).
 *
 * O HTML depende do cookie de sessão (o painel, o menu de conta da vitrine), então nenhum cache
 * compartilhado pode guardá-lo, e nenhum navegador pode deixá-lo para a próxima pessoa da máquina. A
 * server route que é igual para todo visitante (`robots.txt`, o sitemap) põe o próprio cabeçalho e o
 * mantém. Os `/assets/**` com hash nem passam por aqui: o Nitro os serve como estático, com a regra
 * `immutable` do `vite.config.ts`. Desenho do lowcodejs (`lib/cache-control.ts`).
 */
export const PRIVATE_CACHE_CONTROL = 'private, no-store'

/** Põe o `Cache-Control` privado nos cabeçalhos que ainda não têm um. */
export function applyDefaultCacheControl(headers: Headers): void {
  if (headers.has('Cache-Control')) return

  headers.set('Cache-Control', PRIVATE_CACHE_CONTROL)
}
