/**
 * Relatório em PDF, com gráficos, pronto para apresentar: A4 deitado, uma ideia
 * por página, com a identidade da Sabores Estratégicos.
 *
 * Como no Excel, nada é recalculado: os números saem do mesmo AnalysisResult da
 * tela. As listas longas mostram só o começo e dizem quantos ficaram de fora — a
 * relação completa está no relatório em Excel.
 */
import { jsPDF } from "jspdf";
import autoTable, { type Styles } from "jspdf-autotable";
import type { AnalysisResult, StatusCarteira } from "./excel-analyzer";
import { destaques, fmt, MOVIMENTACAO_LABEL, STATUS_LABEL, TENDENCIA_LABEL } from "./apresentacao";
import type { RecursosPdf } from "./relatorio-pdf-recursos";

const CONTATO = "saboresestrategicosconsultoria@gmail.com  ·  @nilva.consultoria";

const COR = {
  verde: "#2C4233",
  verdeEscuro: "#1B2B21",
  ouro: "#AC9368",
  ouroClaro: "#DCC9A3",
  creme: "#F4EEE2",
  papel: "#F6F3EC",
  linha: "#E6E0D3",
  texto: "#1D2922",
  texto2: "#46544B",
  texto3: "#626E66",
  positivo: "#2B8257",
  negativo: "#A53E33",
};
/** Validated for colour-blind readers in this stacking order (white surface). */
const COR_MOVIMENTO = { Perdidos: "#A53E33", Mantidos: "#3F6FB5", Retornados: "#B98A2F", Novos: "#2B8257" };

// Page geometry, in millimetres
const LARGURA = 297;
const ALTURA = 210;
const MARGEM = 18;
const UTIL = LARGURA - 2 * MARGEM;
const TOPO = 46;
const BASE = 192;

