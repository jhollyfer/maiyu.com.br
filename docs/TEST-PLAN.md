# Plano de testes

**Maiyu** · o que se testa, em que nível, com que critério

> Onde cada teste mora e o que cada camada leva: `_standards/architecture.md` §8; como se escreve:
> `_standards/domain.md` §10 e `_standards/backend.md` §7. Aqui fica só o que é deste projeto: os
> fluxos críticos, a matriz requisito × teste e o que conta como pronto.

## 1. Níveis

| Nível                | Ferramenta                                                                                  | Onde                                                                               | Roda em                                   |
| -------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------- |
| Unitário do backend  | Japa (`pnpm --filter ./backend test:unit`)                                                  | `backend/app/**/*.unit.spec.ts`                                                    | hook local e sessão do agente antes do PR |
| E2E do backend       | Japa, suíte `functional` (`test:e2e`), contra o banco `app_test` e o bucket de teste        | `backend/app/**/*.e2e.spec.ts`                                                     | sessão do agente, uma vez, antes do PR    |
| `shared/`            | Vitest (`test:unit`)                                                                        | `shared/src/**/*.test.ts`                                                          | hook local                                |
| Unitário do frontend | Vitest (`pnpm test:unit`)                                                                   | `frontend/src/**/*.test.ts(x)`, ao lado do arquivo que cobre, um teste por arquivo | hook local                                |
| Ciclo de chunk       | `check-chunk-cycles.mjs` (`pnpm check-cycles`)                                              | `frontend/scripts/`                                                                | depois do build                           |
| E2E do frontend      | Playwright com axe (`pnpm test:e2e`, `frontend/e2e/`), as páginas públicas nos três idiomas | `frontend/e2e/*.spec.ts`                                                           | sessão do agente, antes do PR             |

## 2. Fluxos críticos

| Fluxo                     | Caminho feliz                                                                                                                    | Caminhos de erro                                               | Teste                                                                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Tema público | Bordas suaves do shadcn, contraste dos textos, foco e erros nos dois temas | Campo com contorno reforçado em repouso, texto abaixo de 4,5 ou foco abaixo de 3 | `routes/_public/-public-theme.test.ts` |
| Home | Seções, atalhos e carrossel | Destino inexistente ou slide sem nome | `routes/_public/-components/home/home.test.tsx` |
| Perguntas frequentes | Abrir e fechar pelo teclado, trocar de serviço e voltar ao formulário | Resposta da página anterior, perda do rascunho ou atalho sem destino | `home.test.tsx`, `service-page.test.tsx`, `contact.test.tsx` |
| Serviços | Trocar a etapa e seguir ao formulário | Texto da etapa anterior ou destino incorreto | `routes/_public/services/-components/stage-guide.test.tsx` |
| Navegação | Atalho de conteúdo e menu com título, descrição e grupo de serviços expansível | Foco sem destino ou painel sem nome | `routes/_public/layout.test.tsx`, `routes/_public/-components/header.test.tsx` |
| Contato | Tipo de serviço, idioma e foco no recibo | Campos obrigatórios, Enter repetido, pendência, falha e nova tentativa | `routes/_public/-components/contact/contact-form.test.tsx` |
| Três idiomas              | toda chave nos três                                                                                                              | chave faltando, mensagem vazia, chave sem uso                  | `lib/messages.test.ts`                                                                                                                   |
| Idioma na URL             | prefixo e `localized()`                                                                                                          | idioma desconhecido                                            | `lib/i18n.test.ts`                                                                                                                       |
| SEO                       | JSON-LD com `areaServed`, sitemap bem formado                                                                                    | escape de XML                                                  | `lib/structured-data.test.ts`, `lib/sitemap.test.ts`                                                                                     |

Nenhum teste lê o código-fonte por regex: cada um renderiza a peça e confere o que a tela mostra. O que só o código diz (nada importa `motion`) é coberto pelo typecheck e pelo build, porque o pacote não está instalado.

## 3. Matriz requisito × teste

Os requisitos do `PRD.md` §4 ainda não têm id EARS; a linha usa o número da funcionalidade.

| Requisito | Critério                                                | Nível    | Teste                     |
| --------- | ------------------------------------------------------- | -------- | ------------------------- |
| PRD-1     | A home abre pelo hero e fecha pelo convite              | unitário | `home.test.tsx`           |
| PRD-6     | Toda chave de mensagem existe em pt-BR, en e es         | unitário | `messages.test.ts`        |
| PRD-7     | O JSON-LD lista Brasil, Peru e Colômbia em `areaServed` | unitário | `structured-data.test.ts` |
| PRD-7     | O sitemap escapa os cinco caracteres do XML             | unitário | `sitemap.test.ts`         |

### 3.1 Join de cobertura

| Conjunto             | Membro                                       | Teste                                      |
| -------------------- | -------------------------------------------- | ------------------------------------------ |
| `ARTICLE_CATEGORIES` | `tech`                                       | `-search.test.ts`                          |
|                      | `design`                                     | `-search.test.ts`                          |
| Idiomas              | `pt-BR`, `en`, `es`                          | `messages.test.ts`, `i18n.test.ts`         |
| Rotas de `_public`   | `/`, `/portfolio`, `/services/*`, `/contact` | lacuna: sem teste de rota; entra com o E2E |

