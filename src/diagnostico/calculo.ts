/**
 * Diagnóstico tributário 2027: mesmo cálculo da planilha "Planejamento Tributário 2027"
 * (abas Resultados, Venda PF x PJ e Calculo CBS IBS). As referências entre colchetes são as
 * células da aba "Calculo CBS IBS". Funções puras, sem DOM.
 * test/diagnostico.test.ts compara os resultados com a planilha recalculada em vários cenários.
 */
import { ANEXOS, INICIO_FAIXA, TETO_SIMPLES, type Anexo } from "./tabelas.js";

export const REGIMES = ["LUCRO PRESUMIDO", "LUCRO REAL", "SIMPLES NACIONAL", "SIMPLES HÍBRIDO"] as const;
export type Regime = (typeof REGIMES)[number];
export const PERIODOS = ["Ano 2027", "Março/2027 em diante"] as const;

export interface Entrada {
  empresa: string; atividade: string; regimeAtual: Regime; periodo: (typeof PERIODOS)[number];
  desonerada: boolean; aliquotaCprb: number; prejuizoAcumulado: number;
  receitas: { comercio: number; comercioSt: number; industria: number; servicosIII: number; servicosIV: number; servicosV: number };
  gastos: {
    salarios: number; proLabore: number; comprasInternas: number; comprasInterestaduais: number; comprasImportadas: number;
    insumosServicos: number; energiaAluguelFrete: number; depreciacao: number; demais: number;
  };
  clientes: { pf: number; pjCredito: number; pjSimples: number; pesoCredito: number };
  vendas: { reducao60: number; bares: number; reducao30: number; zero: number; pisCofinsZero: number };
  fornecedores: { regular: number; simples: number; semCredito: number; mercadorias60: number; mercadoriasZero: number; demaisCreditoCbs: number; demaisCreditoPis: number };
  markup: number;
}

export interface Parametros {
  ipiVenda: number; iss: number; rat: number; inssPatronal: number; inssTerceiros: number;
  icmsInterno: number; icmsInterestadual: number; icmsImportados: number; ipiEntrada: number; fgts: number;
  pisPresumido: number; cofinsPresumido: number; irpjPresumido: number; adicionalPresumido: number; csllPresumido: number;
  pisReal: number; cofinsReal: number; irpjReal: number; adicionalReal: number; csllReal: number;
  cbs: number; ibs: number; mesesPisCofins: number; creditoSimples: number;
  redAlimentos: number; redBares: number; redProfissoes: number; redCesta: number;
  /** Comércio, comércio ST, indústria, serviços III, IV e V. */
  presuncaoIrpj: number[]; presuncaoCsll: number[];
  limiteSimples: number; sublimite: number; limitePresumido: number; parcelaAdicional: number; fatorRMinimo: number; compensacaoMaxima: number;
  aplicarLc224: boolean; receitaSemAcrescimo: number; acrescimoPresuncao: number; cprbDevida: number; inssDesonerado: number;
  excluirCbsDaBase: boolean; cobrarDifal: boolean;
}

export function entradaVazia(): Entrada {
  return {
    empresa: "", atividade: "", regimeAtual: "LUCRO PRESUMIDO", periodo: "Ano 2027", desonerada: false, aliquotaCprb: 0, prejuizoAcumulado: 0,
    receitas: { comercio: 0, comercioSt: 0, industria: 0, servicosIII: 0, servicosIV: 0, servicosV: 0 },
    gastos: { salarios: 0, proLabore: 0, comprasInternas: 0, comprasInterestaduais: 0, comprasImportadas: 0, insumosServicos: 0, energiaAluguelFrete: 0, depreciacao: 0, demais: 0 },
    clientes: { pf: 0.6, pjCredito: 0.3, pjSimples: 0.1, pesoCredito: 1 },
    vendas: { reducao60: 0, bares: 0, reducao30: 0, zero: 0, pisCofinsZero: 0 },
    fornecedores: { regular: 1, simples: 0, semCredito: 0, mercadorias60: 0, mercadoriasZero: 0, demaisCreditoCbs: 1, demaisCreditoPis: 0 },
    markup: 0,
  };
}

