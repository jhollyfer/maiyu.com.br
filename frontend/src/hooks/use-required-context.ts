import * as React from 'react'

/**
 * The context of a compound, for the parts that only work inside its root.
 *
 * Outside it the error names **which** part (`consumer`) ended up without **which** root (`root`):
 * without both the stack only says "missing provider" and leaves the search to whoever reads it. It
 * was the same `use` + `throw` written by hand in every compound context of the kit
 * (`frontend.md` §6.1, `DECISIONS.md` #905; from the lowcodejs `hooks/use-required-context.ts`).
 *
 * `use()` and not `useContext`, as `frontend.md` §6.3 asks of React 19 (the `_doc-lib/` has no
 * React entry: página oficial não conferida).
 *
 * ```ts
 * export function useTableContext(consumer: string): TableContextValue {
 *   return useRequiredContext(TableContext, consumer, 'Table')
 * }
 * ```
 */
export function useRequiredContext<TValue>(
  context: React.Context<TValue | null>,
  consumer: string,
  root: string,
): TValue {
  const value = React.use(context)

  if (value === null) {
    throw new Error(`\`${consumer}\` must be used inside \`${root}\``)
  }

  return value
}
