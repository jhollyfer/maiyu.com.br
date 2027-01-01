# Changelog

Mudanças de Maiyu que quem usa percebe. Formato
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões em
[SemVer](https://semver.org/lang/pt-BR/). Regras em `_standards/documentation.md` §7.

## [Não lançado]

### Visual

- Os atalhos para o formulário levam o foco até ele e preservam o rascunho sem pedir confirmação para ficar na mesma página.
- As bordas dos campos ficaram mais suaves nos dois temas. O cabeçalho mantém o mesmo contorno ao rolar. Os botões principais, as etapas e os cartões de serviço perderam as linhas extras.
- As páginas públicas e a entrada ganharam tons pastel nos temas claro e escuro. O perfil mantém as cores anteriores.
- A faixa de projetos leva a cada sistema pelo nome. O menu agrupa os serviços e o rodapé inclui as seis páginas.
- Cada serviço mostra o que contar à equipe conforme a etapa do projeto. As setas ↑ e ↓ percorrem as etapas e Enter abre a orientação.
- No contato, o formulário aparece antes dos canais diretos. A entrada em telas grandes ganhou uma coluna com a marca da Maiyu.
- A home mostra as setas junto ao título do carrossel e respeita a preferência por movimento reduzido. O menu superior ocupa a altura disponível no celular.
- Os campos e os controles de senha ganharam mais espaço. No contato, os erros ficaram mais legíveis e o foco vai para a confirmação de envio.

- Acesso direto ao contato em telas pequenas, atalhos para o formulário e títulos com destaque em todas as páginas de serviço.

- A vitrine ganhou o símbolo oficial da Maiyu, tipografia Raleway, gradientes claro e escuro, novos cartões e o Maiyu Cred com o estado “No ar” no portfólio.

### Adicionado

- A home, as páginas dos serviços e o contato respondem perguntas frequentes. Você pode ler a resposta e seguir para o formulário sem sair da página.
- Nova home: a promessa com o botão "Contar o meu projeto", os seis serviços em abas com a tela real de cada um, "Os sistemas que fizemos" com capa e estado, "Como trabalhamos", "Quem somos" com a equipe (Lenny Ramos, CEO; Jhollyfer Rodrigues, CTO; Dimerson e Matheus, trainees), e o formulário.
- O formulário de contato volta ao ar na home, no contato e na página de serviço, e pede telefone (opcional, de qualquer país), tipo de projeto, momento e faixa de investimento.
- Página do serviço de MVP, com o problema, o que fazemos, o prazo (em geral até 90 dias), o que entra, o exemplo real e o formulário com o tipo já marcado.
- Menu "Serviços" no cabeçalho, com uma página para cada serviço: sistemas sob encomenda, MVP, aplicativos, integrações (gateway de pagamento com Pix, cartão de crédito e boleto, IA por MCP e sistemas que conversam com o que a organização já usa), sustentação e hospedagem, e inteligência artificial, cada uma com o problema, o que fazemos, o exemplo real, como trabalhamos, e o formulário com o tipo já marcado.

### Alterado

- Home repaginada: topo com duas telas reais de sistemas, os seis serviços numa grade numerada (no lugar das abas), um projeto em destaque numa faixa escura e os outros sistemas em duas colunas. O acento dos títulos e dos links passa a ser o verde do tema.
- Portfólio, páginas de serviço e contato no mesmo ritmo da home: título na mesma escala, sem animação de entrada nem losango de enfeite, e a página de serviço mostra a tela real no topo, ao lado do texto.

- O texto do site diz "empresa liderada por pessoas da região" no lugar de "liderada por indígenas", nos três idiomas.
- Portfólio, páginas de serviço e contato na estrutura da ClickSoft: topo em painel com etiqueta, título com marca-texto e telas reais que vazam do painel; portfólio em grade que alterna cartão largo e estreito, com contagem; serviço com os fatos do MVP em blocos, três colunas abertas (problema, o que fazemos, exemplo) e "Como trabalhamos" em faixa escura.
- Home com a estrutura da ClickSoft: etiqueta com ponto no topo, telas reais que vazam do painel do hero, carrossel de sistemas logo abaixo, serviços em colunas abertas (sem cartão), destaque em faixa escura com etiquetas de tecnologia e cartões brancos com borda nos demais sistemas.
- Títulos com as últimas palavras sob o marca-texto verde, "Como trabalhamos" em linha do tempo com número grande e faixa de chamada no fim do portfólio, como na ClickSoft.
- A vitrine inteira (home, portfólio, serviços e contato) segue a linguagem visual da ClickSoft, com a cara da Maiyu: botões em pílula, cartões e painéis arredondados em verde bem claro, topo em painel, faixa escura para o destaque e formulário num cartão sobre faixa verde.

### Removido

- Da home: o rótulo "Software sob encomenda · Benjamin Constant (AM)" no topo e, em "Quem somos", os líderes, o endereço e a equipe com fotos. Do rodapé: o crédito "Desenvolvido por Maiyu".
- As páginas de carreiras, do diário (blog) e de perguntas frequentes, com as perguntas da home e das páginas de serviço, saem do site por ora. O endereço antigo responde 404 e o sitemap não lista mais. Ficam a home, o portfólio, os serviços e o contato.

### Alterado

- Tema novo (verde Maiyu): as cores do claro e do escuro seguem o tema do dono; raio, fonte e sombras ficam como estavam. A ação principal é verde (#0f7a3d no claro com texto branco, 5,4:1; #88ff9a no escuro com texto escuro, 16,1:1).
- Logo da Maiyu no lugar da anterior: disco na cor primária e marca na cor do texto sobre ela, um arquivo por tema (`logo-light.svg`, `logo-dark.svg`), no cabeçalho, no rodapé, no artigo, no favicon, nos ícones, na imagem de compartilhamento e nos dados estruturados. Quem instalou o site no celular pode precisar remover e instalar de novo para ver o ícone novo, e o navegador pode guardar o favicon antigo por algumas horas.
- O texto diz "empresa liderada por indígenas, com equipe mista" no lugar de "feita por indígenas", e cita o atendimento também na língua Tikuna. Tikuna passa a ser grafado com k.
- O contato do cabeçalho vira um botão de contorno que leva à página de contato.
- O projeto Jogos Estudantis passa a se chamar Arena Interclasse, nas três línguas.
- No tablet, o e-mail e o telefone do rodapé quebram linha quando não cabem na coluna, em vez de empurrar a página para o lado.
- A cor da barra do navegador no celular passa a ser a do fundo de cada tema (papel claro e verde-escuro), gerada do tema, no lugar de dois valores escritos à mão que não eram os do fundo.
- Para quem pediu menos movimento, o sistema desliga só o zoom e o deslize de janelas e menus (ficam o fade e as demais transições), em vez de zerar toda animação.
- Nenhuma variável é renomeada; entram `GIT_COMMIT` e `BUILD_TIME` (API) e `GIT_COMMIT` (site), vazias por padrão. No Coolify, `GIT_COMMIT=$SOURCE_COMMIT` nos dois recursos para `GET /version` e `/revision.txt` provarem o deploy.
- A home abre pela lista dos apps da casa (nome, o que resolve, para quem, ano, estado, link), depois quem somos e o contato. Fonte única do sistema, sem serifa nem itálico. Um app só entra na lista quando o dono manda os dados completos (aguardam: Toru, Delivery, Mangangá, Simple Hub e LowCodeJS).

### Adicionado

- API: administração de contas e de grupos de permissão da equipe da plataforma (`/administration/*`, `/lookup/*`), com as tabelas de permissões, e `GET /version` com o commit no ar; o site responde `/revision.txt`.
- Texto novo do site nos três idiomas: a Maiyu se apresenta como a primeira empresa de consultoria e desenvolvimento de software sob demanda da tríplice fronteira Brasil, Peru e Colômbia, em Benjamin Constant, feita por indígenas e pessoas originárias da região.
- Dados estruturados da empresa informam que ela atende Brasil, Peru e Colômbia.
- Mapa da borda com os três países e time apresentado por ofício.

- Duas seções novas na home: "Somos indígenas e originários do Alto Solimões", com os três fatos (a primeira da tríplice fronteira, três países, três idiomas), e "Para quem construímos", com os públicos, dos povos originários às ONGs.
- A hero diz onde a Maiyu está: Benjamin Constant, na tríplice fronteira Brasil, Peru e Colômbia.

### Alterado

- O ENV da API fica só com o que a produção lê: o remetente de e-mail passa a se chamar `SMTP_FROM` e o root do MinIO local sai do ENV e vira literal do compose; no Coolify, a variável antiga do remetente deve ser renomeada para `SMTP_FROM`, se existir.
- O cliente único e o primeiro tenant do site saem do ENV da API e passam para `backend/config/tenant.project.ts`; no Coolify, as cinco variáveis do tenant não precisam mais existir.
- No celular, botões, campos, seletores e alternadores passam a ter 44 px de altura (e de largura nos ícones), o tamanho mínimo confortável para o toque; no computador nada muda.
- Contato e carreiras deixam de ter formulário: as páginas avisam que o formulário está fora do ar por enquanto e levam ao e-mail e ao WhatsApp da Maiyu, sem prometer que algo foi enviado.
- Endereço que não existe passa a responder 404 de verdade, mantendo a tela "Você saiu da trilha" com menu e rodapé.
- Saem da vitrine o serviço de aplicativos, que nenhum produto do portfólio usa, e a caixa de newsletter do diário, que não enviava e-mail.

- Cada projeto mostra se está no ar ou em validação: Aporta, Curupira e Arena Interclasse aparecem como "Em validação", e ADACAIBS e Maiyu Academy como "No ar".

- O Maiyu Academy, plataforma gratuita de ensino de tecnologia da própria Maiyu, entra no portfólio e na home entre os projetos no ar.

- O espanhol do site passa a tratar o visitante sempre por "usted", e o inglês ganha contrações e frases mais naturais.

- As datas do diário aparecem por extenso no idioma da página (8 de setembro de 2026), e não mais como 2026-09-08.
- Segunda revisão dos textos das páginas públicas: sem frase repetida na mesma página, sem jargão ("borda", "full-stack"), sem tecnologia que a Maiyu não usa na faixa do time e sem citar termos de privacidade que não existem.

- Textos do site revisados nos três idiomas: menos repetição, sem frases de efeito vazias, e o MatisCraft sai do portfólio.

- A capa deixa de mostrar a linha de lugar, e os projetos deixam de mostrar o rótulo de cliente.

- Os títulos voltam à Raleway, a fonte da marca, no lugar da serifa.

- Novo visual editorial: fotos de Benjamin Constant, do porto e de Letícia com crédito, a faixa de trançado como divisor entre capítulos, no lugar do céu ilustrado.
- Portfólio com os cinco produtos no ar (ADACAIBS, MatisCraft, Aporta, Curupira e Arena Interclasse), cada um com a captura real da tela.
- Diário com quatro artigos novos sobre o trabalho da Maiyu na tríplice fronteira, assinados pela Equipe Maiyu.
- Carreiras vira banco de talentos por área (desenvolvimento, design de produto, análise e dados), com o jeito de trabalhar da Maiyu no lugar de benefícios.
- Título e descrição de cada página pensados para quem busca software sob demanda na região, e imagem de compartilhamento nova.

- Visual mais amazônico: fundo de papel de fibra, mata mais densa, rio barrento, e uma faixa de trançado em urucum, terra e mata na parte da home que fala do time.
- O destaque do título da home passa do gradiente azul para o verde da mata.

### Corrigido

- No tema escuro, o filtro de categoria ativo do diário ficava com texto escuro sobre fundo escuro e quase não se lia; agora o fundo claro do filtro ativo vale nos dois temas.

## Histórico de sessões

O que o `MEMORY.md` guardava em "Parou em" antes do sync da régua 206d62d (2026-11-30), do mais novo para o mais velho. Não é mudança para quem usa o site.

**Versão completa do #60 (2026-11-21, dono aprovou a direção).** Sync do kit até 48fa026: base-nova (`components.json`, registry refeito e patches reaplicados), marca única (`lib/brand.ts` com `BRAND.logo`, `<BrandMark />` no cabeçalho e no rodapé, ícones gerados por `generate-icons.mjs`; o `maiyu-symbol.svg` saiu e vale `favicon.svg`), `IconContext`, preconnect da API e JSON-LD do kit no `__root.tsx`, tokens de chart/sidebar e escala de raio no `styles.css`. A lista de apps da home usa o `DescriptionList` do kit. Páginas internas sem ponto, caixa alta, tracking nem serifa. Falta: axe, Lighthouse, review das skills, verificador independente, funcional do backend, prints PT/EN/ES e tirar do rascunho.

**PAUSA geral por ordem do dono (2026-11-21), #60 pronto para o merge.** Branch `feat/design-editorial` (PR #60, fora do rascunho): home com conteúdo primeiro, kit sincronizado até 48fa026, app sem dado completo fora da lista pública (teste cobre), provas (check, funcional 478/478, axe 0, Lighthouse home 100) no corpo do PR. Próximos passos: a regente geral mescla; o dono manda os dados de Toru, Delivery, Mangangá, Simple Hub e LowCodeJS (entram em `lib/projects.ts`), o nome público do Interclasse e a grafia de Mangangá; depois sync do kit novo, rodapé em uma coluna e carreiras no mobile (LCP simulado).

**Sync da régua 0cbabea (#802, #807 demo segura; #803, #806) (2026-11-20).** Branch `chore/sync-regua-802`. Entra a demonstração do kit (`SEED_DEMO_PASSWORD`, `demo:purge`, a coluna `tenants.demo`): migration do projeto `1700000000120_add_demo_to_tenants_table.ts` (a do kit é a 070; o projeto já passou desse timestamp), `schema.ts` regerado, `start/env.ts` e `.env.example` com a chave nova (catálogo de 29 chaves). Com a #807 a demo é segura: `users.demo` marca as contas que o seeder criou (migration do projeto `1700000000130`, a do kit é a 080) e o `demo:purge` apaga só as marcadas; o `demo.project.ts` ganha o tipo `DemoReadiness` e `ready()` (aqui `{ ok: true }`: o contato é por tenant). Atenção: com `SEED_DEMO_PASSWORD` preenchida em produção, a demo cria contas de senha conhecida, entre elas o OWNER da plataforma, então o dono só liga a demo sabendo disso. A #806 (registry shadcn completo, `RAW_INTERACTIVE` em todo `src/`) não achou desvio: `check-ui-components` sem pendência e o lint verde. O Node do sandbox é o 22; o projeto exige o 24 (`URLPattern` nos testes de rota de locale), e a prova rodou com o 24. `database/demo/demo.project.ts` fica vazio de propósito: o site só tem contatos, dado pessoal, e nenhum contato demo é criado. `SEED_DEMO_PASSWORD` fica vazia no Coolify, a menos que o dono queira a demo.

**SEO do blog e da 404 (2026-11-20).** O teste em produção achou três itens baixos. Corrigidos no projeto: a meta description do `/blog` tinha 60 caracteres e agora usa a chave própria `blog_meta_description` (158 a 162 caracteres nas três línguas; o `blog_description` continua só como texto do hero), e a 404 do catch-all `routes/_public/$.tsx` passa `kit_not_found_description()` em vez de herdar a da home. O terceiro, `Permissions-Policy` ausente, mora em `src/lib/security-headers.ts`, que é do kit: vai ao upstream e chega pelo sync.

**Sync da régua b091182 (#796, #799, #800, #801) (2026-11-20).** Branch `chore/sync-regua-799`, flags `--com=painel --sem=table --sem=pix --com-backend`. O driver de hash legado saiu (#796: argon2 é o único; `config/hash.ts` sem `scrypt`, `app/models/user.ts` pelo modelo, `legacy-aware-hash-driver.ts` removido): o site nasceu com Argon2id e o dono recria o PostgreSQL antes do deploy, então nenhum hash scrypt existe. Entram o porteiro de perfil incompleto (#799: `profile-gate`, `customer.middleware`, o aviso `profile-incomplete-notice`), o nome acessível no HTML do servidor (#800: `check-ui-patches.mjs --fix` reaplicado em `radio-group`, `checkbox`, `switch` e `label`) e o `x-roles` no OpenAPI (#801: o `authz-baseline.json` registra `authenticated -> OWNER` nas rotas de plataforma, mudança do kit). `PUBLIC_SIGNUP_VALIDATORS` fica vazio: o formulário de contato não cria conta. `sync --check` zerado; `pnpm check` verde (shared 150, backend 522, frontend 644).

**E-mail em produção (2026-11-19, régua `maiyu-pattern` 199a25a).** O bloco `mail` do kit entrou (`@adonisjs/mail` 10.4.1, `@adonisjs/queue` 0.7.0, `@adonisjs/redis` 11.0.0): `MailService`, `SendEmailJob`, a troca de e-mail por confirmação (`POST /account/email/confirm`) e os textos em pt-BR, en e es. Sem `REDIS_URL` a fila roda em `sync`, então o envio é inline e não exige Redis. Provado: unitário e funcional com o fake (21 e 27 testes), e envio real da imagem da API (`NODE_ENV=production`) contra o Mailpit: `PUT /account/profile` com e-mail novo gerou o e-mail "Confirme o novo e-mail da sua conta" e o token confirmou a troca (204; o login com o e-mail novo funciona). No Coolify o dono preenche, na API: `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USERNAME` e `SMTP_PASSWORD` (e `REDIS_URL` só se quiser a fila persistente). Entraram também `backend/infra/r2-cors.json` (origem `https://maiyu.com.br`, a aplicar no bucket) e `frontend/vite.project.ts`. Redis local no `docker-compose.yml` na porta 6383.

**Prova de upload e de anexo (2026-11-19).** Os arquivos de storage do projeto são os do kit (`config/drive.ts`, `features/storages/files/*`, `services/storage/storage.service.ts`, `security-headers.ts`, `server-env.ts`; só o Prettier quebra um import do `create.controller.ts`). Com MinIO compilado do fonte (`backend/infra/minio`, release 2025-10-15) e Postgres de container: os e2e de `storages/files/*` passam (82 testes), e o fluxo real contra a imagem da API (sign-in, `POST /storages`, `PUT` direto no bucket, `complete`, `GET /storages/:id`) devolve `UPLOADED` e uma URL assinada que dá 200 com `content-type: image/png` e os mesmos bytes; `GET /storages/:id/download` responde 302 para o bucket; URL adulterada e URL sem assinatura dão 403; o preflight do bucket aceita `PUT` da origem do site. `curl -I` (HEAD) na URL assinada dá 403 porque a assinatura vale só para GET. O projeto não tem tela de upload (o perfil não tem avatar), então não há fluxo de navegador a provar; `STORAGE_PUBLIC_URL` só abre a CSP. Não há `backend/infra/r2-cors.json`. `TRUSTED_PROXIES` de produção é `uniquelocal` em todo projeto (#792 do upstream), e o `docs/ENV.md` acompanha.

**Sync da régua 532077d (#787, #788, #789) (2026-11-19).** A `main` está em 0c17bf8 (depois da #50, 73752e8). A branch `chore/sync-regua-787` traz os agentes Haiku do projeto (`.claude/agents/`), as skills e os registries do upstream, os 6 `_doc-lib/` de UI novos, as fixtures de teste do backend em núcleo e esqueleto (`http-core-fixtures.ts`, `http-skeleton-fixtures.ts`, #784) e os pontos de extensão pela #785: `user.seed.ts` e `role-fixtures.ts` leem `STAFF_USER_ROLES`, `USER_ROLES` e `TENANT_TYPES`, e `argon2` fica fixo em `0.45.2`. As migrations de tenants e de memberships mudaram no kit só na forma (a lista vem do `shared/`): o SQL é o mesmo dos literais, então não há migration de alteração e a confirmação foi feita com `--ack-extension`. Flags do sync: `--com=painel --sem=table --sem=pix --com-backend`. `sync --check` zerado; `pnpm check` verde (shared 150, backend 462, frontend 619 no unitário). `TRUSTED_PROXIES` de produção passa a `uniquelocal` (`docs/ENV.md`) (DECISIONS #792 do upstream: `uniquelocal` em todo projeto). Pendência do dono: deploy no Coolify e renomear `MAIL_FROM` para `SMTP_FROM`. O painel de contatos (#31) segue pausado.

**ENV só de produção (2026-11-16, régua `maiyu-pattern` eedebc4).** A `main` está em 21742b1, com a #46, a #47 e a #49. A PR do kit de ENV só de produção (#783 do upstream, base `main`, em rascunho) renomeia `MAIL_FROM` para `SMTP_FROM`, tira `MINIO_ROOT_USER` e `MINIO_ROOT_PASSWORD` do ENV (viram literais do `x-minio-root` do `backend/docker-compose.yml`) e leva o backend a 28 chaves; o frontend segue com 10. Falta a verificação independente e o merge do dono. No Coolify: renomear `MAIL_FROM` para `SMTP_FROM` na API, se existir; `MINIO_ROOT_*` não vai para produção. O painel de contatos (#31) segue pausado.

**Tenant fora do ENV (2026-11-15, régua `maiyu-pattern` f7835ee).** Feito na #49 (#782 do upstream): `SINGLE_TENANT_SLUG` e os `SEED_TENANT_*` saíram do `.env.example` e do `.env.test`, e o tenant único e o seed vivem em `backend/config/tenant.project.ts`. No Coolify essas 5 variáveis não precisam mais ser criadas.

**Pausa para deploy (2026-11-13, régua `maiyu-pattern` 7092226).** O dono pediu o projeto pronto para deploy e funcional, e depois a pausa; feature nova está parada. A PR de sync de deploy (`chore/regua-sync-7092226`, base `main`) leva à `main` a #29, a #30 e a #32, que no merge de 12/11 ficaram em branches intermediárias, mais o sync da régua 7092226 (#78 a #95). Com ela vêm o `codegen` do Tuyau, o `adonisjs:check` no `check`, o `#jobs/*`, o compose do kit com as credenciais `app/app` e o banco `app_test` criado pelo `infra/postgres` (portas 5440, 9016 e 9017 em 127.0.0.1) e o toque de 44 px reaplicado pelo `check-ui-patches.mjs --fix` em 8 arquivos de `components/ui/`. O painel de contatos (#31) está pausado, à espera da aprovação da spec.

Sync da régua 7092226 para o deploy (frontend, sobre a #32): os pontos `lib/areas.ts` e `_private/layout.tsx` receberam só a mudança de comentário do modelo (a área é guardada por `SessionGuard.requireArea`; `homeOf` pode usar `AreaCapability.allows`, #764) e foram confirmados com `--ack-extension`. O `-sign-in-footer.tsx` novo fica vazio como o modelo, porque o site não tem cadastro público. O `check-ui-patches.mjs --fix` reaplicou o toque de 44 px em 8 arquivos de `components/ui/`. Os hooks de conta renomeados (#89) não pediram mudança fora do kit: typecheck limpo, unitário 578/578 e build verde. A feature nova está parada por ordem do dono, então o painel de contatos (#31) espera.

R3.9 (bloco `painel` do kit, frontend): o sync da régua 9cb5ffd (bloco trazido pela 289c070, #68) com `--com=painel` trouxe `PanelShell`, `AuthShell`, `/sign-in`, `/profile`, `SessionGuard` e `PANEL_MENU`. Os pontos de extensão `lib/areas.ts` (`homeOf` devolve `{ to }`, todo papel vai a `/profile`; `AREAS.administrator` usa `STAFF_USER_ROLES`), `styles.css` (só o `@utility rail`, tema intacto) e `e2e/support/pages.md` (`/sign-in`) foram fundidos à mão e confirmados com `--ack-extension`. `lib/panel.ts` e `_private/layout.tsx` ficaram iguais ao modelo (o menu só tem o perfil). Próximo: o item de contatos no `PANEL_MENU` e a casa de cada papel em `homeOf` entram com a PR do painel de contatos; `backend/database/schema.ts` e `backend/start/routes.ts` seguem com a sessão do backend.

RB.6 (multi-tenant do backend, `chore/backend-multi-tenant` sobre a `chore/regua-sync-10a`): o `backend/.env.example` segue o catálogo único do kit (#417) com `SINGLE_TENANT_SLUG=maiyu` e os `SEED_TENANT_*` da Maiyu, e o `docs/ENV.md` traz `TRUSTED_PROXIES=uniquelocal` obrigatória na API do Coolify. O contato virou tabela de cliente do tenant único: migration `1700000000110` (`tenant_id` obrigatório e `customer_id` nulo), `POST /storefront/contacts` com `publicTenant({ access: 'insert' })` gravando no tenant do `SINGLE_TENANT_SLUG`, painel `/administrator/contacts` só com o tenant da sessão (contato de outro tenant é 404) e `contacts:prune` sem escopo; o `.env.test` tem `SINGLE_TENANT_SLUG` e `SEED_TENANT_*`, e os specs do contato trocam o `TenantConfig` para o modo cliente único. O contrato do `shared/` não mudou. Próximo: `TRUSTED_PROXIES` no Coolify e a rodada final antes de tirar a PR do rascunho.

Leva 10C do kit (frontend): o `.env.example` segue o catálogo de 10 chaves, sem `E2E_OWNER_*` nem `E2E_DEMO_PASSWORD`. O E2E cria as próprias contas com `node ace e2e:accounts` pelo `e2e/auth.setup.ts` (#443), e `playwright/.auth/` fica no `frontend/.gitignore`, onde nunca foi versionado. O `docs/ENV.md` acompanha.

R2.9 feita: `components/ui/`, `hooks/use-mobile.ts`, `hooks/use-highlighted-code.ts` e `lib/highlighter.tsx` foram regenerados pelo procedimento #451 da régua (`shadcn add --all` sem `--overwrite`, `shadcn add sonner`, `from "cn"` trocado por `#/lib/cn`); `package.json` e `pnpm-lock.yaml` ficaram iguais à base e `lib/utils.ts` saiu. Reaplicados o `// casa:` do `scroll-area`, o patch de tema do `sonner` e o toque de 44 px no celular (`max-sm:min-h-11`, `max-sm:min-w-11` nos ícones, `max-sm:text-base` nos campos; #461, #43). A seção "Componentes do shadcn" entrou no `DESIGN.md`. O `-search.test.ts` do diário passou a chamar a entrada Standard Schema do `listValidateSearch` (API nova do kit, `list-search.ts`), sem mudar o comportamento da busca. O `min-h-11` do crédito em `photo.tsx` ficou: com `h-auto` ele também dá os 44 px no desktop, não só compensava o patch.

Correção pós-R2.2: o gerador de rotas trocou `_public/index.lazy.tsx` pelo placeholder (`Hello "/_public/"!`) ao mover a home; o arquivo volta a montar `Home` de `-components/home/home` e `_public/lazy-routes.test.tsx` prova que cada rota lazy pública monta a própria tela. O wordmark do rodapé virou um `<svg>` decorativo (`aria-hidden`, `focusable=false`) com o mesmo texto, fonte, tamanho e opacidade, e deixou de reprovar o axe `color-contrast`; o filtro de categoria ativo do diário no tema escuro (`dark:bg-input/30` do `Badge` vencia o `bg-foreground`) ganhou `dark:data-[active=true]:bg-foreground`.

R2.8: o código do projeto no `frontend/` está em inglês (identificadores já estavam; comentários, JSDoc e descrições de teste foram traduzidos), com `Merge` e `satisfies` onde a régua pede e sem `??` e `?.` nos arquivos do projeto. O que sobra de português em `src/` é texto de interface, conteúdo editorial e nome próprio; os arquivos do kit que ainda divergem do upstream seguem para o sync.

R2.6: os ícones gerados (`favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`) entraram em `public/` e estão ligados no `__root.tsx`; o `manifest.json` espera o modelo do kit.

Sync das levas 10A e 10B do kit (`maiyu-pattern` em ee89281, `--sem=pix --sem=table`) num commit único na `chore/regua-sync-10a`, sobre a `refactor/frontend-arvore-regua`: `shared/` com o contrato multi-tenant do kit (login por e-mail ou celular, `platformRole` e `tenant` na conta, `AccountProfileShowResponse` com `phone`), tenants, cidades e plataforma, `website` do contato em `Rule.optionalText(2048)` e os enums do site (`PROJECT_STATUS`, `JOB_POSITION`, `ARTICLE_CATEGORY`); backend com as migrations do kit, `schema.ts`, os pontos de extensão de user e as rotas do kit; frontend pela #440 (`PillButton` saiu). Contato segue `Administrator*` sem tenant no contrato. Pendente: catálogo de ENV (#417) e o domínio multi-tenant do contato, na branch empilhada da backend; recriar o PostgreSQL da API antes do deploy espera a confirmação direta do dono na revisão da PR.

Leva 10A do kit (frontend): os enums `PROJECT_STATUS`, `JOB_POSITION` e `ARTICLE_CATEGORY` vêm de `@maiyu/shared` (R2.3 feita). `areas.ts` na forma nova (`platform` e `tenant`, `homeOf(account)`), `cn-project.ts` com a escala do site, `styles.css` com os tokens que o kit lê (`success`, `warning`, `line`, `caption`, `supporting`, `title`, `z-*`, `focus-ring`...), `package.json` alinhado ao `kit.deps.json` e `.env.example` pelo catálogo (#417), com `E2E_DEMO_PASSWORD` mantido e `E2E_SHOTS_DIR` fora. R2.9 segue bloqueada por `lib/utils.ts`, importado por `components/ui/`. `components/common/table/` e `list-shell/` saíram pela leva 10B (`--sem=table`), com as 37 `kit_table*`.

R2.1 feita: as telas de career, contact, portfolio e blog moram em `-components/` da rota e os `.lazy.tsx` são stubs; os testes de contrato leem os caminhos novos. R2.2 feita: as peças só da home desceram para `_public/-components/home/`. R2.3 feita: `lib/entity.ts` e `lib/interfaces.ts` saíram e as enums viraram trinca nos arquivos de `lib/` que as leem. R2.7 feita: a busca do diário é `blog/-search.ts` com `listValidateSearch` do kit. R2.5 feita: o 404 público e o artigo inexistente montam o head pelo `pageHead`, e a imagem da marca nos dados estruturados é a `logo-512.png` do tema. R2.6 feita: `public/` só com `favicon.svg` e `maiyu-symbol.svg`, o símbolo da vitrine vem de `assets/brand/logo.svg` e as capturas de projeto moram em `assets/projects/`. R2.9 bloqueada: sem código morto do projeto; `lib/utils.ts` espera o sync do kit (`cn.ts`, `cn-project.ts`) e o alias `utils` do `components.json`, porque `ui/` o importa.

R4.5 feita: os três testes que liam o código-fonte por regex (`composition.test.ts`, `vitrine-contract.test.ts` e a parte de `channels-notice.test.tsx` que abria `contact.tsx` e `career.tsx`) viraram testes de renderização ao lado de cada peça (`home.test.tsx`, `reveal.test.ts`, `vision-scenes.test.tsx`, `header.test.tsx`, `layout.test.tsx`, `contact.test.tsx`, `career.test.tsx`). "Nada importa `motion`" saiu sem teste: o pacote não está no `package.json`, então o import reprova no typecheck e no build.

R4.6 feita: scripts do `frontend/package.json` pela régua (`tooling.md` §6, §7 e §10.6): `check` com `build:deps` e `test:unit`, `test:e2e`, `test:changed` e `build:deps` novos, `test` removido. O hook do kit roda `check && test:unit`, então o unitário passa duas vezes por commit; o hook é do kit e a correção vai ao upstream. O `test:e2e` roda e sobe os dois servidores, mas reprova sem o `playwright/.auth/owner.json`, que o `setup` do dono geraria (lacuna do R4.4).

RD.3 feita: `ARCHITECTURE.md` §9.1 descreve os dois recursos do Coolify (site e API) pelo quadro da régua, sem workflows de entrega. RD.2 feita: `docs/` posto em dia (SECURITY, TEST-PLAN, ENV, ARCHITECTURE, RULES, PRD) e as decisões locais substituídas marcadas em `DECISIONS.md`. RD.4 feita: `frontend/README.md` e `frontend/AGENTS.md` pela régua, `frontend/CLAUDE.md` com `@AGENTS.md`, `components/common/CLAUDE.md` removido. Régua D fechada na branch `docs/regua-docs`.

R4.1 e R4.3: os sete workflows saíram de `.github/workflows/` (`--remover-workflows`); `dependabot.yml` e `.editorconfig` já estavam iguais ao kit. Falta o dono: ligar o _Auto Deploy_ no Coolify e apagar os secrets do Actions (`ENV.md` §3). O `AGENTS.md` (seção Produção, ainda cita workflows e smoke por `revision.txt`) não diverge do modelo no `sync --check` e não foi editado.

R4.2: `frontend/Dockerfile-production` e `backend/Dockerfile-production` iguais ao kit (multi-stage, base por digest). `docker build` a partir da raiz: com a CA do proxy do ambiente e dois acréscimos fora do repositório, os dois constroem; o frontend sobe, `/health-check` 200, `/` 307 para `/pt-br` e o container fica `healthy`. Sem esses acréscimos reprovam por duas lacunas do kit, a levar à régua: o `prepare` da raiz roda `node .husky/install.mjs`, que o Dockerfile não copia; e o `frontend` depende de `@maiyu/backend`, cujo `build` roda no filtro `{./frontend}...` sem o código do `backend/` na imagem.

O E2E do kit cobre as páginas públicas (`e2e/support/pages.md`): 90 de 90, depois de levar a 44px os
alvos de toque do crédito das fotos, do rodapé e do breadcrumb do artigo.

Frente do frontend (item G, sub-sessão), na branch `feat/frontend-regua`, nascida de
`feat/backend-inicial`. O lote 1 juntou, por merge e sem force, as branches prontas da fase 1:
espelhos (R1.1), husky e commitlint (R1.3), Luxon (R1.6, parte), versões (R1.7), piso do
`tsconfig` (R1.8) e o `AGENTS.md` da régua (RD.1). Os espelhos foram ressincronizados com o upstream
de 2026-11-11 (`--so-regua`). O `pnpm-lock.yaml` foi regenerado depois que os pacotes do backend passaram
do `minimumReleaseAge`. As rotas já estavam em inglês e sem alias (#383). Toda URL tem prefixo
`/pt-br`, `/en` ou `/es` pelo `paraglide.config.ts` do kit (#384, #385), com sitemap, hreflang,
canonical e JSON-LD prefixados. O lote 2 trouxe o kit livre do backend (levas 7 e 8), o ESLint do
kit (que ignora `components/ui/`, #391) e o merge da `feat/backend-inicial` (PR B, #23). O VineJS saiu
do frontend; contato e carreiras não têm formulário, só o aviso honesto e os canais reais
(`DECISIONS.md` #17, decisão do dono); o contato volta numa PR que consome o recurso do backend.
A branch `feat/frontend-kit-backend` trouxe as peças do kit que esperavam o backend (router, http com
Tuyau, env, start, page-head, sitemap, `robots.txt`, route-error, hooks, rich-text, `areas.ts`), o
`ThemeProvider`, o `ThemeToggle` e o `LocaleSwitcher` do kit no lugar dos locais, e o merge do R0.1.
Fora, por lacuna do kit: `table/` e `list-shell/` (o kit não os torna opcionais e o `typecheck` exige
uma rota com `ListSearch`), o domínio da API em `.env.production` (decisão do dono) e o Dockerfile e workflows
(PR própria). Os `<a>` externos dentro de `PillButton render` não
têm par no `ui/`. O diário saiu do `react-markdown`: o corpo dos artigos é documento Tiptap em JSON, um por língua, lido pelo `RichText` do kit no SSR (R1.5 e R1.6 fechadas, `motion` fora).
Foto e crédito pelas peças do kit (R3.3): todo `img` é `Picture`, as imagens moram em `src/assets` (importadas, com hash), o rodapé mostra só `MaiyuCredit`; `PillButton` segue local e o `maiyu.png` do kit estava corrompido no espelho (restaurado do upstream).
As 117 chaves de mensagem do projeto passaram a `snake_case` por área (R3.5, `i18n.md` §2), sem mudar texto; as `kit_*` ficaram intactas.

A varredura de 2026-11-08 comparou o projeto com o `maiyu-pattern` e deu 154 achados, levados ao
upstream; o plano de migração saiu dela e está em `TASKS.md` (itens R, RB e RD). A fase 0 traz o
R0.2 (JSON-LD com `<` escapado) e o R0.4 (`.gitignore` da raiz pela régua, `.gitleaks.toml` do
modelo, `frontend/.vscode/` fora do índice). O R0.1 (cabeçalhos de segurança) entrou por merge da branch `fix/seguranca-cabecalhos`.

Frente do backend (R1.2 e RB.1 a RB.4) feita na branch `feat/backend-inicial`, com a leva 8 do kit
(`maiyu-pattern` em 1a9a636): `shared/` e `backend/` verdes em format, lint, tsc, `pattern:check`,
`validators:check`, `openapi:check` e `authz:check`; `shared/` com 62 testes, backend com unitário 233
de 233 e funcional 143 de 143. Os pontos de extensão nunca editados foram apagados e recriados pelo
sync, e a migration de `users` segue a do kit (papéis `ADMINISTRATOR` e `MEMBER`). A funcional de
storage rodou contra o MinIO local, ambiente declarado que não vale como prova de PR até a régua
escolher o substituto. O RB.3 ficou no que o kit traz; rota de conta é proposta ao dono (R2.10).

Contato do backend (R2.10, spec `.specs/features/contato/`, branch `feat/backend-contato-conta`) feito:
`POST /storefront/contacts` (público, honeypot, 5 por hora por IP), `GET /administrator/contacts`,
`GET /administrator/contacts/:id`, `POST /administrator/contacts/:id/answer` (mão única, 409),
`DELETE /administrator/contacts/:id` e o comando `contacts:prune` (12 meses). Aviso por e-mail ao dono
ficou fora, por decisão do dono. Verde com `shared/` em 79 testes, backend unitário 265 e funcional 194. O formulário do frontend ainda não envia (R0.3, RB.5 e R3).

Conta do dono no backend (R2.10, spec `.specs/features/conta/`, mesma branch) feita: `GET /account/profile`
e `PUT /account/profile` (sessão, sem `role`), com troca de nome e de senha exigindo `currentPassword`,
senha nova pela regra do `Rule` (422 `PASSWORD_SAME_AS_CURRENT` se igual à atual), revogação de todas as
sessões na mesma `UnitOfWork` do save quando a senha troca (a da chamada inclusive, com cookies limpos na 200) e limite do kit, 10 por 15 minutos por usuário (`accountThrottle`). Trocar só o nome responde 200 e
mantém a sessão. A troca de e-mail ficou fora por decisão do dono (sem o link de confirmação da
`backend.md` §7 item 7): bloqueada até existir o bloco de e-mail. O `Rule.email()` do kit passou a baixar a
caixa (upstream a8462c8, pelo sync). A funcional prova 200 seguido de 401 para a senha. Falta a
verificação final da feature; a tela da conta no frontend é a frente F.

Antes da migração, a fase 2 parou com a vitrine reposicionada (tarefas 2.1 e 2.4), sem o serviço de
aplicativos e a newsletter, e com a rota-curinga respondendo 404 de verdade (`routes/_public/$.tsx`).

R1.7 feito na branch `chore/frontend-versoes`: o `frontend/` está na última versão publicada, com
um dia de idade mínima. Ficam de fora o TypeScript 7 (exceção do `tooling.md` §0) e os `@tiptap/*`
do `shared/` em 3.30.5, que são da frente do backend. O frontend não importa o Tiptap hoje.

R1.4, R3.2 e R0.3 (parte) no working tree: contato e candidatura com schema Zod no `shared/`
(`validators/contact/messages`, `validators/careers/applications`, `PROJECT_FIELD_LABELS`), `zodResolver` e as peças do kit; o VineJS saiu do
frontend. Os formulários estão desligados com aviso (`DECISIONS.md` #17). Falta o merge do R0.1 e a prova da CSP.
