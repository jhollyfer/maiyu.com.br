# Design system

**Maiyu** · editorial, ribeirinho, de confiança

> Registra a **decisão**: que valor, por quê, onde usar. O valor que o código lê mora no tema
> (`styles.css`, `components.json`); componente usa token semântico, nunca hex nem valor arbitrário
> em classe (`_standards/frontend.md` §6). Token mudou aqui, muda no tema no mesmo commit.
> Os anti-padrões que valem para todo projeto estão em `_standards/frontend.md` §10.8; aqui só se aponta.

## 1. Visão geral

Nos celulares, as duas ações da abertura ocupam a largura disponível. A secundária aparece como link. A partir de 40rem elas dividem a linha quando há espaço. A faixa verde usa o tom da marca sob a parte final do título. O topo mantém o contato visível e o menu reúne serviços e preferências.

A home apresenta duas telas reais sobre o gradiente do tema. Depois vêm os atalhos por nome, o carrossel,
os seis serviços, o projeto em destaque, a grade de projetos, as etapas do trabalho, a apresentação
da Maiyu, as perguntas frequentes e o formulário. O portfólio, os serviços e o contato usam o mesmo tema.

## 2. Cores

O tema segue o design system da Maiyu. O servidor respeita a escolha salva de tema. Sem uma escolha,
o CSS segue o sistema operacional. Os valores no CSS usam OKLCH.

### Tema base da área privada

| Uso | Dia | Noite |
| --- | --- | --- |
| Fundo e superfície | #fafafa e #ffffff | #080c14 e #0f1520 |
| Texto | #01111b | #e8f6ff |
| Ação principal | navy com verde | verde com navy |
| Destaque nos títulos | #006f84 | #31e1f7 |
| Símbolo | #88ff9a sobre #090e16 | #88ff9a sobre #090e16 |

Por pedido do dono em 31/12/2026, vitrine, entrada e perfil usam as bordas suaves do shadcn.
No claro, `--border` e `--input` compartilham o neutro `oklch(0.922 0 0)`. No escuro,
o branco tem 10% de opacidade nas divisórias e 15% nos campos. O foco mantém o anel de
3 px e os campos inválidos mantêm a indicação de erro. Os números separam as etapas do
processo. Os cartões de serviço se distinguem pelo fundo e as colunas do rodapé pelo espaço.

### Páginas públicas e entrada

A vitrine usa versões pastel dos matizes da marca. Os tokens `--public-*` ficam em `:root`
e na variante escura que já responde ao cookie e à preferência do sistema. O seletor de
`body` aplica os pares do tema enquanto o documento contém o layout público ou a entrada.
Assim menus, seletores e janelas montados fora da página pelo Base UI recebem a mesma paleta.
O perfil usa o tema base. O símbolo, a tipografia e a escala de raios continuam iguais.

| Uso | Claro | Escuro |
| --- | --- | --- |
| Fundo e cartões | Branco com toque de menta e ciano | Azul acinzentado escuro, cartões mais claros |
| Títulos e links | Ciano profundo | Ciano pastel |
| Ação principal | Verde pastel e texto navy | Verde suave e texto navy |
| Projetos e serviços | Menta, rosa, lilás e verde | Superfícies escuras nos mesmos matizes |
| Destaque e processo dos serviços | Navy com texto claro | Navy com acentos suaves |

O kit usa `primary` tanto no fundo dos botões quanto no texto dos links. No escopo público,
os links usam `link` para que o verde pastel não se confunda com o fundo. Os botões
principais conservam a borda transparente da variante padrão e usam `accent` sob o
ponteiro. O seletor usa `muted` ao passar o ponteiro e os campos inválidos usam
`destructive` opaco. Links, botões e abas usam o contorno
de foco de 3 px em `ring`, com afastamento de 3 px.

Contraste calculado a partir dos tokens em sRGB, antes da conferência no Chromium.
O campo escuro considera o preenchimento de 30% do kit. A faixa verde cobre 44% do
fundo no trecho marcado. O cálculo usa o tom verde na base do gradiente.

