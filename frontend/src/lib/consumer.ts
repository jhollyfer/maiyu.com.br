import type { PanelMenuItem } from '#/lib/panel-menu'

/**
 * A navegação da área do cliente, lida pelo cabeçalho do `ConsumerShell` (`lib/consumer-menu.ts`). É
 * ponto de extensão do projeto (KIT.md §3.4, DECISIONS.md #839): o sync cria este esqueleto se faltar
 * e nunca o sobrescreve, porque as telas do comprador ("Meus pedidos", endereços) são do produto.
 * Vazio por padrão: o perfil já está no menu da conta, e o cabeçalho sem item não desenha a faixa.
 *
 * O item é o do `PANEL_MENU` (`lib/panel.ts`): destino (`to`, rota da árvore gerada), rótulo (getter
 * de mensagem, lido no render), ícone e, se preciso, `area` de `AREAS`.
 *
 *   { to: '/orders', get label() { return m.orders_title() }, icon: ReceiptIcon }
 */
export const CONSUMER_MENU = [] as const satisfies ReadonlyArray<PanelMenuItem>
