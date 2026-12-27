/** Converte as células da planilha "Planejamento Tributário 2027" em dados do sistema. */
import { entradaVazia, parametrosPadrao, PERIODOS, REGIMES, type Entrada, type Parametros } from "./calculo.js";

export type Celulas = Record<string, string | number>;
/** Caminho do campo -> célula. Vale para a leitura das abas 1 e 2. */
export const MAPA_ENTRADA: Record<string, string> = {
  "aliquotaCprb": "E10", "prejuizoAcumulado": "E11", "markup": "E29",
  "receitas.comercio": "H5", "receitas.comercioSt": "H6", "receitas.industria": "H7", "receitas.servicosIII": "H8", "receitas.servicosIV": "H9", "receitas.servicosV": "H10",
  "gastos.salarios": "K5", "gastos.proLabore": "K6", "gastos.comprasInternas": "K7", "gastos.comprasInterestaduais": "K8", "gastos.comprasImportadas": "K9",
  "gastos.insumosServicos": "K10", "gastos.energiaAluguelFrete": "K11", "gastos.depreciacao": "K12", "gastos.demais": "K13",
  "clientes.pf": "E22", "clientes.pjCredito": "E23", "clientes.pjSimples": "E24", "clientes.pesoCredito": "E26",
  "vendas.reducao60": "H22", "vendas.bares": "H23", "vendas.reducao30": "H24", "vendas.zero": "H25", "vendas.pisCofinsZero": "H29",
  "fornecedores.regular": "K22", "fornecedores.simples": "K23", "fornecedores.semCredito": "K24", "fornecedores.mercadorias60": "K26", "fornecedores.mercadoriasZero": "K27",
  "fornecedores.demaisCreditoCbs": "K28", "fornecedores.demaisCreditoPis": "K29",
};
export const MAPA_PARAMETROS: Record<string, string> = {
  ipiVenda: "E5", iss: "E6", rat: "E7", inssPatronal: "E8", inssTerceiros: "E9", icmsInterno: "E10", icmsInterestadual: "E11", icmsImportados: "E12", ipiEntrada: "E13", fgts: "E14",
  pisPresumido: "H5", cofinsPresumido: "H6", irpjPresumido: "H7", adicionalPresumido: "H8", csllPresumido: "H9",
  pisReal: "K5", cofinsReal: "K6", irpjReal: "K7", adicionalReal: "K8", csllReal: "K9",
  cbs: "E18", ibs: "E19", mesesPisCofins: "E21", creditoSimples: "E23", redAlimentos: "H18", redBares: "H19", redProfissoes: "H20", redCesta: "H21",
  "presuncaoIrpj.0": "K18", "presuncaoIrpj.1": "K19", "presuncaoIrpj.2": "K20", "presuncaoIrpj.3": "K21", "presuncaoIrpj.4": "K22", "presuncaoIrpj.5": "K23",
  "presuncaoCsll.0": "N18", "presuncaoCsll.1": "N19", "presuncaoCsll.2": "N20", "presuncaoCsll.3": "N21", "presuncaoCsll.4": "N22", "presuncaoCsll.5": "N23",
  limiteSimples: "E27", sublimite: "E28", limitePresumido: "E29", parcelaAdicional: "E30", fatorRMinimo: "E31", compensacaoMaxima: "E32",
  receitaSemAcrescimo: "H28", acrescimoPresuncao: "H29", cprbDevida: "H30", inssDesonerado: "H31",
};

export function lerCampo(obj: object, caminho: string): unknown {
  return caminho.split(".").reduce<any>((o, k) => o?.[k], obj);
}
export function gravarCampo(obj: object, caminho: string, valor: unknown): void {
  const partes = caminho.split("."), ultimo = partes.pop()!;
  (partes.reduce<any>((o, k) => o[k], obj))[ultimo] = valor;
}

export function converterPlanilha(entrada: Celulas, parametros: Celulas): { entrada: Entrada; parametros: Parametros } {
  if (!String(entrada["C1"] ?? "").includes("Entrada de Dados") || entrada["J5"] == null) {
    throw new Error("Este arquivo não é a planilha Planejamento Tributário 2027.");
  }
  const e = entradaVazia(), p = parametrosPadrao();
  const numeros = (obj: object, mapa: Record<string, string>, cel: Celulas, aba: string) => {
    for (const [campo, ref] of Object.entries(mapa)) {
      const v = cel[ref];
      if (v === "" || v == null) { gravarCampo(obj, campo, 0); continue; }
      if (typeof v !== "number") throw new Error(`A célula ${ref} da aba ${aba} deveria ter um número, mas contém "${v}".`);
      gravarCampo(obj, campo, v);
    }
  };
  numeros(e, MAPA_ENTRADA, entrada, "1");
  numeros(p, MAPA_PARAMETROS, parametros, "2");
  e.empresa = String(entrada["E5"] ?? ""); e.atividade = String(entrada["E6"] ?? "");
  e.regimeAtual = REGIMES.find((x) => x === entrada["E7"]) ?? "LUCRO PRESUMIDO";
  e.periodo = PERIODOS.find((x) => x === entrada["E8"]) ?? "Ano 2027";
  e.desonerada = entrada["E9"] === "Sim";
  p.aplicarLc224 = parametros["H27"] === "Sim"; p.excluirCbsDaBase = parametros["K27"] === "Sim"; p.cobrarDifal = parametros["K28"] === "Sim";
  return { entrada: e, parametros: p };
}
