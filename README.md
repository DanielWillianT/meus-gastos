# Meus gastos

Página pessoal que lê a fatura do cartão Nubank e responde a uma pergunta que o extrato não responde: **posso comprar isso?**

Tudo roda na conta Google de quem usa, sem VM, sem servidor e sem custo. A fatura chega por e-mail, um script grava os lançamentos numa planilha e a página lê essa planilha.

> Todos os dados deste repositório, incluindo os prints, são inventados.

<img src="docs/fluxo.gif" width="800" alt="Fluxo animado: o CSV sai do app do Nubank, passa por Hotmail, Gmail e Apps Script, vira uma planilha que alimenta o Data Studio e a página que responde se a compra cabe">

| No celular | No computador |
|---|---|
| <img src="docs/celular.png" width="260" alt="Página no celular, com o total da fatura e o simulador"> | <img src="docs/computador.png" width="560" alt="Página no computador, com as faturas do ano"> |

## O que ela faz

- **Posso comprar?** Simula uma compra à vista ou parcelada nas próximas faturas, contando as parcelas e assinaturas que já existem, e compara com um teto mensal. Quando não cabe, sugere outro mês ou mais parcelas.
- **Assinaturas e fixos.** Reconhece cobranças que se repetem e deixa adicionar ou tirar na mão.
- **Raio-x das lojas.** Mostra onde a pessoa mais volta em 12 meses, com o gasto por mês e quanto economizaria indo menos.
- **Gastos por categoria, por dia e por lugar**, parcelas futuras e busca nos lançamentos.
- **Esconder valores**, para abrir a página perto de outras pessoas.

<img src="docs/posso-comprar.png" width="720" alt="Simulador respondendo se uma compra parcelada cabe nas próximas faturas">

<img src="docs/raio-x.png" width="380" alt="Raio-x das lojas, com o detalhe de uma delas aberto">

## Como funciona

O desenho completo, com a decisão da compra, está em [`docs/fluxo.drawio`](docs/fluxo.drawio) e abre no [draw.io](https://app.diagrams.net).

1. A pessoa pede o CSV da fatura no app do Nubank. Se ele chega em outro e-mail, como o Hotmail, uma regra encaminha para o Gmail.
2. O Apps Script roda uma vez por dia, acha os e-mails com o CSV e grava os lançamentos.
3. Se a mesma fatura chegar de novo, a versão nova substitui a antiga, sem duplicar.
4. Um painel no Data Studio, ligado à planilha, serve para conferir os totais. É opcional, e a página não depende dele.
5. A página é publicada como app da Web do Apps Script, com acesso só para o dono.

## Decisões que valem explicar

- **Pagamentos e saldo anterior ficam fora do gasto.** O CSV traz as duas coisas junto com as compras, e somar tudo infla o total.
- **As parcelas futuras saem só da fatura mais recente.** Ela já traz as parcelas das compras antigas, e usar todas contaria em dobro.
- **O gasto normal é a mediana das últimas seis faturas fechadas**, sem parcelas nem assinaturas, para um mês fora da curva não distorcer a simulação.
- **"Cabe apertado"** quer dizer que sobra pelo menos metade desse gasto normal. É um critério escolhido, fácil de mudar em `avaliar()`.

## Ver a demonstração

Precisa só do Node.js:

```bash
node demo/gerar.js
```

Isso inventa 13 faturas, passa cada uma pelo mesmo código que lê o CSV de verdade e cria `demo/index.html`. É só abrir no navegador.

## Usar com a sua fatura

1. Crie uma planilha no Google Sheets e abra **Extensões > Apps Script**.
2. Cole `apps-script/Codigo.gs` no arquivo de código. Crie um arquivo HTML chamado `Index` e cole `apps-script/Index.html`.
3. Se o CSV chega em outro e-mail, crie lá uma regra que encaminhe para o Gmail e acrescente esse endereço em `REMETENTES`.
4. Execute a função `instalar` e autorize. Ela agenda a leitura diária e importa o que já chegou.
5. Em **Implantar > Nova implantação > App da Web**, escolha executar como você e acesso **Somente eu**.

As categorias saem do nome da loja. Para ajustar às lojas da sua cidade, edite `CATEGORIAS` e `LUGARES`.

## Privacidade

- Os dados ficam na planilha e na conta Google de quem usa.
- Os ícones das lojas conhecidas vêm do serviço de favicons do Google, que recebe só o domínio da loja.
- O `.gitignore` bloqueia arquivos CSV fora da pasta `exemplo`, para ninguém subir a própria fatura por engano.

## Limites

- O Nubank não tem API aberta para pessoa física, então o CSV precisa ser pedido no app.
- A simulação não conta juros nem gastos fora do cartão. É um apoio para decidir, não uma recomendação financeira.

Projeto independente, sem ligação com o Nubank.