export function parametrosPadrao(): Parametros {
  return {
    ipiVenda: 0, iss: 0, rat: 0.01, inssPatronal: 0.2, inssTerceiros: 0.058, icmsInterno: 0.17, icmsInterestadual: 0.12, icmsImportados: 0.04, ipiEntrada: 0, fgts: 0.08,
    pisPresumido: 0.0065, cofinsPresumido: 0.03, irpjPresumido: 0.15, adicionalPresumido: 0.1, csllPresumido: 0.09,
    pisReal: 0.0165, cofinsReal: 0.076, irpjReal: 0.15, adicionalReal: 0.1, csllReal: 0.09,
    cbs: 0.104, ibs: 0.001, mesesPisCofins: 2, creditoSimples: 0.014,
    redAlimentos: 0.6, redBares: 0.4, redProfissoes: 0.3, redCesta: 1,
    presuncaoIrpj: [0.08, 0.08, 0.08, 0.32, 0.32, 0.32], presuncaoCsll: [0.12, 0.12, 0.12, 0.32, 0.32, 0.32],
    limiteSimples: 4800000, sublimite: 3600000, limitePresumido: 78000000, parcelaAdicional: 240000, fatorRMinimo: 0.28, compensacaoMaxima: 0.3,
    aplicarLc224: true, receitaSemAcrescimo: 5000000, acrescimoPresuncao: 0.1, cprbDevida: 0.4, inssDesonerado: 0.75,
    excluirCbsDaBase: true, cobrarDifal: true,
  };
}

export const TRIBUTOS = [
  ["pis", "PIS/PASEP (até fev/2027)"], ["cofins", "COFINS (até fev/2027)"], ["cbs", "CBS (a partir de mar/2027)"], ["ibs", "IBS (a partir de mar/2027)"],
  ["irpj", "IRPJ"], ["adicional", "Adicional de IRPJ"], ["csll", "CSLL"], ["ipi", "IPI"], ["iss", "ISS"], ["icms", "ICMS"], ["difal", "Diferencial de alíquota do ICMS"],
  ["das", "Simples Nacional (DAS)"], ["inss", "INSS patronal"], ["terceiros", "INSS terceiros"], ["rat", "RAT"], ["cprb", "CPRB (desoneração)"], ["fgts", "FGTS"],
] as const;
export type Tributo = (typeof TRIBUTOS)[number][0];

export const GRUPOS: ReadonlyArray<{ id: string; nome: string; detalhe: string; tributos: readonly Tributo[] }> = [
  { id: "consumo", nome: "Consumo federal", detalhe: "PIS, COFINS, CBS e IBS", tributos: ["pis", "cofins", "cbs", "ibs"] },
  { id: "vendas", nome: "ICMS, ISS e IPI", detalhe: "Estado, município e IPI", tributos: ["ipi", "iss", "icms", "difal"] },
  { id: "lucro", nome: "Sobre o lucro", detalhe: "IRPJ, adicional e CSLL", tributos: ["irpj", "adicional", "csll"] },
  { id: "folha", nome: "Sobre a folha", detalhe: "INSS, terceiros, RAT, CPRB e FGTS", tributos: ["inss", "terceiros", "rat", "cprb", "fgts"] },
  { id: "das", nome: "Guia do Simples", detalhe: "DAS", tributos: ["das"] },
];

export interface ResultadoRegime {
  regime: Regime; elegivel: boolean; tributos: Record<Tributo, number>;
  /** Tributos próprios. */ total: number;
  /** Crédito aproveitado pelos clientes PJ, com o peso informado. */ creditoClientes: number;
  /** Crédito se 100% das vendas fossem a PJ do regime regular. */ creditoTotalPj: number;
  /** Tributos próprios menos o crédito dos clientes PJ: critério da recomendação. */ comparavel: number;
  posicao: number | null; posicaoComparavel: number | null;
}

