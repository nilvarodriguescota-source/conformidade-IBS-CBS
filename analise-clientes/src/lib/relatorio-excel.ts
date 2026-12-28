/**
 * Relatório em Excel com tudo o que a tela apresenta, uma aba por assunto.
 *
 * Nada é recalculado aqui: os números saem do mesmo AnalysisResult da tela. Vão
 * como número (não texto), com formato de moeda ou percentual, para que possam
 * ser filtrados e somados no Excel.
 */
import * as XLSX from "xlsx";
import type {
  AnalysisResult,
  ClienteCarteira,
  ClienteMovimento,
  ClientData,
  StatusCarteira,
} from "./excel-analyzer";
import {
  destaques,
  fmt,
  layerLabel,
  pct,
  MOVIMENTACAO_LABEL,
  STATUS_LABEL,
  TENDENCIA_LABEL,
} from "./apresentacao";

type Formato = "moeda" | "percentual" | "taxa" | "numero" | "texto";
interface Celula {
  valor: string | number;
  formato: Formato;
}
interface Bloco {
  titulo?: string;
  nota?: string;
  colunas: string[];
  linhas: Celula[][];
  /** The last row is the total of the table */
  total?: boolean;
  /** Shown in place of the table when there are no rows */
  vazio?: string;
}
interface Aba {
  nome: string;
  titulo: string;
  nota?: string;
  blocos: Bloco[];
}

const TRACO = "—";
const FORMATOS: Partial<Record<Formato, string>> = {
  moeda: '"R$" #,##0.00;[Red]-"R$" #,##0.00',
  percentual: "+0.00%;[Red]-0.00%;0.00%",
  taxa: "0.0%",
  numero: "#,##0.####",
};

const txt = (v: string | null | undefined): Celula => ({ valor: v || TRACO, formato: "texto" });
const numerica = (v: number | null | undefined, formato: Formato, divisor = 1): Celula =>
  v === null || v === undefined || !Number.isFinite(v)
    ? txt(null)
    : { valor: v / divisor, formato };
const num = (v: number | null | undefined) => numerica(v, "numero");
const moeda = (v: number | null | undefined) => numerica(v, "moeda");
/** The analysis carries percentages as 12.5; Excel wants 0.125. */
const perc = (v: number | null | undefined) => numerica(v, "percentual", 100);
/** A share, not a change: no sign. */
const taxa = (v: number | null | undefined) => numerica(v, "taxa", 100);

// ---------------------------------------------------------------------------
// Conteúdo
// ---------------------------------------------------------------------------

