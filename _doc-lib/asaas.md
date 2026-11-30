# Asaas

Gateway de pagamento brasileiro com API REST: cobrança Pix, boleto e cartão, split entre carteiras,
subcontas, estorno e webhooks.

Última verificação: 2026-11-28 (fonte: nenhuma página aberta. `docs.asaas.com` recusado pelo proxy
desta sessão, `getaddrinfo ENOTFOUND`; **página oficial não conferida** em todas as entradas abaixo)

> Sem pacote npm: o kit fala com a API v3 pelo `HttpOutboundContract`, sem SDK (`DECISIONS.md` #921).
> URLs, nomes de campo, nomes de evento e cabeçalho abaixo seguem a referência pública da API v3 de
> memória e estão **a conferir** contra `docs.asaas.com` antes de produção; o que não se conferiu está
> marcado assim em cada entrada.

**O que é:** a conta da plataforma no Asaas emite a cobrança com a chave da API (`access_token` no
cabeçalho), recebe o dinheiro, separa por split a parte de cada carteira (a subconta da loja) e avisa
o sistema por webhook, autenticado por um token que a plataforma escolhe ao configurar o webhook.

**Para que serve:** o Pix online do checkout do bloco `asaas` do kit (`DECISIONS.md` #921 a #925):
`AsaasGatewayService` (`app/services/payment-gateway/`) abre a cobrança Pix com o split, lê o "copia
e cola", cria ou acha a subconta da loja e estorna; `WebhooksAsaasReceiveUseCase` aplica o aviso de
pagamento e de estorno, com caixa de entrada por id do evento.

**Como usar:**

```ts
// Só pelo contrato; o use case nunca vê a forma da API.
const issued = await gateway.createPixCharge({
  reference: chargeId,
  amountInCents: 10_000,
  dueAt,
  description: 'Pedido 42',
  payer: { name, document },
  splits: [{ walletId: storeWallet, amountInCents: 8_500 }],
})
```

**Links:** 12.

**Skills:** `maiyu-backend`, `maiyu-node`. Dispare junto com a leitura da entrada; a entrada é o contrato, a skill executa (`SKILLS-MAP.md`).

## Decisões que a doc impõe

Nenhuma página foi aberta (rede bloqueada), então nada aqui é "a doc manda": é o que o kit assumiu e
precisa ser conferido, página a página, antes de ligar `ASAAS_ENVIRONMENT=production` (`DECISIONS.md`
#313, #925).

- **A conferir: autenticação da API pelo cabeçalho `access_token`**, e um `User-Agent` exigido para contas novas. [`#autenticacao`](https://docs.asaas.com/docs/autenticacao) `asaas#1`
- **A conferir: hosts** `https://api.asaas.com/v3` (produção) e `https://api-sandbox.asaas.com/v3` (sandbox). [`#sandbox`](https://docs.asaas.com/docs/sandbox) `asaas#2`
- **A conferir: webhook autenticado só por token** no cabeçalho `asaas-access-token`, sem HMAC do corpo; o kit compara em tempo constante e recusa tudo com o token vazio. [`#webhooks`](https://docs.asaas.com/docs/sobre-os-webhooks) `asaas#3`
- **A conferir: o aviso que confirma o Pix é `PAYMENT_RECEIVED`** (o `PAYMENT_CONFIRMED` é do cartão) e o do estorno é `PAYMENT_REFUNDED`; o corpo traz `id` do evento, `event`, `payment.id` e `payment.value` (reais), que o kit confere com a cobrança antes de liquidar. Estorno parcial e chargeback (nomes a conferir) ficam para conferência de uma pessoa. [`#eventos-de-webhook`](https://docs.asaas.com/docs/webhook-para-cobrancas) `asaas#4`
- **A conferir: resposta do webhook** (o kit responde `200`; outro código faz o Asaas reenviar) e a regra da fila: quantas falhas seguidas pausam a fila do webhook e como reativá-la. [`#webhooks`](https://docs.asaas.com/docs/sobre-os-webhooks) `asaas#5`
- **A conferir: split em `fixedValue` (reais) por `walletId`**, com o resto ficando na conta que emitiu a cobrança, e split para a própria carteira recusado. [`#split`](https://docs.asaas.com/docs/split-de-pagamentos) `asaas#6`

---

## Documentação

#### autenticacao
[doc](https://docs.asaas.com/docs/autenticacao) | [markdown](https://docs.asaas.com/docs/autenticacao.md)

**O que é:** como a chave da API vai na requisição, o cabeçalho e o `User-Agent`. Página oficial não conferida; URL a conferir.
**Para que serve:** o cabeçalho que `AsaasGatewayService.call` manda (`access_token`).
**Quando usar:** antes de mexer em como o adapter se autentica, ou se o Asaas responder `401`.

#### sandbox
[doc](https://docs.asaas.com/docs/sandbox) | [markdown](https://docs.asaas.com/docs/sandbox.md)

**O que é:** a conta de teste, o host do sandbox e como simular pagamento Pix. Página oficial não conferida; URL a conferir.
**Para que serve:** `ASAAS_ENVIRONMENT=sandbox` e os hosts de `config/asaas.ts`.
**Quando usar:** ao testar o checkout de ponta a ponta antes de produção.

#### cobrancas-pix
[doc](https://docs.asaas.com/docs/cobrancas-via-pix) | [markdown](https://docs.asaas.com/docs/cobrancas-via-pix.md)

**O que é:** a cobrança com `billingType: PIX`, prazo (`dueDate`) e validade do QR. Página oficial não conferida; URL a conferir.
**Para que serve:** `createPixCharge` e a relação entre `dueDate` e o `expiresAt` da `Charge`.
**Quando usar:** ao mudar o prazo do Pix ou o que acontece com o pagamento depois do vencimento.

#### criar-cobranca
[doc](https://docs.asaas.com/reference/criar-nova-cobranca) | [markdown](https://docs.asaas.com/reference/criar-nova-cobranca.md)

**O que é:** a referência de `POST /v3/payments`: `customer`, `billingType`, `value`, `dueDate`, `description`, `externalReference`, `split`. Página oficial não conferida; campos a conferir.
**Para que serve:** o corpo que o adapter manda.
**Quando usar:** antes de acrescentar ou trocar campo da cobrança.

#### qr-code-pix
[doc](https://docs.asaas.com/reference/obter-qr-code-para-pagamentos-via-pix) | [markdown](https://docs.asaas.com/reference/obter-qr-code-para-pagamentos-via-pix.md)

**O que é:** `GET /v3/payments/{id}/pixQrCode`: `payload` (copia e cola), `encodedImage` e `expirationDate`. Página oficial não conferida; campos a conferir.
**Para que serve:** o `brCode` da `Charge`; o QR o frontend desenha do `payload` (`PixCharge`, `uqr`).
**Quando usar:** se o QR não abrir no banco ou o código vier vazio.

#### clientes
[doc](https://docs.asaas.com/reference/criar-novo-cliente) | [markdown](https://docs.asaas.com/reference/criar-novo-cliente.md)

**O que é:** `POST /v3/customers` (`name`, `cpfCnpj`) e a listagem filtrada por `cpfCnpj`. Página oficial não conferida; campos a conferir.
**Para que serve:** o pagador vira cliente do Asaas antes da cobrança (`customerOf`).
**Quando usar:** ao mudar o dado do pagador que vai ao gateway.

#### webhooks
[doc](https://docs.asaas.com/docs/sobre-os-webhooks) | [markdown](https://docs.asaas.com/docs/sobre-os-webhooks.md)

**O que é:** configuração do webhook, token de autenticação (`asaas-access-token`), resposta esperada, reenvio e fila pausada. Página oficial não conferida; a conferir.
**Para que serve:** `AsaasGatewayService.authenticate` e o que o controller responde.
**Quando usar:** antes de mexer na rota `POST /webhooks/asaas` ou ao ver a fila pausada no painel.

#### eventos-de-webhook
[doc](https://docs.asaas.com/docs/webhook-para-cobrancas) | [markdown](https://docs.asaas.com/docs/webhook-para-cobrancas.md)

**O que é:** a lista de eventos de cobrança (`PAYMENT_RECEIVED`, `PAYMENT_CONFIRMED`, `PAYMENT_REFUNDED`, `PAYMENT_PARTIALLY_REFUNDED`, `PAYMENT_REFUND_IN_PROGRESS`, `PAYMENT_CHARGEBACK_REQUESTED`, `PAYMENT_CHARGEBACK_DISPUTE`, `PAYMENT_AWAITING_CHARGEBACK_REVERSAL`, `PAYMENT_OVERDUE`...) e o corpo do aviso (`id`, `event`, `payment.id`, `payment.value` em reais). Página oficial não conferida; nomes e campos a conferir.
**Para que serve:** o mapa de `AsaasNotices` (pago, estornado, `NEEDS_REVIEW` para o que precisa de pessoa) e o validator `WebhooksAsaasReceiveValidator`, que lê o valor para conferir com a cobrança.
**Quando usar:** ao tratar evento novo ou se um aviso esperado chegar como `OTHER`.

#### split
[doc](https://docs.asaas.com/docs/split-de-pagamentos) | [markdown](https://docs.asaas.com/docs/split-de-pagamentos.md)

**O que é:** a divisão da cobrança entre carteiras: `walletId` com `fixedValue` ou `percentualValue`, quem paga a tarifa e o que fica com o emissor. Página oficial não conferida; regras a conferir.
**Para que serve:** a parte da loja no checkout (`PaymentsChargeCheckoutUseCase`); comissão e taxa de entrega ficam na conta da plataforma.
**Quando usar:** antes de mudar a conta da comissão ou de dividir com mais de uma carteira.

#### subcontas
[doc](https://docs.asaas.com/docs/criacao-de-subcontas) | [markdown](https://docs.asaas.com/docs/criacao-de-subcontas.md)

**O que é:** a criação de subconta (conta filha) com os dados da loja, o `walletId` e a `apiKey` que voltam, e a aprovação de documentos. Página oficial não conferida; a conferir.
**Para que serve:** `PaymentsAccountLinkUseCase` e o que se pede da loja no cadastro.
**Quando usar:** ao montar o onboarding da loja.

#### criar-subconta
[doc](https://docs.asaas.com/reference/criar-subconta) | [markdown](https://docs.asaas.com/reference/criar-subconta.md)

**O que é:** a referência de `POST /v3/accounts` (`name`, `email`, `cpfCnpj`, `birthDate`, `companyType`, `mobilePhone`, `incomeValue`, endereço) e de `GET /v3/accounts`. Página oficial não conferida; campos a conferir.
**Para que serve:** o corpo de `createSubaccount` e o filtro de `findSubaccount`.
**Quando usar:** se a criação da subconta voltar `400` com campo obrigatório.

#### estorno
[doc](https://docs.asaas.com/reference/estornar-cobranca) | [markdown](https://docs.asaas.com/reference/estornar-cobranca.md)

**O que é:** `POST /v3/payments/{id}/refund`, estorno total ou parcial (`value`), prazo do estorno Pix e o aviso `PAYMENT_REFUNDED`. Página oficial não conferida; a conferir.
**Para que serve:** `PaymentsChargeRefundUseCase` (o kit só estorna o total).
**Quando usar:** antes de oferecer estorno parcial ou de mudar quem pode estornar.
