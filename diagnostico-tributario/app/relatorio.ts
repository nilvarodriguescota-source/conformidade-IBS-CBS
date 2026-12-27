/** Relatório em páginas A4, com a identidade da Sabores Estratégicos. O PDF sai pela impressão do navegador. */
import { calcular, creditoPorMil, REGIMES, TRIBUTOS, viradaLucroReal, type Entrada, type Parametros, type Resultado } from "../../src/diagnostico/calculo.js";
import { cenarios, montarParecer, NOME, pct, reais, textoVirada } from "../../src/diagnostico/parecer.js";
import { produto } from "../../site/config/produto.js";
import { esc, graficoCalendario, graficoCascata, graficoClientes, graficoComposicao, graficoGrupos, graficoParcelaPj, graficoRegimes, graficoVirada, definirLargura } from "./graficos.js";

declare const __IMAGENS__: { corujaNegativa: string; corujaPositiva: string; assinaturaNegativa: string; assinaturaPositiva: string };
export const imagens = __IMAGENS__;
export interface Identificacao { responsavel: string; data: string }

export const PREMISSAS: [string, string, string][] = [
  ["Início da CBS e do IBS", "PIS e COFINS valem em janeiro e fevereiro de 2027. De 1º de março em diante, CBS de 10,40% e IBS de 0,10%.", "Resolução do Senado 61/2026; LC 214/2025, art. 347; STF, ADIs 8.053 e 8.071 (acordo homologado em 21/12/2026, pendente de exame pelo Plenário)"],
  ["Preço mantido", "O preço final ao cliente não muda com a troca de tributos. A CBS e o IBS são extraídos do preço atual.", "Premissa; LC 214/2025, art. 12"],
  ["Crédito nas compras", "Presumido, Real e Simples Híbrido descontam crédito. Fornecedor do Simples transfere só o que pagou no DAS. Folha não gera crédito.", "LC 214/2025, art. 47"],
  ["Carga comparável", "Tributos próprios menos o crédito que os clientes PJ do regime regular aproveitam. É o critério da recomendação.", "LC 214/2025, art. 47; critério gerencial"],
  ["Reduções", "60%, 40%, 30% e alíquota zero, na proporção informada. O enquadramento depende do NCM ou NBS.", "LC 214/2025, Anexos I e VII, arts. 125, 127 e 273 a 276"],
  ["Simples Nacional", "Tabelas de 2027 e 2028, com CBS e IBS no DAS. Acima de R$ 3,6 milhões, ICMS, ISS e IBS saem da guia.", "LC 123/2006 com redação da LC 214/2025 e da LC 227/2026"],
  ["Simples Híbrido", "CBS e IBS fora do DAS, com crédito cheio ao cliente. A simulação trata a opção como válida em todo o período; na prática, a escolha é semestral.", "LC 214/2025, art. 41, § 3º; Resoluções CGSN 140/2018, 190/2026 e 194/2026"],
  ["Lucro Presumido", "Presunção de 8% e 12% (comércio e indústria) e 32% (serviços), com acréscimo de 10% sobre a receita acima de R$ 5 milhões. CBS e IBS fora da base, entendimento predominante sem norma expressa.", "Lei 9.249/1995; LC 224/2025; DL 1.598/1977, art. 12, § 4º"],
  ["Lucro Real", "Receita menos despesas e tributos, sem adições e exclusões do Lalur. Prejuízo acumulado compensa até 30% do lucro.", "Lei 9.430/1996; Lei 9.065/1995"],
  ["Folha", "INSS de 20%, RAT e terceiros no Presumido e no Real. No Simples, só o Anexo IV paga INSS por fora.", "Lei 8.212/1991; Lei 14.973/2024"],
  ["ICMS, ISS e IPI", "Alíquotas informadas, sem benefícios fiscais estaduais. IPI considerado só em janeiro e fevereiro.", "Legislação estadual e municipal; EC 132/2023"],
  ["Não incluído", "Imposto Seletivo, tributação de dividendos na pessoa física, retenções, sazonalidade e custo de obrigações acessórias.", "-"],
];