export interface Resultado {
  situacao: string; receita: number; despesas: number; regimes: ResultadoRegime[];
  melhor: ResultadoRegime | null; segundo: ResultadoRegime | null; menorImposto: ResultadoRegime | null; atual: ResultadoRegime;
  /** null quando o regime atual não é permitido para a receita. */ economia: number | null; vantagem: number;
  fatorR: number; elegivelSimples: boolean; elegivelPresumido: boolean; acimaSublimite: boolean;
  lucroReal: number; baseLucroReal: number; acrescimoLc224: number; saldoCredor: number; fatorVendas: number;
  referenciaCustos: number;
}

const soma = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

function efetivas(anexo: Anexo, receita: number) {
  const base = Math.max(receita, 0);
  let i = 0;
  while (i < 5 && base >= INICIO_FAIXA[i + 1]!) i++;
  const efetiva = (t: Anexo["ate"]) => receita <= 0 ? t[0]![0] : receita > TETO_SIMPLES ? 0 : t[i]![0] - t[i]![1] / receita;
  const ate = efetiva(anexo.ate), apos = efetiva(anexo.apos);
  let cbsIbs = apos * anexo.apos[i]![2], icmsIss = apos * anexo.apos[i]![3];
  if (anexo.excedenteIss && i === 4 && icmsIss > 0.05) { cbsIbs = (apos - 0.05) * anexo.excedenteIss; icmsIss = 0.05; }
  return { ate, apos, cbsIbs, icmsIss, icmsAte: ate * anexo.ate[i]![3] };
}

/** IRPJ e CSLL do Lucro Real para um lucro antes dos tributos sobre o lucro [C65]. */
export function tributosSobreLucro(lucro: number, prejuizo: number, p: Parametros) {
  const positivo = Math.max(0, lucro);
  const base = positivo - Math.min(prejuizo, positivo * p.compensacaoMaxima);
  return { base, irpj: base * p.irpjReal, adicional: Math.max(0, base - p.parcelaAdicional) * p.adicionalReal, csll: base * p.csllReal };
}

