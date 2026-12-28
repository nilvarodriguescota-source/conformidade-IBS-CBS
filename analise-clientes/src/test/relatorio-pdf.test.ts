import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeWorkbook } from "../lib/excel-analyzer";
import { gerarPdf } from "../lib/relatorio-pdf";
import { montarArquivo, type AbaFixture } from "./relatorio-fixture";

const ler = (nome: string) => readFileSync(`src/assets/pdf/${nome}`).toString("base64");
const recursos = {
  cormorant: ler("cormorant-700.ttf"),
  outfit: ler("outfit-400.ttf"),
  outfitForte: ler("outfit-600.ttf"),
  assinaturaNegativa: ler("assinatura-negativa.png"),
  corujaNegativa: ler("coruja-negativa.png"),
  corujaPositiva: ler("coruja-positiva.png"),
};

/** PASTA_PDF=/tmp/x npm test -- relatorio-pdf keeps the files, to look at them. */
const gerar = (nome: string, buffer: ArrayBuffer) => {
  const pdf = Buffer.from(gerarPdf(analyzeWorkbook(buffer), recursos));
  if (process.env.PASTA_PDF) writeFileSync(`${process.env.PASTA_PDF}/${nome}.pdf`, pdf);
  return { inicio: pdf.subarray(0, 5).toString(), paginas: pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g)?.length };
};

const MESES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
/** Many clients coming and going, long names, large values, employees. */
function carteiraGrande(meses: number, clientes: number): Record<string, AbaFixture> {
  return Object.fromEntries(
    MESES.slice(0, meses).map((m, i) => [
      `${m} 2026`,
      {
        clientes: Array.from({ length: clientes }, (_, k) => k)
          .filter((k) => k === 0 || (k * 7 + i * 3) % 5 !== 0)
          .map((k) => ({
            codigo: String(100 + k),
            nome: k === 1 ? "*FUNCIONARIA ANA" : `COMERCIO DE ALIMENTOS E PANIFICACAO ${k} LTDA ME`,
            itens: [0, 1, 2].map((j) => ({
              codigo: String((k + j) % 25),
              produto: `PÃO DE FORMA ARTESANAL COM GRÃOS E CASTANHAS SABOR ${(k + j) % 25} - 54 UND`,
              qtd: 10 + ((k * 3 + i * 5 + j) % 40),
              preco: 12.5 + ((k + j) % 25),
            })),
          })),
      },
    ]),
  );
}

describe("relatório em PDF", () => {
  // The templates have no client coming or going, so that page is left out
  it("sai completo com cada planilha-modelo", () => {
    for (const nome of ["modelo-planilha-vendas", "modelo-planilha-vendas-opcao-2"]) {
      const r = gerar(nome, new Uint8Array(readFileSync(`src/assets/${nome}.xlsx`)).buffer);
      expect(r).toEqual({ inicio: "%PDF-", paginas: 10 });
    }
  });

  it("mantém uma página por assunto com muitos clientes e doze meses", () => {
    expect(gerar("grande", montarArquivo(carteiraGrande(12, 80))).paginas).toBe(11);
    expect(gerar("medio", montarArquivo(carteiraGrande(4, 30))).paginas).toBe(11);
  });

  it("não quebra quando o último mês não tem vendas", () => {
    const abas = carteiraGrande(2, 4);
    abas["MARÇO 2026"] = { clientes: [] };
    expect(gerar("vazio", montarArquivo(abas)).inicio).toBe("%PDF-");
  });
});
