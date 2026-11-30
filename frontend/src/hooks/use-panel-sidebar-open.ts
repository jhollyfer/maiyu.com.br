import { useLocation, useMatches } from '@tanstack/react-router'
import { useState } from 'react'

/** O par controlado que o `SidebarProvider` recebe (`open` e `onOpenChange`). */
export type PanelSidebarOpen = {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

/**
 * Se a sidebar do painel fica aberta, com o modo focado (DECISIONS.md #897): a rota que declara
 * `staticData: { focus: true }` (PDV, KDS, quadro, formulário longo) abre com a sidebar recolhida
 * **sem tocar na preferência** de quem usa. Sair da rota, pelo voltar do navegador, por link ou pela
 * URL, devolve a sidebar como ela estava.
 *
 * O jeito antigo, cada tela chamar `setOpen(false)` ao entrar, gravava a escolha como se fosse da
 * pessoa, e o app inteiro ficava sem sidebar depois de passar por uma tela focada (o defeito que o
 * lowcodejs corrigiu em `routes/_private/layout.tsx`, `useSidebarCollapsed`). Aqui a preferência é um
 * estado e o modo focado só a encobre.
 *
 * Na rota focada o gatilho ainda abre a sidebar, como uma espiada: ela vale para aquele endereço e
 * volta a recolher quando a rota muda. `open`/`onOpenChange` são a forma controlada que o
 * `SidebarProvider` do registry aceita (_doc-lib/shadcn.md#sidebar,
 * https://ui.shadcn.com/docs/components/base/sidebar, "Controlled Sidebar"); o `staticData` é o campo
 * da rota que o router entrega a todo `match` (_doc-lib/tanstack-router.md#guide/static-route-data,
 * https://tanstack.com/router/latest/docs/framework/react/guide/static-route-data).
 */
export function usePanelSidebarOpen(): PanelSidebarOpen {
  const focused = useMatches({
    select: (matches) => matches.some((match) => match.staticData.focus),
  })
  const pathname = useLocation({ select: (location) => location.pathname })
  const [preferred, setPreferred] = useState(true)
  const [peeking, setPeeking] = useState(false)
  // A espiada vale para um endereço: qualquer troca de rota a desfaz, inclusive a volta à mesma.
  const [seenPathname, setSeenPathname] = useState(pathname)
  if (seenPathname !== pathname) {
    setSeenPathname(pathname)
    setPeeking(false)
  }

  let open = preferred
  if (focused) open = peeking

  return {
    open,
    onOpenChange: (next) => {
      if (focused) {
        setPeeking(next)
        return
      }

      setPreferred(next)
    },
  }
}