export function calcular(e: Entrada, p: Parametros): Resultado {
  const r = e.receitas, g = e.gastos, c = e.clientes, v = e.vendas, f = e.fornecedores;
  const receita = soma(r), despesas = soma(g);
  const fracaoPis = e.periodo === "Ano 2027" ? p.mesesPisCofins / 12 : 0; // [C6]
  const resto = 1 - fracaoPis;
  const cheia = p.cbs + p.ibs; // [C7]
  const vendaCheia = 1 - (v.reducao60 + v.bares + v.reducao30 + v.zero);
  const fecha = Math.abs(c.pf + c.pjCredito + c.pjSimples - 1) < 0.0005 && Math.abs(f.regular + f.simples + f.semCredito - 1) < 0.0005
    && vendaCheia >= -0.0005 && f.mercadorias60 + f.mercadoriasZero <= 1.0005; // [C8]
  const elegivelSimples = receita <= p.limiteSimples, elegivelPresumido = receita <= p.limitePresumido, acimaSublimite = receita > p.sublimite;
  const acima = acimaSublimite ? 1 : 0;

  // ICMS, ISS e IPI [C14:C19]
  const mercadorias = g.comprasInternas + g.comprasInterestaduais + g.comprasImportadas;
  const icmsVendas = (r.comercio + r.industria) * p.icmsInterno;
  const icmsCompras = g.comprasInternas * p.icmsInterno + g.comprasInterestaduais * p.icmsInterestadual + g.comprasImportadas * p.icmsImportados;
  const icms = Math.max(0, icmsVendas - icmsCompras);
  const iss = (r.servicosIII + r.servicosIV + r.servicosV) * p.iss;
  const ipi = r.industria > 0 ? Math.max(0, r.industria * p.ipiVenda - mercadorias * p.ipiEntrada) * fracaoPis : 0;

  // CBS/IBS embutidos no preço [C22:C38]
  const embutido = (reducao: number) => { const a = cheia * (1 - reducao); return a / (1 + a); };
  const f60 = embutido(p.redAlimentos), fBar = embutido(p.redBares), f30 = embutido(p.redProfissoes), fZero = embutido(p.redCesta), fCheia = embutido(0);
  const fatorVendas = vendaCheia * fCheia + v.reducao60 * f60 + v.bares * fBar + v.reducao30 * f30 + v.zero * fZero;
  const parteCredito = fatorVendas > 0 ? (fatorVendas - v.bares * fBar) / fatorVendas : 0;
  const fatorMercadorias = (1 - f.mercadorias60 - f.mercadoriasZero) * fCheia + f.mercadorias60 * f60 + f.mercadoriasZero * fZero;
  const debito = Math.max(0, receita - icmsVendas - iss) * fatorVendas;
  const outrosComCredito = g.insumosServicos + g.energiaAluguelFrete + g.demais * f.demaisCreditoCbs;
  const credito = f.regular * ((mercadorias - icmsCompras) * fatorMercadorias + outrosComCredito * fCheia) + f.simples * (mercadorias + outrosComCredito) * p.creditoSimples;
  const recolher = Math.max(0, debito - credito);
  const parcela = (valor: number, aliquota: number) => cheia > 0 ? (valor * resto * aliquota) / cheia : 0;
  const cbs = parcela(recolher, p.cbs), ibs = parcela(recolher, p.ibs);

  // PIS/COFINS [C41:C43]
  const basePis = (receita - icmsVendas) * (1 - v.pisCofinsZero) * fracaoPis;
  const creditoPis = ((mercadorias - icmsCompras) * (1 - v.pisCofinsZero) + g.insumosServicos + g.energiaAluguelFrete + g.depreciacao + g.demais * f.demaisCreditoPis) * fracaoPis;
  const basePisReal = Math.max(0, basePis - creditoPis);

  // Folha [C46:C53]
  const folha = g.salarios + g.proLabore;
  const inss = folha * p.inssPatronal * (e.desonerada ? p.inssDesonerado : 1);
  const cprb = e.desonerada ? receita * e.aliquotaCprb * p.cprbDevida : 0;
  const terceiros = g.salarios * p.inssTerceiros, rat = g.salarios * p.rat, fgts = g.salarios * p.fgts;
  const fatorR = receita > 0 ? (folha + fgts) / receita : 0;

  // Lucro Presumido [C56:C59]
  const parteBase = p.excluirCbsDaBase && receita > 0 ? 1 - (debito * resto) / receita : 1;
  const acrescimoLc224 = p.aplicarLc224 && receita > 0 && parteBase > 0
    ? (p.acrescimoPresuncao * Math.max(0, receita * parteBase - p.receitaSemAcrescimo)) / (receita * parteBase) : 0;
  const lista = [r.comercio, r.comercioSt, r.industria, r.servicosIII, r.servicosIV, r.servicosV];
  const presumir = (t: number[]) => lista.reduce((s, x, i) => s + x * (t[i] ?? 0), 0) * parteBase * (1 + acrescimoLc224);
  const baseIrpj = presumir(p.presuncaoIrpj), baseCsll = presumir(p.presuncaoCsll);

  // Lucro Real [C62:C65]
  const pisReal = basePisReal * p.pisReal, cofinsReal = basePisReal * p.cofinsReal;
  const lucroReal = receita - despesas - pisReal - cofinsReal - cbs - ibs - icms - iss - ipi - inss - cprb - terceiros - rat - fgts;
  const lucro = tributosSobreLucro(lucroReal, e.prejuizoAcumulado, p);

  // Simples Nacional [C69:C86]
  const a1 = efetivas(ANEXOS.I, receita), a2 = efetivas(ANEXOS.II, receita), a3 = efetivas(ANEXOS.III, receita), a4 = efetivas(ANEXOS.IV, receita);
  const a5 = fatorR >= p.fatorRMinimo ? a3 : efetivas(ANEXOS.V, receita);
  const semIcms = { ...a1, ate: a1.ate - a1.icmsAte, apos: a1.apos - a1.icmsIss, icmsIss: 0 };
  const anexos = [a1, semIcms, a2, a3, a4, a5].map((a, i) => ({ ...a, receita: lista[i]! }));
  const das = anexos.reduce((s, a) => s + a.receita * (fracaoPis * a.ate + resto * a.apos), 0);
  const cbsNoDas = anexos.reduce((s, a) => s + a.receita * a.cbsIbs, 0);
  const icmsHibrido = acimaSublimite ? icmsVendas + iss : anexos.reduce((s, a) => s + a.receita * a.icmsIss, 0);
  const debitoHibrido = Math.max(0, receita - icmsHibrido) * fatorVendas;
  const recolherHibrido = Math.max(0, debitoHibrido - credito);
  const parteDas = receita > 0 ? 1 - debitoHibrido / receita : 1;
  const dasHibrido = anexos.reduce((s, a) => s + a.receita * (fracaoPis * a.ate + resto * (a.apos - a.cbsIbs) * parteDas), 0);
  const difal = p.cobrarDifal && !acimaSublimite
    ? g.comprasInterestaduais * (p.icmsInterno - p.icmsInterestadual) + g.comprasImportadas * (p.icmsInterno - p.icmsImportados) : 0;
  const parteIV = receita > 0 ? r.servicosIV / receita : 0;

  const zero = Object.fromEntries(TRIBUTOS.map(([id]) => [id, 0])) as Record<Tributo, number>;
  const comuns = { cbs, ibs, ipi, iss, icms, inss, terceiros, rat, cprb, fgts };
  const simples = { iss: acima * iss, icms: acima * icms, difal, inss: parteIV * folha * p.inssPatronal, rat: parteIV * rat, fgts };
  const creditoRegular = debito * parteCredito * resto;

  const montar = (regime: Regime, elegivel: boolean, t: Partial<Record<Tributo, number>>, creditoTotalPj: number): ResultadoRegime => {
    const tributos = { ...zero, ...t }, total = soma(tributos), creditoClientes = creditoTotalPj * c.pjCredito * c.pesoCredito;
    return { regime, elegivel, tributos, total, creditoTotalPj, creditoClientes, comparavel: total - creditoClientes, posicao: null, posicaoComparavel: null };
  };
  const regimes = [
    montar("LUCRO PRESUMIDO", elegivelPresumido, {
      ...comuns, pis: basePis * p.pisPresumido, cofins: basePis * p.cofinsPresumido,
      irpj: baseIrpj * p.irpjPresumido, adicional: Math.max(0, baseIrpj - p.parcelaAdicional) * p.adicionalPresumido, csll: baseCsll * p.csllPresumido,
    }, creditoRegular),
    montar("LUCRO REAL", true, { ...comuns, pis: pisReal, cofins: cofinsReal, irpj: lucro.irpj, adicional: lucro.adicional, csll: lucro.csll }, creditoRegular),
    montar("SIMPLES NACIONAL", elegivelSimples, { ...simples, das, ibs: acima * ibs },
      (cbsNoDas + (cheia > 0 ? (acima * debito * p.ibs) / cheia : 0)) * (1 - v.bares) * resto),
    montar("SIMPLES HÍBRIDO", elegivelSimples, { ...simples, das: dasHibrido, cbs: parcela(recolherHibrido, p.cbs), ibs: parcela(recolherHibrido, p.ibs) },
      debitoHibrido * parteCredito * resto),
  ];

  const validos = regimes.filter((x) => x.elegivel);
  const ordenar = (k: "total" | "comparavel") => [...validos].sort((a, b) => a[k] - b[k]);
  for (const x of validos) {
    x.posicao = 1 + validos.filter((y) => y.total < x.total).length;
    x.posicaoComparavel = 1 + validos.filter((y) => y.comparavel < x.comparavel).length;
  }
  const situacao = receita <= 0 ? "Informe as receitas" : !fecha ? "Revise os percentuais: cada bloco deve somar 100%" : "OK";
  const ranking = ordenar("comparavel"), melhor = ranking[0] ?? null, segundo = ranking[1] ?? null;
  const atual = regimes.find((x) => x.regime === e.regimeAtual) ?? regimes[0]!;
  return {
    situacao, receita, despesas, regimes, melhor, segundo, menorImposto: ordenar("total")[0] ?? null, atual,
    economia: atual.elegivel && melhor ? atual.comparavel - melhor.comparavel : null,
    vantagem: melhor && segundo ? segundo.comparavel - melhor.comparavel : 0,
    fatorR, elegivelSimples, elegivelPresumido, acimaSublimite, lucroReal, baseLucroReal: lucro.base, acrescimoLc224,
    saldoCredor: Math.max(0, credito - debito), fatorVendas, referenciaCustos: e.markup > 0 ? r.comercio / e.markup : 0,
  };
}

