import { createFileRoute } from '@tanstack/react-router'

import { m } from '#/paraglide/messages'

/**
 * O perfil da própria conta (`/profile`, a mesma URL em todo projeto, DECISIONS.md #491). A sessão é
 * do layout `_private`, e o título da aba sai da trilha dele. Sem guarda de área: toda conta da
 * sessão edita o próprio perfil.
 */
export const Route = createFileRoute('/_private/profile/')({
  // `shell: 'account'`: o perfil é de toda conta e segue quem ela é, consumidor para quem compra, painel
  // para o resto (`lib/shell-choice.ts`, DECISIONS.md #839).
  staticData: { crumb: () => m.kit_profile_title(), shell: 'account' },
})
