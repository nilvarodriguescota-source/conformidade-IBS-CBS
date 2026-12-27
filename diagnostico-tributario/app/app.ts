/** Tela do diagnóstico: etapas de preenchimento, resultado ao vivo, relatório e versões salvas em Meus relatórios. */
import { calcular, entradaVazia, parametrosPadrao, PERIODOS, REGIMES, type Entrada, type Parametros, type Resultado } from "../src/calculo.js";
import { gravarCampo, lerCampo } from "../src/importar.js";
import { montarParecer, NOME, pct, reais, textoVirada } from "../src/parecer.js";
import { esc, graficoCascata, graficoComposicao, graficoGrupos, graficoParcelaPj, graficoRegimes, graficoVirada, definirLargura } from "./graficos.js";
import { cartoes, listaPontos, montarRelatorio, tabelaCenarios, tabelaMil, tabelaTributos } from "./relatorio.js";

interface Analise { entrada: Entrada; parametros: Parametros }
/** Relatório já gerado: guarda os dados usados, que bastam para montar o mesmo relatório de novo. */
interface Relatorio extends Analise { id: string; versao: number; data: string; responsavel: string }
type Tipo = "dinheiro" | "pct" | "numero" | "texto" | "opcao" | "simnao";
interface Campo { c: string; r: string; t: Tipo; d?: string; op?: readonly string[] }
interface Bloco { titulo: string; nota?: string; campos: Campo[]; soma?: "dinheiro" | "cem" | "ate100"; atalhos?: { nome: string; v: Record<string, number> }[]; fechado?: boolean }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const CHAVE = "sabores-diagnostico", CHAVE_ANTIGA = "sabores-diagnostico-2027";
const m = (c: string, r: string, d?: string): Campo => ({ c: `e.${c}`, r, t: "dinheiro", d });
const q = (c: string, r: string, d?: string): Campo => ({ c: `e.${c}`, r, t: "pct", d });
const a = (c: string, r: string, d?: string): Campo => ({ c: `p.${c}`, r, t: "pct", d });
const perfil = (nome: string, pf: number, pj: number, s: number) => ({ nome, v: { "e.clientes.pf": pf, "e.clientes.pjCredito": pj, "e.clientes.pjSimples": s } });
const reducao = (nome: string, k?: string) => ({ nome, v: Object.fromEntries(["reducao60", "bares", "reducao30", "zero"].map((x) => [`e.vendas.${x}`, x === k ? 1 : 0])) });

