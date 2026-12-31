import type * as React from 'react'

import { AuthShellAside } from '#/components/common/auth-shell/auth-shell'
import { BrandMark } from '#/components/common/brand-mark/brand-mark'
import { m } from '#/paraglide/messages'

/** AuthShell keeps just the compact brand and the form below lg. */
export function AuthAside(): React.JSX.Element {
  return (
    <AuthShellAside className="sky text-foreground">
      <BrandMark size="lg" />
      <p className="max-w-[18ch] text-h2 font-extrabold text-balance">
        {m.home_hero_title()}
      </p>
      <p className="max-w-[40ch] text-body-lg">{m.home_hero_lead()}</p>
    </AuthShellAside>
  )
}
