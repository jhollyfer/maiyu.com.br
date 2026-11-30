import { PaperPlaneTiltIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { DateTime } from 'luxon'
import * as React from 'react'

import { PlainForm } from '#/components/common/plain-form/plain-form'
import { Bubble, BubbleContent } from '#/components/ui/bubble'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '#/components/ui/input-group'
import { Label } from '#/components/ui/label'
import {
  Message,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from '#/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '#/components/ui/message-scroller'
import { Spinner } from '#/components/ui/spinner'
import { fireAndForget } from '#/lib/fire-and-forget'
import { formatLocalDate } from '#/lib/i18n'
import { m } from '#/paraglide/messages'

/** Uma mensagem da conversa, como a tela a recebe da API (ou otimista, antes de a API responder). */
export type ChatThreadMessage = {
  readonly id: string
  /** Quem escreveu, no cabeçalho da mensagem de quem não é a pessoa da sessão. */
  readonly author: string
  readonly body: string
  /** ISO 8601 do envio. */
  readonly sentAt: string
  /** A mensagem é da pessoa da sessão: fica à direita, sem o nome. */
  readonly mine: boolean
  /** O estado do envio otimista; ausente é entregue. */
  readonly delivery?: 'sending' | 'failed'
}

type ChatThreadProps = {
  /** O nome da conversa para o leitor de tela ("Conversa com Loja Centro"). */
  readonly label: string
  /** Em ordem de envio, a mais antiga primeiro. */
  readonly messages: ReadonlyArray<ChatThreadMessage>
  /** Manda o texto; a mutation e o otimista são do projeto. A caixa só limpa quando a promessa resolve. */
  readonly onSend: (body: string) => Promise<unknown>
  /** A conversa fechou (pedido entregue, chamado encerrado): mostra, sem caixa de envio. */
  readonly readOnly?: boolean
  readonly className?: string
}

/**
 * A conversa de uma caixa de entrada (DECISIONS.md #897): cliente e loja sobre um pedido, morador e
 * gestão sobre uma ocorrência. As mensagens rolam no `MessageScroller` do registry, que segue o fim
 * enquanto a pessoa está nele e oferece o botão de voltar ao fim quando ela sobe; a caixa manda com
 * Enter e quebra linha com Shift+Enter (e não manda no meio de uma composição de IME). Desenho do chat
 * do lowcodejs (`components/common/chat/chat-panel.tsx`, `chat-message.tsx`), sem o socket nem as
 * ferramentas de IA: o transporte é do projeto, por `messages` e `onSend`.
 *
 * Peças do registry: `message`, `bubble`, `message-scroller`, `input-group`
 * (_doc-lib/shadcn.md, https://ui.shadcn.com/docs/components/base/message-scroller.md).
 */
export function ChatThread({
  label,
  messages,
  onSend,
  readOnly = false,
  className,
}: ChatThreadProps): React.JSX.Element {
  const [draft, setDraft] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const inputId = React.useId()

  const send = fireAndForget(async () => {
    const body = draft.trim()
    if (!body || sending) return

    setSending(true)
    try {
      await onSend(body)
      // Só limpa o que foi enviado: o que a pessoa escreveu durante o envio fica.
      setDraft((current) => {
        if (current.trim() === body) return ''
        return current
      })
    } catch {
      // The text stays in the box to send again; the project's mutation `onError` tells why.
    } finally {
      setSending(false)
    }
  })

  return (
    <section aria-label={label} data-slot="chat-thread" className={className}>
      <div className="flex h-full min-h-0 flex-col gap-3">
        <MessageScrollerProvider>
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport>
              <MessageScrollerContent
                role="log"
                aria-live="polite"
                className="gap-3 p-1"
              >
                {messages.length === 0 && (
                  <p className="m-auto text-supporting text-muted-foreground">
                    {m.kit_chat_thread_empty()}
                  </p>
                )}
                {messages.map((message) => (
                  <MessageScrollerItem key={message.id}>
                    <ChatThreadBubble message={message} />
                  </MessageScrollerItem>
                ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>

        {!readOnly && (
          <PlainForm
            data-slot="chat-thread-composer"
            className="gap-0"
            onSubmit={(event) => {
              event.preventDefault()
              send()
            }}
          >
            <Label htmlFor={inputId} className="sr-only">
              {m.kit_chat_thread_message()}
            </Label>
            <InputGroup>
              <InputGroupTextarea
                id={inputId}
                value={draft}
                rows={1}
                maxLength={4000}
                placeholder={m.kit_chat_thread_placeholder()}
                className="max-h-40 min-h-10"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.shiftKey) return
                  if (event.nativeEvent.isComposing) return
                  event.preventDefault()
                  send()
                }}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="submit"
                  size="icon-sm"
                  disabled={sending || draft.trim() === ''}
                  aria-label={m.kit_chat_thread_send()}
                >
                  {sending && <Spinner aria-label={m.kit_loading()} />}
                  {!sending && <PaperPlaneTiltIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </PlainForm>
        )}
      </div>
    </section>
  )
}

/** Uma mensagem: o balão, o autor de quem não é a sessão e o horário ou o estado do envio. */
function ChatThreadBubble({
  message,
}: {
  readonly message: ChatThreadMessage
}): React.JSX.Element {
  let align: 'start' | 'end' = 'start'
  let variant: 'default' | 'muted' = 'muted'
  if (message.mine) {
    align = 'end'
    variant = 'default'
  }

  let status: React.ReactNode = (
    <time dateTime={message.sentAt}>
      {formatLocalDate(message.sentAt, DateTime.TIME_SIMPLE)}
    </time>
  )
  if (message.delivery === 'sending') status = m.kit_chat_thread_sending()
  if (message.delivery === 'failed') {
    status = (
      <span className="inline-flex items-center gap-1 text-destructive">
        <WarningCircleIcon aria-hidden className="size-3.5" />
        {m.kit_chat_thread_failed()}
      </span>
    )
  }

  return (
    <Message align={align} data-delivery={message.delivery}>
      <MessageContent>
        {!message.mine && <MessageHeader>{message.author}</MessageHeader>}
        <Bubble variant={variant} align={align}>
          <BubbleContent className="whitespace-pre-wrap">
            {message.body}
          </BubbleContent>
        </Bubble>
        <MessageFooter>{status}</MessageFooter>
      </MessageContent>
    </Message>
  )
}
