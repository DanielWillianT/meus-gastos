/**
 * Meus gastos: lê os CSVs da fatura do Nubank que chegam no Gmail,
 * grava numa planilha do Google e serve uma página com os gastos.
 * Instalação passo a passo no README.
 */

const ABA = 'Gastos';
// Quem envia o CSV. Se você encaminha de outra conta, acrescente o endereço dela.
const REMETENTES = ['todomundo@nubank.com.br'];
const NOME_CSV = /^Nubank_(\d{4}-\d{2}-\d{2}).*\.csv$/i;
const CABECALHO = ['Fatura', 'Data', 'Descrição', 'Valor', 'Tipo', 'Parcela', 'Total de parcelas'];

/** Rode uma vez: agenda a execução diária e já faz a primeira importação. */
function instalar() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'importarFaturas')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('importarFaturas').timeBased().everyDays(1).atHour(7).create();
  importarFaturas();
}

function importarFaturas() {
  const props = PropertiesService.getScriptProperties();
  const ultimo = Number(props.getProperty('ultimoEmail') || 0);
  const de = REMETENTES.map(r => 'from:' + r).join(' ');
  const busca = '{' + de + '} has:attachment filename:csv newer_than:90d';

  const mensagens = [];
  GmailApp.search(busca, 0, 50).forEach(conversa =>
    conversa.getMessages().forEach(m => {
      if (m.getDate().getTime() > ultimo) mensagens.push(m);
    }));

  // Do mais antigo para o mais novo, para a versão mais recente prevalecer.
  mensagens.sort((a, b) => a.getDate() - b.getDate());

  mensagens.forEach(m => {
    m.getAttachments().forEach(anexo => {
      const nome = anexo.getName().match(NOME_CSV);
      if (!nome) return;
      const linhas = lerCsv(anexo.getDataAsString('UTF-8'), nome[1]);
      if (linhas.length) gravarFatura(nome[1], linhas);
      console.log('Fatura ' + nome[1] + ': ' + linhas.length + ' lançamentos');
    });
    props.setProperty('ultimoEmail', String(m.getDate().getTime()));
  });
  atualizarPainel();
}

function lerCsv(texto, fatura) {
  const linhas = Utilities.parseCsv(texto.replace(/^\uFEFF/, ''));
  const cab = linhas.shift().map(c => c.trim().toLowerCase());
  const iData = cab.indexOf('date');
  const iTitulo = cab.indexOf('title');
  const iValor = cab.indexOf('amount');
  if (iData < 0 || iTitulo < 0 || iValor < 0) {
    throw new Error('O formato do CSV do Nubank mudou: ' + cab.join(', '));
  }

  return linhas.filter(l => l.length >= cab.length && l[iData]).map(l => {
    // Sem "=" ou "+" no início, para o texto nunca virar fórmula na planilha.
    const titulo = l[iTitulo].trim().replace(/^[=+\s]+/, '');
    const valor = lerValor(l[iValor]);
    const p = titulo.match(/^(.*?) - Parcela (\d+)\/(\d+)$/);
    const tipo = /^Pagamento recebido/i.test(titulo) ? 'Pagamento' : valor < 0 ? 'Estorno' : 'Compra';
    return [
      lerData(fatura), lerData(l[iData]), p ? p[1] : titulo, valor, tipo,
      p ? Number(p[2]) : '', p ? Number(p[3]) : ''
    ];
  });
}