function abaResumo(r: AnalysisResult): Aba {
  const e = r.evolucaoConsolidada;
  const t = r.transicoes[r.transicoes.length - 1];
  const c = r.conferencia.consolidado;
  const vr = r.validationReport;
  const { positivos, negativos } = destaques(r);
  const erros = vr.diagnostics.filter((d) => d.severity === "error").length;
  const avisos = vr.diagnostics.filter((d) => d.severity === "warning").length;

  const naoLidas = [
    ...r.leitura.abasIgnoradas.map((a) => [txt(a.sheetName), txt(`Não foi lida como período: ${a.motivo}.`)]),
    ...r.periodos
      .filter((p) => p.clientes.size === 0)
      .map((p) => [txt(p.sheetName), txt(`${p.linhasLidas} linhas, mas nenhum cliente reconhecido — o período entra zerado.`)]),
  ];

  return {
    nome: "Resumo",
    titulo: "Análise de Clientes — Resumo",
    nota: `Período: ${e.primeiro} a ${e.ultimo} (${e.meses} ${e.meses === 1 ? "mês" : "meses"}). Relatório gerado em ${new Date().toLocaleDateString("pt-BR")}.`,
    blocos: [
      {
        titulo: `Mês atual · ${r.periodoAtual.nome}`,
        nota: t ? `Comparado com ${t.de}.` : undefined,
        colunas: ["Indicador", "Valor", "Receita", "Var. mês anterior"],
        linhas: [
          [txt("Faturamento"), moeda(r.periodoAtual.totalFaturamento), txt(null), perc(t?.variacaoFaturamento)],
          [txt("Clientes"), num(r.periodoAtual.clientesCarteira.size), moeda(r.periodoAtual.faturamentoCarteira), perc(t?.variacaoClientes)],
          ...(t
            ? [
                [txt("Clientes novos"), num(t.novos.total), moeda(t.novos.faturamento), txt(null)],
                [txt("Clientes que retornaram"), num(t.retornados.total), moeda(t.retornados.faturamento), txt(null)],
                [txt("Clientes mantidos"), num(t.mantidos.total), moeda(t.mantidos.faturamento), txt(null)],
                [txt("Deixaram de comprar"), num(t.perdidos.total), moeda(t.perdidos.faturamento), txt(null)],
              ]
            : []),
        ],
      },
      {
        titulo: `Evolução · ${e.primeiro} → ${e.ultimo}`,
        nota: `Tendência da janela: ${TENDENCIA_LABEL[e.tendencia]}.`,
        colunas: ["Indicador", e.primeiro, e.ultimo, "Variação"],
        linhas: [
          [txt("Faturamento"), moeda(e.faturamentoInicial), moeda(e.faturamentoFinal), perc(e.variacaoTotal)],
          [txt("Clientes no mês"), num(e.clientesInicial), num(e.clientesFinal), perc(e.variacaoClientes)],
          [txt("Ticket médio"), moeda(e.ticketMedioInicial), moeda(e.ticketMedioFinal), perc(e.variacaoTicketMedio)],
        ],
      },
      {
        titulo: "Resumo executivo",
        colunas: ["Indicador", "Valor", "Detalhe"],
        linhas: [
          [txt("Faturamento total da janela"), moeda(e.faturamentoTotal), txt(null)],
          [txt("Faturamento médio por mês"), moeda(e.faturamentoMedio), txt(null)],
          [txt("Variação média mensal"), perc(e.variacaoMediaMensal), txt(`${e.mesesEmAlta} em alta · ${e.mesesEmQueda} em queda`)],
          [txt("Melhor mês"), moeda(e.melhorMes.faturamento), txt(e.melhorMes.nome)],
          [txt("Pior mês"), moeda(e.piorMes.faturamento), txt(e.piorMes.nome)],
          [txt("Clientes distintos no período"), num(e.clientesDistintos), txt(null)],
          [txt(`Compraram em todos os ${e.meses} meses`), num(e.clientesRecorrentes), txt(null)],
          [txt("Entraram ao longo do período"), num(e.novosNoPeriodo), txt(null)],
          [txt("Clientes ativos no mês atual"), num(r.carteira.ativos.length), txt(null)],
          [txt("Frequência reduzida"), num(r.carteira.frequenciaReduzida.length), txt("1 mês sem comprar")],
          [txt("Perdidos"), num(r.carteira.perdidos.length), txt("2 meses ou mais sem comprar")],
          [txt("Retenção média mês a mês"), taxa(e.taxaRetencaoMedia), txt(null)],
        ],
      },
      { titulo: "O que melhorou", colunas: [], linhas: positivos.map((p) => [txt(p)]), vazio: "Nenhuma melhora relevante no período." },
      { titulo: "O que piorou", colunas: [], linhas: negativos.map((p) => [txt(p)]), vazio: "Nenhuma piora relevante no período." },
      {
        titulo: "Dados da planilha",
        colunas: ["Item", "Valor"],
        linhas: [
          [txt("Registros de venda"), num(c.registrosVenda)],
          [txt("Unidades vendidas"), num(c.quantidadeTotal)],
          [txt("Situação dos dados"), txt(vr.valid ? "Validados com sucesso" : "Inconsistências detectadas")],
          [txt("Verificações aprovadas"), txt(`${vr.passedChecks} de ${vr.totalChecks}`)],
          [txt("Erros"), num(erros)],
          [txt("Avisos"), num(avisos)],
        ],
      },
      ...(naoLidas.length
        ? [{ titulo: "Abas do arquivo que não entraram na análise", colunas: ["Aba", "Motivo"], linhas: naoLidas }]
        : []),
    ],
  };
}