const ETAPAS: { nome: string; blocos: Bloco[] }[] = [
  { nome: "Empresa e receitas", blocos: [
    { titulo: "Empresa", campos: [
      { c: "e.empresa", r: "Nome da empresa", t: "texto" }, { c: "e.atividade", r: "Área de atuação", t: "texto" },
      { c: "e.regimeAtual", r: "Regime atual", t: "opcao", op: REGIMES }, { c: "e.periodo", r: "Período analisado", t: "opcao", op: PERIODOS },
      { c: "responsavel", r: "Responsável pelo diagnóstico", t: "texto", d: "Opcional. Aparece na capa do relatório." } ] },
    { titulo: "Receitas dos últimos 12 meses", soma: "dinheiro", campos: [
      m("receitas.comercio", "Comércio"), m("receitas.comercioSt", "Comércio com ST", "ICMS já recolhido por substituição tributária"), m("receitas.industria", "Indústria"),
      m("receitas.servicosIII", "Serviços do Anexo III"), m("receitas.servicosIV", "Serviços do Anexo IV"), m("receitas.servicosV", "Serviços do Anexo V", "Sujeitos ao Fator R") ] } ] },
  { nome: "Gastos", blocos: [
    { titulo: "Gastos dos últimos 12 meses", soma: "dinheiro", campos: [
      m("gastos.salarios", "Salários", "Sem encargos"), m("gastos.proLabore", "Pró-labore dos sócios"), m("gastos.comprasInternas", "Compras no mesmo Estado"), m("gastos.comprasInterestaduais", "Compras interestaduais"),
      m("gastos.comprasImportadas", "Compras de importados", "ICMS de 4%"), m("gastos.insumosServicos", "Insumos para serviços"), m("gastos.energiaAluguelFrete", "Energia, aluguel e fretes", "Pagos a pessoa jurídica"), m("gastos.depreciacao", "Depreciação"), m("gastos.demais", "Demais despesas") ] },
    { titulo: "Situações especiais", fechado: true, campos: [
      { c: "e.desonerada", r: "Folha desonerada (CPRB)?", t: "simnao" }, q("aliquotaCprb", "Alíquota cheia da CPRB do setor"), m("prejuizoAcumulado", "Prejuízo fiscal acumulado", "Usado no Lucro Real"),
      { c: "e.markup", r: "Markup multiplicador", t: "numero", d: "Só como referência de custos. Não altera o resultado." } ] } ] },
  { nome: "Clientes e créditos", blocos: [
    { titulo: "Para quem a empresa vende", soma: "cem", atalhos: [perfil("Consumidor final", 0.9, 0.05, 0.05), perfil("Misto", 0.6, 0.3, 0.1), perfil("Outras empresas", 0.1, 0.7, 0.2)], campos: [
      q("clientes.pf", "Pessoa física"), q("clientes.pjCredito", "PJ que toma crédito", "Presumido ou Real"), q("clientes.pjSimples", "PJ do Simples", "Não toma crédito") ] },
    { titulo: "CBS/IBS das vendas", nota: "O que não for informado fica na alíquota cheia.", soma: "ate100", atalhos: [reducao("Tudo na alíquota cheia"), reducao("Alimentos do Anexo VII", "reducao60"), reducao("Bar, restaurante ou padaria", "bares"), reducao("Cesta básica", "zero")], campos: [
      q("vendas.reducao60", "Com redução de 60%", "Alimentos do Anexo VII e outros"), q("vendas.bares", "Com redução de 40%", "Preparo no local: bar, restaurante, padaria"), q("vendas.reducao30", "Com redução de 30%", "Profissão regulamentada"), q("vendas.zero", "Alíquota zero", "Cesta básica nacional") ] },
    { titulo: "De quem a empresa compra", soma: "cem", campos: [
      q("fornecedores.regular", "Fornecedor Presumido ou Real"), q("fornecedores.simples", "Fornecedor do Simples"), q("fornecedores.semCredito", "Sem crédito", "Pessoa física, MEI, informal") ] },
    { titulo: "Ajustes de crédito", nota: "Estes percentuais podem mudar o resultado. Confira com as notas fiscais.", campos: [
      q("fornecedores.demaisCreditoCbs", "Demais despesas com crédito de CBS/IBS"), q("fornecedores.demaisCreditoPis", "Demais despesas com crédito de PIS/COFINS"), q("fornecedores.mercadorias60", "Compras com redução de 60%"), q("fornecedores.mercadoriasZero", "Compras com alíquota zero"),
      q("vendas.pisCofinsZero", "Vendas com PIS/COFINS zero ou monofásico"), q("clientes.pesoCredito", "Peso do crédito na negociação com PJ", "100% = o cliente valoriza todo o crédito") ] } ] },
  { nome: "Alíquotas", blocos: [
    { titulo: "Conferir para cada empresa", nota: "O restante já segue a legislação de 2027.", campos: [a("icmsInterno", "ICMS interno"), a("icmsInterestadual", "ICMS interestadual"), a("iss", "ISS"), a("rat", "RAT, com FAP")] },
    { titulo: "CBS, IBS e transição", fechado: true, campos: [a("cbs", "CBS"), a("ibs", "IBS"), { c: "p.mesesPisCofins", r: "Meses de 2027 com PIS/COFINS", t: "numero" }, a("creditoSimples", "Crédito médio de fornecedor do Simples"), a("redAlimentos", "Redução: alimentos e outros"), a("redBares", "Redução: bares, restaurantes e padarias"), a("redProfissoes", "Redução: profissões regulamentadas"), a("redCesta", "Redução: cesta básica")] },
    { titulo: "Folha, ICMS de importados e IPI", fechado: true, campos: [a("inssPatronal", "INSS patronal"), a("inssTerceiros", "INSS terceiros"), a("fgts", "FGTS"), a("icmsImportados", "ICMS de importados"), a("ipiVenda", "IPI na venda (jan-fev)"), a("ipiEntrada", "IPI na entrada (jan-fev)"), a("cprbDevida", "CPRB devida em 2027 (% da cheia)"), a("inssDesonerado", "INSS com desoneração (% do cheio)")] },
    { titulo: "Lucro Presumido", fechado: true, campos: [a("pisPresumido", "PIS"), a("cofinsPresumido", "COFINS"), a("irpjPresumido", "IRPJ"), a("adicionalPresumido", "Adicional de IRPJ"), a("csllPresumido", "CSLL"),
      ...["comércio", "comércio ST", "indústria", "serviços III", "serviços IV", "serviços V"].flatMap((n, i) => [a(`presuncaoIrpj.${i}`, `Presunção IRPJ: ${n}`), a(`presuncaoCsll.${i}`, `Presunção CSLL: ${n}`)]),
      { c: "p.aplicarLc224", r: "Aplicar acréscimo da LC 224?", t: "simnao" }, { c: "p.receitaSemAcrescimo", r: "Receita anual sem acréscimo", t: "dinheiro" }, a("acrescimoPresuncao", "Acréscimo sobre a presunção"), { c: "p.excluirCbsDaBase", r: "Tirar CBS/IBS da base do IRPJ/CSLL?", t: "simnao" }] },
    { titulo: "Lucro Real", fechado: true, campos: [a("pisReal", "PIS"), a("cofinsReal", "COFINS"), a("irpjReal", "IRPJ"), a("adicionalReal", "Adicional de IRPJ"), a("csllReal", "CSLL"), { c: "p.parcelaAdicional", r: "Parcela sem adicional de IRPJ (ano)", t: "dinheiro" }, a("compensacaoMaxima", "Compensação máxima de prejuízo")] },
    { titulo: "Limites e Simples", fechado: true, campos: [{ c: "p.limiteSimples", r: "Limite do Simples Nacional", t: "dinheiro" }, { c: "p.sublimite", r: "Sublimite de ICMS/ISS/IBS", t: "dinheiro" }, { c: "p.limitePresumido", r: "Limite do Lucro Presumido", t: "dinheiro" }, a("fatorRMinimo", "Fator R mínimo"), { c: "p.cobrarDifal", r: "Cobrar DIFAL no Simples?", t: "simnao" }] } ] },
];

