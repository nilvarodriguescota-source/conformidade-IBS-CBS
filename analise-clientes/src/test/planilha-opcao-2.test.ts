import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { analyzeWorkbook } from "../lib/excel-analyzer";
import { gerarRelatorio } from "../lib/relatorio-excel";

type Linha = (string | number | null)[];
const CAB: Linha = ["Código", "cliente", "última compra", "Descrição", "UN", "Qtd. venda", "Preço médio venda", "Venda bruta"];
const cli = (codigo: string | number | null, nome: string | null, data: string | number | null = null): Linha => [
  codigo, nome, data, null, null, null, null, null,
];
const venda = (codigo: number, produto: string, qtd: number, preco: number, nome: string | null = null): Linha => [
  codigo, nome, null, produto, "CX", qtd, preco, qtd * preco,
];
const analisar = (abas: Record<string, Linha[]>) => {
  const wb = XLSX.utils.book_new();
  for (const [nome, linhas] of Object.entries(abas)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([CAB, ...linhas]), nome);
  }
  return analyzeWorkbook(new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" })).buffer);
};
const base = [cli(1, "ALFA", "01/05/2026"), venda(10, "PAO", 2, 5)];

describe("planilha-modelo · opção 2", () => {
  const r = analyzeWorkbook(
    new Uint8Array(readFileSync("src/assets/modelo-planilha-vendas-opcao-2.xlsx")).buffer,
  );

  it("lê os seis meses, sem contar a linha de total", () => {
    expect(r.periodos.map((p) => p.nome)).toEqual(["maio", "junho", "julho", "agosto", "setembro", "outubro"]);
    for (const p of r.periodos) {
      expect(p.totalFaturamento).toBeCloseTo(1268.63, 2);
      expect(p.leituraAba.quantidadeTotal).toBe(11);
      expect(p.produtosLidos).toBe(5);
    }
    expect(r.inconsistencias).toEqual([]);
    expect(r.validationReport.diagnostics).toEqual([]);
  });

  it("traz código, nome e última compra; o telefone fica sem informação", () => {
    const lidos = r.classificacaoCarteira.map((c) => [c.codigoCliente, c.nome, c.dataUltimaCompra, c.fone, c.celular]);
    expect(lidos).toEqual([
      ["59414260248", "AAAAAAAAAAAAAAAA", "07/10/2026", undefined, undefined],
      ["59414260236", "BBBBBBBBBBB", "20/10/2026", undefined, undefined],
      ["59414260228", "CCCCCCCCCCCC", "05/11/2026", undefined, undefined],
    ]);
  });

  it("gera o relatório, com um traço no que falta", () => {
    const wb = XLSX.read(gerarRelatorio(r), { type: "array" });
    const linhas = XLSX.utils.sheet_to_json<Linha>(wb.Sheets["Carteira"], { header: 1 });
    expect(linhas.find((l) => l[0] === "BBBBBBBBBBB")?.slice(-2)).toEqual(["—", "—"]);
  });
});

describe("opção 2 preenchida à mão", () => {
  it("acompanha entrada, saída e funcionários", () => {
    const r = analisar({
      junho: [...base, cli(2, "BETA"), venda(10, "PAO", 1, 5)],
      julho: [...base, cli(3, "GAMA"), venda(11, "BOLO", 1, 30), cli(9, "*ANA"), venda(10, "PAO", 1, 5)],
    });
    const [t] = r.transicoes;
    expect(t.novos.clientes.map((c) => c.nome)).toEqual(["GAMA"]);
    expect(t.perdidos.clientes.map((c) => c.nome)).toEqual(["BETA"]);
    expect(r.funcionarios.map((f) => f.nome)).toEqual(["*ANA"]);
    expect(r.periodoAtual.totalFaturamento).toBe(45);
  });

  it("não trata o total escrito na coluna do cliente como cliente", () => {
    const total: Linha = [null, "TOTAL GERAL", null, null, null, 2, null, 10];
    const r = analisar({ junho: [...base, total], julho: [...base, total] });
    expect(r.conferencia.consolidado).toMatchObject({ clientesDistintos: 1, faturamento: 20 });
  });

  it("aceita o cliente repetido, ou escrito, na linha do produto", () => {
    const linhas = [...base, venda(11, "BOLO", 1, 30, "ALFA"), venda(10, "PAO", 1, 5, "BETA"), venda(11, "BOLO", 1, 30, "BETA")];
    const r = analisar({ junho: linhas, julho: linhas });
    const total = Object.fromEntries([...r.periodoAtual.clientes.values()].map((c) => [c.nome, c.totalGeral]));
    expect(total).toEqual({ ALFA: 40, BETA: 35 });
  });

  it("não soma a outro cliente as vendas de quem está sem nome", () => {
    const linhas = [...base, cli(7, null, "02/05/2026"), venda(11, "BOLO", 1, 30)];
    const r = analisar({ junho: linhas, julho: linhas });
    expect([...r.periodoAtual.clientes.values()].map((c) => [c.codigoCliente, c.totalGeral])).toEqual([["1", 10], ["7", 30]]);
  });

  it("não usa a última compra como mês da aba", () => {
    const r = analisar({ Plan1: base, Plan2: base });
    expect(r.periodos.map((p) => p.nome)).toEqual(["Plan1", "Plan2"]);
  });
});
