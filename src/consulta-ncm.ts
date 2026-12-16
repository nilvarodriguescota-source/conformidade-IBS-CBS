/**
 * Consulta Tributária por NCM (sem XML). Módulo novo e isolado: só monta a entrada e chama o que já existe.
 *
 * NCM informado → classificarItem (motor) → explicarVeredito (explicador: FONTE_DIZ, SISTEMA_INFERE, auditoria,
 * lacunas, bloqueios) → gerarAlertas (alertas). Nenhuma regra, critério ou decisão é criado ou repetido aqui:
 * o estado, o esperado e as candidatas são os do motor; as evidências são as do explicador.
 *
 * A consulta não tem produto nem XML, então entra no motor como um item sem CST/cClassTrib informados e sem
 * código de produto (nenhuma validação humana se aplica a ela). Os parâmetros usados vão no resultado.
 */
import { classificarItem, TRIBUTACAO_INTEGRAL } from "./motor.js";
import { explicarVeredito, type ContextoExplicacao } from "./explicador.js";
import { gerarAlertas, type Alerta } from "./alertas.js";
import { aliquotaVigente, ALIQUOTAS, preenchimentoObrigatorio } from "./parametros.js";
import type {
  BaseNormativa, BloqueioOficial, Documento, Empresa, ItemDocumento, NaturezaItem, RegraClassificacao, VereditoExplicado,
} from "./tipos.js";

/** Código de produto da consulta: não coincide com nenhum cProd real, então nenhuma resposta SIM/NÃO é reaproveitada. */
export const CPROD_CONSULTA = "CONSULTA-NCM";
const NATUREZAS: NaturezaItem[] = ["mercadoria", "preparado_no_local", "bebida_alcoolica", "servico"];

/** Aceita 8 dígitos, com ou sem pontuação (1901.20.90, 1901 20 90, 19012090). Não completa nem aproxima. */
export function normalizarNcm(entrada: unknown): { ok: true; ncm: string } | { ok: false; erro: string } {
  const texto = String(entrada ?? "").trim();
  if (!texto) return { ok: false, erro: "Informe o NCM." };
  if (!/^[\d.\s-]+$/.test(texto)) return { ok: false, erro: `NCM "${texto}" inválido: use somente números, com ou sem pontos (ex.: 1901.20.90 ou 19012090).` };
  const ncm = texto.replace(/[.\s-]/g, "");
  if (ncm.length !== 8) return { ok: false, erro: `NCM "${texto}" inválido: o NCM tem 8 dígitos (foram informados ${ncm.length}).` };
  return { ok: true, ncm };
}

export interface EntradaConsultaNcm {
  ncm: unknown;
  modelo?: unknown;
  natureza?: unknown;
}

export interface ContextoConsultaNcm {
  base: BaseNormativa;
  empresa: Empresa;
  regrasBloqueadas: ReadonlySet<string>;
  bloqueios: Map<string, BloqueioOficial>;
  explicacao: ContextoExplicacao;
  agora?: string;
}

export interface RegraDaConsulta {
  id: string;
  cst: string;
  cClassTrib: string;
  anexo: string;
  item: string;
  rotulo: string;
  fundamentoLegal: string;
  descricaoLegal: string;
  descricaoNcmTipi: string | null;
  observacao: string | null;
  reducaoAliquota: number;
  vigenciaInicio: string;
  vigenciaFim: string | null;
  fonte: string;
  origemRegistro: string | null;
  /** Papel no resultado do motor. */
  situacao: "aplicada" | "candidata" | "bloqueada" | "fora_da_vigencia" | "nao_considerada";
  /** Alíquota IBS + CBS na data, com a redução da regra (null se alguma alíquota não estiver vigente). */
  aliquotaEfetiva: number | null;
}

