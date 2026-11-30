# Páginas públicas

A lista é do projeto (`KIT.md` §3.1): o sync cria este esqueleto se faltar e nunca o
sobrescreve. `pages.spec.ts` abre cada rota nos três idiomas e `touch-targets.spec.ts`
mede os alvos de toque de cada uma no celular. Uma rota por item, sem o prefixo do idioma.

Com o painel, cada conta do E2E (`project-accounts.ts`) ganha uma seção `## panel: <conta>` com as
telas que ela alcança: `panel-pages.spec.ts` abre cada uma como aquela conta e cobra axe em claro e
escuro, 320 px sem rolagem lateral e alvo de toque de 24 px.

## 200

- /
- /portfolio
- /faq
- /services/custom-systems
- /services/mvp
- /services/apps
- /services/integrations
- /services/hosting
- /services/ai
- /blog
- /blog/software-que-funciona-com-internet-lenta
- /career
- /contact
- /sign-in

## panel: platformOwner

- /profile

## 404

- /nao-existe
- /blog/nao-existe
- /services/nao-existe
