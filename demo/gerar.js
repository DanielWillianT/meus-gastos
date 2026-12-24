/**
 * Gera uma demonstração da página com faturas inventadas.
 * Uso: node demo/gerar.js   (cria demo/index.html e exemplo/*.csv)
 * Roda o mesmo código do Apps Script, então serve também de teste da leitura do CSV.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');

const ctx = { console, Utilities: { parseCsv: t => t.trim().split(/\r?\n/).map(l =>
  [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].slice(0, 3).map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'))) } };
vm.createContext(ctx);
vm.runInContext(ler('apps-script/Codigo.gs'), ctx);

let semente = 42;
const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const entre = (a, b) => a + acaso() * (b - a);
const iso = d => d.toLocaleDateString('sv-SE');
const brl = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// [nome na fatura, vezes por mês, valor mínimo, valor máximo]
const HABITOS = [
  ['Uber *Trip', 7, 9, 32], ['99 - NuPay', 4, 8, 25], ['Supermercado Aurora', 4, 35, 160], ['Padaria Trigo Bom', 5, 8, 28],
  ['Ifood *Pedido', 4, 28, 75], ['Restaurante Varanda', 2, 32, 90], ['Drogaria Farma Vida', 1, 20, 90], ['Cinema Central', 1, 24, 60],
  ['Shopee *Loja', 1, 25, 110], ['Posto Avenida', 1, 60, 120], ['Livraria Página Um', .5, 30, 90], ['Energia Demo', 1, 110, 190]
];
const FIXOS = [['Netflix.com', 44.9, 5], ['Spotify', 23.9, 12], ['Amazonprimebr', 19.9, 20]];
// [nome, meses atrás em que começou, parcelas, valor da parcela]
const PARCELADOS = [['Amazon *Notebook', 5, 12, 249.9], ['Mercadolivre*Cadeira', 2, 6, 98.5], ['Lojas Horizonte', 1, 3, 75], ['Shopee *Fone', 0, 4, 42.25]];

const hoje = new Date(), atual = new Date(hoje.getFullYear(), hoje.getMonth() + (hoje.getDate() > 1 ? 1 : 0), 9, 12);
const linhas = [];
let anterior = 0;
for (let atras = 12; atras >= 0; atras--) {
  const vence = new Date(atual.getFullYear(), atual.getMonth() - atras, 9, 12);
  const dia = n => new Date(vence.getFullYear(), vence.getMonth() - 1, n, 12);
  const csv = [], por = (d, nome, v) => { if (d <= hoje) csv.push([iso(d), nome, v]); };
  if (anterior) por(dia(9), 'Pagamento recebido', -anterior);
  HABITOS.forEach(([nome, vezes, a, b]) => {
    const n = Math.floor(vezes * entre(.7, 1.3) + acaso());
    for (let i = 0; i < n; i++) por(dia(Math.ceil(entre(1, 28))), nome, +(entre(a, b) * 1.7).toFixed(2));
  });
  FIXOS.forEach(([nome, v, d]) => por(dia(d), nome, v));
  PARCELADOS.forEach(([nome, inicio, total, v]) => { const p = inicio - atras + 1; if (p >= 1 && p <= total) por(dia(2), `${nome} - Parcela ${p}/${total}`, v); });
  csv.sort((x, y) => x[0] < y[0] ? 1 : -1);
  anterior = csv.filter(l => l[2] > 0).reduce((t, l) => t + l[2], 0);
  const texto = 'date,title,amount\n' + csv.map(l => `${l[0]},${l[1]},"${l[2] < 0 ? '- ' : ''}${brl(Math.abs(l[2]))}"`).join('\n') + '\n';
  if (atras < 2) { fs.mkdirSync(path.join(raiz, 'exemplo'), { recursive: true }); fs.writeFileSync(path.join(raiz, `exemplo/Nubank_${iso(vence)}.csv`), texto); }
  linhas.push(...ctx.lerCsv(texto, iso(vence)));
}

const gastos = linhas.filter(l => l[4] !== 'Pagamento').map(l => [iso(l[0]), iso(l[1]), ctx.nomeLugar(l[2]), ctx.categoria(l[2]), l[3], l[5] ? l[5] + ' de ' + l[6] : '']);
const parcelas = [];
linhas.filter(l => +l[0] === +linhas[linhas.length - 1][0] && l[5]).forEach(l => {
  for (let i = 1; i <= l[6] - l[5]; i++) parcelas.push([iso(new Date(atual.getFullYear(), atual.getMonth() + i, 1, 12)), ctx.nomeLugar(l[2]), `${l[5] + i}/${l[6]}`, l[3]]);
});
const dados = { teto: 3000, ajustes: { extras: [], fora: [] }, recorrentes: ctx.acharRecorrentes(linhas.map(l => [iso(l[0]), ...l.slice(1)])), gastos, parcelas };
const falso = '<script>window.google={script:{run:new Proxy({},{get:(_,k)=>f=>{if(k==="withSuccessHandler"||k==="withFailureHandler")return google.script.run}})}};</script>';
fs.writeFileSync(path.join(__dirname, 'index.html'), ler('apps-script/Index.html').replace('<?!= dados ?>', () => JSON.stringify(dados).replace(/</g, '\\u003c')).replace('<body>', '<body>' + falso));
console.log(`${linhas.length} lançamentos inventados em 13 faturas. Abra demo/index.html.`);