export type ResultadoConsultaNcm =
  | { ok: false; erro: string }
  | {
      ok: true;
      ncm: string;
      parametros: {
        data: string; modelo: string; regime: string; barOuRestaurante: boolean;
        natureza: NaturezaItem | null; naturezaOrigem: "informada_na_consulta" | "deduzida_pelo_motor" | "nao_informada";
        entrada: string; versaoBase: string;
      };
      obrigatoriedade: { obrigatorio: boolean; fonte: string } | null;
      /** Resultado da consulta, lido do veredito (nada é decidido aqui). */
      conclusao: {
        tipo: "ENQUADRAMENTO_DETERMINADO" | "REQUER_VALIDACAO_HUMANA" | "REGRA_GERAL_SEM_BENEFICIO" | "INDETERMINADO" | "NAO_OBRIGATORIO";
        texto: string;
      };
      encontradoNaBase: boolean;
      descricaoNcm: string[];
      regras: RegraDaConsulta[];
      veredito: VereditoExplicado;
      alertas: Alerta[];
      aliquotas: { tributo: string; aliquota: number; fonte: string; tipo: string }[];
      /** Data de referência das alíquotas: a da consulta ou, antes de 2027, a da implantação (01/01/2027). */
      dataAliquotas: string;
      /** Resposta tributária direta: o enquadramento a usar ou as possibilidades, com redução e alíquota final. */
      resposta: RespostaTributaria;
    };

export interface OpcaoTributaria {
  regraId: string | null;
  cst: string;
  cClassTrib: string;
  /** Redução da alíquota (0 a 1); null quando não determinada. */
  reducao: number | null;
  /** CBS, IBS e total já com a redução; null sem alíquota cadastrada. */
  cbs: number | null;
  ibs: number | null;
  total: number | null;
  /** Para que produto vale (descrição legal) ou por que é a regra geral. */
  condicao: string;
  fundamento: string;
}

export interface RespostaTributaria {
  tipo: "DETERMINADA" | "CONDICIONADA" | "POSSIBILIDADES" | "REGRA_GERAL" | "SEM_RESPOSTA";
  titulo: string;
  texto: string;
  opcoes: OpcaoTributaria[];
  /** Tributação integral quando o produto não atende a nenhuma descrição legal. */
  alternativa: OpcaoTributaria | null;
}

/** Data a partir da qual valem as alíquotas de implantação (CBS 10,40% e IBS 0,10%). */
export const INICIO_IMPLANTACAO = "2027-01-01";

const normalizar = (t: string | null | undefined) =>
  String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^[\s\-–—]+/, "").replace(/[.\s]+$/, "").replace(/\s+/g, " ").trim();

/**
 * A descrição legal abrange o código NCM inteiro: "<produto> do código 1905.90.10 da NCM/SH", sem outra condição,
 * e o produto é a própria descrição do código na TIPI (ou mais amplo que ela). Ex.: "Pão de Forma do código
 * 1905.90.10 da NCM/SH" e TIPI "Pão de forma". Nesse caso todo produto do código atende à descrição legal.
 */
export function descricaoLegalAbrangeCodigo(r: { ncm: string; descricaoLegal: string; descricaoNcmTipi?: string | null }): boolean {
  const m = /^(.+?) (?:do|classificad[oa] no) codigo (\d{4})\.(\d{2})\.(\d{2}) da ncm\/sh$/.exec(normalizar(r.descricaoLegal));
  if (!m || m[2]! + m[3]! + m[4]! !== r.ncm) return false;
  const produto = m[1]!, tipi = normalizar(r.descricaoNcmTipi);
  return !!tipi && (tipi === produto || tipi.startsWith(produto + ","));
}

const dia = (iso: string) => iso.slice(0, 10);

/** Contexto do explicador sem as respostas do empresa.json; um por contexto, para o explicador reaproveitar seus índices. */
const cacheSemValidacoes = new WeakMap<ContextoExplicacao, ContextoExplicacao>();
function semValidacoes(c: ContextoExplicacao): ContextoExplicacao {
  let s = cacheSemValidacoes.get(c);
  if (!s) { s = { ...c, validacoes: [] }; cacheSemValidacoes.set(c, s); }
  return s;
}