export function tabelaTributos(r: Resultado) {
  const cols = r.regimes.filter((x) => x.elegivel);
  const linhas = TRIBUTOS.filter(([id]) => cols.some((c) => Math.abs(c.tributos[id]) >= 0.5));
  const cel = (v: number) => (Math.abs(v) < 0.5 ? "–" : reais(v).replace(/R\$\s/, ""));
  const marca = (x: (typeof cols)[number]) => (x === r.melhor ? ' class="indicado"' : "");
  return `<table class="dados${linhas.length > 11 ? " compacta" : ""}"><thead><tr><th>Em R$ por ano</th>${cols.map((c) => `<th${marca(c)}>${NOME[c.regime]}</th>`).join("")}</tr></thead>
  <tbody>${linhas.map(([id, nome]) => `<tr><td>${nome}</td>${cols.map((c) => `<td${marca(c)}>${cel(c.tributos[id])}</td>`).join("")}</tr>`).join("")}</tbody>
  <tfoot><tr><td>Tributos próprios</td>${cols.map((c) => `<td${marca(c)}>${cel(c.total)}</td>`).join("")}</tr>
  <tr class="leve"><td>% da receita</td>${cols.map((c) => `<td${marca(c)}>${pct(c.total / r.receita, 2)}</td>`).join("")}</tr>
  <tr class="leve"><td>(-) Crédito aproveitado pelos clientes PJ</td>${cols.map((c) => `<td${marca(c)}>${cel(c.creditoClientes)}</td>`).join("")}</tr>
  <tr class="final"><td>Carga comparável</td>${cols.map((c) => `<td${marca(c)}>${cel(c.comparavel)}</td>`).join("")}</tr></tfoot></table>`;
}

export function tabelaMil(e: Entrada, p: Parametros, r: Resultado) {
  const c = creditoPorMil(e, p, r), v = (x: number) => x.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const cols = r.regimes.map((g, i) => ({ g, credito: c[i]! })).filter((x) => x.g.elegivel);
  const linha = (nome: string, f: (credito: number) => number, forte = false) => `<tr${forte ? ' class="final"' : ""}><td>${nome}</td>${cols.map((x) => `<td>${v(f(x.credito))}</td>`).join("")}</tr>`;
  return `<table class="dados"><thead><tr><th>Venda de R$ 1.000,00</th>${cols.map((x) => `<th>${NOME[x.g.regime]}</th>`).join("")}</tr></thead><tbody>${linha("Crédito que o cliente PJ recebe", (x) => x)}${linha("Custo líquido para o cliente PJ", (x) => 1000 - x, true)}${linha("Custo para a pessoa física", () => 1000)}</tbody></table>`;
}

export function tabelaCenarios(e: Entrada, p: Parametros, r: Resultado) {
  return `<table class="dados cenarios"><thead><tr><th>E se...</th><th>Regime indicado</th><th>Carga comparável</th><th>Vantagem sobre o 2º</th></tr></thead><tbody>${cenarios(e, p).map((c, i) => {
    const m = c.resultado.melhor!, muda = m.regime !== r.melhor!.regime;
    return `<tr${i === 0 ? ' class="base"' : ""}><td>${esc(c.nome)}</td><td>${NOME[m.regime]}${muda ? ' <em class="muda">muda</em>' : ""}</td><td>${reais(m.comparavel)}</td><td>${c.resultado.segundo ? reais(c.resultado.vantagem) : "–"}</td></tr>`;
  }).join("")}</tbody></table>`;
}

export function cartoes(r: Resultado, e: Entrada) {
  const m = r.melhor!, lucro = r.receita - r.despesas - m.total;
  const itens: [string, string, string, string?][] = [
    ["Receita em 12 meses", reais(r.receita), `${reais(r.receita / 12)} por mês`],
    [`Tributos no ${NOME[m.regime]}`, pct(m.total / r.receita), `${reais(m.total)} por ano`],
    ["Salários e pró-labore", pct((e.gastos.salarios + e.gastos.proLabore) / r.receita), "da receita, sem encargos"],
    [lucro < 0 ? "Prejuízo projetado" : "Lucro projetado", pct(lucro / r.receita), `${reais(lucro)} por ano`, lucro < 0 ? "ruim" : ""],
  ];
  return `<div class="cartoes">${itens.map(([a, b, c, d]) => `<div class="cartao ${d ?? ""}"><span>${a}</span><strong>${b}</strong><small>${c}</small></div>`).join("")}</div>`;
}

export const listaPontos = (pontos: ReturnType<typeof montarParecer>["pontos"]) => {
  const nome = { alerta: "Alerta", atencao: "Atenção", informacao: "Informação" };
  return `<ul class="pontos">${pontos.map((x) => `<li class="${x.nivel}"><span>${nome[x.nivel]}</span><div><h4>${esc(x.titulo)}</h4><p>${esc(x.texto)}</p></div></li>`).join("")}</ul>`;
};

