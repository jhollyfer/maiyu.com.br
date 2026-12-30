import { createElement } from 'react'
import { toast } from 'sonner'

import { Textarea } from '#/components/ui/textarea'
import { m } from '#/paraglide/messages'

/** O que a cópia diz: o toast de sucesso (opcional, a tela pode mostrar "copiado" ela mesma) e o de falha. */
export type CopyFeedback = {
  readonly success?: string
  readonly failure: string
  /** O `id` do toast: copiar de novo troca o aviso em vez de empilhar outro. */
  readonly id?: string
}

/**
 * Copia o texto e só então avisa (DECISIONS.md #897). `writeText` sem `await` confirmava "copiado" mesmo
 * quando o navegador recusava (sem permissão, http sem TLS, aba sem foco). Na recusa o toast oferece o
 * texto em um campo selecionável: sem isso a pessoa não tinha como levar o link,
 * o código Pix ou o id. Desenho do lowcodejs (`lib/share.ts`, `copyText`).
 *
 * Devolve se copiou, para a tela que troca o rótulo do botão ("Copiado") só trocar quando copiou.
 */
export async function copyText(
  text: string,
  feedback: CopyFeedback,
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    if (feedback.success) toast.success(feedback.success, { id: feedback.id })

    return true
  } catch {
    toast.error(feedback.failure, {
      id: feedback.id,
      description: m.kit_clipboard_denied(),
      action: {
        label: m.kit_clipboard_show(),
        onClick: () => showForManualCopy(text),
      },
    })

    return false
  }
}

/** Keep the text available until the person has finished copying it. */
export function showForManualCopy(text: string): void {
  toast(m.kit_clipboard_prompt(), {
    closeButton: true,
    duration: Infinity,
    description: createElement(Textarea, {
      'aria-label': m.kit_clipboard_prompt(),
      value: text,
      readOnly: true,
      className: 'max-h-32',
      onFocus: (event) => event.currentTarget.select(),
    }),
  })
}
