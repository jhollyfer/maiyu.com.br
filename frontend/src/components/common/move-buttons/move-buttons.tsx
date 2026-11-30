import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
} from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import type * as React from 'react'

import { Button } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

/** O eixo da lista: `vertical` sobe e desce, `horizontal` vai à coluna anterior ou à próxima. */
export type MoveAxis = 'vertical' | 'horizontal'

type MoveButton = {
  readonly icon: Icon
  readonly label: (inputs: { item: string }) => string
}

// O primeiro botão volta (`-1`), o segundo avança (`1`), no eixo da lista.
const BUTTONS_BY_AXIS = {
  vertical: [
    { icon: ArrowUpIcon, label: m.kit_move_up },
    { icon: ArrowDownIcon, label: m.kit_move_down },
  ],
  horizontal: [
    { icon: ArrowLeftIcon, label: m.kit_move_left },
    { icon: ArrowRightIcon, label: m.kit_move_right },
  ],
} satisfies Record<MoveAxis, readonly [MoveButton, MoveButton]>

type MoveButtonsProps = {
  /** O nome do item, lido no rótulo de cada botão ("Mover Pedido 12 para a próxima coluna"). */
  readonly item: string
  /** A posição do item no eixo: na borda, o botão daquele lado fica desabilitado. */
  readonly index: number
  readonly count: number
  readonly onMove: (step: -1 | 1) => void
  readonly axis?: MoveAxis
  readonly disabled?: boolean
  readonly className?: string
}

/**
 * "Mover" por clique: a alternativa de um ponteiro ao arraste em toda lista reordenável e em todo
 * quadro (`frontend.md` §10.2; _doc-lib/dnd-kit.md, "O que muda a experiência", item 2: o teclado do
 * dnd kit não é alternativa de um ponteiro). Desenho do lowcodejs (`components/common/move-buttons`).
 *
 * O clique não sobe: o botão mora dentro de um card que costuma abrir o detalhe ao clicar.
 */
export function MoveButtons({
  item,
  index,
  count,
  onMove,
  axis = 'vertical',
  disabled = false,
  className,
}: MoveButtonsProps): React.JSX.Element {
  const [back, forward] = BUTTONS_BY_AXIS[axis]
  const BackIcon = back.icon
  const ForwardIcon = forward.icon
  const backLabel = back.label({ item })
  const forwardLabel = forward.label({ item })

  return (
    <span
      data-slot="move-buttons"
      className={cn('inline-flex items-center', className)}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={backLabel}
        title={backLabel}
        disabled={disabled || index <= 0}
        onClick={(event) => {
          event.stopPropagation()
          onMove(-1)
        }}
      >
        <BackIcon />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={forwardLabel}
        title={forwardLabel}
        disabled={disabled || index >= count - 1}
        onClick={(event) => {
          event.stopPropagation()
          onMove(1)
        }}
      >
        <ForwardIcon />
      </Button>
    </span>
  )
}