| Par | Claro | Escuro |
| --- | ---: | ---: |
| Texto sobre fundo | 18,38:1 | 17,04:1 |
| Texto da ação principal | 14,07:1 | 13,69:1 |
| Texto da ação sob o ponteiro | 12,74:1 | 12,47:1 |
| Título sobre a faixa verde | 6,77:1 | 6,85:1 |
| Texto sobre a faixa navy | 12,93:1 | 14,23:1 |
| Erro sobre cartão | 5,84:1 | 9,13:1 |
| Texto das tecnologias sobre fundo suave no destaque | 9,67:1 | 10,71:1 |
| Cor de foco sobre preenchimento do campo | 11,22:1 | 11,16:1 |
| Borda em repouso sobre preenchimento do campo | 1,25:1 | 1,62:1 |
| Foco opaco sobre as superfícies claras ou tingidas, menor razão | 9,21:1 | 10,25:1 |

O teste da paleta pública usa `ThemePalette` do kit. As [cores em pares](https://ui.shadcn.com/docs/theming.md)
(`_doc-lib/shadcn.md#docs/theming`), a [variante de tema](https://tailwindcss.com/docs/dark-mode)
(`_doc-lib/tailwindcss.md#dark-mode`) e os [tokens de tema](https://tailwindcss.com/docs/theme)
(`_doc-lib/tailwindcss.md#theme`) mantêm os componentes compartilhados intactos.

## 3. Tipografia

Raleway Variable local para texto e títulos, com peso 800 nos dois primeiros níveis e 700 nos demais.
Michroma em caixa alta com espaçamento de 0,08 em identifica a Maiyu. Geist Mono aparece na numeração.

A composição base-nova usa ícones Phosphor. A escala fluida mantém os títulos de página
acima dos títulos de seção. Valores que se alinham nas etapas usam números tabulares.

| Papel      | Token                                          | Tamanho                     | Onde                                                         |
| ---------- | ---------------------------------------------- | --------------------------- | ------------------------------------------------------------ |
| Display    | `--text-display`, `--text-display-xl`          | `clamp` de 3rem a 7.25rem      | sem uso na home (não há capa); fica para página que precisar |
| Título     | `--text-h1`, `--text-h2`                       | `clamp` de 1.9rem a 4rem    | título da página e de capítulo                               |
| Subtítulo  | `--text-h3`, `--text-h4`                       | `clamp` de 1.2rem a 1.85rem | título de bloco e de item                                    |
| Corpo      | `--text-body`, `--text-body-lg`, `--text-lead` | `clamp` de 0.95rem a 1.4rem | texto e input, medida de 60 a 75 caracteres                  |
| Secundário | `--text-small`                                 | `clamp` de 0.8rem a 0.9rem  | apoio, legenda de foto                                       |
| Legenda    | `--text-micro`, `--text-2xs`                   | de 0.625rem a 0.78rem       | rótulo pequeno                                               |

## 3.1 Fotografia

- Só paisagem e lugar da região, de licença livre (Wikimedia Commons, CC0 e CC BY-SA), registradas
  em `frontend/src/lib/photos.ts` com autor, licença e página de origem. A legenda do `Photo`
  (`routes/_public/-components/photo.tsx`) mostra o crédito, que a CC BY-SA exige.
- Rosto de pessoa indígena de banco de imagem não entra: não traz o consentimento de quem aparece.
  Foto do time e das comunidades entra quando for da Maiyu, com autorização.
- Arquivos WebP em 640, 1280 e 1920 px (`src/assets/photos/<nome>-<largura>.webp`, importados para ganhar hash), com
  `srcset`, `width` e `height` (sem pulo de layout) e `loading="lazy"`, exceto a foto da primeira
  dobra (`priority`: `eager` e `fetchpriority="high"`).
- Produto aparece por captura real da tela (`src/assets/<projeto>.webp`).

## 4. Layout

- Celular primeiro: base sem prefixo, camadas em `md:` e `lg:`. A barra do desktop mostra Serviços e Portfólio; Contato é botão ao lado; o painel do celular lista tudo.
- Sem rolagem horizontal da página a 320 px.

## 5. Elevação e camadas

O cabeçalho flutua sobre uma superfície com o raio padrão de `Card`. Depois de 24 px de rolagem, o fundo ganha desfoque e sombra leve. A borda permanece a mesma e um sublinhado identifica a página de contato ativa. A janela de ampliação contém a rolagem da imagem.

## 6. Formas

A revisão de raio em `d345376`, incorporada por `b5bae4c6`, substitui as medidas da decisão 24.
A base de 0,25rem dá 4 px a `rounded-lg` e 5,6 px a `rounded-xl` com raiz de 16 px.
Botões grandes têm 48 px de altura e raio `lg`. Os painéis de serviço, projeto e contato usam o raio do `Card`.
As telas não sobrescrevem a escala dos componentes. A largura máxima da vitrine é `max-w-page` (80rem).
O espaçamento vertical das seções principais varia entre 56 e 88 px.

## 7. Componentes

Vêm de `components/ui/` (shadcn sobre Base UI, mantido no padrão) e do kit `components/common/`.

| Componente                        | Variantes usadas                           | Regra                                                                                                                            |
| --------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `Link` com `buttonVariants()`     | primário (tinta) e `link` (texto com seta) | link com cara de botão é `<Link className={buttonVariants(...)}>`, nunca `Button render={<Link />}` (#440); um primário por área |
| `PageHero`                        | por página                                 | abre a home e as páginas internas                                                                                                |
| `Field`, `Input`, `Textarea`      | padrão, com erro                           | rótulo visível; erro abaixo, ligado por `aria-describedby` via `invalidProps` e `FieldError`                                     |
| `NotFoundPage`                    | 404 e 500                                  | compound, em `components/common/`                                                                                                |
| `ThemeToggle`, `LocaleSwitcher` |                                            | trocam tema e idioma                                                                                                             |
| Badge                             | `secondary` e `outline`                    | contexto na abertura e tecnologias no projeto em destaque                                                                        |

Estados de todo controle: default, hover, focus-visible, active, disabled, error.

### Componentes do shadcn

O registry inteiro fica instalado (`_standards/frontend.md` §6, `DECISIONS.md` #299 da régua); cada componente é avaliado aqui. Decisões: **já usado** (algum arquivo fora de `components/ui/` o importa), **aplicado** (entra nesta revisão) e **não se aplica**. Nesta revisão (reinstalação do registry, #451) nenhum componente passou a ter uso novo.

| Componente         | Decisão       | Onde se usa ou por quê                                                                                                                                 |
| ------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `accordion` | já usado | Detalhes dos projetos |
| `alert-dialog`     | já usado      | `common/form-shell/form-shell-leave-guard.tsx`, `common/confirm-dialog/confirm-dialog-header.tsx`, `common/confirm-dialog/confirm-dialog.tsx` e mais 1 |
| `alert`            | já usado      | `_public/-components/channels-notice.tsx`                                                                                                              |
| `aspect-ratio`     | já usado      | `_public/-components/photo.tsx`, `_public/portfolio/-components/portfolio.tsx`                                                                         |
| `attachment`       | já usado      | `common/multi-file-upload/multi-file-upload-list.tsx`                                                                                                  |
| `avatar`           | já usado      | `common/image-field/image-field-preview.tsx`                                                                                                           |
| `badge`            | já usado      | `common/filters/filter-chip-grid.tsx`, `_public/-components/home/navy-band.tsx`, `_public/-components/home/work.tsx` e mais 4                          |
| `breadcrumb`       | já usado      | `(nenhum uso)`                                                                                                                                         |
| `bubble`           | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `button-group`     | já usado      | `common/image-field/image-field-actions.tsx`, `common/page-shell/page-header.tsx`                                                                      |
| `button`           | já usado      | `common/sheet-on-demand/sheet-on-demand.tsx`, `common/row-actions/row-actions.tsx`, `common/image-field/image-field-actions.tsx` e mais 18             |
| `calendar`         | já usado      | `common/date-picker/date-picker.tsx`                                                                                                                   |
| `card`             | já usado      | `common/form-shell/form-shell-content.tsx`                                                                                                             |
| `carousel` | já usado | Sistemas na home |
| `chart`            | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `checkbox`         | já usado      | `common/field/field-checkbox.tsx`                                                                                                                      |
| `code-block`       | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `collapsible`      | já usado      | `common/filters/filter-section.tsx`                                                                                                                    |
| `combobox`         | já usado      | `common/option-combobox/option-combobox.tsx`                                                                                                           |
| `command`          | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `context-menu`     | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `dialog` | já usado | Ampliação das telas reais |
| `direction`        | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `drawer`           | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `dropdown-menu`    | já usado      | `common/row-actions/row-actions.tsx`, `common/row-actions/row-actions-items.tsx`, `common/theme/theme-toggle.tsx`                                      |
| `empty`            | já usado      | `common/empty-state/empty-state.tsx`, `common/route-status/route-error.tsx`, `common/route-status/load-error.tsx` e mais 1                             |
| `field`            | já usado      | `common/field/field-number.tsx`, `common/field/field-select.tsx`, `common/field/field-mask.tsx` e mais 15                                              |
| `hover-card`       | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `input-group`      | já usado      | `common/field/field-number.tsx`, `common/field/field-mask.tsx`, `common/field/secret-input.tsx` e mais 3                                               |
| `input-otp`        | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `input`            | já usado      | `common/image-field/image-field.tsx`, `common/input-password/input-password.tsx`                                                                       |
| `item`             | já usado      | `_public/-components/home/navy-band.tsx`, `_public/-components/home/audience.tsx`, `_public/-components/home/capabilities.tsx`                         |
| `kbd`              | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `label`            | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `marker`           | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `menubar`          | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `message-scroller` | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `message`          | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `native-select`    | já usado      | `common/city-switcher/city-switcher.tsx`, `common/locale-switcher/locale-switcher.tsx`                                                                 |
| `navigation-menu`  | já usado      | `_public/-components/header.tsx`                                                                                                                       |
| `pagination`       | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `popover`          | já usado      | `common/date-picker/date-picker.tsx`                                                                                                                   |
| `progress`         | já usado      | `common/multi-file-upload/multi-file-upload-list.tsx`                                                                                                  |
| `questionnaire`    | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `radio-group`      | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `resizable`        | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `scroll-area`      | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `select`           | já usado      | `common/field/field-select.tsx`                                                                                                                        |
| `separator`        | já usado      | `common/filters/filter-section.tsx`                                                                                                                    |
| `sheet`            | já usado      | `_public/-components/header.tsx`                                                                                                                       |
| `sidebar`          | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `skeleton`         | já usado      | `common/page-shell/page-shell-skeleton.tsx`, `common/form-shell/form-shell-skeleton.tsx`                                                               |
| `slider`           | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `sonner`           | já usado      | `common/theme/theme-provider-toaster.tsx`                                                                                                              |
| `spinner`          | já usado      | `common/image-field/image-field-actions.tsx`, `common/route-status/route-pending.tsx`, `common/multi-file-upload/multi-file-upload-list.tsx` e mais 2  |
| `switch`           | já usado      | `common/field/field-switch.tsx`, `common/filters/filter-toggle.tsx`                                                                                    |
| `table`            | já usado      | `common/platform-overview/platform-overview.tsx`                                                                                                       |
| `tabs` | já usado | Tarefas de cada projeto |
| `textarea`         | já usado      | `common/field/field-textarea.tsx`                                                                                                                      |
| `toast`            | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |
| `toggle-group`     | já usado      | `common/filters/filter-segmented.tsx`, `common/filters/filter-chip-grid.tsx`                                                                           |
| `toggle`           | já usado      | `common/rich-editor/rich-editor-toolbar.tsx`                                                                                                           |
| `tooltip`          | já usado      | `common/filters/filter-chip-grid.tsx`, `__root.tsx`                                                                                                    |
| `trace`            | não se aplica | nenhuma tela do site precisa dele hoje; fica instalado pelo registry inteiro (`frontend.md` §6, #299) e entra quando uma tela pedir                    |

O tema dimensiona os campos e os grupos com borda. Nos formulários de contato, entrada e perfil,
os controles têm ao menos 44 px de altura, o texto de digitação tem pelo menos 16 px e o envio
tem pelo menos 48 px. Os componentes compartilhados continuam com as variantes do kit.

### Perguntas frequentes

Na home e nos serviços, o bloco antecede o contato. Em `/contact`, vem depois do formulário e dos canais.
Em telas estreitas, as três perguntas ficam sob o título, o texto de apoio e o link para o formulário.
A partir de `md`, a introdução ocupa duas das cinco colunas e as perguntas ocupam as outras três.
Cada pergunta usa um `Card` com `bg-tint-mint` e o raio do kit. O link usa `buttonVariants` em `outline` e `lg`.
O `Accordion` abre uma resposta por vez. A redução de movimento desliga a animação desse painel.
O início da resposta usa `pt-3` para separar a primeira linha do contorno de foco do botão.
A decisão #25 mantém a página independente de perguntas fora do site.

## 8. Estados de tela

| Estado     | Como aparece                                                                   |
| ---------- | ------------------------------------------------------------------------------ |
| Carregando | as rotas são `.lazy` com SSR; a primeira pintura já vem renderizada            |
| Vazio      | não se aplica: as listas são fixas no código                                   |
| Erro       | `NotFoundPage` com código 500, "Tentar de novo" e "Voltar ao início"           |
| Sucesso    | no contato, o recibo substitui o formulário e recebe o foco |

No contato, a superfície `card` mantém o contraste dos erros e do foco. A região sinaliza
o envio com `aria-busy`. Se a API falhar, a mensagem aparece junto da ação e os campos mantêm os dados.

## 9. Movimento

O carrossel só se move por ação do visitante. A preferência por movimento reduzido zera
a duração da troca de slide, desativa a rolagem suave e remove a transição do menu superior.
A abertura do site não tem animação de entrada.

## 10. Acessibilidade

- Meta: WCAG 2.1 AA.
- Foco visível de 3 px em links e controles. A ordem de foco segue a leitura e o rodapé reserva a área segura.
- Ícones: `@phosphor-icons/react`, uma família; botão só de ícone tem `aria-label` por chave i18n.
- Imagem com sentido tem `alt` que diz a informação; decorativa `alt=""`.
- Campo de formulário liga erro e campo por `aria-describedby`.

## 11. Fazer / não fazer

**Regra (estrutura que vale para todo projeto):** a lista de "cara de IA" abaixo é cobrança de revisão, e o
que for detectável vira regra de lint no kit.

| Fazer                                                                 | Não fazer                                                         |
| --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Abrir pela promessa e por uma tela real de produto, com borda de 1 px | Moldura de notebook ou celular desenhada; tela inventada          |
| Serviço com o projeto real de exemplo em texto                        | Ícone em quadrado sobre cada serviço                              |
| Abas e carrossel sem autoplay, por teclado e com botões               | Rolagem automática, marquee                                       |
| Uma sans só; hierarquia por tamanho e peso                            | Serifa com itálico de efeito, várias famílias                     |
| Frases curtas, primeira pessoa do plural, nome e número reais         | Texto de marketing vazio, "revolucione", "soluções de ponta"      |
| Um botão principal no topo e o formulário no fim                      | Botão escuro repetido a cada seção                                |
| Linha com fio de 1 px que organiza a lista                            | Fio decorativo, faixa de ornamento, grão                          |
| App sem dado completo fora da lista pública                           | Contador, depoimento, logo ou cliente inventado                   |
| Seção que ocupa a largura (título à esquerda, conteúdo no resto)      | Três colunas simétricas com ícone, seção de "valores", lado vazio |
| Estado como texto e tecnologias do destaque em Badge                  | Estado indicado só por cor                                        |
| Gradiente do céu na abertura                                               | Sombras decorativas em todas as seções                |
| Foto real com crédito, ou nenhuma                                     | Banco de imagem, foto de pessoa sem consentimento                 |
| Grafismo indígena só com autoria e consentimento                      | Grafismo indígena como enfeite                                    |

## 12. Referências

### Páginas públicas e referências de composição

Modelos da seção 15 da análise de 31/12/2026. As capturas de referência de 390 e 1440 px orientam a estrutura. Textos, telas e fotos vêm do acervo da Maiyu.

| Destino | Modelo | Aplicação |
| --- | --- | --- |
| `/` | Home da ClickSoft e da AbacatePay, Sobre | Abertura, atalhos, carrossel, grade numerada, destaque, casos, processo, apresentação da equipe e formulário |
| `/portfolio` | Cases da ClickSoft | Projetos por tarefa, telas ampliáveis, capas alternadas e convite final centralizado |
| `/services/custom-systems`, `/services/mvp`, `/services/apps`, `/services/hosting` | Recurso ou produto, como Sistemas e Apps | Tela real, problema, oferta, exemplo, guia por etapa, processo e contato com serviço selecionado |
| `/services/integrations`, `/services/ai` | Recurso ou produto, como Agentes de IA | O exemplo do LowCodeJS ocupa o espaço da imagem na abertura. O resumo tem duas colunas |
| `/contact` | Contato da ClickSoft | Foto de Benjamin Constant, formulário antes dos canais na ordem de leitura |
| `/sign-in` | Entrar da AbacatePay | Coluna de marca no desktop e formulário do kit em todas as larguras |
| `/$` e serviço inválido | Erro | 404 com retorno ao início. As guardas do perfil continuam na área privada |

O rodapé reúne navegação, os seis serviços e canais. O contato encerra a home e os serviços com o próprio envio. A faixa usa os nomes dos sistemas como atalhos fixos. A decisão 22 retirou o blog, a página de perguntas e as seções de perguntas da home e dos serviços. As decisões 23 e 24 preservam os casos reais e excluem logos de clientes, depoimentos e matérias sem fonte.

- [Abas por etapa](https://ui.shadcn.com/docs/components/base/tabs.md) (`_doc-lib/shadcn.md#tabs`) e [grupo de serviços expansível no menu móvel](https://base-ui.com/react/components/accordion.md) (`_doc-lib/base-ui.md#react/components/accordion`).
- [Menu](https://ui.shadcn.com/docs/components/base/navigation-menu.md) (`_doc-lib/shadcn.md#navigation-menu`), [área de rolagem](https://base-ui.com/react/components/scroll-area.md) (`_doc-lib/base-ui.md#react/components/scroll-area`) e [painel móvel](https://ui.shadcn.com/docs/components/base/sheet.md) (`_doc-lib/shadcn.md#sheet`).
- [Identificadores](https://ui.shadcn.com/docs/components/base/badge.md) (`_doc-lib/shadcn.md#badge`) para a origem e as tecnologias do destaque.

### Revisão anterior

A revisão de dezembro de 2026 aplicou a grade, as ações e o foco da Maiyu v4. Nos casos interativos, o texto e a captura ficam lado a lado desde 768 px. A vitrine manteve a apresentação factual da decisão 20, a grade da 23
e a composição da 24, com os raios revisados na main. No contato, a troca do fundo lilás
por `card` elevou o contraste do erro de 3,37 para 4,88 e o da borda de 2,56 para 3,71
no tema claro. No escuro, os valores sobre `card` são 7,80 e 5,05.

- [Cartões](https://ui.shadcn.com/docs/components/base/card.md) (`_doc-lib/shadcn.md#card`) nas listas e nos formulários.
- [Botões e links](https://ui.shadcn.com/docs/components/base/button.md) (`_doc-lib/shadcn.md#button`) e [opções do carrossel](https://ui.shadcn.com/docs/components/base/carousel.md) (`_doc-lib/shadcn.md#carousel`).
- [Menu de navegação](https://base-ui.com/react/components/navigation-menu.md) (`_doc-lib/base-ui.md#react/components/navigation-menu`) e [diálogo](https://base-ui.com/react/components/dialog.md) (`_doc-lib/base-ui.md#react/components/dialog`).
- [Layout responsivo](https://tailwindcss.com/docs/responsive-design) (`_doc-lib/tailwindcss.md#responsive-design`) e [estados de interação](https://tailwindcss.com/docs/hover-focus-and-other-states) (`_doc-lib/tailwindcss.md#hover-focus-and-other-states`).
- [Navegação e links ativos](https://raw.githubusercontent.com/tanstack/router/main/docs/router/guide/navigation.md) (`_doc-lib/tanstack-router.md#guide/navigation`) e [proteção de saída](https://raw.githubusercontent.com/tanstack/router/main/docs/router/guide/navigation-blocking.md) (`_doc-lib/tanstack-router.md#guide/navigation-blocking`).


Referência é direção, não cópia (`frontend.md` §6.4).

| Referência                   | Onde             | O que se tirou                                                                                                                                                                                                    | Data       |
| ---------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Guia da marca Maiyu          | arquivo do dono  | o disco escuro e o verde do símbolo                                                                                                                                                    | 2026-11-04 |
| Direção "sóbria e editorial" | decisão do dono  | uma família display e uma de texto, um acento, foto real, sem efeito                                                                                                                                              | 2026-11-20 |
| Clicksoft (home, MVP, FAQ)   | clicksoft.com.br | ordem das seções; página de MVP com etapas e "o que entra"; FAQ em página própria; formulário por tipo de projeto (evitar: o texto, a identidade, os números, os depoimentos, os logos de clientes e o gradiente) | 2026-11-30 |

Componentes trazidos de fora: Não se aplica: nenhum.

## 13. Produto, público e voz

- **Produto:** site institucional de uma consultoria que faz software sob encomenda.
- **Público:** organizações de qualquer setor, povos e organizações indígenas, e quem quer trabalhar na Maiyu.
- **Voz:** primeira pessoa do plural, em pt-BR, en e es. A Maiyu é "liderada por pessoas da região", com "equipe
  mista"; nunca "empresa indígena" nem "equipe indígena". O atendimento é em quatro línguas (português,
  espanhol, inglês e a língua Tikuna, sempre com k); o site é em três.

## 14. Clima

- **Palavras:** concreto, de confiança, da região.
- **Nunca como:** template de agência, "startup" de gradiente.

## 15. Marca

Símbolo único em `assets/brand/logo.svg` para os dois temas. Fotos da equipe em
`assets/team/` (WebP 400 × 400, com `width` e `height`), telas reais em `assets/screens/`.

## 16. Restrições

- Celular primeiro, sem rolagem horizontal a 320 px; o título quebra conforme a largura e o idioma, sem cortar o trecho marcado.
- Medida do texto de 45 a 75 caracteres (`max-w-[60ch]` a `[65ch]`).
- WCAG 2.1 AA; abas e detalhes de projetos pelo teclado (Base UI `Tabs` e `Accordion`).
- Temas claro e escuro.
- Ícones Phosphor só quando carregam informação (o WhatsApp do botão).
- Movimento só em transição de cor; nenhuma animação de entrada nas seções novas.

## 17. Registro de decisões

- 2026-11-30: a home passa a abrir com promessa e tela real, com serviços e destaque. Motivo: a lista sozinha
  não dizia o que a Maiyu oferece (pedido do dono). `DECISIONS.md` #20, que substitui a #19.

## 18. Perguntas em aberto

- Modelo de preço e faixas de investimento: a recomendação do formulário aguarda a aprovação do dono.
- Caso real de integração (sem nome, o serviço fica sem exemplo).
- Sobrenome de Dimerson e Matheus, se o dono quiser mostrar.
