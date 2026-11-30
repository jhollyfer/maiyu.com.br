import { createLazyFileRoute, getRouteApi } from '@tanstack/react-router'
import type * as React from 'react'

import { AccountProfileForm } from '#/components/common/account-profile-form/account-profile-form'
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderTitle,
} from '#/components/common/page-shell/page-header'
import {
  PageShell,
  PageShellContent,
  PageShellHeader,
} from '#/components/common/page-shell/page-shell'
import { useMultipartUpload } from '#/hooks/use-multipart-upload'
import { m } from '#/paraglide/messages'

import { ProfileExtra } from './-profile-extra'

// `getRouteApi` no escopo do módulo, nunca importar o `Route` do arquivo da rota: o ciclo de chunk
// devolve `undefined` no primeiro SSR (`check-chunk-cycles.mjs`).
const route = getRouteApi('/_private/profile/')

export const Route = createLazyFileRoute('/_private/profile/')({
  component: RouteComponent,
})

function RouteComponent(): React.JSX.Element {
  const { account } = route.useRouteContext()
  // A foto do perfil: o envio é o do kit (`POST /storages` e as partes direto no bucket), e sair da
  // tela no meio dele avisa o servidor (`useMultipartUpload`). Sem `discard`: a foto trocada antes
  // de salvar fica para o `storages:prune` do backend.
  const { upload } = useMultipartUpload()

  return (
    <PageShell>
      <PageShellHeader>
        <PageHeader>
          <PageHeaderTitle>{m.kit_profile_title()}</PageHeaderTitle>
          <PageHeaderDescription>
            {account.email ?? account.phone}
          </PageHeaderDescription>
        </PageHeader>
      </PageShellHeader>
      <PageShellContent>
        <AccountProfileForm
          account={account}
          upload={(file, signal, onProgress) =>
            upload(file, onProgress, signal)
          }
        />
        <ProfileExtra account={account} />
      </PageShellContent>
    </PageShell>
  )
}
