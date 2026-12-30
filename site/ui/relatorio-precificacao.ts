/**
 * Relatório em PDF da ferramenta Precificação (precificacao.html), nas duas formas de cálculo.
 * Só apresenta o resultado que já está na tela: nenhum cálculo de preço é feito aqui.
 * O PDF é montado no navegador; nada é enviado para fora.
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { produto } from "../config/produto.js";

export interface DadosRelatorio {
  modo: "preco" | "margem";
  produto: string;
  destaques: { rotulo: string; valor: string }[];
  notaFiscal: { rotulo: string; valor: string }[];
  /** Para onde vai o preço (parte de 0 a 1). Vazio quando a margem é negativa. */
  composicao: { chave: string; rotulo: string; parte: number; pct: string; valor: string }[];
  linhas: { rotulo: string; valor: string }[];
  totais: { rotulo: string; valor: string }[];
  informados: { rotulo: string; valor: string }[];
}

type Cor = [number, number, number];
const VERDE: Cor = [44, 66, 51];
const OURO: Cor = [150, 121, 74];
const TEXTO: Cor = [29, 41, 34];
const SUAVE: Cor = [98, 110, 102];
const LINHA: Cor = [217, 209, 193];
const FUNDO: Cor = [246, 243, 236];
const CORES: Record<string, Cor> = { custo: VERDE, tributos: OURO, variaveis: [122, 146, 131], margem: [127, 197, 150] };

async function imagem(caminho: string): Promise<string | null> {
  try {
    const dados = await (await fetch(caminho)).blob();
    return await new Promise((ok, erro) => {
      const leitor = new FileReader();
      leitor.onload = () => ok(String(leitor.result));
      leitor.onerror = erro;
      leitor.readAsDataURL(dados);
    });
  } catch {
    return null; // sem a imagem, o relatório sai só com o nome da marca
  }
}

