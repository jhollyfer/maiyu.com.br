import { AreaCapability } from '#/lib/area-capability'
import type { AreaAccount } from '#/lib/area-capability'
import type { PanelMenuItem } from '#/lib/panel-menu'

/**
 * Os itens da navegação da área do cliente que a conta vê, o par de `PanelMenu.visible` para o
 * `ConsumerShell` (DECISIONS.md #839): o item é o mesmo `PanelMenuItem` (destino checado pelo tsc,
 * rótulo em getter de mensagem, ícone e `area` opcional), e o filtro é o mesmo `AreaCapability.allows`,
 * então o link nunca leva a uma tela que devolveria quem clicou. A lista em si é o `CONSUMER_MENU` de
 * `lib/consumer.ts`, do projeto.
 */
export class ConsumerMenu {
  static visible(
    items: ReadonlyArray<PanelMenuItem>,
    account: AreaAccount,
  ): ReadonlyArray<PanelMenuItem> {
    return items.filter(
      (item) => !item.area || AreaCapability.allows(account, item.area),
    )
  }
}