function abaMesAMes(r: AnalysisResult): Aba {
  return {
    nome: "Mês a mês",
    titulo: "Comparativo mês a mês",
    nota: "Cada mês medido contra o mês anterior. Novos, retornados, mantidos e perdidos são apurados contra todo o histórico da janela.",
    blocos: [
      {
        colunas: [
          "Mês", "Faturamento", "Var. faturamento", "Movimentação", "Qtd. vendida", "Var. quantidade", "Clientes",
          "Var. clientes", "Ticket médio", "Novos", "Receita dos novos", "Retornaram", "Mantidos", "Perdidos",
          "Receita dos perdidos", "Retenção",
        ],
        linhas: r.evolucaoPeriodos.map((p) => [
          txt(p.nome), moeda(p.faturamento), perc(p.variacaoFaturamento),
          txt(p.movimentacao && MOVIMENTACAO_LABEL[p.movimentacao]), num(p.quantidade), perc(p.variacaoQuantidade),
          num(p.clientes), perc(p.variacaoClientes), moeda(p.ticketMedio), num(p.novos), moeda(p.faturamentoNovos),
          num(p.retornados), num(p.mantidos), num(p.perdidos), moeda(p.faturamentoPerdidos), taxa(p.taxaRetencao),
        ]),
      },
    ],
  };
}

function abaVariacoes(r: AnalysisResult): Aba {
  return {
    nome: "O que explica a variação",
    titulo: "De um mês para o outro — o que explica a variação",
    nota: "Quanto entrou com clientes novos e que retornaram, quanto os mantidos cresceram ou recuaram e quanto saiu com quem parou de comprar.",
    blocos: r.transicoes.map((t) => ({
      titulo: `${t.de} → ${t.para}`,
      nota:
        `Faturamento ${fmt(t.faturamentoDe)} → ${fmt(t.faturamentoPara)} (${pct(t.variacaoFaturamento)}) · ` +
        `ticket médio ${fmt(t.ticketMedioDe)} → ${fmt(t.ticketMedioPara)} (${pct(t.variacaoTicketMedio)}) · ` +
        `retenção ${t.taxaRetencao === null ? TRACO : `${t.taxaRetencao.toFixed(0)}%`} dos ${t.clientesDe} clientes de ${t.de}`,
      colunas: ["Origem da variação", "Clientes", "Receita do grupo", "Efeito no faturamento"],
      linhas: [
        [txt("Clientes novos"), num(t.novos.total), moeda(t.novos.faturamento), moeda(t.ponte.novos)],
        [txt("Clientes que retornaram"), num(t.retornados.total), moeda(t.retornados.faturamento), moeda(t.ponte.retornados)],
        [txt("Clientes mantidos"), num(t.mantidos.total), moeda(t.mantidos.faturamento), txt(null)],
        [txt("   Mantidos que compraram mais"), txt(null), txt(null), moeda(t.ponte.expansao)],
        [txt("   Mantidos que compraram menos"), txt(null), txt(null), moeda(t.ponte.contracao)],
        [txt("Deixaram de comprar"), num(t.perdidos.total), moeda(t.perdidos.faturamento), moeda(t.ponte.perdidos)],
        ...(t.ponte.funcionarios !== 0
          ? [[txt("Compras de funcionários (fora da carteira)"), txt(null), txt(null), moeda(t.ponte.funcionarios)]]
          : []),
        [txt("Variação do mês"), txt(null), txt(null), moeda(t.ponte.total)],
      ],
      total: true,
    })),
  };
}

const COLUNAS_MOVIMENTO = [
  "De", "Para", "Classificação", "Cliente", "Código", "Data da última compra", "Receita", "Fone", "Celular",
];
const linhaMovimento = (de: string, para: string, classe: string, c: ClienteMovimento) => [
  txt(de), txt(para), txt(classe), txt(c.nome), txt(c.codigoCliente), txt(c.dataUltimaCompra), moeda(c.faturamento),
  txt(c.fone), txt(c.celular),
];

/** Every product bought in the month by each of the clients. */
const blocoCompras = (titulo: string, clientes: ClientData[], vazio: string): Bloco => ({
  titulo,
  colunas: [
    "Cliente", "Código", "Data da última compra", "Fone", "Celular", "Cód. produto", "Produto", "Quantidade", "Valor total",
  ],
  linhas: clientes.flatMap((c) =>
    c.produtos.map((p) => [
      txt(c.nome), txt(c.codigoCliente), txt(c.dataUltimaCompra), txt(c.fone), txt(c.celular), txt(p.codigo),
      txt(p.produto), num(p.quantidade), moeda(p.valorTotal),
    ]),
  ),
  vazio,
});

