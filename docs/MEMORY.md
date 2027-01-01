# Memória do projeto

**Maiyu** · onde a gente está, para a próxima conversa

> O agente lê **no início** de toda sessão e atualiza **no fim**. Curto: é um ponto de
> retomada, não um diário. Histórico vai para `CHANGELOG.md` e `DECISIONS.md`.

| Atualizado | Fase atual                                         | Progresso | Status       |
| ---------- | -------------------------------------------------- | --------- | ------------ |
| 2026-12-31 | Vitrine, entrada e perfil | Perguntas frequentes e bordas suaves | Verificação final |

## Já feito

- Site no padrão do academy, em três idiomas, no ar no Coolify.
- Mapa da borda com a tríplice fronteira e time apresentado por ofício.
- Sync com o maiyu-pattern; `AGENTS.md` e `docs/` preenchidos a partir do código; `CLAUDE.md` só com `@AGENTS.md`.
- Copy pt-BR, en e es do novo posicionamento e `areaServed` do JSON-LD (Brasil, Peru, Colômbia).

## Parou em

Em 31/12/2026, o dono escolheu a opção N (decisão #26) e escreveu “Tudo no padrão shadcn já que shadcn lida com a questão de acessibilidade”.
A vitrine, a entrada e o perfil usam as bordas suaves do shadcn. O foco de 3 px permanece.

O PR #78 entrou na main em `eab2020`. Site e API responderam ao healthcheck e o CSS publicado coincidiu com o build local.
A verificação anterior cobriu 507 casos de navegador, conforme `TEST-PLAN.md` §7.

Em `feat/vitrine-perguntas`, a decisão #25 devolve só os blocos de perguntas da home, dos serviços e do contato.
Cada serviço abre com uma dúvida própria. O conteúdo local usa o Accordion do kit nos três idiomas.
Os atalhos de contato atualizam o fragmento da página e levam o foco ao formulário. O primeiro
teste com rascunho revelou um pedido de confirmação de saída ao voltar das perguntas.
Em `2fb3f6d`, a correção passou nos nove novos casos do Chromium. A leitura das capturas
mostrou que o foco encostava na resposta aberta. O painel ganhou espaço acima do texto.
A paleta pastel pública e a composição por rota estão em `DESIGN.md` §2 e §12. A área privada conserva a paleta base. O PR #77 da revisão anterior já entrou na main.

Revisão local em `fix/vitrine-acessibilidade` sobre `b5bae4c6`. O carrossel, a navegação,
os campos e o retorno do contato foram revisados sem alterar o kit. A API de teste usou
banco descartável. O resultado local não confirma a configuração do tenant em produção.

A vitrine responsiva foi ajustada nas páginas públicas. O tema define também as dimensões de toque nos formulários de entrada e perfil.

A branch `feat/vitrine-design-system` aplica o design system da Maiyu à vitrine a partir de `f6b989d`. A abertura usa só o gradiente do tema, sem ilustrações de fundo. O kit permanece intacto.

**LP de serviços, PR 2 (2026-11-30), branch `feat/vitrine-paginas-servico` a partir da `main` com o PR #65.**
As seis páginas de serviço no ar (`hasPage: true` em `lib/services.ts`; sitemap por `SERVICE_PAGES`; `pageHead` com breadcrumb), no molde da do MVP, só com fatos do dono. Integrações: gateway de pagamento (Pix, cartão de crédito e boleto), IA por MCP e sistemas que conversam com o que a organização já usa, com o MCP do LowCodeJS como exemplo e sem caso de gateway nomeado. IA e integrações ficam sem tela: não há captura do LowCodeJS.
O PR 1 (#65) entrou: home na proposta C, formulário ligado, FAQ e MVP. O formulário em produção falha por falta do seed do tenant (com o dono).

**Tema e logo (2026-12-24), branch `feat/tema-logo-maiyu`:** só cores do tema novo em `styles.css` (raio, fonte e sombras mantidos; `--highlight`, `--urucum`, `--navy` e `::selection` seguem da paleta antiga) e logo nova em `assets/brand/logo-{light,dark}.svg`, ícones gerados por fora (o `generate-icons.mjs` encolhe a marca). Depois (branch `refactor/remove-carreiras-blog-faq`): saíram carreiras, diário e perguntas, por ordem do dono (`DECISIONS.md` #22). Home repaginada (grade de serviços, faixa de destaque, projetos em duas colunas; `DECISIONS.md` #23). Portfólio, serviços e contato no mesmo ritmo e a vitrine na linguagem da ClickSoft (`DECISIONS.md` #24; branch `feat/paginas-internas-repaginadas`). Falta a dúvida se `/services/*` e `/contact` ficam.

## Próximos passos

Encaminhar ao `maiyu-pattern` o caso do `FormShellLeaveGuard` com mudança de fragmento
na mesma página. O guard trata o `popstate` como saída mesmo quando o formulário continua
montado. O teste `frontend/e2e/contact-draft.spec.ts` cobre o retorno local e a saída real.

Antes do próximo sync, conferir no `maiyu-pattern` a atualização da decisão #1195 e de `ThemeContrast`
para a borda de campo padrão do shadcn (decisão local #26). O kit deste checkout ainda cobra 3:1
em repouso e registra aviso no primeiro ciclo. Manter a verificação de foco e ícones.

Conferir a versão publicada nos três idiomas após integrar. Manter `/faq` fora da navegação e do sitemap, com resposta 404.

O teste de idioma do perfil recebeu apenas o seletor do padrão `a70ede43`. O arquivo ficará diferente do modelo completo até o sync, bloqueado por `painel` ligado e `table` desligado no manifesto. Ao sincronizar, conferir o menu da conta e as três larguras. Registrar os resultados no PR.

Acompanhar no padrão a orientação das abas já comunicada. O componente compartilhado aplica a direção ao estilo, mas não a repassa à raiz. O guia de etapas usa a raiz do Base UI com as peças visuais do kit. Manter o teste das setas ao sincronizar.

Validar teclado virtual e área segura em aparelhos físicos. Conferir a revisão publicada e os canais de contato sem enviar dados de teste em produção.

- Revisar a vitrine e resolver no upstream a incompatibilidade do manifesto com `painel` ligado e `table` desligado antes do próximo sync.

0. LP de serviços: abrir o PR 2 com E2E, axe e prints no corpo. Levar ao dono: faixas de investimento e modelo de preço (recomendação pendente), captura de tela do LowCodeJS para IA e integrações, sobrenome de Dimerson e Matheus, e o seed do tenant em produção (o formulário falha sem ele). O painel de contatos (#31) está pausado: quem lê é o dono pelo banco; agendar o `contacts:prune`.

1. Pós-sync (#64, já no ar): o dono confere o deploy em duas etapas (`_standards/MIGRATIONS.md`, lote 2 das permissões): o `migration:run` do _Post-deployment_ cria as quatro tabelas; `OWNER` não lê `user_groups`, então a API segue de pé, mas confira o `select` das quatro tabelas antes do primeiro login de quem não é dono. No Coolify: `GIT_COMMIT=$SOURCE_COMMIT` nos dois recursos e, na API, a tarefa `node ace storages:prune` (`10 3 * * *`, 300 s).
   Na retomada: recriar as sub-sessões de backend, frontend e shared em Sonnet 5.5 (create_session com model claude-sonnet-5-5; subagente com model sonnet). A regente planeja e revisa em Opus 5.5 e não escreve código (AGENTS.md, Modo de trabalho, item 0; DECISIONS #228). O contexto está neste MEMORY.md e nos PRs.

2. Deploy, nesta ordem:
   1. O dono faz o merge da PR de sync de deploy na `main`; ela já traz a #29, a #30 e a #32.
   2. No Coolify: recriar o PostgreSQL da API (o post-deployment roda `migration:run --force && db:seed`). Conferir as variáveis de produção (`ENV.md` §4: `TRUSTED_PROXIES=uniquelocal`, `SMTP_FROM` (era `MAIL_FROM`, renomear se existir; #783), `SEED_OWNER_*` e `SITE_ENV=production`; `SINGLE_TENANT_SLUG` e os `SEED_TENANT_*` não existem mais, e se já foram criadas no Coolify podem sair, #782). Ligar o _Auto Deploy_ dos dois apps.
   3. Conferir o `/health-check` da API e o site em produção nos três idiomas.
   4. Agendar o `node ace contacts:prune`.
   5. Depois da pausa, retomar a #31 (painel de contatos) com o comentário do dono aprovando a spec: rebase sobre a `main` e sync com `--sem=pix --com=table --com=painel`.
   6. Dev local com volume antigo do compose (usuário `maiyu`): `docker compose down -v` uma vez.
3. PR do contato e da conta do dono (#25) em revisão; depois do merge dela, o lote multi-tenant
   (`chore/backend-multi-tenant`), com o painel de contatos no escopo `platform`.
4. Agendar no Coolify a tarefa `node ace contacts:prune` (`ARCHITECTURE.md` §9.1) antes de o
   formulário ir ao ar, e ligar o formulário de contato e a tela da conta à API (frente F).
5. Frente do frontend: R0.1 e as peças do kit que esperavam o backend (router, http, env, page-head,
   sitemap, route-error, Tuyau, start.ts: R1.10, R1.11, RB.5); depois snake_case (R3.5) e #366 (R3.4).
6. Trocar as fotos de terceiros por fotos próprias do time e da região, com autorização.
7. Levar ao dono as perguntas de `PRD.md` §8 e cadastrar os secrets novos (`ENV.md` §3).
8. Se o time quiser um grafismo do próprio povo no lugar do trançado genérico, entra com autorização
   de quem o pinta (`DESIGN.md` §2).

## Contexto importante

- Posicionamento: primeira empresa de consultoria e desenvolvimento de software sob demanda da tríplice fronteira, feita por pessoas da região (o texto do site diz "liderada por pessoas da região", `DECISIONS.md` #24) (`PRD.md`).
- Contato e carreiras sem formulário: aviso honesto e canais reais, `contato@maiyu.com.br` e WhatsApp (`DECISIONS.md` #17, que substitui a #7).

## Decisões do dono vigentes (consolidado de 2026-11-20)

O que toca este projeto, com o estado de cada uma:

- **Processo:** autor único, tudo por PR (merge do regente geral), `chore(evidencias)` antes do "pronto", prints desktop e 375 px, funcional e E2E rodados, deploy pelo Coolify a partir da `main`, kit único (mudança de kit vai ao `maiyu-pattern`). Em vigor.
- **Shadcn sobre Base UI, estrito:** registry completo (64 componentes, `check-ui-components` sem pendência) e `RAW_INTERACTIVE` em todo `src/` sem desvio (#59). Link com cara de botão é `<Link className={buttonVariants()}>`: o `PillButton` sai no PR de design (#60). Erro de campo é `FieldError`, aviso é `Alert`, grupo é `FieldSet` e `FieldLegend`.
- **Esqueleto é a regra, spinner exceção; celular primeiro (375 px):** o lint `ROUTE_PENDING` (kit #146, #808) entra no sync do PR de design, com `pendingComponent` nas rotas que buscam dado e `pendingComponent: Outlet` no `_private/layout.tsx` e no `$city/layout.tsx`.
- **Design sem cara de IA, sóbrio e editorial:** este projeto é o piloto (PR #60, proposta aguardando o aval do dono); depois vira regra do kit. Fotos e logos reais vêm do dono; até lá, "foto a definir".
- **Troca de idioma recarrega por design do Paraglide (URL):** não mudar sem decisão.
- **Combobox:** nenhum próprio; busca de entidade usa o `AsyncCombobox` do kit quando chegar.
- **Cadastro público mínimo:** o site não tem cadastro de conta (`PUBLIC_SIGNUP_VALIDATORS` vazio); o formulário de contato não é cadastro. Critérios de LGPD e o e-mail de privacidade (um por projeto) vêm do dono.
- **Demo mínima:** liberada neste projeto (#59). `SEED_DEMO_PASSWORD` com 16 caracteres ou mais, só em runtime, é opcional; contas de plataforma em produção são risco aceito pelo dono; `demo.project.ts` fica vazio (só contatos, dado pessoal).

## Lições

> Uma linha por correção do dono (`AGENTS.md`, "Modo de trabalho" item 3). Lida no início de toda
> sessão. Lição que vale para todo projeto sobe para a régua e sai daqui.

| Data       | Erro                                                                                                                                       | Regra que evita                                                                                                               | Vale para                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 2026-11-04 | Commit trazido por cherry-pick sem rodar o `format:check` de novo                                                                          | rodar os passos do CI no estado final da branch, depois do último commit, e não antes dele                                    | todo projeto               |
| 2026-11-04 | Fonte da marca trocada (Raleway por Fraunces) sem perguntar                                                                                | identidade visual (fonte, cor, logo) só muda com o dono escolhendo; a direção do redesign não autoriza trocar a fonte do guia | todo projeto               |
| 2026-11-04 | Healthcheck passado ao dono como `/health`                                                                                                 | o sinal de vida é `GET /health-check`, nome exato e sem alias (régua #184); conferir a régua antes de dar instrução de deploy | todo projeto               |
| 2026-11-04 | Contexto descrito só como amazônico                                                                                                        | a Maiyu atende povos originários de qualquer país, não só da Amazônia; a origem é o Alto Solimões                             | este projeto               |
| 2026-11-04 | Workflows deixados fora do sync por conta própria                                                                                          | seguir os irmãos e a régua; regra que não serve muda no upstream, não se contorna no projeto                                  | todo projeto               |
| 2026-11-04 | "Pronto" sem scan de segurança, revisão, testes e lições                                                                                   | o fluxo da régua (etapas 6 a 8) vale inteiro antes de declarar pronto e antes do merge                                        | todo projeto               |
| 2026-11-04 | Merge feito pelo agente                                                                                                                    | o merge é do dono; o agente abre o PR verificado e para                                                                       | todo projeto               |
| 2026-11-04 | Conteúdo de exemplo no ar (autores, vagas e benefícios inventados)                                                                         | não publicar pessoa, vaga, benefício nem número que não exista; na falta, banco de talentos e "Equipe Maiyu"                  | todo projeto               |
| 2026-11-13 | Pilha de PRs mergeada com a base ainda na branch de baixo: a #29, a #30 e a #32 ficaram fora da `main` (12/11)                             | depois do merge da PR de baixo, a de cima é reapontada para a `main` na hora, ou o merge cai na branch já mergeada            | todo PR empilhado          |
| 2026-11-12 | O unitário do componente não prova a rota: o gerador de rotas trocou o `index.lazy.tsx` pelo placeholder ao mover a tela, e só o E2E pegou | toda rota `.lazy` tem teste de rota (`lazy-routes.test.tsx`)                                                                  | todo projeto com rota lazy |

## Problemas conhecidos

| Problema                                     | Onde                    | Contorno                                                                                                                                 |
| -------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `sync --check` acusa `workflow-diverge`      | `.github/workflows/`    | a #6 foi substituída: o sync resolve o resto no R1.1, e os workflows saem no R4.1, na PR do Dockerfile (`DECISIONS.md` #371 do upstream) |
| `.env.example` com chaves que o site não usa | `frontend/.env.example` | `ENV.md` explica; ajuste no upstream (`DECISIONS.md` #9)                                                                                 |

## Links úteis

- Repositório: https://github.com/jhollyfer/maiyu.com.br · Produção: https://maiyu.com.br · Design: Não se aplica: sem arquivo de design externo
