import { createFileRoute } from '@tanstack/react-router'

import { panelNotFoundRoute } from '#/components/common/panel-shell/panel-shell-not-found'

/**
 * O endereço que não existe abaixo de `/profile`, a única área que o kit traz em `_private/`. Sem este
 * coringa, `/profile/xyz` não casa com nada dentro do perfil e cai no coringa da vitrine
 * (`_public/$.tsx`, bloco `site`), que responde com o cabeçalho e o rodapé do site em volta de um
 * endereço do painel. Aqui ele lança `notFound()` e a tela aparece dentro da casca
 * (`panelNotFoundRoute`, `frontend.md` §1.1, DECISIONS.md #1215, #1220;
 * _doc-lib/tanstack-router.md#guide/not-found-errors,
 * https://raw.githubusercontent.com/TanStack/router/main/docs/router/guide/not-found-errors.md).
 *
 * `shell: 'account'` como o `index.tsx`: o endereço errado de quem compra abre na casca do consumidor,
 * não no painel (`lib/shell-choice.ts`).
 */
export const Route = createFileRoute('/_private/profile/$')({
  ...panelNotFoundRoute,
  staticData: { shell: 'account' },
})