function abaNovos(r: AnalysisResult): Aba {
  const atual = r.periodoAtual.nome;
  const { novos, retornados } = r.carteira;
  return {
    nome: "Clientes novos",
    titulo: "Clientes novos e que retornaram",
    nota: "É novo quem comprou pela primeira vez em toda a janela; quem já havia comprado e voltou depois de um intervalo aparece como retorno.",
    blocos: [
      {
        titulo: "Entradas em cada passagem de mês",
        nota: "Receita medida no mês em que o cliente entrou.",
        colunas: COLUNAS_MOVIMENTO,
        linhas: r.transicoes.flatMap((t) => [
          ...t.novos.clientes.map((c) => linhaMovimento(t.de, t.para, "Novo", c)),
          ...t.retornados.clientes.map((c) => linhaMovimento(t.de, t.para, "Retorno", c)),
        ]),
        vazio: "Nenhum cliente entrou ao longo da janela.",
      },
      blocoCompras(`Compras dos clientes novos em ${atual} (${novos.length})`, novos, `Nenhum cliente comprou pela primeira vez em ${atual}.`),
      blocoCompras(`Compras dos clientes que retornaram em ${atual} (${retornados.length})`, retornados, `Nenhum cliente retornou em ${atual}.`),
    ],
  };
}

function tabelaCarteira(clientes: ClienteCarteira[], periodos: string[]): Pick<Bloco, "colunas" | "linhas"> {
  return {
    colunas: [
      "Cliente", "Código", "Data da última compra", "Status", ...periodos, "Meses com compra", "Tendência",
      "Var. período", "Último mês com compra", "Fone", "Celular",
    ],
    linhas: clientes.map((c) => [
      txt(c.nome), txt(c.codigoCliente), txt(c.dataUltimaCompra), txt(STATUS_LABEL[c.status]),
      ...periodos.map((n) => moeda(c.faturamentoPorPeriodo[n] ?? 0)),
      num(c.totalPeriodosPresente), txt(TENDENCIA_LABEL[c.tendencia]), perc(c.variacaoPeriodo), txt(c.ultimoPeriodo),
      txt(c.fone), txt(c.celular),
    ]),
  };
}

function abaPerdidos(r: AnalysisResult): Aba {
  return {
    nome: "Clientes perdidos",
    titulo: "Clientes que deixaram de comprar",
    nota: "Quem deixou de comprar em um mês pode voltar no seguinte; é perdido quem está há 2 meses ou mais sem comprar.",
    blocos: [
      {
        titulo: `Clientes perdidos na janela (${r.carteira.perdidos.length})`,
        ...tabelaCarteira(r.carteira.perdidos, r.periodos.map((p) => p.nome)),
        vazio: "Nenhum cliente perdido nesta janela.",
      },
      {
        titulo: "Saídas em cada passagem de mês",
        nota: "Receita medida no último mês em que o cliente comprou.",
        colunas: COLUNAS_MOVIMENTO,
        linhas: r.transicoes.flatMap((t) => t.perdidos.clientes.map((c) => linhaMovimento(t.de, t.para, "Saiu", c))),
        vazio: "Nenhum cliente deixou de comprar ao longo da janela.",
      },
    ],
  };
}

function abaProdutos(r: AnalysisResult): Aba {
  const periodos = r.periodos.map((p) => p.nome);
  const e = r.evolucaoConsolidada;
  return {
    nome: "Produtos",
    titulo: "Comparativo de produtos",
    nota: `Faturamento de cada produto em todos os meses, na mesma ordem da tela (os 10 primeiros são os do gráfico Top 10). Tendência e variação do período comparam ${e.primeiro} com ${e.ultimo}; as quantidades comparam ${r.periodoAnterior.nome} com ${r.periodoAtual.nome}.`,
    blocos: [
      {
        colunas: [
          "Produto", "Código", ...periodos, "Total da janela", "Tendência", "Var. período", "Meses com venda",
          "Var. mês atual", "Qtd. anterior", "Qtd. atual", "Var. qtd.",
        ],
        linhas: r.comparativoProdutos.map((p) => [
          txt(p.produto), txt(p.codigo), ...periodos.map((n) => moeda(p.valorPorPeriodo[n] ?? 0)),
          moeda(p.valorTotalPeriodo), txt(TENDENCIA_LABEL[p.tendencia]), perc(p.variacaoPeriodo), num(p.mesesComVenda),
          perc(p.variacaoValor), num(p.qtdAnterior), num(p.qtdAtual), perc(p.variacaoQtd),
        ]),
        vazio: "Nenhum produto encontrado.",
      },
    ],
  };
}

