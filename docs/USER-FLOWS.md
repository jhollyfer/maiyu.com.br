# Fluxos do usuário

**Maiyu** · cada passo do primeiro acesso até concluir a tarefa

> Um fluxo por funcionalidade do `PRD.md` §4. Tela nova ou fluxo novo entra aqui no mesmo
> commit. Os testes seguem estes passos (`TEST-PLAN.md`).

## Jornadas principais

| Fluxo                                         | Quem               | Tela inicial  | Resultado                          |
| --------------------------------------------- | ------------------ | ------------- | ---------------------------------- |
| [Conhecer a Maiyu](#conhecer-a-maiyu)         | qualquer visitante | `/`           | entende quem é a Maiyu e o que faz |
| [Ver o portfólio](#ver-o-portfólio)           | organização        | `/portfolio`  | vê os projetos no ar               |
| [Falar com a Maiyu](#falar-com-a-maiyu)       | qualquer visitante | `/contact`    | formulário ou canal direto         |
| [Trocar idioma e tema](#trocar-idioma-e-tema) | qualquer visitante | qualquer tela | página no idioma e tema escolhidos |

O roteador aplica os prefixos `/pt-br`, `/en` e `/es` aos destinos.

---

## Conhecer a Maiyu

**Entrada:** busca, link compartilhado ou digitando o domínio
**Pré-condição:** nenhuma

| #   | Usuário faz                 | Sistema responde                                                                                                   | Tela    |
| --- | --------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------- |
| 1 | abre a home | vê a proposta, o Alto Solimões, as ações e duas telas reais | `/` |
| 2 | escolhe ver os sistemas | chega à seção de projetos e pode explorar as tarefas e ampliar a tela | `/#sistemas` |
| 3 | escolhe um serviço | vê o conteúdo do serviço e o tipo já selecionado no formulário | `/services/$slug` |
| 4 | escolhe uma etapa no guia do serviço | lê o que pode informar sem mudar as respostas do formulário | `#etapa` |
| 5 | escolhe contar o projeto | chega ao formulário da própria página | `#contato` |

**Caminhos alternativos**

| Situação             | Resposta                      |
| -------------------- | ----------------------------- |
| Endereço inexistente | 404 com "Voltar ao início"    |
| Erro de renderização | tela 500 com "Tentar de novo" |

---

## Ver o portfólio

**Entrada:** menu "Portfólio" ou seção de trabalho da home
**Ação:** percorrer os projetos
**Sucesso:** o projeto abre no endereço dele
**Falha:** não há chamada de rede; o conteúdo vem do código

| #   | Usuário faz       | Sistema responde                                    | Tela            |
| --- | ----------------- | --------------------------------------------------- | --------------- |
| 1   | abre o portfólio  | lista os projetos com cliente, resumo e tecnologias | `/portfolio`    |
| 2   | clica num projeto | abre a URL do projeto                               | site do projeto |

**Caminhos alternativos**

| Situação    | Resposta                                |
| ----------- | --------------------------------------- |
| Lista vazia | Não se aplica: a lista é fixa no código |

---

## Falar com a Maiyu

A home, as páginas dos serviços e `/contact` oferecem o formulário. O visitante também pode
escolher e-mail, telefone ou WhatsApp nos canais disponíveis.

Antes de enviar, é possível abrir uma pergunta com toque, Enter ou Espaço. Abrir outra fecha a anterior.
Cada serviço traz uma pergunta própria. Em `/contact`, as perguntas explicam investimento, telefone
e resposta por e-mail. O link “Ir ao formulário” move o foco para `#contato` e mantém os campos
preenchidos. Os atalhos para o formulário na própria página não abrem a confirmação de saída.
O botão Voltar do navegador retorna à página anterior, sem uma parada extra a cada atalho.

1. Preencha nome, e-mail, tipo de projeto, etapa, investimento e mensagem. O telefone é opcional.
2. Ao enviar, corrija os campos indicados. Durante o pedido, o botão exibe progresso e fica desabilitado.
3. O recibo recebe o foco após o envio. Em caso de falha, revise a mensagem e tente novamente com os dados preenchidos.
4. Sair com alterações pede confirmação. Fechar ou recarregar a aba usa a proteção do navegador.

## Entrar e revisar o perfil

Sem sessão, `/profile` e suas subrotas levam à entrada com o destino de retorno. Uma sessão válida
abre o perfil e redireciona a própria entrada para ele. O perfil reúne foto, nome, celular e senha.
Uma subrota inexistente com sessão mostra 404 dentro da área da conta.

---

## Trocar idioma e tema

**Entrada:** seletor de idioma e botão de tema no cabeçalho
**Ação:** escolher pt-BR, en ou es; claro, escuro ou sistema
**Sucesso:** a mesma página no outro idioma, sem perder a rota

| #   | Usuário faz       | Sistema responde                                    | Tela     |
| --- | ----------------- | --------------------------------------------------- | -------- |
| 1   | escolhe um idioma | navega para o mesmo caminho com o prefixo do idioma | qualquer |
| 2   | escolhe o tema    | grava a escolha no cookie e segue o sistema quando solicitado                   | qualquer |

---

## Checklist de todo fluxo

- [ ] Entrada clara (de onde o usuário chega).
- [ ] Toda ação tem retorno: carregando, sucesso, erro.
- [ ] Dá para voltar ao passo anterior.
- [ ] Estados vazio e de erro desenhados.
- [ ] Sucesso visível (mensagem ou mudança na tela).
- [ ] Funciona no celular.