/** Carga comparável conforme a parcela de vendas a PJ que toma crédito (0% a 100%). */
export function cargaPorParcelaPj(e: Entrada, r: Resultado) {
  return Array.from({ length: 11 }, (_, i) => i / 10).map((parcela) => {
    const cargas = r.regimes.map((x) => (x.elegivel ? x.total - parcela * x.creditoTotalPj * e.clientes.pesoCredito : null));
    let m = -1;
    cargas.forEach((x, i) => { if (x != null && (m < 0 || x < cargas[m]!)) m = i; });
    return { parcela, cargas, melhor: REGIMES[m] ?? null };
  });
}

/** Parcela de vendas a PJ em que o híbrido passa a compensar; null quando não há virada entre 0% e 100%. */
export function viradaHibrido(e: Entrada, r: Resultado): { tipo: "nao-se-aplica" | "sempre" | "nunca" | "virada"; parcela?: number } {
  const s = r.regimes[2]!, h = r.regimes[3]!;
  const ganho = (h.creditoTotalPj - s.creditoTotalPj) * e.clientes.pesoCredito;
  if (!r.elegivelSimples || r.receita <= 0 || ganho <= 0) return { tipo: "nao-se-aplica" };
  if (h.total <= s.total) return { tipo: "sempre" };
  const parcela = (h.total - s.total) / ganho;
  return parcela > 1 ? { tipo: "nunca" } : { tipo: "virada", parcela };
}

