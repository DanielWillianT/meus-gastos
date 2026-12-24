# Meus gastos

Página pessoal que lê a fatura do cartão Nubank e responde a uma pergunta que o extrato não responde: **posso comprar isso?**

Tudo roda na conta Google de quem usa, sem VM, sem servidor e sem custo. A fatura chega por e-mail, um script grava os lançamentos numa planilha e a página lê essa planilha.

**Quer usar com a sua fatura?** Vá direto para o [passo a passo](#passo-a-passo-para-usar). Só quer ver funcionando? Rode a [demonstração](#ver-a-demonstração), com dados inventados.

> Todos os dados deste repositório, incluindo os prints, são inventados.

<img src="docs/fluxo.gif" width="800" alt="Fluxo animado: o CSV sai do app do Nubank, passa por Hotmail, Gmail e Apps Script, vira uma planilha e alimenta a página que responde se a compra cabe">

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

## Passo a passo para usar

Não precisa saber programar: é copiar, colar e clicar. Faça no computador. Depois de pronto, a página abre também no celular.

**Você vai precisar de:**

- um cartão Nubank, com o app no celular;
- uma conta Google, com Gmail.

### 1. Peça a fatura em CSV

1. No app do Nubank, abra a fatura do **cartão de crédito**.
2. Dentro da fatura, toque na opção de exportar e escolha **CSV**.
3. Espere o e-mail chegar. O anexo tem um nome como `Nubank_2027-01-09.csv`.

<img src="docs/passo-nubank.png" width="720" alt="Desenho dos três passos no app: abrir a fatura do cartão, exportar em CSV e esperar o e-mail">

Atenção: o extrato da conta é outro arquivo e não funciona aqui.

> **O e-mail do Nubank não chega no Gmail?** No Hotmail, ou em outro e-mail, crie uma regra que encaminhe para o Gmail as mensagens do Nubank. Depois encaminhe na mão a que já chegou, com o anexo. Guarde esse endereço para o passo 3.

### 2. Crie a planilha e abra o Apps Script

1. Abra [sheets.new](https://sheets.new) para criar uma planilha vazia e dê um nome a ela.
2. No menu, clique em **Extensões > Apps Script**. Abre uma aba nova, com um editor de código.

<img src="docs/passo-planilha.png" width="680" alt="Menu Extensões da planilha, com a opção Apps Script marcada">

### 3. Cole o código

1. No arquivo `Código.gs`, apague tudo e cole o conteúdo de [`apps-script/Codigo.gs`](apps-script/Codigo.gs).
2. Ao lado de **Arquivos**, clique em **+ > HTML** e dê o nome `Index`, com I maiúsculo e sem `.html`.
3. No arquivo novo, apague tudo e cole o conteúdo de [`apps-script/Index.html`](apps-script/Index.html).
4. Só se você encaminha de outro e-mail: no começo do `Código.gs`, acrescente o seu endereço, assim:

   ```js
   const REMETENTES = ['todomundo@nubank.com.br', 'seu-email@exemplo.com'];
   ```

5. Salve com **Ctrl + S**.

<img src="docs/passo-arquivo-html.png" width="520" alt="Botão de mais ao lado de Arquivos, com a opção HTML marcada">

Para copiar um arquivo daqui, abra o arquivo e clique no ícone de copiar, no canto direito.

### 4. Ligue a leitura automática

1. Abra o `Código.gs`. No alto do editor, escolha a função `instalar` e clique em **Executar**.
2. O Google pede autorização. Escolha a sua conta.
3. Pode aparecer o aviso de que o app não foi verificado. Isso acontece porque o script é seu e não passou pela análise do Google. Clique em **Avançado** e depois em **Acessar**.
4. Confira as permissões e autorize. O script usa o Gmail para achar a fatura, a planilha para gravar as compras e o agendamento para rodar todo dia.

<img src="docs/passo-instalar.png" width="640" alt="Função instalar escolhida no alto do editor e botão Executar">

**Deu certo se** a planilha ganhou uma aba chamada `Gastos`, com as suas compras.

### 5. Publique a sua página

1. No editor, clique em **Implantar > Nova implantação**.
2. Na engrenagem, escolha **App da Web**.
3. Em **Executar como**, deixe **Eu**. Em **Quem pode acessar**, escolha **Somente eu**. É isso que mantém os seus gastos privados.
4. Clique em **Implantar** e copie o link do app da Web.

<img src="docs/passo-implantar.png" width="480" alt="Botão Implantar com a opção Nova implantação marcada">

<img src="docs/passo-web-app.png" width="640" alt="Janela Nova implantação: engrenagem, Executar como Eu, Quem pode acessar Somente eu e botão Implantar">

**Deu certo se** o link abre a página com o total da sua fatura. Salve nos favoritos ou na tela inicial do celular. No celular, entre com a mesma conta Google.

### 6. No dia a dia

- **Fatura nova:** peça o CSV no app. O script lê uma vez por dia, por volta das 7h. Para não esperar, toque em **Atualizar** na página.
- **Mesma fatura de novo:** pode pedir quantas vezes quiser. A versão nova substitui a antiga.
- **Teto do mês:** ajuste na própria página, em **Posso comprar?**.
- **Categorias:** saem do nome da loja. Para ajustar às lojas da sua cidade, edite `CATEGORIAS` e `LUGARES` no `Código.gs`.

### Se algo não funcionar

| O que aconteceu | O que fazer |
|---|---|
| A aba `Gastos` não apareceu | Veja se o e-mail está no Gmail, com o CSV anexado e recebido há menos de 90 dias. Se foi encaminhado, confira o endereço em `REMETENTES`. Depois execute `instalar` de novo. |
| A página abre sem gastos | A fatura ainda não foi importada. Confira o passo 4. |
| Erro dizendo que não achou o arquivo `Index` | O arquivo HTML precisa se chamar exatamente `Index`. |
| Mudei o código e a página continua igual | Em **Implantar > Gerenciar implantações**, clique no lápis, escolha **Nova versão** e implante. O link continua o mesmo. |

## Como funciona

O desenho completo, com a decisão da compra, está em [`docs/fluxo.drawio`](docs/fluxo.drawio) e abre no [draw.io](https://app.diagrams.net).

1. A pessoa pede o CSV da fatura no app do Nubank. Se ele chega em outro e-mail, como o Hotmail, uma regra encaminha para o Gmail.
2. O Apps Script roda uma vez por dia, acha os e-mails com o CSV e grava os lançamentos.
3. Se a mesma fatura chegar de novo, a versão nova substitui a antiga, sem duplicar.
4. A página é publicada como app da Web do Apps Script, com acesso só para o dono.

## Decisões que valem explicar

- **Pagamentos e saldo anterior ficam fora do gasto.** O CSV traz as duas coisas junto com as compras, e somar tudo infla o total.
- **As parcelas futuras saem só da fatura mais recente.** Ela já traz as parcelas das compras antigas, e usar todas contaria em dobro.
- **O gasto normal é a mediana das últimas seis faturas fechadas**, sem parcelas nem assinaturas, para um mês fora da curva não distorcer a simulação.
- **"Cabe apertado"** quer dizer que sobra pelo menos metade desse gasto normal. É um critério escolhido, fácil de mudar em `avaliar()`.

## Ver a demonstração

Para ver a página sem usar fatura nenhuma. Baixe este repositório em **Code > Download ZIP**, abra um terminal na pasta e rode, com o [Node.js](https://nodejs.org) instalado:

```bash
node demo/gerar.js
```

Isso inventa 13 faturas, passa cada uma pelo mesmo código que lê o CSV de verdade e cria `demo/index.html`. É só abrir no navegador.

## Privacidade

- Os dados ficam na planilha e na conta Google de quem usa.
- Os ícones das lojas conhecidas vêm do serviço de favicons do Google, que recebe só o domínio da loja.
- O `.gitignore` bloqueia arquivos CSV fora da pasta `exemplo`, para ninguém subir a própria fatura por engano.

## Limites

- O Nubank não tem API aberta para pessoa física, então o CSV precisa ser pedido no app.
- A simulação não conta juros nem gastos fora do cartão. É um apoio para decidir, não uma recomendação financeira.

Projeto independente, sem ligação com o Nubank.
