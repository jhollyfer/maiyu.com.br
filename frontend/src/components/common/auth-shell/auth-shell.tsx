import type * as React from 'react'

import { BrandMark } from '#/components/common/brand-mark/brand-mark'
import { MaiyuCredit } from '#/components/common/maiyu-credit/maiyu-credit'
import { OfflineNotice } from '#/components/common/offline-notice/offline-notice'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '#/components/ui/card'
import { cn } from '#/lib/cn'

type AuthShellProps = React.ComponentProps<'div'> & {
  /**
   * A coluna da marca ao lado do formulário, do `lg` para cima: o `AuthShellAside` que o projeto
   * escreve em `routes/_authentication/-auth-aside.tsx` (ponto de extensão, DECISIONS.md #906). Um nó
   * que não desenha nada (o esqueleto devolve `null`) deixa a casca como era: o layout de duas
   * colunas liga pela presença do `<aside>` no DOM (`:has()`), não pela prop.
   */
  readonly aside?: React.ReactNode
}

/**
 * A casca das telas de sessão (entrada, e o cadastro e a recuperação que são do projeto): o
 * cartão no centro, a marca em cima e o crédito embaixo (`frontend.md` §8). Compound: a tela monta
 * `AuthShellHeader`, `AuthShellTitle`, `AuthShellDescription` e `AuthShellContent` dentro do cartão
 * (DECISIONS.md #491).
 *
 * Os três marcos da página: `<header>` com a marca (banner), `<main>` com o cartão e `<footer>` com o
 * crédito (contentinfo), este fora do `<main>`. O cartão não tem fundo próprio no celular: o
 * formulário ocupa a tela em vez de uma caixa dentro de outra.
 *
 * O cartão fica ancorado no topo, com a mesma folga em toda tela de sessão (DECISIONS.md #838):
 * centrado na vertical, o título de uma tela curta (entrada, recuperação) subia e descia em relação
 * ao de uma longa (cadastro), e a página parecia pular na troca de tela.
 *
 * Com `aside` (DECISIONS.md #906), do `lg` para cima a tela parte em duas colunas: a da marca à
 * esquerda (5 de 12) e a do formulário. A marca do `<header>` sai ali, porque a coluna já a mostra;
 * abaixo do `lg` a coluna some e a casca é a de sempre.
 */
export function AuthShell({
  aside,
  className,
  children,
  ...props
}: AuthShellProps): React.JSX.Element {
  return (
    <div
      data-slot="auth-shell"
      className={cn(
        // Escritas inteiras para o Tailwind achá-las (classe montada por template não é gerada).
        'group/auth-shell min-h-svh lg:has-[>[data-slot=auth-shell-aside]]:grid lg:has-[>[data-slot=auth-shell-aside]]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]',
        className,
      )}
      {...props}
    >
      {aside}
      <div
        data-slot="auth-shell-column"
        className="flex min-h-svh flex-col items-center gap-6 bg-muted/30 p-4 max-sm:bg-background"
      >
        <OfflineNotice />
        <header className="flex justify-center pt-4 lg:group-has-[>[data-slot=auth-shell-aside]]/auth-shell:hidden">
          <BrandMark />
        </header>
        <main className="flex w-full flex-1 items-start justify-center sm:pt-6">
          <Card className="w-full max-w-sm max-sm:bg-transparent max-sm:py-0 max-sm:shadow-none max-sm:ring-0">
            {children}
          </Card>
        </main>
        <footer>
          <MaiyuCredit className="text-supporting text-muted-foreground" />
        </footer>
      </div>
    </div>
  )
}

/**
 * A coluna da marca, só do `lg` para cima: abaixo dele o formulário vem primeiro e a marca é a do
 * `<header>`, não um bloco que empurra o formulário para baixo. `complementary` (`<aside>`), fora do
 * `<main>`. As cores são as do tema (`bg-primary`, `text-primary-foreground`); o projeto troca pela
 * dele em `className`, e o conteúdo (marca, frase, imagem) é dele: os slots são `children`.
 */
export function AuthShellAside({
  className,
  ...props
}: React.ComponentProps<'aside'>): React.JSX.Element {
  return (
    <aside
      data-slot="auth-shell-aside"
      className={cn(
        'relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:min-h-svh lg:flex-col lg:justify-center lg:gap-6 lg:p-10 xl:p-14',
        className,
      )}
      {...props}
    />
  )
}

export function AuthShellHeader({
  className,
  ...props
}: React.ComponentProps<typeof CardHeader>): React.JSX.Element {
  return (
    <CardHeader
      data-slot="auth-shell-header"
      className={cn('max-sm:px-0', className)}
      {...props}
    />
  )
}

/** O título da página: o `<h1>` da tela de sessão. */
export function AuthShellTitle({
  className,
  children,
  ...props
}: React.ComponentProps<'h1'>): React.JSX.Element {
  return (
    <h1
      data-slot="auth-shell-title"
      className={cn('text-subtitle leading-snug font-semibold', className)}
      {...props}
    >
      {children}
    </h1>
  )
}

export function AuthShellDescription(
  props: React.ComponentProps<typeof CardDescription>,
): React.JSX.Element {
  return <CardDescription data-slot="auth-shell-description" {...props} />
}

export function AuthShellContent({
  className,
  ...props
}: React.ComponentProps<typeof CardContent>): React.JSX.Element {
  return (
    <CardContent
      data-slot="auth-shell-content"
      className={cn('max-sm:px-0', className)}
      {...props}
    />
  )
}