export function montarRelatorio(e: Entrada, p: Parametros, id: Identificacao): string {
  definirLargura(680);
  const r = calcular(e, p), par = montarParecer(e, p, r), m = r.melhor!, nome = esc(e.empresa || "Cliente");
  const outro = m === r.atual || !r.atual.elegivel ? r.segundo : r.atual, virada = viradaLucroReal(e, p, r);
  const compararReal = r.elegivelPresumido && [m.regime, r.segundo?.regime].includes("LUCRO REAL");
  const paginas: string[] = [];
  const pagina = (secao: string, titulo: string, miolo: string, extra = "") => paginas.push(`<section class="pagina ${extra}"><header><img src="${imagens.corujaPositiva}" alt=""><span>${secao}</span><b>${nome}</b></header><h2>${titulo}</h2>${miolo}`);
  const numero = par.economiaAnual > 0 ? { v: reais(par.economiaAnual), t: `de economia por ano em relação ao ${NOME[r.atual.regime]}` } : { v: pct(m.comparavel / r.receita), t: "da receita em carga comparável" };

  pagina("Resumo executivo", esc(par.manchete), `
    <p class="abertura">${esc(par.resumo)}</p>
    <div class="destaque"><div><span>Regime indicado</span><strong>${NOME[m.regime]}</strong></div><div><span>${numero.t}</span><strong class="valor">${numero.v}</strong></div></div>
    ${cartoes(r, e)}
    <h3>Quanto custa cada regime</h3><p class="nota">R$ por ano, com os dados informados</p>${graficoRegimes(r)}
    ${par.pontos.some((x) => x.nivel !== "informacao") ? `<h3>Antes de decidir</h3>${listaPontos(par.pontos.filter((x) => x.nivel !== "informacao").slice(0, 2))}` : ""}`);

  pagina("Comparativo", "Tributo a tributo", `${tabelaTributos(r)}
    ${outro ? `<h3>Onde está a diferença</h3><p class="nota">${NOME[outro.regime]} e ${NOME[m.regime]}, por grupo de tributo</p>${graficoGrupos(outro, m)}` : ""}`);

  pagina("Raio X", "Para onde vai o faturamento", `
    <h3>Da receita ao resultado</h3><p class="nota">Projeção de 12 meses no ${NOME[m.regime]}, em R$</p>${graficoCascata(e, r, m)}
    <h3>Do que são feitos os tributos</h3><p class="nota">Composição no ${NOME[m.regime]}</p>${graficoComposicao(m, r.receita)}`);

  pagina("Clientes e créditos", "O efeito de quem compra de você", `
    <p class="abertura">A partir de março de 2027, o cliente PJ do regime regular desconta a CBS e o IBS destacados na compra. Para ele, conta o preço menos o crédito.</p>
    <h3>Para quem a empresa vende</h3>${graficoClientes(e, r.receita)}
    <h3>Carga conforme a parcela de vendas a PJ com crédito</h3><p class="nota">Carga comparável, em R$ por ano</p>${graficoParcelaPj(e, r)}
    <h3>O que o cliente paga de fato</h3>${tabelaMil(e, p, r)}<p class="nota fim">${esc(textoVirada(e, r))}</p>`);

  pagina("Segurança da decisão", "O que pode mudar a recomendação", `
    ${compararReal ? `<h3>Lucro Real ou Presumido: depende da margem</h3><p class="nota">Tributos próprios em R$ por ano</p>${graficoVirada(e, p, r)}
    <p class="abertura">${virada.lucro != null ? `O Lucro Real custa menos enquanto o lucro ficar abaixo de ${reais(virada.lucro)} por ano. A projeção atual é de ${reais(r.lucroReal)}.` : "Com os demais tributos informados, o Lucro Presumido custa menos em qualquer nível de lucro."}</p>` : ""}
    <h3>Teste de cenários</h3><p class="nota">O diagnóstico recalculado com uma mudança por vez</p>${tabelaCenarios(e, p, r)}`);

  pagina("Pontos de atenção", "O que conferir antes de decidir", listaPontos(par.pontos));
  pagina("Plano de ação", "Próximos passos", `<h3>Calendário da transição</h3>${graficoCalendario(e.periodo === "Ano 2027" ? p.mesesPisCofins : 0)}
    <ol class="passos">${par.passos.map((x) => `<li><div><h4>${esc(x.titulo)}</h4><p>${esc(x.texto)}</p></div><span>${esc(x.prazo)}</span></li>`).join("")}</ol>`);

  const g = e.gastos, c = e.receitas, f = e.fornecedores, v = e.vendas;
  const quadro = (titulo: string, l: [string, string][]) => `<div><h4>${titulo}</h4><table class="mini"><tbody>${l.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody></table></div>`;
  const din = (l: [string, number][]): [string, string][] => l.filter(([, x]) => x !== 0).map(([a, x]) => [a, reais(x)]);
  const por = (l: [string, number][]): [string, string][] => l.filter(([, x]) => x !== 0).map(([a, x]) => [a, pct(x, Number.isInteger(Math.round(x * 1e6) / 1e4) ? 0 : 2)]);
  pagina("Base do diagnóstico", "Dados informados", `<div class="quadros">
    ${quadro("Empresa", [["Atividade", esc(e.atividade || "–")], ["Regime atual", NOME[e.regimeAtual]], ["Período analisado", e.periodo], ["Folha desonerada", e.desonerada ? "Sim" : "Não"], ...din([["Prejuízo fiscal acumulado", e.prejuizoAcumulado]])])}
    ${quadro("Receitas em 12 meses", din([["Comércio", c.comercio], ["Comércio com ST", c.comercioSt], ["Indústria", c.industria], ["Serviços Anexo III", c.servicosIII], ["Serviços Anexo IV", c.servicosIV], ["Serviços Anexo V", c.servicosV], ["Total", r.receita]]))}
    ${quadro("Gastos em 12 meses", din([["Salários", g.salarios], ["Pró-labore", g.proLabore], ["Compras no Estado", g.comprasInternas], ["Compras interestaduais", g.comprasInterestaduais], ["Compras de importados", g.comprasImportadas], ["Insumos de serviços", g.insumosServicos], ["Energia, aluguel e fretes", g.energiaAluguelFrete], ["Depreciação", g.depreciacao], ["Demais despesas", g.demais], ["Total", r.despesas]]))}
    ${quadro("Alíquotas consideradas", por([["CBS", p.cbs], ["IBS", p.ibs], ["ICMS interno", p.icmsInterno], ["ICMS interestadual", p.icmsInterestadual], ["ISS", p.iss], ["INSS patronal", p.inssPatronal], ["INSS terceiros", p.inssTerceiros], ["RAT", p.rat], ["FGTS", p.fgts]]))}
    ${quadro("Clientes e vendas", por([["Pessoa física", e.clientes.pf], ["PJ que toma crédito", e.clientes.pjCredito], ["PJ do Simples", e.clientes.pjSimples], ["Peso do crédito", e.clientes.pesoCredito], ["Vendas com redução de 60%", v.reducao60], ["Bares e restaurantes (40%)", v.bares], ["Vendas com redução de 30%", v.reducao30], ["Vendas com alíquota zero", v.zero], ["PIS/COFINS zero ou monofásico", v.pisCofinsZero]]))}
    ${quadro("Fornecedores e créditos", por([["Presumido ou Real", f.regular], ["Simples Nacional", f.simples], ["Sem crédito", f.semCredito], ["Compras com redução de 60%", f.mercadorias60], ["Compras com alíquota zero", f.mercadoriasZero], ["Demais despesas com crédito CBS/IBS", f.demaisCreditoCbs], ["Demais despesas com crédito PIS/COFINS", f.demaisCreditoPis]]))}</div>`);

  const ct = produto.contato, em = produto.empresa;
  pagina("Base do diagnóstico", "Premissas e base legal", `<table class="premissas"><tbody>${PREMISSAS.map(([a, b, d]) => `<tr><th>${a}</th><td>${b}${d === "-" ? "" : `<small>${d}</small>`}</td></tr>`).join("")}</tbody></table>
    <p class="ressalva">Simulação de apoio à decisão, feita com os dados fornecidos pela empresa. Não substitui o parecer do contador responsável. Legislação consultada em 26/12/2026.</p>`);

  const total = paginas.length + 1;
  const capa = `<section class="pagina capa"><img class="marca-dagua" src="${imagens.corujaNegativa}" alt=""><div class="capa-topo"><img src="${imagens.corujaNegativa}" alt=""><img src="${imagens.assinaturaNegativa}" alt="Sabores Estratégicos"></div>
    <div class="capa-meio"><span>Planejamento tributário</span><h1>Diagnóstico<br>Tributário 2027</h1><i></i><h2>${nome}</h2><p>${esc(e.atividade)}</p></div>
    <div class="capa-pe"><div><span>Data</span>${esc(id.data)}</div>${id.responsavel ? `<div><span>Responsável</span>${esc(id.responsavel)}</div>` : ""}<div><span>Contato</span>${esc(ct.emailSuporte ?? "")}<br>@${esc(ct.instagram ?? "")}</div></div></section>`;
  return capa + paginas.map((x, i) => `${x}<footer><span>Sabores Estratégicos · ${i === paginas.length - 1 ? `${esc(em.razaoSocial)} · CNPJ ${esc(em.cnpj)}` : "Diagnóstico Tributário 2027"}</span><span>${i + 2} de ${total}</span></footer></section>`).join("");
}
export { REGIMES };