/** Crédito que uma venda de R$ 1.000 transfere ao cliente PJ, na regra de março/2027 em diante. */
export function creditoPorMil(e: Entrada, p: Parametros, r: Resultado) {
  const resto = 1 - (e.periodo === "Ano 2027" ? p.mesesPisCofins / 12 : 0);
  return r.regimes.map((x) => (x.elegivel ? (r.receita > 0 && resto > 0 ? (1000 * x.creditoTotalPj) / (resto * r.receita) : 0) : null));
}

/**
 * Análise adicional (não existe na planilha): lucro anual, antes de IRPJ/CSLL, até o qual o Lucro Real
 * custa menos que o Presumido. Mantém fixos os demais tributos.
 */
export function viradaLucroReal(e: Entrada, p: Parametros, r: Resultado) {
  const pres = r.regimes[0]!, real = r.regimes[1]!;
  const fixo = real.total - real.tributos.irpj - real.tributos.adicional - real.tributos.csll;
  const totalReal = (lucro: number) => { const t = tributosSobreLucro(lucro, e.prejuizoAcumulado, p); return fixo + t.irpj + t.adicional + t.csll; };
  if (!pres.elegivel || r.receita <= 0) return { totalReal, lucro: null };
  if (fixo >= pres.total) return { totalReal, lucro: null };
  let a = 0, b = r.receita * 10;
  if (totalReal(b) <= pres.total) return { totalReal, lucro: null };
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (totalReal(m) < pres.total) a = m; else b = m; }
  return { totalReal, lucro: a };
}