// ---------- Dados ----------
const novo = (): Analise => ({ entrada: entradaVazia(), parametros: parametrosPadrao() });
const novoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
/** `versoes` guarda o último número usado por empresa: excluir um relatório não libera o número dele. */
let cliente = novo(), relatorios: Relatorio[] = [], versoes: Record<string, number> = {}, responsavel = "", etapa = 0, memoria = true;
/** Completa dados salvos por versões anteriores e descarta tipos inesperados. */
function normalizar(x: any): Analise | null {
  if (!x || typeof x !== "object" || !x.entrada || !x.parametros) return null;
  const juntar = (base: any, v: any): any => Array.isArray(base) ? base.map((b, i) => juntar(b, v?.[i])) : base && typeof base === "object" ? Object.fromEntries(Object.entries(base).map(([k, b]) => [k, juntar(b, v?.[k])])) : typeof v === typeof base && (typeof v !== "number" || Number.isFinite(v)) ? v : base;
  const b = novo(), entrada = juntar(b.entrada, x.entrada) as Entrada;
  if (!REGIMES.includes(entrada.regimeAtual)) entrada.regimeAtual = "LUCRO PRESUMIDO";
  if (!PERIODOS.includes(entrada.periodo)) entrada.periodo = "Ano 2027";
  return { entrada, parametros: juntar(b.parametros, x.parametros) };
}
const empresaDe = (a: Analise) => a.entrada.empresa.trim().replace(/\s+/g, " ");
const chaveEmpresa = (a: Analise) => empresaDe(a).toLocaleLowerCase("pt-BR");
const texto = (a: Analise) => JSON.stringify([a.entrada, a.parametros]);
const copiar = (a: Analise): Analise => structuredClone({ entrada: a.entrada, parametros: a.parametros });
function guardar(a: Analise, resp: string, data: string): Relatorio {
  const k = chaveEmpresa(a), versao = versoes[k] = (versoes[k] ?? 0) + 1, r = { ...copiar(a), id: novoId(), versao, data, responsavel: resp };
  relatorios.unshift(r); return r;
}
function carregar() {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    if (d) {
      cliente = normalizar(d.atual) ?? cliente; responsavel = String(d.responsavel ?? "");
      for (const x of d.relatorios ?? []) {
        const a = normalizar(x); if (!a || !(x.versao > 0)) continue;
        relatorios.push({ ...a, id: String(x.id), versao: x.versao, data: String(x.data), responsavel: String(x.responsavel ?? "") });
        const k = chaveEmpresa(a); versoes[k] = Math.max(versoes[k] ?? 0, x.versao, Number(d.versoes?.[k]) || 0);
      }
      for (const [k, v] of Object.entries(d.versoes ?? {})) versoes[k] = Math.max(versoes[k] ?? 0, Number(v) || 0);
      return;
    }
    // Clientes salvos antes de existir Meus relatórios: entram como relatórios. O registro antigo não é apagado.
    const v = JSON.parse(localStorage.getItem(CHAVE_ANTIGA) ?? "null");
    if (!v) return;
    responsavel = String(v.responsavel ?? "");
    for (const x of [...(v.clientes ?? [])].reverse()) {
      const a = normalizar(x); if (!a) continue;
      if (x.id === v.aberto) cliente = copiar(a);
      if (empresaDe(a) && calcular(a.entrada, a.parametros).situacao === "OK") guardar(a, responsavel, x.atualizado || new Date().toISOString());
    }
    salvar();
  } catch { memoria = false; }
}
const temDados = () => cliente.entrada.empresa.trim() !== "" || Object.values(cliente.entrada.receitas).some((v) => v > 0);
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify({ atual: cliente, responsavel, relatorios, versoes })); }
  catch { if (memoria) { memoria = false; avisar("Este navegador não permite guardar os dados. Salve o relatório em PDF antes de fechar a página."); } }
}
function avisar(t: string) { const el = $("aviso"); el.textContent = t; el.hidden = false; clearTimeout((avisar as any).t); (avisar as any).t = setTimeout(() => (el.hidden = true), 6000); }