## 4. Toda rota de API cobre

O que a régua pede de toda rota da API (`_standards/backend.md` §7) vale para as do kit: `authentication/sessions`, `storages/files` e `documentation`. O site não expõe rota de dados.

## 5. Dados de teste

Frontend: os registros de `lib/` e valores literais. Backend: banco `app_test` e bucket `maiyu-test` locais, com os fixtures de `backend/tests/` (`ENV.md` §4).

## 6. Critério de pronto

A definição de pronto da casa vale aqui sem cópia: `_standards/tooling.md` §10.1. Deste projeto:

- `pnpm check` verde no `HEAD` (já roda `test:unit`). Durante o trabalho, `pnpm test:changed` roda só o afetado; o `pnpm test:e2e` roda uma vez, antes do PR, com o build feito e as `E2E_*` definidas.
- `pnpm build` seguido de `pnpm check-cycles` quando mexer em rota ou em chunk.
- Cobertura: o join do §3.1 sem lacuna nova. Percentual mínimo: não exigido.

## 7. Teste manual antes do release

No guia de cada serviço, conferir a lista vertical na árvore de acessibilidade. Com foco na
primeira etapa, ↓ move o foco para a segunda. Enter troca o texto. ↑ volta à primeira.
Com uma mensagem digitada, use os atalhos da abertura, do guia e das perguntas para chegar a
`#contato`. O foco deve ficar no destino, abaixo do cabeçalho, sem abrir o alerta de saída.
Tab deve entrar na seção. Ao mudar de página, cancele a saída e confira o rascunho.
O teste `frontend/e2e/contact-draft.spec.ts` repete o retorno das perguntas por Enter e a
tentativa de sair pelo portfólio na home, no serviço de MVP e no contato.

Em `2fb3f6d`, passaram 319 unitários do shared, 1.171 da API, 1.924 do frontend e 730
funcionais da API. O Chromium passou em 516 casos distintos. Depois de duas interrupções
por sinal, os projetos rodaram em série com um worker e banco descartável. Os nove novos
casos cobrem o alerta indevido ao retornar para `#contato` com o formulário alterado.
As 1.218 combinações de rota e acesso, as 336 de perguntas e as seis de bordas passaram.
A leitura das capturas mostrou o contorno sobre a primeira linha da resposta. Ao repetir,
medir também o espaço entre o fim do contorno de foco e o texto nos dois temas.

A rodada pastel de 31/12/2026 passou em 319 testes unitários do shared, 1.171 da API e
1.919 do frontend. As 252 combinações dos seis serviços foram repetidas após a correção
das setas. A lista ficou vertical nos três idiomas, com controles de 50 px. Os 378 botões
principais medidos mantiveram 48 px de altura e raio de 4 px. As larguras de teste foram
320, 360, 390, 430, 768, 1024 e 1440 px.

Na suíte funcional completa, 675 de 730 testes passaram na primeira execução. Faltava o
MinIO local. Com o MinIO local descartável, passaram os 115 testes dos 11 arquivos
afetados, entre eles os 55 que haviam falhado. Os 730 casos ficaram cobertos.

Na primeira execução completa, o Chromium com um worker passou em 504 de 507 casos.
Em celular, tablet e desktop, o teste de idioma do perfil procurava um select nativo.
O controle atual é um botão que abre um menu. Em `frontend/e2e/panel-shell.spec.ts`,
apenas o seletor de inglês veio do maiyu-pattern `a70ede43` (`PanelShellProbe.selectEnglish`).
Ele usa o [papel e o nome acessível](https://playwright.dev/docs/locators#locate-by-role)
(`_doc-lib/playwright.md#docs/locators`) e aceita também o seletor compacto. O teste continua
exigindo a rota `/en/profile` e o título do perfil em inglês nas três larguras.

Os três casos passaram na repetição oficial do Playwright em celular, tablet e desktop.
Com os 504 da primeira execução, os 507 casos passaram. A preparação e a limpeza da
repetição não entram de novo na contagem.

A rodada dirigida cobriu 38 testes funcionais de contato, sessão e perfil e 62 testes do
Chromium. A rodada adicional cobriu 1.218 combinações de
rota, acesso, idioma, tema e largura, incluindo as guardas e as páginas de erro. O contato
manteve o texto após falha 503 e resposta vazia, recusou envio duplicado durante a espera
e levou o foco ao recibo após a nova tentativa. As medições de toque e ampliação em emulação
ainda exigem conferência em aparelho físico.

- [ ] Home, portfólio, serviços e contato nos três idiomas, em claro e escuro.
- [ ] Celular a 320 px sem rolagem horizontal.
- [ ] `/health-check` responde `{"status":"ok"}` e `/sitemap.xml` abre.
- [ ] Troca de idioma preserva a rota.