function abaCarteira(r: AnalysisResult): Aba {
  const status = Object.keys(STATUS_LABEL) as StatusCarteira[];
  return {
    nome: "Carteira",
    titulo: "Análise de carteira",
    nota: `Períodos considerados: ${r.periodos.map((p) => p.nome).join(" → ")}`,
    blocos: [
      {
        titulo: "Clientes por status",
        colunas: ["Status", "Clientes"],
        linhas: status.map((s) => [
          txt(STATUS_LABEL[s]),
          num(r.classificacaoCarteira.filter((c) => c.status === s).length),
        ]),
      },
      {
        titulo: "Todos os clientes",
        ...tabelaCarteira(r.classificacaoCarteira, r.periodos.map((p) => p.nome)),
        vazio: "Nenhum cliente encontrado.",
      },
    ],
  };
}

function abaValidacao(r: AnalysisResult): Aba {
  const { abas, consolidado: c } = r.conferencia;
  const periodos = r.periodos.map((p) => p.nome);
  const severidade = { error: "Erro", warning: "Aviso", info: "Informação" };
  return {
    nome: "Validação",
    titulo: "Conferência e validação dos dados",
    blocos: [
      {
        titulo: "Conferência dos dados da planilha",
        nota: "Apurado somente das linhas de venda. Na linha da janela, clientes e produtos são os distintos em todos os meses.",
        colunas: ["Mês", "Clientes", "Funcionários", "Produtos", "Registros de venda", "Qtd. vendida", "Faturamento", "Linhas não lidas", "Valor não lido"],
        linhas: [
          ...abas.map((a) => [
            txt(a.periodo), num(a.clientesCarteira), num(a.funcionarios), num(a.produtosDistintos), num(a.registrosVenda),
            num(a.quantidadeTotal), moeda(a.faturamento), num(a.linhasDescartadas), moeda(a.valorDescartado),
          ]),
          [
            txt(`Janela · ${c.abas} ${c.abas === 1 ? "mês" : "meses"}`), num(c.clientesDistintos), num(c.funcionariosDistintos),
            num(c.produtosDistintos), num(c.registrosVenda), num(c.quantidadeTotal), moeda(c.faturamento),
            num(abas.reduce((s, a) => s + a.linhasDescartadas, 0)), moeda(abas.reduce((s, a) => s + a.valorDescartado, 0)),
          ],
        ],
        total: true,
      },
      {
        titulo: `Funcionários (${r.funcionarios.length})`,
        nota: "Identificados pelo asterisco (*) no início do nome. As compras entram no faturamento e nos produtos, mas não na carteira de clientes.",
        colunas: ["Funcionário", "Código", ...periodos, "Total"],
        linhas: r.funcionarios.map((f) => [
          txt(f.nome), txt(f.codigoCliente), ...periodos.map((n) => moeda(f.faturamentoPorPeriodo[n] ?? 0)), moeda(f.faturamentoTotal),
        ]),
        vazio: "Nenhum funcionário (*) encontrado no arquivo.",
      },
      { titulo: "Alertas", colunas: [], linhas: r.inconsistencias.map((m) => [txt(m)]), vazio: "Nenhuma inconsistência encontrada." },
      {
        titulo: "Diagnósticos detalhados",
        colunas: ["Severidade", "Camada", "Célula", "Campo", "Esperado", "Encontrado", "Impacto"],
        linhas: r.validationReport.diagnostics.map((d) => [
          txt(severidade[d.severity]), txt(layerLabel(d.layer)), txt(d.cellRef), txt(d.field), txt(d.expected), txt(d.actual), txt(d.impact),
        ]),
        vazio: "Nenhum diagnóstico — todos os dados são consistentes com a planilha de origem.",
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

const VERDE = "2C4233";
const borda = { style: "thin", color: { rgb: "D9D1C1" } };
const ESTILOS = {
  titulo: { font: { bold: true, sz: 16, color: { rgb: VERDE } } },
  nota: { font: { italic: true, sz: 10, color: { rgb: "626E66" } } },
  bloco: { font: { bold: true, sz: 12, color: { rgb: VERDE } } },
  cabecalho: {
    font: { bold: true, color: { rgb: "FFFFFF" } },
    fill: { patternType: "solid", fgColor: { rgb: VERDE } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
  },
  corpo: { border: { bottom: borda } },
  total: { font: { bold: true }, fill: { patternType: "solid", fgColor: { rgb: "F4ECDC" } }, border: { top: borda, bottom: borda } },
};

function formatoDe({ formato, valor }: Celula): string | undefined {
  // "#,##0.####" would print the whole number 7 as "7,"
  if (formato === "numero" && Number.isInteger(valor)) return "#,##0";
  return FORMATOS[formato];
}

function montarAba({ titulo, nota, blocos }: Aba): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const larguras: number[] = [];
  let linha = 0;
  let ultimaColuna = 0;

  const gravar = (col: number, c: Celula, s: object) => {
    ws[XLSX.utils.encode_cell({ r: linha, c: col })] = {
      t: typeof c.valor === "number" ? "n" : "s",
      v: c.valor,
      z: formatoDe(c),
      s: typeof c.valor === "number" ? { ...s, numFmt: formatoDe(c) } : s,
    };
    ultimaColuna = Math.max(ultimaColuna, col);
  };
  const solta = (texto: string, s: object) => {
    gravar(0, txt(texto), s);
    linha++;
  };
  const alargar = (col: number, tamanho: number) => {
    larguras[col] = Math.min(Math.max(larguras[col] ?? 12, tamanho + 2), 60);
  };

  solta(titulo, ESTILOS.titulo);
  if (nota) solta(nota, ESTILOS.nota);

  for (const b of blocos) {
    linha++;
    if (b.titulo) solta(b.titulo, ESTILOS.bloco);
    if (b.nota) solta(b.nota, ESTILOS.nota);
    if (b.linhas.length === 0) {
      solta(b.vazio ?? "Sem registros.", ESTILOS.nota);
      continue;
    }
    if (b.colunas.length === 0) {
      // Sentences: they run over the empty cells to the right
      for (const [c] of b.linhas) solta(`• ${c.valor}`, {});
      continue;
    }
    b.colunas.forEach((c, i) => {
      gravar(i, txt(c), ESTILOS.cabecalho);
      alargar(i, Math.min(c.length, 16));
    });
    linha++;
    b.linhas.forEach((celulas, i) => {
      const estilo = b.total && i === b.linhas.length - 1 ? ESTILOS.total : ESTILOS.corpo;
      celulas.forEach((c, col) => {
        // Text after a right-aligned number needs some air; an empty cell is centred
        const alignment =
          c.valor === TRACO ? { horizontal: "center" } : c.formato === "texto" && col > 0 ? { horizontal: "left", indent: 1 } : undefined;
        gravar(col, c, alignment ? { ...estilo, alignment } : estilo);
        alargar(col, typeof c.valor === "number" ? (c.formato === "moeda" ? fmt(c.valor).length : 9) : c.valor.length);
      });
      linha++;
    });
  }

  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(linha - 1, 0), c: ultimaColuna } });
  ws["!cols"] = Array.from({ length: ultimaColuna + 1 }, (_, i) => ({ wch: larguras[i] ?? 12 }));
  return ws;
}

export function gerarRelatorio(r: AnalysisResult): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  wb.Props = { Title: "Análise de Clientes", Company: "Sabores Estratégicos" };
  const abas = [abaResumo, abaMesAMes, abaVariacoes, abaNovos, abaPerdidos, abaProdutos, abaCarteira, abaValidacao];
  for (const montar of abas) {
    const aba = montar(r);
    XLSX.utils.book_append_sheet(wb, montarAba(aba), aba.nome);
  }
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx", compression: true });
  return out instanceof ArrayBuffer ? out : new Uint8Array(out).buffer;
}

/** "relatorio-analise-clientes-maio-a-outubro.xlsx" */
export function nomeDoRelatorio(r: AnalysisResult, extensao: "xlsx" | "pdf" = "xlsx"): string {
  const { primeiro, ultimo } = r.evolucaoConsolidada;
  const periodo = `${primeiro} a ${ultimo}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `relatorio-analise-clientes-${periodo}.${extensao}`;
}