export async function baixarRelatorio(d: DadosRelatorio): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const M = 16;
  const L = 210 - M * 2;
  const cor = (c: Cor) => doc.setTextColor(...c);
  const texto = (t: string, x: number, y: number, tamanho: number, c: Cor, estilo: "normal" | "bold" = "normal", opcoes?: { align?: "right"; maxWidth?: number }) => {
    doc.setFont("helvetica", estilo).setFontSize(tamanho);
    cor(c);
    doc.text(t, x, y, opcoes);
  };

  // Cabeçalho
  const coruja = await imagem("site/imagens/coruja-positiva-grande.png");
  if (coruja) doc.addImage(coruja, "PNG", M, 12, 11.9, 14, undefined, "FAST");
  const xMarca = coruja ? M + 16 : M;
  texto("Sabores Estratégicos", xMarca, 18, 13, VERDE, "bold");
  texto("Ferramenta Precificação", xMarca, 23.5, 9, SUAVE);
  texto(new Date().toLocaleDateString("pt-BR"), 210 - M, 18, 9, SUAVE, "normal", { align: "right" });
  doc.setDrawColor(...OURO).setLineWidth(0.4).line(M, 30, 210 - M, 30);

  // Título
  let y = 41;
  texto(d.modo === "preco" ? "Margem do preço atual" : "Preço calculado pela margem", M, y, 19, VERDE, "bold");
  y += 6.5;
  texto(d.modo === "preco" ? "Cálculo 1: parte do preço de venda e mostra quanto sobra." : "Cálculo 2: parte da margem desejada e mostra o preço de venda.", M, y, 10, SUAVE);
  if (d.produto) {
    y += 9;
    const nome = doc.setFont("helvetica", "bold").setFontSize(12).splitTextToSize(`Produto: ${d.produto}`, L) as string[];
    cor(TEXTO);
    doc.text(nome.slice(0, 2), M, y);
    y += (Math.min(nome.length, 2) - 1) * 5;
  }

  // Destaques
  y += 7;
  const vao = 4;
  const larg = (L - vao * 2) / 3;
  d.destaques.forEach((q, i) => {
    const x = M + i * (larg + vao);
    doc.setFillColor(...(i === 0 ? VERDE : FUNDO)).roundedRect(x, y, larg, 22, 2.5, 2.5, "F");
    texto(q.rotulo, x + 5, y + 7.5, 8.5, i === 0 ? [234, 221, 194] : SUAVE);
    texto(q.valor, x + 5, y + 16.5, 16, i === 0 ? [255, 255, 255] : VERDE, "bold");
  });
  y += 30;
  d.notaFiscal.forEach((q, i) => {
    const x = M + i * (larg + vao);
    texto(q.rotulo, x, y, 8.5, SUAVE);
    texto(q.valor, x, y + 5.5, 11.5, TEXTO, "bold");
  });
  y += 15;

  // Composição do preço
  if (d.composicao.length) {
    texto("Para onde vai o preço de venda", M, y, 12, VERDE, "bold");
    y += 4;
    let x = M;
    for (const p of d.composicao.filter((c) => c.parte > 1e-9)) {
      doc.setFillColor(...(CORES[p.chave] ?? SUAVE)).rect(x, y, Math.max(p.parte * L - 0.5, 0.2), 8, "F");
      x += p.parte * L;
    }
    y += 14;
    d.composicao.forEach((p, i) => {
      const cx = M + (i % 2) * (L / 2 + 3);
      const cy = y + Math.floor(i / 2) * 6.5;
      doc.setFillColor(...(CORES[p.chave] ?? SUAVE)).circle(cx + 1.4, cy - 1.2, 1.4, "F");
      texto(p.rotulo, cx + 5, cy, 9, TEXTO);
      texto(`${p.pct}  ·  ${p.valor}`, cx + L / 2 - 5, cy, 9, TEXTO, "bold", { align: "right" });
    });
    y += Math.ceil(d.composicao.length / 2) * 6.5 + 5;
  }

  // Cálculo com muitos itens: linhas mais juntas, para caber numa página
  const folga = d.linhas.length > 7 ? 1.15 : 1.9;
  const base = {
    margin: { left: M, right: M, bottom: 22 },
    theme: "plain" as const,
    styles: { font: "helvetica", fontSize: 9.5, cellPadding: { top: folga, bottom: folga, left: 2.5, right: 2.5 }, textColor: TEXTO, lineColor: LINHA, lineWidth: { bottom: 0.15 } },
    headStyles: { fillColor: VERDE, textColor: [255, 255, 255] as Cor, fontStyle: "bold" as const },
    columnStyles: { 1: { halign: "right" as const } },
    didParseCell: (c: { section: string; column: { index: number }; cell: { styles: { halign: string } } }) => {
      if (c.section === "head" && c.column.index === 1) c.cell.styles.halign = "right";
    },
  };
  const fim = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  autoTable(doc, {
    ...base,
    startY: y,
    head: [["Formação de preços", "Valor"]],
    body: [...d.linhas, ...d.totais].map((l) => [l.rotulo, l.valor]),
    didParseCell: (c) => {
      base.didParseCell(c as never);
      if (c.section === "body" && c.row.index >= d.linhas.length && c.row.index < d.linhas.length + 2) {
        c.cell.styles.fontStyle = "bold";
        c.cell.styles.fillColor = FUNDO;
      }
    },
    rowPageBreak: "avoid",
  });

  // Dados informados em duas colunas de rótulo e valor
  const pares: string[][] = [];
  for (let i = 0; i < d.informados.length; i += 2) {
    const a = d.informados[i]!;
    const b = d.informados[i + 1];
    pares.push([a.rotulo, a.valor, b?.rotulo ?? "", b?.valor ?? ""]);
  }
  autoTable(doc, {
    ...base,
    startY: fim() + (d.linhas.length > 7 ? 4 : 7),
    head: [[{ content: "Dados informados", colSpan: 4 }]],
    body: pares,
    columnStyles: { 0: { cellWidth: L * 0.32 }, 1: { cellWidth: L * 0.16, halign: "right" }, 2: { cellWidth: L * 0.36, cellPadding: { top: folga, bottom: folga, left: 9, right: 2.5 } }, 3: { cellWidth: L * 0.16, halign: "right" } },
    didParseCell: () => undefined,
    pageBreak: "avoid",
  });

  // Rodapé em todas as páginas
  const paginas = doc.getNumberOfPages();
  const contato = [produto.contato.emailSuporte, produto.contato.instagram && `@${produto.contato.instagram}`].filter(Boolean).join("  ·  ");
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINHA).setLineWidth(0.2).line(M, 280, 210 - M, 280);
    texto("Simulação para apoio à decisão. Confira as alíquotas do produto e do estado com a sua contabilidade.", M, 284.5, 7.5, SUAVE);
    texto(contato, M, 288.5, 7.5, SUAVE);
    if (paginas > 1) texto(`${p} de ${paginas}`, 210 - M, 288.5, 7.5, SUAVE, "normal", { align: "right" });
  }

  const slug = d.produto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  doc.setProperties({ title: `Precificação${d.produto ? ` - ${d.produto}` : ""}`, author: "Sabores Estratégicos" });
  doc.save(`precificacao-${d.modo === "preco" ? "calculo-1" : "calculo-2"}${slug ? `-${slug}` : ""}.pdf`);
}
