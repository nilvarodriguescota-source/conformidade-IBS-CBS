/**
 * Formação de preços (Lucro Presumido, com nota fiscal), segundo a planilha
 * "Formação de Preços – RTC" usada pela consultoria:
 *
 *  - Aba 1 "Encontrar margem atual": parte do PREÇO DE VENDA e mostra a margem de contribuição.
 *  - Aba 2 "Precificar por margem":  parte da MARGEM DESEJADA e calcula o preço de venda.
 *
 * As duas usam a mesma demonstração (formação de preços), então uma é o inverso da outra:
 * o preço calculado na aba 2 devolve, na aba 1, exatamente a margem pedida.
 *
 * Regras da planilha mantidas aqui:
 *  - CBS "por fora": não faz parte do preço nem da margem; é somada ao preço na nota fiscal.
 *    Base da CBS = preço de venda − débito de ICMS.
 *  - ICMS sobre a CBS ("débito de ICMS complementar"): a CBS destacada na nota também paga ICMS
 *    (CBS × alíquota de débito do ICMS) e esse valor sai da margem.
 *  - PIS e COFINS sobre o preço sem o ICMS (preço − débito de ICMS).
 *  - Crédito de ICMS sobre o custo da mercadoria (com IPI).
 *  - Custo financeiro: com prazos em dias, preço e custo são trazidos a valor presente pelo
 *    fator diário (1 + custo financeiro mensal)^(1/30). Com prazos zerados (como na planilha),
 *    o fator não altera nada.
 *
 * Todas as alíquotas entram como fração (0,18 = 18%).
 */

export interface Aliquotas {
  creditoIcms: number;
  debitoIcms: number;
  comissao: number;
  pis: number;
  cofins: number;
  irpj: number;
  csll: number;
  frete: number;
  outros: number;
  cbs: number;
}

export interface Financeiro {
  /** Custo financeiro mensal em % (1,14 = 1,14% ao mês). */
  custoMensalPct: number;
  /** Prazo médio de recebimento da venda, em dias. */
  prazoRecebimento: number;
  /** Prazo de pagamento da mercadoria ao fornecedor, em dias. */
  prazoPagamento: number;
}

export interface LinhaFormacao {
  chave: string;
  rotulo: string;
  valor: number;
}

export interface ResultadoPrecificacao {
  /** Preço de venda nominal (o que entra na nota, antes da CBS). */
  precoVenda: number;
  /** Preço de venda a valor presente (igual ao nominal sem prazo). */
  precoVendaReal: number;
  custo: number;
  margem: number;
  /** Margem de contribuição sobre o preço real, em fração. */
  margemPct: number;
  cbs: number;
  precoNotaFiscal: number;
  /** Preço de venda ÷ custo da mercadoria. */
  markup: number;
  /** Tributos que saem da margem (ICMS líquido, ICMS sobre CBS, PIS, COFINS, IRPJ, CSLL). */
  tributosNaMargem: number;
  fatorDiario: number;
  linhas: LinhaFormacao[];
}

export const fatorDiario = (custoMensalPct: number): number => Math.pow(custoMensalPct / 100 + 1, 1 / 30);

function descontos(fin: Financeiro) {
  const fd = fatorDiario(fin.custoMensalPct);
  return { fd, dRec: Math.pow(fd, fin.prazoRecebimento), dPag: Math.pow(fd, fin.prazoPagamento) };
}

/**
 * Margem = PV × k − custo real × (1 − crédito de ICMS): k é a fração do preço nominal que sobra
 * depois de ICMS, ICMS sobre a CBS, PIS, COFINS, comissão, frete, outros, IRPJ e CSLL.
 */
function fracaoQueSobra(a: Aliquotas, dRec: number): number {
  const semIcms = 1 - a.debitoIcms;
  return 1 / dRec - a.debitoIcms - a.debitoIcms * a.cbs * semIcms - (a.pis + a.cofins) * semIcms - a.comissao - a.frete - a.outros - a.irpj - a.csll;
}

/** Aba 1: dado o preço de venda, monta a formação de preços e a margem. */
export function margemPeloPreco(precoVenda: number, custo: number, a: Aliquotas, fin: Financeiro): ResultadoPrecificacao {
  const { fd, dRec, dPag } = descontos(fin);
  const pv = precoVenda;
  const pvReal = pv / dRec;
  const custoReal = custo / dPag;
  const debitoIcms = pv * a.debitoIcms;
  const baseSemIcms = pv - debitoIcms;
  const cbs = baseSemIcms * a.cbs;

  const linhas: LinhaFormacao[] = [
    { chave: "preco", rotulo: "Preço de venda", valor: pvReal },
    { chave: "custo", rotulo: "Custo da mercadoria (com IPI)", valor: -custoReal },
    { chave: "comissao", rotulo: "Comissão", valor: -pv * a.comissao },
    { chave: "frete", rotulo: "Frete de venda", valor: -pv * a.frete },
    { chave: "outros", rotulo: "Outros custos variáveis", valor: -pv * a.outros },
    { chave: "creditoIcms", rotulo: "Crédito de ICMS", valor: custoReal * a.creditoIcms },
    { chave: "debitoIcms", rotulo: "Débito de ICMS", valor: -debitoIcms },
    { chave: "icmsCbs", rotulo: "Débito de ICMS complementar (sobre a CBS)", valor: -cbs * a.debitoIcms },
    { chave: "pis", rotulo: "PIS", valor: -baseSemIcms * a.pis },
    { chave: "cofins", rotulo: "COFINS", valor: -baseSemIcms * a.cofins },
    { chave: "irpj", rotulo: "IRPJ", valor: -pv * a.irpj },
    { chave: "csll", rotulo: "CSLL", valor: -pv * a.csll },
  ];
  const margem = linhas.reduce((s, l) => s + l.valor, 0);
  const tributos = ["creditoIcms", "debitoIcms", "icmsCbs", "pis", "cofins", "irpj", "csll"];
  const tributosNaMargem = -linhas.filter((l) => tributos.includes(l.chave)).reduce((s, l) => s + l.valor, 0);

  return {
    precoVenda: pv,
    precoVendaReal: pvReal,
    custo,
    margem,
    margemPct: pvReal !== 0 ? margem / pvReal : 0,
    cbs,
    precoNotaFiscal: pv + cbs,
    markup: custo > 0 ? pv / custo : 0,
    tributosNaMargem,
    fatorDiario: fd,
    linhas,
  };
}

/**
 * Aba 2: dada a margem de contribuição desejada (fração do preço real), calcula o preço de venda.
 * Devolve null quando a margem é inalcançável (custos e tributos variáveis já consomem o preço).
 */
export function precoPelaMargem(custo: number, margemDesejada: number, a: Aliquotas, fin: Financeiro): ResultadoPrecificacao | null {
  const { dRec, dPag } = descontos(fin);
  const k = fracaoQueSobra(a, dRec);
  const denominador = k - margemDesejada / dRec;
  if (!(denominador > 0)) return null;
  const precoVenda = ((custo / dPag) * (1 - a.creditoIcms)) / denominador;
  return margemPeloPreco(precoVenda, custo, a, fin);
}

/** Maior margem possível com estas alíquotas (preço tendendo ao infinito). */
export function margemMaxima(a: Aliquotas, fin: Financeiro): number {
  const { dRec } = descontos(fin);
  const k = fracaoQueSobra(a, dRec);
  return k * dRec;
}