/** Executa a consulta com o motor e o explicador existentes. Nada é gravado. */
export function consultarNcm(entrada: EntradaConsultaNcm, ctx: ContextoConsultaNcm): ResultadoConsultaNcm {
  const n = normalizarNcm(entrada.ncm);
  if (!n.ok) return n;
  const modelo = entrada.modelo == null || entrada.modelo === "" ? "65" : String(entrada.modelo);
  if (modelo !== "55" && modelo !== "65") return { ok: false, erro: "Modelo do documento inválido: use 55 (NF-e) ou 65 (NFC-e)." };
  const natureza = entrada.natureza == null || entrada.natureza === "" ? null : String(entrada.natureza) as NaturezaItem;
  if (natureza !== null && !NATUREZAS.includes(natureza)) return { ok: false, erro: "Natureza do produto inválida." };

  const agora = ctx.agora ?? new Date().toISOString();
  const doc: Documento = {
    chave: null, modelo, numero: null, serie: null, dataEmissao: agora, tipoOperacao: "saida", finalidade: "1", situacao: null,
    cancelado: false, emitente: { cnpj: ctx.empresa.cnpj ?? null, crt: null, uf: ctx.empresa.uf ?? null },
    destinatario: { cnpj: null, cpf: null, uf: null, indIEDest: null }, itens: [], arquivo: `consulta-ncm-${n.ncm}`, avisos: [],
  };
  const item: ItemDocumento = {
    nItem: 1, cProd: CPROD_CONSULTA, xProd: "", ncm: n.ncm, cfop: null, quantidade: null, valorProduto: 0, desconto: 0, baseCalculo: 0,
    cst: null, cClassTrib: null, aliquotas: {}, ...(natureza ? { natureza } : {}),
  };
  doc.itens.push(item);

  // Motor existente, sem validações (a consulta não tem produto) e com as mesmas regras bloqueadas da análise
  const v = classificarItem(doc, item, { base: ctx.base, empresa: ctx.empresa, validacoes: [], agora, regrasBloqueadas: ctx.regrasBloqueadas });
  // Explicador existente (auditoria, fontes, lacunas), sem as respostas do empresa.json
  const explicado = explicarVeredito(v, semValidacoes(ctx.explicacao), doc);
  const alertas = gerarAlertas([explicado]).porItem;

  const dataAliquotas = dia(agora) < INICIO_IMPLANTACAO ? INICIO_IMPLANTACAO : dia(agora);
  const aliquotas = (["CBS", "IBS"] as const)
    .map((t) => aliquotaVigente(t, dataAliquotas, false, ALIQUOTAS))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => ({ tributo: p.tributo, aliquota: p.aliquota, fonte: p.fonte, tipo: p.tipo }));
  const total = aliquotas.length === 2 ? aliquotas.reduce((s, a) => s + a.aliquota, 0) : null;

  const doNcm = ctx.base.regras.filter((r) => r.ncm === n.ncm);
  const bloqueadas = new Set(v.regrasBloqueadas ?? []);
  const vigente = (r: RegraClassificacao) => r.vigenciaInicio <= dia(agora) && (r.vigenciaFim === null || r.vigenciaFim >= dia(agora));
  const situacaoDe = (r: RegraClassificacao): RegraDaConsulta["situacao"] =>
    r.id === v.regraAplicada ? "aplicada"
      : bloqueadas.has(r.id) ? "bloqueada"
        : v.regrasCandidatas.includes(r.id) ? "candidata"
          : !vigente(r) ? "fora_da_vigencia"
            : "nao_considerada";
  const regras: RegraDaConsulta[] = doNcm.map((r) => ({
    id: r.id, cst: r.cst, cClassTrib: r.cClassTrib, anexo: r.anexo, item: r.item, rotulo: r.rotulo, fundamentoLegal: r.fundamentoLegal,
    descricaoLegal: r.descricaoLegal, descricaoNcmTipi: r.descricaoNcmTipi ?? null, observacao: r.observacao ?? null,
    reducaoAliquota: r.reducaoAliquota, vigenciaInicio: r.vigenciaInicio, vigenciaFim: r.vigenciaFim, fonte: r.fonte,
    origemRegistro: r.origemRegistro ?? null, situacao: situacaoDe(r),
    aliquotaEfetiva: total === null ? null : Number((total * (1 - r.reducaoAliquota)).toFixed(6)),
  }));

  const naturezaOrigem = natureza ? "informada_na_consulta" : ctx.empresa.barOuRestaurante ? "nao_informada" : "deduzida_pelo_motor";
  const obrig = preenchimentoObrigatorio(modelo, ctx.empresa.regime, agora);
  const exp = explicado.explicacaoInformativa;
  const temLacuna = (exp?.lacunas.length ?? 0) > 0 || (exp?.lacunasDeCobertura?.length ?? 0) > 0;
  const encontradoNaBase = doNcm.length > 0 || temLacuna || [...ctx.bloqueios.values()].some((b) => b.ncm === n.ncm);

  // Candidata única cuja descrição legal abrange o código inteiro (sem conflito entre fontes nem bloqueio)
  const exp2 = exp?.regras ?? [];
  const abrangente = v.esperado === null && v.regrasCandidatas.length === 1
    ? doNcm.find((r) => r.id === v.regrasCandidatas[0] && descricaoLegalAbrangeCodigo(r)
      && !exp2.some((e) => e.regraIdInformado === r.id && (e.statusNormativo === "CONFLITO_ENTRE_FONTES" || e.bloqueio)))
    : undefined;

  if (abrangente) for (const g of regras) if (g.id === abrangente.id) g.situacao = "aplicada";

  let conclusao: Extract<ResultadoConsultaNcm, { ok: true }>["conclusao"];
  if (abrangente) {
    conclusao = {
      tipo: "ENQUADRAMENTO_DETERMINADO",
      texto: `Enquadramento determinado: CST ${abrangente.cst} e cClassTrib ${abrangente.cClassTrib} (${abrangente.id}). A descrição legal ("${abrangente.descricaoLegal}") abrange todo o código ${n.ncm}: todo produto classificado nele atende à descrição.`,
    };
  } else if (v.estado === "INDETERMINADO") {
    conclusao = { tipo: "INDETERMINADO", texto: `O motor não classificou: ${v.motivo}` };
  } else if (v.estado === "NAO_OBRIGATORIO") {
    conclusao = { tipo: "NAO_OBRIGATORIO", texto: `Na data da consulta o grupo IBS/CBS ainda não é exigido para este modelo e regime. ${v.motivo}` };
  } else if (v.esperado === null) {
    conclusao = {
      tipo: "REQUER_VALIDACAO_HUMANA",
      texto: `O motor encontrou ${v.regrasCandidatas.length} enquadramento(s) possível(is) e não escolhe entre eles: a decisão depende de confirmação humana de que o produto atende à descrição legal.`,
    };
  } else if (v.regraAplicada) {
    conclusao = { tipo: "ENQUADRAMENTO_DETERMINADO", texto: `Enquadramento determinado pelo motor: CST ${v.esperado.cst} e cClassTrib ${v.esperado.cClassTrib} (${v.regraAplicada}).` };
  } else if (v.esperado.cst === TRIBUTACAO_INTEGRAL.cst && v.esperado.cClassTrib === TRIBUTACAO_INTEGRAL.cClassTrib) {
    conclusao = {
      tipo: "REGRA_GERAL_SEM_BENEFICIO",
      texto: `Nenhuma regra de benefício aplicável a este NCM na base, na data da consulta: o motor indica a regra geral, CST ${v.esperado.cst} e cClassTrib ${v.esperado.cClassTrib}.`
        + (temLacuna ? " Atenção: a fonte oficial lista este NCM em código(s) sem regra correspondente na base (lacuna da fonte); nenhuma regra foi criada por isso." : ""),
    };
  } else {
    conclusao = { tipo: "ENQUADRAMENTO_DETERMINADO", texto: `Enquadramento determinado pelo motor: CST ${v.esperado.cst} e cClassTrib ${v.esperado.cClassTrib}.` };
  }

  // Resposta tributária direta (lida do motor e da base; nada é decidido além do que está acima)
  const cbsAliq = aliquotas.find((a) => a.tributo === "CBS")?.aliquota ?? null;
  const ibsAliq = aliquotas.find((a) => a.tributo === "IBS")?.aliquota ?? null;
  const arred = (x: number) => Number(x.toFixed(6));
  const opcao = (regraId: string | null, cst: string, cClassTrib: string, reducao: number | null, condicao: string, fundamento: string): OpcaoTributaria => {
    const fator = reducao === null ? null : 1 - reducao;
    const cbs = cbsAliq === null || fator === null ? null : arred(cbsAliq * fator);
    const ibs = ibsAliq === null || fator === null ? null : arred(ibsAliq * fator);
    return { regraId, cst, cClassTrib, reducao, cbs, ibs, total: cbs === null || ibs === null ? null : arred(cbs + ibs), condicao, fundamento };
  };
  const daRegra = (r: RegraClassificacao) => opcao(r.id, r.cst, r.cClassTrib, r.reducaoAliquota, r.descricaoLegal,
    `LC 214/2025, ${r.fundamentoLegal.replace(/^Art\./, "art.")}, Anexo ${r.anexo}, item ${r.item} (${r.rotulo})`);
  const integral = opcao(null, TRIBUTACAO_INTEGRAL.cst, TRIBUTACAO_INTEGRAL.cClassTrib, 0,
    "Produto que não atende a nenhuma descrição legal de redução", "LC 214/2025: tributação integral (regra geral)");
  const regimeRed = exp?.reducaoDoItem?.regimeEspecifico;
  const candidatas = doNcm.filter((r) => v.regrasCandidatas.includes(r.id));
  const conflito = (rs: RegraClassificacao[]) => rs.some((r) => exp2.some((e) => e.regraIdInformado === r.id && e.statusNormativo === "CONFLITO_ENTRE_FONTES"));
  let resposta: RespostaTributaria;
  if (abrangente) {
    resposta = {
      tipo: "DETERMINADA", titulo: "Tributação do item",
      texto: `A descrição legal abrange todo o código ${n.ncm.slice(0, 4)}.${n.ncm.slice(4, 6)}.${n.ncm.slice(6)}: todo produto classificado nele atende a ela.`,
      opcoes: [daRegra(abrangente)], alternativa: null,
    };
  } else if (v.esperado && v.regraAplicada) {
    const regra = doNcm.find((r) => r.id === v.regraAplicada);
    resposta = {
      tipo: "DETERMINADA", titulo: "Tributação do item", texto: conclusao.texto,
      opcoes: [regra ? daRegra(regra) : opcao(null, v.esperado.cst, v.esperado.cClassTrib, regimeRed?.valor ?? null,
        "Regime específico aplicado pelo motor", regimeRed?.fundamento ?? v.regraAplicada)],
      alternativa: null,
    };
  } else if (v.esperado) {
    const geral = v.esperado.cst === TRIBUTACAO_INTEGRAL.cst && v.esperado.cClassTrib === TRIBUTACAO_INTEGRAL.cClassTrib;
    resposta = {
      tipo: geral ? "REGRA_GERAL" : "DETERMINADA", titulo: "Tributação do item", texto: conclusao.texto,
      opcoes: [geral ? opcao(null, v.esperado.cst, v.esperado.cClassTrib, 0, "Nenhuma regra de redução para este NCM na base", "LC 214/2025: tributação integral (regra geral)")
        : opcao(null, v.esperado.cst, v.esperado.cClassTrib, null, "Enquadramento indicado pelo motor", v.motivo)],
      alternativa: null,
    };
  } else if (candidatas.length && conflito(candidatas)) {
    resposta = {
      tipo: candidatas.length === 1 ? "CONDICIONADA" : "POSSIBILIDADES",
      titulo: candidatas.length === 1 ? "Tributação provável do item" : `${candidatas.length} possibilidades de tributação`,
      texto: "Atenção: as fontes oficiais divergem sobre esta regra. Confira a legislação abaixo antes de usar. Se o produto não atender à descrição legal, a tributação é integral.",
      opcoes: candidatas.map(daRegra), alternativa: integral,
    };
  } else if (candidatas.length === 1) {
    resposta = {
      tipo: "CONDICIONADA", titulo: "Tributação provável do item",
      texto: "Vale se o produto atender à descrição legal abaixo. Se não atender, a tributação é integral.",
      opcoes: [daRegra(candidatas[0]!)], alternativa: integral,
    };
  } else if (candidatas.length > 1) {
    resposta = {
      tipo: "POSSIBILIDADES", titulo: `${candidatas.length} possibilidades de tributação`,
      texto: "O enquadramento depende do produto: use a opção cuja descrição legal corresponde a ele. Se nenhuma corresponder, a tributação é integral.",
      opcoes: candidatas.map(daRegra), alternativa: integral,
    };
  } else {
    resposta = { tipo: "SEM_RESPOSTA", titulo: "Sem tributação determinada", texto: conclusao.texto, opcoes: [], alternativa: null };
  }

  return {
    ok: true,
    ncm: n.ncm,
    parametros: {
      data: dia(agora), modelo, regime: ctx.empresa.regime, barOuRestaurante: !!ctx.empresa.barOuRestaurante, natureza, naturezaOrigem,
      entrada: String(entrada.ncm), versaoBase: ctx.base.versao,
    },
    obrigatoriedade: obrig ? { obrigatorio: obrig.obrigatorio, fonte: obrig.fonte } : null,
    conclusao,
    encontradoNaBase,
    descricaoNcm: [...new Set(doNcm.map((r) => r.descricaoNcmTipi).filter((x): x is string => !!x))],
    regras,
    veredito: explicado,
    alertas,
    aliquotas,
    dataAliquotas,
    resposta,
  };
}