/** "- 1.234,56" vira -1234.56. Também aceita "88.20". */
function lerValor(texto) {
  let t = texto.replace(/[^\d,.\-]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  if (t === '' || isNaN(n)) throw new Error('Valor não reconhecido: ' + texto);
  return n;
}

/** Meio-dia evita que a data mude por diferença de fuso. */
function lerData(iso) {
  const [a, m, d] = iso.trim().split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

function gravarFatura(fatura, novas) {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const aba = planilha.getSheetByName(ABA) || planilha.insertSheet(ABA);
  const chave = lerData(fatura).toDateString();
  const n = CABECALHO.length;

  const antigas = aba.getLastRow() > 1
    ? aba.getRange(2, 1, aba.getLastRow() - 1, n).getValues()
    : [];
  const todas = antigas
    .filter(l => new Date(l[0]).toDateString() !== chave)
    .concat(novas)
    .sort((a, b) => b[1] - a[1]);

  aba.clearContents();
  aba.getRange(1, 1, 1, n).setValues([CABECALHO]).setFontWeight('bold');
  aba.setFrozenRows(1);
  aba.getRange(2, 1, todas.length, n).setValues(todas);
  aba.getRange(2, 1, todas.length, 2).setNumberFormat('dd/mm/yyyy');
  aba.getRange(2, 4, todas.length, 1).setNumberFormat('#,##0.00');
}

/** Recria as abas de apoio do painel a partir da aba Gastos. */
function atualizarPainel() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
  if (!aba || aba.getLastRow() < 2) return;
  const linhas = aba.getRange(2, 1, aba.getLastRow() - 1, CABECALHO.length).getValues();

  // O saldo pendente do mês anterior já foi contado na fatura de origem.
  const gastos = linhas.filter(l => l[4] !== 'Pagamento' && !/^Valor pendente/i.test(l[2]))
    .map(l => [l[0], l[1], nomeLugar(l[2]), l[2], l[3]]);
  gravarAba('Painel', ['Fatura', 'Data', 'Lugar', 'Descrição', 'Gasto'], gastos, 2);

  // Só a fatura mais recente: ela já traz as parcelas das compras antigas.
  const ultima = Math.max(...linhas.map(l => new Date(l[0]).getTime()));
  const futuras = [];
  linhas.filter(l => new Date(l[0]).getTime() === ultima && l[5] && l[6] > l[5]).forEach(l => {
    const f = new Date(l[0]);
    for (let i = 1; i <= l[6] - l[5]; i++) {
      futuras.push([new Date(f.getFullYear(), f.getMonth() + i, 1, 12), nomeLugar(l[2]), l[5] + i + '/' + l[6], l[3]]);
    }
  });
  futuras.sort((a, b) => a[0] - b[0]);
  gravarAba('Parcelas futuras', ['Mês', 'Lugar', 'Parcela', 'Valor'], futuras, 1);
}

function gravarAba(nome, cabecalho, linhas, colunasData) {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const aba = planilha.getSheetByName(nome) || planilha.insertSheet(nome);
  const n = cabecalho.length;
  aba.clearContents();
  aba.getRange(1, 1, 1, n).setValues([cabecalho]).setFontWeight('bold');
  aba.setFrozenRows(1);
  if (!linhas.length) return;
  if (nome === 'Parcelas futuras') aba.getRange(2, 3, linhas.length, 1).setNumberFormat('@');
  aba.getRange(2, 1, linhas.length, n).setValues(linhas);
  aba.getRange(2, 1, linhas.length, colunasData).setNumberFormat('dd/mm/yyyy');
  aba.getRange(2, n, linhas.length, 1).setNumberFormat('#,##0.00');
}


/** Junta nomes diferentes do mesmo lugar. */
const LUGARES = [
  [/^(multa|juros|iof) .*atras/i, 'Juros e multas'], [/^ifood/i, 'iFood'], [/shopee/i, 'Shopee'], [/^shein/i, 'Shein'],
  [/uber/i, 'Uber'], [/^99 ?food/i, '99 Food'], [/^99\b/, '99'], [/clickbus/i, 'ClickBus'],
  [/^amazon/i, 'Amazon'], [/mercado ?livre/i, 'Mercado Livre'], [/^google/i, 'Google One']
];
/** Página de gastos. Abre com o link da implantação, só na conta do dono. */
function doGet() {
  const pagina = HtmlService.createTemplateFromFile('Index');
  pagina.dados = JSON.stringify(dadosPagina()).replace(/</g, '\\u003c');
  return pagina.evaluate()
    .setTitle('Meus gastos')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Botão "Buscar faturas novas": importa o que chegou no Gmail e devolve os dados. */
function buscarAgora() {
  importarFaturas();
  return dadosPagina();
}

/** Guarda o teto mensal, para valer em qualquer aparelho. */
function salvarTeto(valor) {
  const v = Number(valor);
  if (!(v > 0 && v < 1000000)) throw new Error('Teto inválido');
  PropertiesService.getScriptProperties().setProperty('teto', String(v));
  return v;
}

/** Guarda as assinaturas que você adicionou ou tirou na página. */
function salvarAssinaturas(a) {
  const limpo = {
    extras: a.extras.slice(0, 40).map(x => ({ nome: String(x.nome).slice(0, 40), valor: Number(x.valor) || 0 })),
    fora: a.fora.slice(0, 40).map(x => String(x).slice(0, 40))
  };
  PropertiesService.getScriptProperties().setProperty('assinaturas', JSON.stringify(limpo));
  return true;
}

/** Cobranças que se repetem todo mês. Para reconhecer outra, acrescente uma linha. */
const RECORRENTES = [
  [/anthropic/i, 'Claude'], [/openai|chatgpt/i, 'ChatGPT'], [/^amazonprimebr/i, 'Amazon Prime'],
  [/^amazon ad free/i, 'Amazon Prime sem anúncios'], [/^amazon music/i, 'Amazon Music'],
  [/google.*one|google g1/i, 'Google One'], [/youtube/i, 'YouTube'], [/netflix/i, 'Netflix'],
  [/spotify/i, 'Spotify'], [/disney/i, 'Disney+'], [/hbo|\bmax\b/i, 'Max'], [/globoplay/i, 'Globoplay'],
  [/apple\.com/i, 'Apple'], [/ifood club/i, 'Clube iFood'], [/^recarga de celular/i, 'Recarga do celular']
];

/** Só entra o que apareceu em pelo menos duas faturas. Valor: o do meio entre as três últimas. */
function acharRecorrentes(linhas) {
  const faturas = [...new Set(linhas.map(l => l[0]))].sort(), achadas = {};
  linhas.forEach(l => {
    if (l[4] !== 'Compra' || l[5]) return;
    const r = RECORRENTES.find(x => x[0].test(l[2]));
    if (!r) return;
    const m = achadas[r[1]] = achadas[r[1]] || {};
    m[l[0]] = Math.round(((m[l[0]] || 0) + l[3]) * 100) / 100;
  });
  return Object.keys(achadas).map(nome => {
    const m = achadas[nome], quando = Object.keys(m).sort();
    const v = quando.slice(-3).map(k => m[k]).sort((a, b) => a - b);
    const ultima = quando[quando.length - 1], atras = faturas.length - 1 - faturas.indexOf(ultima);
    return { nome: nome, valor: v[Math.floor((v.length - 1) / 2)], ultima: ultima, atras: atras, vezes: quando.length, porFatura: m };
  }).filter(r => r.vezes > 1 && r.atras < 4).sort((a, b) => b.valor - a.valor);
}

function dadosPagina() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const fuso = Session.getScriptTimeZone();
  const dia = d => Utilities.formatDate(new Date(d), fuso, 'yyyy-MM-dd');
  const ler = (nome, n) => {
    const aba = planilha.getSheetByName(nome);
    return aba && aba.getLastRow() > 1 ? aba.getRange(2, 1, aba.getLastRow() - 1, n).getValues() : [];
  };
  const props = PropertiesService.getScriptProperties();
  return {
    recorrentes: acharRecorrentes(ler(ABA, CABECALHO.length).map(l => [dia(l[0])].concat(l.slice(1)))),
    ajustes: JSON.parse(props.getProperty('assinaturas') || '{"extras":[],"fora":[]}'),
    teto: Number(props.getProperty('teto') || 3000),
    gastos: ler(ABA, CABECALHO.length)
      .filter(l => l[4] !== 'Pagamento' && !/^Valor pendente/i.test(l[2]) && l[3] !== 0)
      .map(l => [dia(l[0]), dia(l[1]), nomeLugar(l[2]), categoria(l[2]), l[3], l[5] ? l[5] + ' de ' + l[6] : '']),
    parcelas: ler('Parcelas futuras', 4).map(l => [dia(l[0]), l[1], String(l[2]), l[3]])
  };
}

/** A primeira regra que bater vale. Para ajustar, mude ou acrescente palavras. */
const CATEGORIAS = [
  ['Juros e taxas', /^(multa|juros|iof) .*atras|^iof de compra/i],
  ['Assinaturas', /amazon ?prime|amazon music|netflix|spotify|disney|youtube|google|apple\.com|openai|anthropic/i],
  ['Comida', /ifood|99 ?food|burger|churrasc|pizza|restaur|lanchonete|coffee|cafe |bistro|\bbar\b/i],
  ['Transporte', /uber|^99\b|transporte|clickbus|^posto /i],
  ['Mercado', /supermerc|mercear|mercant|atacad|panific|padaria|alimentos|mercad[aã]o|convenienc/i],
  ['Casa e contas', /energia|\bgas\b|recarga|lavanderi/i],
  ['Saúde e cuidados', /farma|drogas|academia|barbea/i],
  ['Lazer', /cinema|ingresso|bilheteria/i],
  ['Compras', /amazon|mercado ?livre|shopee|shein|lojas|utilid|livraria/i],
  ['Pix no crédito', /^pix no cr/i]
];

function categoria(descricao) {
  const d = String(descricao).replace(/^(Pix|Boleto) no Crédito - (?=99 ?food|energia|panific|mercear)/i, '');
  const achada = CATEGORIAS.find(c => c[1].test(d));
  return achada ? achada[0] : 'Outros';
}

function nomeLugar(descricao) {
  let d = String(descricao).replace(/&amp;/g, '&').replace(/^(?:Estorno|IOF) de "(.+?)".*$/i, '$1');
  d = d.replace(/^(?:Pix|Boleto) no Crédito - /i, '').replace(/ - \d+\/\d+$/, '').replace(/ - NuPay$/i, '');
  const achado = LUGARES.find(l => l[0].test(d));
  if (achado) return achado[1];
  d = d.replace(/^(mp|infpay|hna|dl|vmt|ec|ifd|paygo|speedpa|jim\.com|nuuvem) ?\* ?/i, '')
    .replace(/^\d[\d.]{7,} /, '').replace(/\*\d+$/, '').replace(/ (LTDA\.?|S\.A\.)$/i, '').trim();
  if (d === d.toUpperCase()) {
    d = d.toLowerCase().replace(/(^|[\s'&.])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  }
  return d.replace(/ (Da|De|Do|Dos|Das|E)(?= )/g, m => m.toLowerCase());
}
