import type * as React from 'react'

/**
 * A coluna da marca ao lado do formulário nas telas de sessão, do `lg` para cima. É ponto de
 * extensão do projeto (KIT.md §3.4, DECISIONS.md #906): o sync cria este esqueleto se faltar e nunca
 * o sobrescreve, porque marca, frase e imagem são do produto. O `layout.tsx` de `_authentication` o
 * passa ao `AuthShell` como `aside`.
 *
 * Vazio por padrão: devolvendo `null` a casca fica com o cartão no centro, como sempre. Com coluna,
 * devolva um `AuthShellAside` inteiro; a marca do topo sai do `lg` para cima, então ponha a marca
 * aqui. Cor do tema por padrão (`bg-primary`); a do produto vai em `className`:
 *
 *   <AuthShellAside className="bg-brand-ink">
 *     <BrandMark />
 *     <p className="heading-section">{m.auth_aside_title()}</p>
 *   </AuthShellAside>
 *
 * Imagem de fundo é um `Picture` com `alt=""`, `aria-hidden` e `absolute inset-0 object-cover`
 * dentro dele. A mensagem é do projeto (chave fora de `kit_*`).
 */
export function AuthAside(): React.JSX.Element | null {
  return null
}