// ---------- Campos ----------
const raiz = () => ({ e: cliente.entrada, p: cliente.parametros, responsavel });
const ler = (c: string) => lerCampo(raiz(), c);
function gravar(c: string, v: unknown) { if (c === "responsavel") responsavel = String(v); else gravarCampo(raiz(), c, v); }
/** Aceita 1.234,56, 1234,56 e 1234.56. */
export function numero(t: string): number {
  let s = t.replace(/[^\d.,-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const v = parseFloat(s); return Number.isFinite(v) ? Math.max(0, v) : 0;
}
const formatar = (c: Campo, v: unknown): string => {
  if (typeof v !== "number") return String(v ?? "");
  if (c.t === "dinheiro") return v === 0 ? "" : v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (c.t === "pct") return (Math.round(v * 1e7) / 1e5).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
  return v.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
};
function htmlCampo(c: Campo) {
  const id = `c-${c.c.replace(/\./g, "-")}`, v = ler(c.c), dica = c.d ? `<small id="${id}-d">${c.d}</small>` : "", desc = c.d ? ` aria-describedby="${id}-d"` : "";
  let ctl: string;
  if (c.t === "opcao") ctl = `<select id="${id}" data-campo="${c.c}"${desc}>${c.op!.map((o) => `<option value="${o}"${o === v ? " selected" : ""}>${(NOME as Record<string, string>)[o] ?? o}</option>`).join("")}</select>`;
  else if (c.t === "simnao") ctl = `<select id="${id}" data-campo="${c.c}"${desc}><option value="1"${v ? " selected" : ""}>Sim</option><option value=""${v ? "" : " selected"}>Não</option></select>`;
  else ctl = `<div class="caixa ${c.t}"><input id="${id}" data-campo="${c.c}" type="text"${c.t === "texto" ? "" : ' inputmode="decimal" placeholder="0"'} value="${esc(formatar(c, v))}"${desc}></div>`;
  return `<div class="campo${c.t === "texto" ? " largo" : ""}"><label for="${id}">${c.r}</label>${ctl}${dica}</div>`;
}
const campos = new Map(ETAPAS.flatMap((x) => x.blocos.flatMap((b) => b.campos.map((c) => [c.c, c] as const))));

function textoSoma(b: Bloco): { t: string; ok: boolean } {
  const s = b.campos.reduce((x, c) => x + Number(ler(c.c) ?? 0), 0);
  if (b.soma === "dinheiro") return { t: `Total: ${reais(s)}`, ok: true };
  if (b.soma === "ate100") return s > 1.0005 ? { t: `Passou de 100% (${pct(s, 1)})`, ok: false } : { t: `Alíquota cheia: ${pct(Math.max(0, 1 - s), 0)}`, ok: true };
  const d = 1 - s; return Math.abs(d) < 0.0005 ? { t: "Soma 100%", ok: true } : { t: d > 0 ? `Faltam ${pct(d, 1)}` : `Sobram ${pct(-d, 1)}`, ok: false };
}
function desenharEtapas() {
  $("etapas").innerHTML = [...ETAPAS.map((x) => x.nome), "Diagnóstico"].map((n, i) => `<button type="button" data-etapa="${i}"${i === etapa ? ' aria-current="step"' : ""}><i>${i + 1}</i>${n}</button>`).join("");
}
function desenharFormulario() {
  const f = $("formulario"), et = ETAPAS[etapa];
  $("principal").classList.toggle("cheio", !et);
  if (!et) { f.innerHTML = diagnostico(); return; }
  f.innerHTML = et.blocos.map((b, i) => {
    const miolo = `${b.nota ? `<p class="nota">${b.nota}</p>` : ""}${b.atalhos ? `<div class="atalhos">${b.atalhos.map((t, j) => `<button type="button" data-atalho="${i}.${j}">${t.nome}</button>`).join("")}</div>` : ""}<div class="campos">${b.campos.map(htmlCampo).join("")}</div>`;
    if (b.fechado) return `<details class="bloco"><summary>${b.titulo}</summary>${miolo}</details>`;
    return `<section class="bloco"><div class="bloco-topo"><h2>${b.titulo}</h2>${b.soma ? `<output data-soma="${i}"></output>` : ""}</div>${miolo}</section>`;
  }).join("") + `<div class="navegar">${etapa ? `<button type="button" data-etapa="${etapa - 1}">Voltar</button>` : "<span></span>"}<button type="button" class="verde" data-etapa="${etapa + 1}">${etapa === ETAPAS.length - 1 ? "Ver diagnóstico" : "Continuar"}</button></div>`;
}
function atualizar() {
  ETAPAS[etapa]?.blocos.forEach((b, i) => { const o = document.querySelector<HTMLElement>(`[data-soma="${i}"]`); if (o) { const s = textoSoma(b); o.textContent = s.t; o.className = s.ok ? "" : "erro"; } });
  $("painel").innerHTML = painel(calcular(cliente.entrada, cliente.parametros));
}
function pendencia(r: Resultado) {
  return r.situacao === "OK" ? "" : r.receita <= 0 ? "Informe as receitas da empresa para ver o melhor regime." : "Revise os percentuais da etapa Clientes e créditos: cada bloco deve somar 100%.";
}
function painel(r: Resultado) {
  const falta = pendencia(r);
  if (falta) return `<div class="painel vazio"><span class="rotulo">Resultado ao vivo</span><p>${falta}</p></div>`;
  const par = montarParecer(cliente.entrada, cliente.parametros, r), max = Math.max(...r.regimes.filter((x) => x.elegivel).map((x) => x.comparavel), 1), alertas = par.pontos.filter((x) => x.nivel === "alerta");
  return `<div class="painel"><span class="rotulo">Melhor regime</span><h2>${NOME[r.melhor!.regime]}</h2>
    <p class="economia">${par.economiaAnual > 0 ? `<strong>${reais(par.economiaAnual)}</strong> por ano a menos que no ${NOME[r.atual.regime]}` : r.economia == null ? "O regime atual não é permitido para esta receita." : "A empresa já está no regime mais vantajoso."}</p>
    <ul class="mini-barras">${r.regimes.map((x) => `<li class="${x === r.melhor ? "melhor" : ""}"><div><span>${NOME[x.regime]}</span><b>${x.elegivel ? reais(x.comparavel) : "não permitido"}</b></div><i><u style="width:${x.elegivel ? Math.max(2, (100 * Math.max(0, x.comparavel)) / max) : 0}%"></u></i></li>`).join("")}</ul>
    <small class="criterio">Carga por ano, já descontado o crédito dos clientes PJ</small>
    ${alertas.length ? `<ul class="avisos">${alertas.map((x) => `<li>${esc(x.titulo)}</li>`).join("")}</ul>` : ""}
    <button type="button" class="ouro" data-etapa="4">Ver diagnóstico completo</button></div>`;
}
function diagnostico() {
  const e = cliente.entrada, p = cliente.parametros, r = calcular(e, p), falta = pendencia(r);
  if (falta) return `<section class="bloco"><h2>Faltam dados</h2><p>${falta}</p><div class="navegar"><span></span><button type="button" class="verde" data-etapa="${r.receita <= 0 ? 0 : 2}">Preencher</button></div></section>`;
  const par = montarParecer(e, p, r), mel = r.melhor!, outro = mel === r.atual || !r.atual.elegivel ? r.segundo : r.atual;
  definirLargura(540);
  const quadro = (t: string, n: string, c: string, largo = false) => `<section class="bloco${largo ? " largo" : ""}"><h2>${t}</h2><p class="nota">${n}</p><div class="rolar">${c}</div></section>`;
  return `<div class="veredito"><div><span class="rotulo">${esc(e.empresa || "Cliente")}</span><h1>${esc(par.manchete)}</h1><p>${esc(par.resumo)}</p></div><button type="button" class="ouro" data-acao="relatorio">Gerar relatório em PDF</button></div>${cartoes(r, e)}
  <div class="grade">${quadro("Quanto custa cada regime", "R$ por ano", graficoRegimes(r))}
  ${outro ? quadro("Onde está a diferença", `${NOME[outro.regime]} e ${NOME[mel.regime]}, por grupo de tributo`, graficoGrupos(outro, mel)) : ""}
  ${quadro("Da receita ao resultado", `Projeção de 12 meses no ${NOME[mel.regime]}`, graficoCascata(e, r, mel))}
  ${quadro("Do que são feitos os tributos", `Composição no ${NOME[mel.regime]}`, graficoComposicao(mel, r.receita))}
  ${quadro("Efeito das vendas para PJ", "Carga comparável, em R$ por ano", graficoParcelaPj(e, r) + `<p class="nota">${esc(textoVirada(e, r))}</p>`)}
  ${r.elegivelPresumido ? quadro("Lucro Real ou Presumido", "Tributos próprios conforme a margem de lucro", graficoVirada(e, p, r)) : ""}
  ${quadro("Pontos de atenção", "O que conferir antes de decidir", listaPontos(par.pontos), true)}
  ${quadro("Teste de cenários", "O diagnóstico recalculado com uma mudança por vez", `${tabelaCenarios(e, p, r)}`, true)}
  ${quadro("Tributo a tributo", "Regimes permitidos para esta receita", `${tabelaTributos(r)}`, true)}
  ${quadro("O que o cliente paga de fato", "Venda de R$ 1.000,00, regra de março de 2027 em diante", `${tabelaMil(e, p, r)}`, true)}</div>`;
}
function ir(n: number) { etapa = Math.max(0, Math.min(ETAPAS.length, n)); desenharEtapas(); desenharFormulario(); atualizar(); window.scrollTo({ top: 0 }); }

// ---------- Relatório ----------
const TITULO = document.title;
const dia = (d: string, mes: "long" | "2-digit") => { const x = new Date(d); return Number.isNaN(+x) ? "" : x.toLocaleDateString("pt-BR", { day: "numeric", month: mes, year: "numeric" }); };
function mostrarRelatorio(r: Relatorio) {
  $("paginas").innerHTML = montarRelatorio(r.entrada, r.parametros, { responsavel: r.responsavel, data: dia(r.data, "long"), versao: r.versao });
  $("sistema").hidden = true; $("relatorio").hidden = false; document.title = `Diagnóstico Tributário - ${empresaDe(r)} - Versão ${r.versao}`; window.scrollTo({ top: 0 });
}
/** Gera o relatório dos dados atuais. Dados iguais aos de um relatório salvo reabrem a mesma versão. */
function gerarRelatorio() {
  const falta = pendencia(calcular(cliente.entrada, cliente.parametros));
  if (falta) { avisar(falta); return; }
  if (!empresaDe(cliente)) { ir(0); $("c-e-empresa").focus(); avisar("Informe o nome da empresa. Ele identifica o relatório salvo."); return; }
  let r = relatorios.find((x) => x.responsavel === responsavel && texto(x) === texto(cliente));
  if (!r) { r = guardar(cliente, responsavel, new Date().toISOString()); salvar(); if (memoria) avisar(`Versão ${r.versao} salva em Meus relatórios.`); }
  mostrarRelatorio(r);
}
function fecharRelatorio() { $("relatorio").hidden = true; $("sistema").hidden = false; $("paginas").innerHTML = ""; document.title = TITULO; }

// ---------- Meus relatórios ----------
function desenharLista() {
  const d = $<HTMLDialogElement>("lista");
  d.innerHTML = `<div class="lista-topo"><h2>Meus relatórios</h2><button type="button" data-lista="fechar" aria-label="Fechar">✕</button></div>
  ${relatorios.length ? `<ul>${relatorios.map((x) => { const r = calcular(x.entrada, x.parametros), nome = `${empresaDe(x)}, versão ${x.versao}`, de = (acao: string) => `data-lista="${acao}" data-id="${esc(x.id)}" aria-label="${acao === "usar" ? "Editar dados" : acao === "abrir" ? "Abrir" : "Excluir"}: ${esc(nome)}"`;
    return `<li><div><strong>${esc(empresaDe(x))} <em>Versão ${x.versao}</em></strong><small>${dia(x.data, "2-digit")} · receita de ${reais(r.receita)}${r.melhor ? `<br>${NOME[r.melhor.regime]}: ${reais(r.melhor.comparavel)} por ano` : ""}</small></div><div class="lista-acoes"><button type="button" class="verde" ${de("abrir")}>Abrir</button><button type="button" ${de("usar")}>Editar dados</button><button type="button" class="excluir" ${de("excluir")}>Excluir</button></div></li>`; }).join("")}</ul>`
    : "<p>Nenhum relatório salvo ainda. Preencha os dados e clique em Gerar relatório: cada análise diferente vira uma nova versão.</p>"}
  <p class="nota">Editar dados preenche os campos com os valores daquela versão, para um novo teste. Os relatórios ficam só neste navegador; para guardar ou enviar, abra e salve em PDF.</p>`;
  if (!d.open) d.showModal();
}
$("lista").addEventListener("click", (ev) => {
  const d = $<HTMLDialogElement>("lista"), b = (ev.target as HTMLElement).closest<HTMLElement>("[data-lista]");
  if (!b) { if (ev.target === d) d.close(); return; }
  const r = relatorios.find((x) => x.id === b.dataset.id), acao = b.dataset.lista;
  if (acao === "fechar") d.close();
  if (!r) return;
  if (acao === "abrir") { d.close(); mostrarRelatorio(r); }
  if (acao === "usar") {
    const salvo = !temDados() || relatorios.some((x) => texto(x) === texto(cliente));
    if (!salvo && !confirm("Os dados que estão nos campos ainda não têm relatório e serão substituídos. Continuar?")) return;
    cliente = copiar(r); responsavel = r.responsavel; salvar(); d.close(); ir(0); avisar(`Campos preenchidos com a versão ${r.versao}. Altere o que quiser e gere um novo relatório.`);
  }
  if (acao === "excluir" && confirm(`Excluir ${empresaDe(r)}, versão ${r.versao}? Não é possível desfazer.`)) { relatorios = relatorios.filter((x) => x !== r); salvar(); desenharLista(); }
});

// ---------- Eventos ----------
document.addEventListener("click", (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLElement>("button"); if (!b) return;
  if (b.dataset.etapa) ir(Number(b.dataset.etapa));
  if (b.dataset.atalho) { const [i, j] = b.dataset.atalho.split(".").map(Number); for (const [c, v] of Object.entries(ETAPAS[etapa]!.blocos[i!]!.atalhos![j!]!.v)) { gravar(c, v); const el = document.querySelector<HTMLInputElement>(`[data-campo="${c}"]`); if (el) el.value = formatar(campos.get(c)!, v); } salvar(); atualizar(); }
  switch (b.dataset.acao) {
    case "relatorio": gerarRelatorio(); break;
    case "relatorios": desenharLista(); break;
    case "fechar": fecharRelatorio(); break;
    case "pdf": window.print(); break;
  }
});
$("formulario").addEventListener("submit", (ev) => ev.preventDefault());
$("formulario").addEventListener("input", (ev) => {
  const el = ev.target as HTMLInputElement, c = campos.get(el.dataset.campo ?? ""); if (!c) return;
  gravar(c.c, c.t === "texto" || c.t === "opcao" ? el.value : c.t === "simnao" ? el.value === "1" : c.t === "pct" ? Math.round(numero(el.value) * 1e6) / 1e8 : c.c === "p.mesesPisCofins" ? Math.min(12, numero(el.value)) : numero(el.value));
  salvar(); atualizar();
});
$("formulario").addEventListener("focusout", (ev) => { const el = ev.target as HTMLInputElement, c = campos.get(el.dataset.campo ?? ""); if (c && el.tagName === "INPUT" && c.t !== "texto") el.value = formatar(c, ler(c.c)); });
$("formulario").addEventListener("focusin", (ev) => { const el = ev.target as HTMLInputElement; if (el.tagName === "INPUT" && campos.get(el.dataset.campo ?? "")?.t !== "texto") el.select(); });
document.addEventListener("pointermove", (ev) => {
  const el = (ev.target as Element).closest?.("[data-dica]"), d = $("dica");
  if (!el) { d.hidden = true; return; }
  const [t, ...resto] = el.getAttribute("data-dica")!.split("\n");
  d.replaceChildren(Object.assign(document.createElement("strong"), { textContent: t }), ...resto.map((x) => Object.assign(document.createElement("div"), { textContent: x })));
  d.hidden = false; const l = d.offsetWidth, a2 = d.offsetHeight;
  d.style.left = `${Math.min(ev.clientX + 14, innerWidth - l - 8)}px`; d.style.top = `${ev.clientY + a2 + 24 > innerHeight ? ev.clientY - a2 - 12 : ev.clientY + 16}px`;
});
carregar(); ir(temDados() ? 4 : 0);
