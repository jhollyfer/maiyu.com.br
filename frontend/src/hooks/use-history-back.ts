import { useRouter } from '@tanstack/react-router'

import { rememberedListHref } from '#/lib/list-search'

/**
 * The "Voltar" of a record's screen: `history.back()` and not `navigate({ to })`, because the
 * listing carries filter, sort and page in the search, and a fixed target threw all of it away on
 * the way back.
 *
 * A direct entry (shared link, F5, new tab) has no history to undo, and without a fallback the
 * button was dead. It falls on the listing with the search it was last left with in this tab
 * (`rememberListSearch`), else on the bare listing. `canGoBack()` is the router history's own
 * answer, kept by the index it writes in `history.state`, not `window.history.length`, which also
 * counts the pages before the app (`@tanstack/history`, `RouterHistory.canGoBack`; _doc-lib/
 * tanstack-router.md#guide/history-types, https://tanstack.com/router/latest/docs/guide/history-types).
 * Design of lowcodejs (`hooks/use-history-back.ts`).
 */
export function useHistoryBack(listPath: string): () => void {
  const router = useRouter()

  return (): void => {
    if (router.history.canGoBack()) {
      router.history.back()
      return
    }
    void router.navigate({ href: rememberedListHref(listPath) })
  }
}
