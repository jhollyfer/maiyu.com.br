import * as React from 'react'

import { cn } from '#/lib/cn'
import { formatApiDayLong } from '#/lib/i18n'
import { m } from '#/paraglide/messages'

/**
 * A legal text page (privacy, terms of use), compound (`frontend.md` §6.1): the project writes the
 * text and the kit sets it the same way in every product. `LegalPage` (the `article`) >
 * `LegalPageTitle` (the `h1`), `LegalPageUpdatedAt{date}`, `LegalPageToc{items}` (the summary of
 * anchors) and one `LegalPageSection{id, title}` per section, whose children are the text: `<p>`
 * and `<ul>` from the project's messages, or `RichText` when the text is kept in the editor.
 * Base: simple-hub (sections with anchor id, summary, date), adacaibs (one column in a
 * paragraph's measure, each section ruled from the one above) and academy (`prose` for running
 * text, compound parts).
 *
 * **No API query**: a legal text changes when the document changes, and it lives with the routes
 * that show it.
 */
export function LegalPage({
  className,
  ...props
}: Readonly<React.ComponentProps<'article'>>): React.JSX.Element {
  return (
    <article
      data-slot="legal-page"
      className={cn(
        'container mx-auto max-w-column px-4 py-12 md:py-16',
        className,
      )}
      {...props}
    />
  )
}

/** The document's name. It is the `h1` - there is one per page. */
export function LegalPageTitle({
  className,
  children,
  ...props
}: Readonly<React.ComponentProps<'h1'>>): React.JSX.Element {
  return (
    <h1
      data-slot="legal-page-title"
      className={cn(
        'font-display text-display leading-display font-bold tracking-tight text-balance',
        className,
      )}
      {...props}
    >
      {children}
    </h1>
  )
}

type LegalPageUpdatedAtProps = Readonly<
  Omit<React.ComponentProps<'p'>, 'children'> & {
    /** The day of the last revision, `YYYY-MM-DD`: a legal text without a date is worth nothing. */
    date: string
  }
>

/** "Atualizado em 16 de novembro de 2026", with the machine-readable day in `<time>`. */
export function LegalPageUpdatedAt({
  date,
  className,
  ...props
}: LegalPageUpdatedAtProps): React.JSX.Element {
  return (
    <p
      data-slot="legal-page-updated-at"
      className={cn('mt-3 text-supporting text-muted-foreground', className)}
      {...props}
    >
      <time dateTime={date}>
        {m.kit_legal_updated_at({ date: formatApiDayLong(date) })}
      </time>
    </p>
  )
}

/** One entry of the summary: the section's anchor and its title. */
export type LegalPageTocItem = Readonly<{ id: string; title: string }>

type LegalPageTocProps = Readonly<
  Omit<React.ComponentProps<'nav'>, 'children'> & {
    items: ReadonlyArray<LegalPageTocItem>
  }
>

/**
 * The summary: a `nav` of anchors to each `LegalPageSection`, so a long text is reachable by
 * keyboard and by the reader's landmarks. The items are the same `id` and `title` the sections
 * receive.
 */
export function LegalPageToc({
  items,
  className,
  ...props
}: LegalPageTocProps): React.JSX.Element {
  const titleId = React.useId()

  return (
    <nav
      data-slot="legal-page-toc"
      aria-labelledby={titleId}
      className={cn('mt-8 rounded-lg bg-muted p-4 md:p-6', className)}
      {...props}
    >
      <h2
        id={titleId}
        className="text-supporting font-semibold text-muted-foreground"
      >
        {m.kit_legal_toc()}
      </h2>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-body">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={'#'.concat(item.id)}
              className="focus-ring rounded-sm text-link link-underline"
            >
              {item.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

type LegalPageSectionProps = Readonly<
  Omit<React.ComponentProps<'section'>, 'id' | 'title'> & {
    /** The anchor the summary jumps to. */
    id: string
    title: string
  }
>

/**
 * A section under its `h2`, ruled from the one above. The children are running text set by
 * `prose`, whose colors follow the theme. The `h2` carries `scroll-mt-*` so a sticky header does
 * not cover it after the jump.
 */
export function LegalPageSection({
  id,
  title,
  className,
  children,
  ...props
}: LegalPageSectionProps): React.JSX.Element {
  return (
    <section
      data-slot="legal-page-section"
      aria-labelledby={id}
      className={cn(
        'border-t border-border py-8 first-of-type:mt-10 first-of-type:border-t-0',
        className,
      )}
      {...props}
    >
      <h2
        id={id}
        className="scroll-mt-24 font-heading text-subtitle font-semibold text-foreground"
      >
        {title}
      </h2>
      <div
        data-slot="legal-page-section-body"
        className="mt-3 prose max-w-none text-pretty dark:prose-invert"
      >
        {children}
      </div>
    </section>
  )
}
