/**
 * Textos e formatos usados tanto na tela quanto no relatório em Excel, para que
 * os dois digam sempre a mesma coisa.
 */
import type { AnalysisResult, StatusCarteira, Tendencia } from "./excel-analyzer";

export const fmt = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Signed percentage, or an em dash when there is no base to compare against. */
export function pct(v: number | null): string {
  if (v === null) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

export const TENDENCIA_LABEL: Record<Tendencia, string> = {
  crescimento: "Crescimento",
  queda: "Queda",
  estavel: "Estável",
};

/** Sales movement of a month against the one before: alta, queda or estável. */
export const MOVIMENTACAO_LABEL: Record<Tendencia, string> = {
  crescimento: "Alta",
  queda: "Queda",
  estavel: "Estável",
};

export const STATUS_LABEL: Record<StatusCarteira, string> = {
  ativo: "Ativo",
  frequencia_reduzida: "Frequência Reduzida",
  risco_abandono: "Risco de Abandono",
  inativo: "Inativo",
};

export function layerLabel(layer: string): string {
  const labels: Record<string, string> = {
    existence: "Existência",
    type: "Tipo",
    integrity: "Integridade",
    structure: "Estrutura",
    traceability: "Rastreabilidade",
    math: "Matemática",
    duplicate: "Duplicidade",
    "cross-field": "Campos Cruzados",
  };
  return labels[layer] || layer;
}

/**
 * What improved and what got worse across the window, read off the consolidated
 * figures. Everything here is derived — no number is computed a second time.
 */
export function destaques(result: AnalysisResult): { positivos: string[]; negativos: string[] } {
  const e = result.evolucaoConsolidada;
  const positivos: string[] = [];
  const negativos: string[] = [];

  const empurrar = (bom: boolean, texto: string) =>
    (bom ? positivos : negativos).push(texto);

  if (e.variacaoTotal !== null && Math.abs(e.variacaoTotal) >= 1) {
    empurrar(
      e.variacaoTotal > 0,
      `Faturamento ${e.variacaoTotal > 0 ? "subiu" : "caiu"} ${pct(e.variacaoTotal)} de ${e.primeiro} (${fmt(e.faturamentoInicial)}) para ${e.ultimo} (${fmt(e.faturamentoFinal)}).`,
    );
  }

  if (e.clientesFinal !== e.clientesInicial) {
    const d = e.clientesFinal - e.clientesInicial;
    empurrar(
      d > 0,
      `Base de clientes ${d > 0 ? "cresceu" : "encolheu"} de ${e.clientesInicial} para ${e.clientesFinal} clientes no mês (${d > 0 ? "+" : ""}${d}).`,
    );
  }

  if (e.variacaoTicketMedio !== null && Math.abs(e.variacaoTicketMedio) >= 1) {
    empurrar(
      e.variacaoTicketMedio > 0,
      `Ticket médio ${e.variacaoTicketMedio > 0 ? "subiu" : "caiu"} ${pct(e.variacaoTicketMedio)} (${fmt(e.ticketMedioInicial)} → ${fmt(e.ticketMedioFinal)}).`,
    );
  }

  if (e.novosNoPeriodo > 0) {
    positivos.push(`${e.novosNoPeriodo} cliente${e.novosNoPeriodo > 1 ? "s compraram" : " comprou"} pela primeira vez ao longo do período.`);
  }
  if (e.perdidosNoPeriodo > 0) {
    negativos.push(`${e.perdidosNoPeriodo} cliente${e.perdidosNoPeriodo > 1 ? "s estão" : " está"} há 2 meses ou mais sem comprar.`);
  }
  if (result.carteira.frequenciaReduzida.length > 0) {
    negativos.push(`${result.carteira.frequenciaReduzida.length} cliente${result.carteira.frequenciaReduzida.length > 1 ? "s deixaram" : " deixou"} de comprar no último mês — recuperável.`);
  }
  if (e.clientesRecorrentes > 0) {
    positivos.push(`${e.clientesRecorrentes} cliente${e.clientesRecorrentes > 1 ? "s compraram" : " comprou"} em todos os ${e.meses} meses.`);
  }
  if (e.taxaRetencaoMedia !== null) {
    empurrar(
      e.taxaRetencaoMedia >= 60,
      `Retenção média de ${e.taxaRetencaoMedia.toFixed(0)}% dos clientes de um mês para o seguinte.`,
    );
  }
  if (e.mesesEmQueda > 0 && e.mesesEmAlta > 0) {
    (e.mesesEmAlta >= e.mesesEmQueda ? positivos : negativos).push(
      `${e.mesesEmAlta} ${e.mesesEmAlta === 1 ? "mês subiu" : "meses subiram"} e ${e.mesesEmQueda} ${e.mesesEmQueda === 1 ? "caiu" : "caíram"} dentro da janela.`,
    );
  }

  // Products moving the most, in either direction.
  const comHistorico = result.comparativoProdutos.filter((p) => p.variacaoPeriodo !== null);
  const subindo = [...comHistorico].sort((a, b) => (b.variacaoPeriodo ?? 0) - (a.variacaoPeriodo ?? 0))[0];
  const caindo = [...comHistorico].sort((a, b) => (a.variacaoPeriodo ?? 0) - (b.variacaoPeriodo ?? 0))[0];
  if (subindo && (subindo.variacaoPeriodo ?? 0) > 5) {
    positivos.push(`Produto em maior alta: ${subindo.produto} (${pct(subindo.variacaoPeriodo)} de ${e.primeiro} a ${e.ultimo}).`);
  }
  if (caindo && (caindo.variacaoPeriodo ?? 0) < -5) {
    negativos.push(`Produto em maior queda: ${caindo.produto} (${pct(caindo.variacaoPeriodo)} de ${e.primeiro} a ${e.ultimo}).`);
  }

  return { positivos, negativos };
}