const br = (v: number, casas = 0) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const variacao = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `${v > 0 ? "+" : ""}${br(v, 1)}%`;
/** Without cents, for tables with one column per month */
const reais = (v: number) => `R$ ${br(v)}`;
const comSinal = (v: number) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${fmt(Math.abs(v))}`;
const plural = (n: number, um: string, varios: string) => `${br(n)} ${n === 1 ? um : varios}`;
/** "R$ 1,3 mil" — bar labels and axis ticks */
function curto(v: number): string {
  const abs = Math.abs(v);
  const n = (x: number) => x.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  if (abs >= 1e6) return `R$ ${n(v / 1e6)} mi`;
  if (abs >= 1e4) return `R$ ${n(v / 1e3)} mil`;
  return `R$ ${br(v)}`;
}

/** A clean axis that covers [min, max] and always includes zero. */
function escala(min: number, max: number, inteiros = false): { min: number; max: number; marcas: number[] } {
  const amplitude = Math.max(max, 0) - Math.min(min, 0) || 1;
  const bruto = amplitude / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  let passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto)!;
  if (inteiros) passo = Math.max(1, Math.ceil(passo));
  const de = Math.floor(Math.min(min, 0) / passo);
  const ate = Math.ceil(Math.max(max, 0) / passo);
  const marcas = Array.from({ length: ate - de + 1 }, (_, i) => (de + i) * passo);
  return { min: de * passo, max: (ate || (de ? 0 : 1)) * passo, marcas };
}

/** "Junho 2025" → "Jun/25", for a crowded axis */
function mesCurto(nome: string): string {
  const m = nome.match(/^(\p{L}{3})\p{L}*(?:.*?(\d{2}))?$/u);
  return m ? m[1] + (m[2] ? `/${m[2]}` : "") : nome;
}

interface Area {
  x: number;
  y: number;
  l: number;
  a: number;
}
interface Pedaco {
  valor: number;
  cor: string;
  rotulo?: string;
}

class Documento {
  readonly pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  /** Title of each content page, by page number */
  private titulos = new Map<number, string>();

  constructor(
    private recursos: RecursosPdf,
    /** Period names as typed in the tabs → as shown ("JUNHO 2025" → "Junho 2025") */
    private periodos: Map<string, string>,
  ) {
    for (const [arquivo, familia, estilo, dados] of [
      ["cormorant.ttf", "Cormorant", "bold", recursos.cormorant],
      ["outfit.ttf", "Outfit", "normal", recursos.outfit],
      ["outfit-forte.ttf", "Outfit", "bold", recursos.outfitForte],
    ]) {
      this.pdf.addFileToVFS(arquivo, dados);
      this.pdf.addFont(arquivo, familia, estilo);
    }
  }

  periodo(nome: string): string {
    return this.periodos.get(nome) ?? nome;
  }

  /** Text shared with the screen, in this document's number and month formats. */
  frase(texto: string): string {
    let t = texto.replace(/(\d)\.(\d+)%/g, "$1,$2%").replace(/→/g, "para").replace(/\u00a0/g, " ");
    for (const [de, para] of this.periodos) if (de !== para) t = t.split(de).join(para);
    return t;
  }

  fonte(tamanho: number, cor: string, forte = false, familia: "Outfit" | "Cormorant" = "Outfit") {
    this.pdf.setFont(familia, forte ? "bold" : "normal").setFontSize(tamanho).setTextColor(cor);
  }

  texto(t: string, x: number, y: number, align: "left" | "center" | "right" = "left") {
    this.pdf.text(t.replace(/\u00a0/g, " "), x, y, { align });
  }

  /** The text cut to fit a width, in the current font. */
  caber(t: string, largura: number): string {
    if (this.pdf.getTextWidth(t) <= largura) return t;
    let corte = t;
    while (corte.length > 1 && this.pdf.getTextWidth(`${corte.trimEnd()}…`) > largura) corte = corte.slice(0, -1);
    return `${corte.trimEnd()}…`;
  }

  /** The text in at most two lines of a width, in the current font. */
  duasLinhas(t: string, largura: number): string[] {
    const [primeira, ...outras]: string[] = this.pdf.splitTextToSize(t.trim(), largura);
    return outras.length ? [primeira, this.caber(outras.join(" "), largura)] : [primeira];
  }

  /** Text wrapped to a width; returns the y right below it. */
  paragrafo(t: string, x: number, y: number, largura: number, entrelinha: number): number {
    const linhas: string[] = this.pdf.splitTextToSize(t.replace(/\u00a0/g, " "), largura);
    linhas.forEach((l, i) => this.pdf.text(l, x, y + i * entrelinha));
    return y + linhas.length * entrelinha;
  }

  pagina(secao: string, titulo: string, subtitulo: string) {
    this.pdf.addPage();
    this.titulos.set(this.pdf.getNumberOfPages(), secao);
    this.fonte(24, COR.verde, true, "Cormorant");
    this.texto(this.caber(titulo, UTIL), MARGEM, 32);
    this.fonte(10, COR.texto3);
    this.texto(this.caber(subtitulo, UTIL), MARGEM, 38.5);
  }

  subtitulo(t: string, x: number, y: number, largura = UTIL) {
    this.fonte(11, COR.verde, true);
    this.texto(this.caber(t, largura), x, y);
  }

  nota(t: string, x: number, y: number, largura = UTIL) {
    this.fonte(8.5, COR.texto3);
    this.paragrafo(t, x, y, largura, 4);
  }

  /** Bar from the baseline, with only its data end rounded. */
  barra({ x, y, l, a }: Area, cor: string, ponta: "cima" | "baixo" | "direita" | "esquerda" | "nenhuma") {
    if (l <= 0 || a <= 0) return;
    const r = Math.min(1, l / 2, a / 2);
    this.pdf.setFillColor(cor);
    if (ponta === "nenhuma") {
      this.pdf.rect(x, y, l, a, "F");
      return;
    }
    this.pdf.roundedRect(x, y, l, a, r, r, "F");
    if (ponta === "cima") this.pdf.rect(x, y + r, l, a - r, "F");
    if (ponta === "baixo") this.pdf.rect(x, y, l, a - r, "F");
    if (ponta === "direita") this.pdf.rect(x, y, l - r, a, "F");
    if (ponta === "esquerda") this.pdf.rect(x + r, y, l - r, a, "F");
  }

  /**
   * Columns, stacked away from zero when a category has more than one piece. The
   * total label goes on the cap only when there is a single series.
   */
  colunas(area: Area, categorias: string[], pilhas: Pedaco[][], formato: (v: number) => string, inteiros = false) {
    const { pdf } = this;
    const soma = (p: Pedaco[], sinal: 1 | -1) => p.reduce((s, x) => s + (x.valor * sinal > 0 ? x.valor : 0), 0);
    const eixo = escala(Math.min(...pilhas.map((p) => soma(p, -1))), Math.max(...pilhas.map((p) => soma(p, 1))), inteiros);
    const esquerda = 20;
    const plot = { x: area.x + esquerda, y: area.y + 5, l: area.l - esquerda, a: area.a - 13 };
    const yDe = (v: number) => plot.y + plot.a - ((v - eixo.min) / (eixo.max - eixo.min)) * plot.a;

    for (const m of eixo.marcas) {
      pdf.setDrawColor(m === 0 ? COR.ouro : COR.linha).setLineWidth(m === 0 ? 0.3 : 0.2);
      pdf.line(plot.x, yDe(m), plot.x + plot.l, yDe(m));
      this.fonte(8, COR.texto3);
      this.texto(formato(Math.abs(m)), plot.x - 2, yDe(m) + 1, "right");
    }

    const passo = plot.l / categorias.length;
    const largura = Math.min(16, passo * 0.6);
    // With many months the labels thin out instead of overlapping
    this.fonte(8.5, COR.texto2);
    const maior = (textos: string[]) => Math.max(...textos.map((t) => pdf.getTextWidth(t)));
    if (maior(categorias) > passo - 2) categorias = categorias.map(mesCurto);
    const pular = Math.max(1, Math.ceil(Math.min(maior(categorias) + 2, 24) / passo));
    let valores = pilhas.map((x) => formato(x[0].valor));
    this.fonte(9, COR.texto, true);
    // The axis already says "R$": the labels drop it when they are tight
    if (maior(valores) > passo * pular - 2) valores = valores.map((v) => v.replace("R$ ", ""));

    pilhas.forEach((pedacos, i) => {
      const centro = plot.x + passo * (i + 0.5);
      const x = centro - largura / 2;
      for (const sinal of [1, -1] as const) {
        const visiveis = pedacos.filter((p) => p.valor * sinal > 0);
        let acumulado = 0;
        visiveis.forEach((p, k) => {
          const y1 = yDe(acumulado);
          acumulado += p.valor;
          const y2 = yDe(acumulado);
          const folga = k > 0 ? 0.5 : 0; // white gap between stacked pieces
          const topo = Math.min(y1, y2) + (sinal === -1 ? folga : 0);
          const altura = Math.abs(y2 - y1) - folga;
          const ultimo = k === visiveis.length - 1;
          this.barra({ x, y: topo, l: largura, a: altura }, p.cor, ultimo ? (sinal === 1 ? "cima" : "baixo") : "nenhuma");
          if (p.rotulo && altura >= 4.5) {
            this.fonte(8.5, "#FFFFFF", true);
            if (pdf.getTextWidth(p.rotulo) < largura - 1.5) this.texto(p.rotulo, centro, topo + altura / 2 + 1.1, "center");
          }
        });
      }
      if (pedacos.length === 1 && i % pular === 0) {
        this.fonte(9, COR.texto, true);
        this.texto(valores[i], centro, yDe(Math.max(pedacos[0].valor, 0)) - 1.5, "center");
      }
      if (i % pular === 0) {
        this.fonte(8.5, COR.texto2);
        this.texto(this.caber(categorias[i], passo * pular - 1), centro, plot.y + plot.a + 5.5, "center");
      }
    });
  }

  /** Horizontal bars from a common zero; negatives go to the left of it. */
  barrasHorizontais(area: Area, linhas: { nome: string; valor: number; cor: string; rotulo: string }[], larguraNome: number) {
    const passo = Math.min(13, area.a / linhas.length);
    const espessura = Math.min(6, passo * 0.6);
    this.fonte(9, COR.texto, true);
    const rotulo = Math.max(...linhas.map((l) => this.pdf.getTextWidth(l.rotulo))) + 3;
    const min = Math.min(0, ...linhas.map((l) => l.valor));
    const max = Math.max(0, ...linhas.map((l) => l.valor));
    const x0 = area.x + larguraNome + (min < 0 ? rotulo : 0);
    const util = area.x + area.l - (max > 0 ? rotulo : 0) - x0;
    const xDe = (v: number) => x0 + ((v - min) / (max - min || 1)) * util;

    linhas.forEach((l, i) => {
      const y = area.y + passo * i + (passo - espessura) / 2;
      const meio = y + espessura / 2 + 1.1;
      this.fonte(9, COR.texto2);
      const nome = this.duasLinhas(l.nome, larguraNome - 3);
      nome.forEach((t, k) => this.texto(t, area.x, meio + (k - (nome.length - 1) / 2) * 3.8));
      this.barra(
        { x: Math.min(xDe(0), xDe(l.valor)), y, l: Math.abs(xDe(l.valor) - xDe(0)), a: espessura },
        l.cor,
        l.valor >= 0 ? "direita" : "esquerda",
      );
      this.fonte(9, COR.texto, true);
      this.texto(l.rotulo, xDe(l.valor) + (l.valor < 0 ? -1.5 : 1.5), meio, l.valor < 0 ? "right" : "left");
    });
    this.pdf.setDrawColor(COR.ouro).setLineWidth(0.3);
    this.pdf.line(xDe(0), area.y, xDe(0), area.y + passo * linhas.length);
  }

  legenda(itens: [string, string][], x: number, y: number) {
    for (const [nome, cor] of itens) {
      this.pdf.setFillColor(cor).roundedRect(x, y - 2.6, 3, 3, 0.6, 0.6, "F");
      this.fonte(9, COR.texto2);
      this.texto(nome, x + 4.5, y);
      x += this.pdf.getTextWidth(nome) + 11;
    }
  }

  cartao(area: Area, rotulo: string, valor: string, detalhe: string) {
    this.pdf.setFillColor(COR.papel).roundedRect(area.x, area.y, area.l, area.a, 2, 2, "F");
    this.fonte(9, COR.texto3);
    this.texto(this.caber(rotulo, area.l - 10), area.x + 5, area.y + 7);
    let tamanho = 19;
    this.fonte(tamanho, COR.verde, true);
    while (tamanho > 11 && this.pdf.getTextWidth(valor.replace(/\u00a0/g, " ")) > area.l - 10) {
      this.fonte(--tamanho, COR.verde, true);
    }
    this.texto(valor, area.x + 5, area.y + 16);
    this.fonte(8.5, COR.texto2);
    this.texto(this.caber(detalhe, area.l - 10), area.x + 5, area.y + 22.5);
  }

  /** Table in the document's style; returns the y right below it. */
  tabela(opcoes: {
    y: number;
    x?: number;
    largura?: number;
    colunas: string[];
    linhas: string[][];
    /** Columns of text (left aligned); all others are figures */
    textos: number[];
    larguras?: Record<number, number>;
    destacarUltima?: boolean;
    fonte?: number;
  }): number {
    const { y, x = MARGEM, largura = UTIL, colunas, linhas, textos, larguras = {}, fonte = 9 } = opcoes;
    this.fonte(fonte, COR.texto);
    const columnStyles: Record<number, Partial<Styles>> = {};
    colunas.forEach((_, i) => {
      columnStyles[i] = {
        halign: textos.includes(i) ? "left" : "right",
        ...(larguras[i] ? { cellWidth: larguras[i] } : {}),
      };
    });
    autoTable(this.pdf, {
      startY: y,
      margin: { left: x, right: LARGURA - x - largura, top: TOPO, bottom: ALTURA - BASE },
      head: [colunas],
      body: linhas.map((l) =>
        l.map((c, i) => (textos.includes(i) && larguras[i] ? this.duasLinhas(c, larguras[i] - 4).join("\n") : c.replace(/\u00a0/g, " "))),
      ),
      theme: "plain",
      styles: {
        font: "Outfit",
        fontSize: fonte,
        textColor: COR.texto,
        cellPadding: { top: 1.7, bottom: 1.7, left: 2, right: 2 },
        lineColor: COR.linha,
        lineWidth: { bottom: 0.2 },
        // Figures wrap rather than being cut: a shortened number is a wrong number
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: { fillColor: COR.verde, textColor: "#FFFFFF", fontStyle: "bold", overflow: "linebreak", valign: "middle", minCellHeight: 8 },
      columnStyles,
      didParseCell: (d) => {
        if (d.section === "head") d.cell.styles.halign = textos.includes(d.column.index) ? "left" : "right";
        if (d.section === "body" && opcoes.destacarUltima && d.row.index === linhas.length - 1) {
          d.cell.styles.fontStyle = "bold";
          d.cell.styles.fillColor = "#F4ECDC";
        }
      },
    });
    return (this.pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  }

  capa(periodo: string, meses: string, resumo: string) {
    const { pdf, recursos } = this;
    pdf.setFillColor(COR.verdeEscuro).rect(0, 0, LARGURA, ALTURA, "F");
    pdf.setFillColor(COR.verde).rect(196, 0, LARGURA - 196, ALTURA, "F");
    pdf.addImage(recursos.corujaNegativa, "PNG", 214, 58, 66, 77.6);
    pdf.addImage(recursos.assinaturaNegativa, "PNG", MARGEM + 4, 22, 58, 14.2);
    this.fonte(11, COR.ouroClaro);
    this.texto("Relatório de resultados", MARGEM + 4, 78);
    this.fonte(44, COR.creme, true, "Cormorant");
    this.texto("Análise de Clientes", MARGEM + 4, 95);
    pdf.setDrawColor(COR.ouro).setLineWidth(0.6).line(MARGEM + 4, 103, MARGEM + 40, 103);
    this.fonte(15, COR.creme);
    this.texto(this.caber(periodo, 165), MARGEM + 4, 115);
    this.fonte(11, COR.ouroClaro);
    this.texto(meses, MARGEM + 4, 122.5);
    this.fonte(11, COR.creme);
    this.paragrafo(resumo, MARGEM + 4, 137, 150, 5.6);
    this.fonte(9, COR.ouroClaro);
    this.texto(`Gerado em ${new Date().toLocaleDateString("pt-BR")}`, MARGEM + 4, 184);
    this.texto(CONTATO, MARGEM + 4, 190);
  }

  /** Header and footer of every content page, once the page count is known. */
  acabamento(periodo: string) {
    const total = this.pdf.getNumberOfPages();
    let secao = "";
    for (let n = 2; n <= total; n++) {
      this.pdf.setPage(n);
      const propria = this.titulos.get(n);
      secao = propria ?? secao;
      if (!propria) {
        this.fonte(16, COR.verde, true, "Cormorant");
        this.texto(`${secao} (continuação)`, MARGEM, 32);
      }
      this.pdf.addImage(this.recursos.corujaPositiva, "PNG", MARGEM, 9, 7.65, 9, "coruja");
      this.fonte(9, COR.texto2, true);
      this.texto("Sabores Estratégicos", MARGEM + 10.5, 14.5);
      this.fonte(9, COR.texto3);
      this.texto(this.caber(`Análise de Clientes  ·  ${periodo}`, 150), LARGURA - MARGEM, 14.5, "right");
      this.pdf.setDrawColor(COR.ouroClaro).setLineWidth(0.3);
      this.pdf.line(MARGEM, 20, LARGURA - MARGEM, 20);
      this.fonte(8.5, COR.texto3);
      this.texto(secao, MARGEM, 202);
      this.texto(`${n} de ${total}`, LARGURA - MARGEM, 202, "right");
    }
  }
}

// ---------------------------------------------------------------------------
// Conteúdo
// ---------------------------------------------------------------------------

const MAX_LINHAS = 12;
/** Months that fit as columns next to the names; the older ones stay in the Excel */
const MAX_MESES = 6;

const resto = (total: number, mostrados: number, oQue: string) =>
  total > mostrados
    ? `Mostrando ${br(mostrados)} de ${br(total)} ${oQue}. A lista completa está no relatório em Excel.`
    : "";

const movimento = (v: number | null) =>
  v === null ? "" : Math.abs(v) < 0.05 ? "estável" : v > 0 ? `subiu ${br(v, 1)}%` : `caiu ${br(-v, 1)}%`;

/** "Junho 2025" for "JUNHO 2025" or "junho 2025"; anything else stays as typed. */
function nomeDeExibicao(nome: string): string {
  const base = nome === nome.toUpperCase() ? nome.toLowerCase() : nome;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function gerarPdf(r: AnalysisResult, recursos: RecursosPdf): ArrayBuffer {
  const nomes = r.periodos.map((p) => p.nome);
  const d = new Documento(recursos, new Map(nomes.map((n) => [n, nomeDeExibicao(n)])));
  const p = (n: string) => d.periodo(n);
  const e = r.evolucaoConsolidada;
  const ultima = r.transicoes[r.transicoes.length - 1];
  const janela = `${p(e.primeiro)} a ${p(e.ultimo)}`;
  const recentes = nomes.slice(-MAX_MESES);
  const notaMeses = nomes.length > MAX_MESES ? ` Colunas dos ${MAX_MESES} meses mais recentes.` : "";

  d.pdf.setProperties({ title: `Análise de Clientes — ${janela}`, author: "Sabores Estratégicos" });
  d.pdf.setLanguage("pt-BR");

  // ---- Capa
  d.capa(
    janela,
    `${e.meses} meses analisados`,
    `${fmt(e.faturamentoTotal)} em vendas para ${plural(e.clientesDistintos, "cliente", "clientes")}, em ${plural(r.conferencia.consolidado.registrosVenda, "registro", "registros")} de venda.`,
  );

  // ---- Resumo
  const mov = movimento(e.variacaoTotal);
  d.pagina(
    "Resumo",
    mov ? `Faturamento ${mov === "estável" ? "ficou estável" : mov} no período` : "Resumo do período",
    `Comparação entre ${p(e.primeiro)} e ${p(e.ultimo)}, o primeiro e o último mês da análise.`,
  );
  const lc = (UTIL - 15) / 4;
  const retencao = e.taxaRetencaoMedia === null ? "—" : `${br(e.taxaRetencaoMedia, 0)}%`;
  (
    [
      [`Faturamento · ${p(e.ultimo)}`, fmt(e.faturamentoFinal), `${variacao(e.variacaoTotal)} desde ${p(e.primeiro)}`],
      [`Clientes · ${p(e.ultimo)}`, br(e.clientesFinal), `${br(e.clientesInicial)} em ${p(e.primeiro)}`],
      [`Ticket médio · ${p(e.ultimo)}`, fmt(e.ticketMedioFinal), `${variacao(e.variacaoTicketMedio)} desde ${p(e.primeiro)}`],
      ["Retenção média mês a mês", retencao, `${plural(e.clientesRecorrentes, "cliente", "clientes")} em todos os meses`],
    ] as const
  ).forEach(([rotulo, valor, detalhe], i) =>
    d.cartao({ x: MARGEM + i * (lc + 5), y: TOPO, l: lc, a: 27 }, rotulo, valor, detalhe),
  );
  const { positivos, negativos } = destaques(r);
  const meia = (UTIL - 10) / 2;
  (
    [
      ["O que melhorou", positivos, COR.positivo, "Nenhuma melhora relevante no período."],
      ["O que piorou", negativos, COR.negativo, "Nenhuma piora relevante no período."],
    ] as const
  ).forEach(([titulo, itens, cor, vazio], i) => {
    const x = MARGEM + i * (meia + 10);
    d.pdf.setFillColor(cor).rect(x, 83, meia, 0.8, "F");
    d.subtitulo(titulo, x, 92);
    let y = 100;
    for (const t of itens.length ? itens : [vazio]) {
      d.pdf.setFillColor(cor).circle(x + 1.2, y - 1.2, 0.8, "F");
      d.fonte(10.5, COR.texto);
      y = d.paragrafo(d.frase(t), x + 5, y, meia - 6, 5) + 3;
    }
  });

  // ---- Faturamento
  d.pagina(
    "Faturamento",
    e.melhorMes.faturamento === e.piorMes.faturamento
      ? `${fmt(e.melhorMes.faturamento)} em todos os meses`
      : `Melhor mês: ${p(e.melhorMes.nome)}, com ${fmt(e.melhorMes.faturamento)}`,
    "Faturamento de cada mês da análise.",
  );
  d.colunas(
    { x: MARGEM, y: TOPO, l: 188, a: 143 },
    nomes.map(p),
    r.evolucaoPeriodos.map((m) => [{ valor: m.faturamento, cor: COR.verde }]),
    curto,
  );
  const lado = { x: MARGEM + 200, l: UTIL - 200, a: 27 };
  d.cartao({ ...lado, y: TOPO }, "Total do período", fmt(e.faturamentoTotal), `média de ${fmt(e.faturamentoMedio)} por mês`);
  d.cartao({ ...lado, y: TOPO + 32 }, "Ritmo médio por mês", variacao(e.variacaoMediaMensal), `${e.mesesEmAlta} em alta · ${e.mesesEmQueda} em queda`);
  d.cartao({ ...lado, y: TOPO + 64 }, "Melhor mês", p(e.melhorMes.nome), fmt(e.melhorMes.faturamento));
  d.cartao({ ...lado, y: TOPO + 96 }, "Menor mês", p(e.piorMes.nome), fmt(e.piorMes.faturamento));

  // ---- Mês a mês
  d.pagina("Comparativo mês a mês", "Comparativo mês a mês", "Cada mês comparado com o anterior. Retenção: parte dos clientes do mês anterior que voltou a comprar.");
  const contagem = (v: number | null) => (v === null ? "—" : br(v));
  d.tabela({
    y: TOPO,
    colunas: ["Mês", "Faturamento", "Variação", "Movimento", "Qtd. vendida", "Clientes", "Ticket médio", "Novos", "Retornaram", "Mantidos", "Perdidos", "Retenção"],
    textos: [0, 3],
    larguras: { 0: 30 },
    linhas: r.evolucaoPeriodos.map((m) => [
      p(m.nome), fmt(m.faturamento), variacao(m.variacaoFaturamento), m.movimentacao ? MOVIMENTACAO_LABEL[m.movimentacao] : "—",
      m.quantidade.toLocaleString("pt-BR", { maximumFractionDigits: 2 }), br(m.clientes), fmt(m.ticketMedio), contagem(m.novos),
      contagem(m.retornados), contagem(m.mantidos), contagem(m.perdidos), m.taxaRetencao === null ? "—" : `${br(m.taxaRetencao)}%`,
    ]),
  });

  // ---- Clientes
  d.pagina(
    "Movimentação de clientes",
    e.clientesFinal === e.clientesInicial
      ? `Base estável: ${plural(e.clientesFinal, "cliente", "clientes")} no mês`
      : `De ${br(e.clientesInicial)} para ${br(e.clientesFinal)} clientes no mês`,
    "À esquerda, quantos clientes compraram em cada mês. À direita, quem entrou, ficou e saiu em cada passagem de mês.",
  );
  d.subtitulo("Clientes por mês", MARGEM, TOPO + 3);
  d.colunas(
    { x: MARGEM, y: TOPO + 12, l: meia, a: 128 },
    nomes.map(p),
    r.evolucaoPeriodos.map((m) => [{ valor: m.clientes, cor: COR.verde }]),
    (v) => br(v),
    true,
  );
  const xm = MARGEM + meia + 10;
  d.subtitulo("Entradas e saídas", xm, TOPO + 3);
  d.legenda(
    (["Mantidos", "Retornados", "Novos", "Perdidos"] as const).map((n) => [n, COR_MOVIMENTO[n]]),
    xm,
    TOPO + 10,
  );
  d.colunas(
    { x: xm, y: TOPO + 12, l: meia, a: 128 },
    r.transicoes.map((t) => p(t.para)),
    r.transicoes.map((t) => {
      const pedaco = (n: keyof typeof COR_MOVIMENTO, valor: number) => ({
        valor: n === "Perdidos" ? -valor : valor,
        cor: COR_MOVIMENTO[n],
        rotulo: br(valor),
      });
      return [
        pedaco("Mantidos", t.mantidos.total), pedaco("Retornados", t.retornados.total),
        pedaco("Novos", t.novos.total), pedaco("Perdidos", t.perdidos.total),
      ];
    }),
    (v) => br(v),
    true,
  );

  // ---- O que explica a variação
  if (ultima) {
    const temFuncionarios = r.transicoes.some((t) => t.ponte.funcionarios !== 0);
    d.pagina(
      "O que explica a variação",
      Math.abs(ultima.diferencaFaturamento) < 0.005
        ? `${p(ultima.para)}: mesmo faturamento de ${p(ultima.de)}`
        : `${p(ultima.para)}: ${comSinal(ultima.diferencaFaturamento)} em relação a ${p(ultima.de)}`,
      `De onde veio a diferença entre ${fmt(ultima.faturamentoDe)} e ${fmt(ultima.faturamentoPara)}.`,
    );
    const partes: [string, number][] = [
      ["Clientes novos", ultima.ponte.novos],
      ["Clientes que retornaram", ultima.ponte.retornados],
      ["Mantidos que compraram mais", ultima.ponte.expansao],
      ["Mantidos que compraram menos", ultima.ponte.contracao],
      ["Deixaram de comprar", ultima.ponte.perdidos],
      ...(ultima.ponte.funcionarios !== 0 ? [["Compras de funcionários", ultima.ponte.funcionarios] as [string, number]] : []),
    ];
    d.barrasHorizontais(
      { x: MARGEM, y: TOPO, l: UTIL, a: 62 },
      partes.map(([nome, valor]) => ({ nome, valor, cor: valor < 0 ? COR.negativo : COR.positivo, rotulo: comSinal(valor) })),
      58,
    );
    d.subtitulo("Em todas as passagens de mês", MARGEM, 119);
    const passagens = r.transicoes.slice(-8);
    const fim = d.tabela({
      y: 123,
      colunas: ["Passagem", "Novos", "Retornaram", "Compraram mais", "Compraram menos", "Deixaram de comprar", ...(temFuncionarios ? ["Funcionários"] : []), "Variação do mês"],
      textos: [0],
      larguras: { 0: 58 },
      linhas: passagens.map((t) => [
        `${p(t.de)} a ${p(t.para)}`, comSinal(t.ponte.novos), comSinal(t.ponte.retornados), comSinal(t.ponte.expansao),
        comSinal(t.ponte.contracao), comSinal(t.ponte.perdidos), ...(temFuncionarios ? [comSinal(t.ponte.funcionarios)] : []), comSinal(t.ponte.total),
      ]),
    });
    d.nota(resto(r.transicoes.length, passagens.length, "passagens de mês"), MARGEM, fim + 5);
  }

  // ---- Produtos
  const top = r.comparativoProdutos.filter((x) => x.valorAtual > 0).slice(0, 10);
  if (top.length) {
    d.pagina(
      "Produtos",
      top[0].produto.length <= 40 ? `${top[0].produto} lidera as vendas de ${p(e.ultimo)}` : `Os mais vendidos de ${p(e.ultimo)}`,
      `Os ${top.length} produtos de maior faturamento em ${p(e.ultimo)}.`,
    );
    d.barrasHorizontais(
      { x: MARGEM, y: TOPO, l: UTIL, a: 140 },
      top.map((x) => ({ nome: x.produto, valor: x.valorAtual, cor: COR.verde, rotulo: fmt(x.valorAtual) })),
      92,
    );
  }
  const produtos = r.comparativoProdutos.slice(0, MAX_LINHAS);
  d.pagina(
    "Evolução dos produtos",
    "Evolução dos produtos",
    `Faturamento por mês, sem centavos. Tendência e variação comparam ${p(e.primeiro)} com ${p(e.ultimo)}.${notaMeses}`,
  );
  let y = d.tabela({
    y: TOPO,
    colunas: ["Produto", ...recentes.map(p), "Tendência", "Variação"],
    textos: [0, recentes.length + 1],
    larguras: { 0: 78, [recentes.length + 1]: 25, [recentes.length + 2]: 20 },
    fonte: 8.5,
    linhas: produtos.map((x) => [
      x.produto, ...recentes.map((n) => reais(x.valorPorPeriodo[n] ?? 0)), TENDENCIA_LABEL[x.tendencia], variacao(x.variacaoPeriodo),
    ]),
  });
  d.nota(resto(r.comparativoProdutos.length, produtos.length, "produtos, em ordem de faturamento no último mês"), MARGEM, y + 5);

  // ---- Carteira
  const status = Object.keys(STATUS_LABEL) as StatusCarteira[];
  const quantos = (s: StatusCarteira) => r.classificacaoCarteira.filter((c) => c.status === s).length;
  const totalDe = (c: AnalysisResult["classificacaoCarteira"][number]) =>
    nomes.reduce((s, n) => s + (c.faturamentoPorPeriodo[n] ?? 0), 0);
  const maiores = [...r.classificacaoCarteira].sort((a, b) => totalDe(b) - totalDe(a)).slice(0, 9);
  d.pagina(
    "Carteira de clientes",
    `${br(quantos("ativo"))} de ${plural(r.classificacaoCarteira.length, "cliente está ativo", "clientes estão ativos")} em ${p(e.ultimo)}`,
    `Situação dos clientes e os que mais compraram no período, em valores sem centavos.${notaMeses}`,
  );
  status.forEach((s, i) =>
    d.cartao(
      { x: MARGEM + i * (lc + 5), y: TOPO, l: lc, a: 27 },
      STATUS_LABEL[s],
      br(quantos(s)),
      { ativo: "compraram no último mês", frequencia_reduzida: "1 mês sem comprar", risco_abandono: "2 a 3 meses sem comprar", inativo: "4 meses ou mais sem comprar" }[s],
    ),
  );
  y = d.tabela({
    y: TOPO + 32,
    colunas: ["Cliente", "Última compra", "Situação", ...recentes.map(p), "Total do período"],
    textos: [0, 1, 2],
    larguras: { 0: 58, 1: 21, 2: 24 },
    fonte: 8.5,
    linhas: maiores.map((c) => [
      c.nome, c.dataUltimaCompra ?? "—", STATUS_LABEL[c.status],
      ...recentes.map((n) => (c.faturamentoPorPeriodo[n] ? reais(c.faturamentoPorPeriodo[n]) : "—")), reais(totalDe(c)),
    ]),
  });
  d.nota(resto(r.classificacaoCarteira.length, maiores.length, "clientes, em ordem de compras no período"), MARGEM, y + 5);

  // ---- Entradas e saídas, nome a nome
  const entradas = r.transicoes
    .flatMap((t) => [
      ...t.novos.clientes.map((c) => ({ mes: t.para, tipo: "Novo", c })),
      ...t.retornados.clientes.map((c) => ({ mes: t.para, tipo: "Retorno", c })),
    ])
    .reverse();
  const saidas = r.transicoes.flatMap((t) => t.perdidos.clientes.map((c) => ({ mes: t.para, c }))).reverse();
  if (entradas.length || saidas.length) {
    d.pagina(
      "Quem entrou e quem saiu",
      `${plural(entradas.length, "entrada", "entradas")} e ${plural(saidas.length, "saída", "saídas")} de clientes no período`,
      "Do mês mais recente para o mais antigo. Quem saiu em um mês pode ter voltado depois.",
    );
    d.subtitulo("Entraram ou voltaram a comprar", MARGEM, TOPO + 3);
    d.subtitulo("Deixaram de comprar", xm, TOPO + 3);
    const vazia = (t: string, x: number) => {
      d.nota(t, x, TOPO + 11, meia);
      return TOPO + 11;
    };
    const fimEntradas = entradas.length
      ? d.tabela({
          y: TOPO + 7, largura: meia, colunas: ["Cliente", "Mês", "Tipo", "Receita no mês"], textos: [0, 1, 2],
          larguras: { 0: 52, 1: 28, 2: 18 }, fonte: 8.5,
          linhas: entradas.slice(0, MAX_LINHAS).map((l) => [l.c.nome, p(l.mes), l.tipo, fmt(l.c.faturamento)]),
        })
      : vazia("Nenhum cliente entrou ao longo do período.", MARGEM);
    const fimSaidas = saidas.length
      ? d.tabela({
          y: TOPO + 7, x: xm, largura: meia, colunas: ["Cliente", "Mês em que faltou", "Receita no mês anterior"], textos: [0, 1],
          larguras: { 0: 58, 1: 32 }, fonte: 8.5,
          linhas: saidas.slice(0, MAX_LINHAS).map((l) => [l.c.nome, p(l.mes), fmt(l.c.faturamento)]),
        })
      : vazia("Nenhum cliente deixou de comprar ao longo do período.", xm);
    d.nota(resto(entradas.length, MAX_LINHAS, "entradas"), MARGEM, fimEntradas + 5, meia);
    d.nota(resto(saidas.length, MAX_LINHAS, "saídas"), xm, fimSaidas + 5, meia);
  }

  // ---- Base dos dados
  const c = r.conferencia;
  const vr = r.validationReport;
  d.pagina(
    "Base dos dados",
    "De onde vêm os números",
    `Tudo foi apurado das linhas de venda da planilha enviada. ${br(vr.passedChecks)} de ${br(vr.totalChecks)} verificações aprovadas.`,
  );
  y = d.tabela({
    y: TOPO,
    colunas: ["Mês", "Clientes", "Funcionários", "Produtos", "Registros de venda", "Qtd. vendida", "Faturamento"],
    textos: [0],
    destacarUltima: true,
    linhas: [
      ...c.abas.map((a) => [
        p(a.periodo), br(a.clientesCarteira), br(a.funcionarios), br(a.produtosDistintos), br(a.registrosVenda),
        a.quantidadeTotal.toLocaleString("pt-BR", { maximumFractionDigits: 2 }), fmt(a.faturamento),
      ]),
      [
        "Período", br(c.consolidado.clientesDistintos), br(c.consolidado.funcionariosDistintos), br(c.consolidado.produtosDistintos),
        br(c.consolidado.registrosVenda), c.consolidado.quantidadeTotal.toLocaleString("pt-BR", { maximumFractionDigits: 2 }), fmt(c.consolidado.faturamento),
      ],
    ],
  });
  const avisos = [
    "Na linha do período, clientes e produtos são os distintos em todos os meses.",
    ...(r.funcionarios.length ? ["As compras de funcionários (nome iniciado por *) entram no faturamento e nos produtos, mas não na carteira de clientes."] : []),
    ...(r.inconsistencias.length || vr.diagnostics.length
      ? [`Há pontos a conferir na planilha: ${plural(r.inconsistencias.length, "inconsistência", "inconsistências")} e ${plural(vr.diagnostics.length, "diagnóstico", "diagnósticos")}, detalhados na aba Validação do relatório em Excel.`]
      : []),
    ...(r.leitura.abasIgnoradas.length ? [`Abas do arquivo que não entraram na análise: ${r.leitura.abasIgnoradas.map((a) => a.sheetName).join(", ")}.`] : []),
  ];
  d.nota(avisos.join(" "), MARGEM, y + 6);

  d.acabamento(janela);
  return d.pdf.output("arraybuffer");
}
