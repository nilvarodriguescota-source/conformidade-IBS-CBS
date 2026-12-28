import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import * as XLSX from "xlsx";
import Index from "../pages/Index";
import { analyzeWorkbook } from "../lib/excel-analyzer";
import { lerCabecalhoCliente } from "../lib/sheet-discovery";
import { gerarRelatorio, nomeDoRelatorio } from "../lib/relatorio-excel";
import { montarArquivo } from "./relatorio-fixture";

const item = (qtd: number) => [{ codigo: "10", produto: "PAO", qtd, preco: 2 }];
const cli = (codigo: string, nome: string, qtd: number, fone?: string) => ({ codigo, nome, itens: item(qtd), fone });

// ALFA buys always; BETA leaves in July and is lost by August; GAMA is new in
// August; DELTA skips July and returns; *ANA is an employee.
const analise = analyzeWorkbook(
  montarArquivo({
    "JUNHO 2025": { clientes: [cli("1", "ALFA", 100), cli("2", "BETA", 50, "3333-1010"), cli("4", "DELTA", 5)] },
    "JULHO 2025": { clientes: [cli("1", "ALFA", 120)] },
    "AGOSTO 2025": { clientes: [cli("1", "ALFA", 90), cli("3", "GAMA", 30), cli("4", "DELTA", 7), cli("9", "*ANA", 4)] },
  }),
);

const wb = XLSX.read(gerarRelatorio(analise), { type: "array" });
const linhas = (aba: string) => XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets[aba], { header: 1 });
const linha = (aba: string, ...inicio: (string | number)[]) =>
  linhas(aba).find((l) => inicio.every((v, i) => l[i] === v));

describe("relatório em Excel", () => {
  it("traz uma aba por assunto", () => {
    expect(wb.SheetNames).toEqual([
      "Resumo", "Mês a mês", "O que explica a variação", "Clientes novos", "Clientes perdidos", "Produtos", "Carteira", "Validação",
    ]);
  });

  it("repete os números da análise, como número", () => {
    const [jun, jul, ago] = analise.evolucaoPeriodos;
    for (const p of [jun, jul, ago]) expect(linha("Mês a mês", p.nome)?.[1]).toBeCloseTo(p.faturamento, 2);
    expect(linha("Mês a mês", jul.nome)?.[2]).toBeCloseTo(jul.variacaoFaturamento! / 100, 6);
    expect(linha("Mês a mês", jul.nome)?.[15]).toBeCloseTo(jul.taxaRetencao! / 100, 6);
    expect(linha("Resumo", "Faturamento total da janela")?.[1]).toBeCloseTo(812, 2);
    expect(linha("Validação", "Janela · 3 meses")?.[6]).toBeCloseTo(812, 2);
    expect(linha("Produtos", "PAO")?.slice(2, 6)).toEqual([310, 240, 262, 812]);
  });

  it("fecha a ponte da variação de cada mês", () => {
    const totais = linhas("O que explica a variação").filter((l) => l[0] === "Variação do mês").map((l) => l[3]);
    expect(totais).toEqual([-70, 22]);
  });

  it("lista quem entrou, voltou, saiu e os funcionários", () => {
    const [, jul, ago] = analise.periodos.map((p) => p.nome);
    expect(linha("Clientes novos", jul, ago, "Novo", "GAMA")).toBeDefined();
    expect(linha("Clientes novos", jul, ago, "Retorno", "DELTA")).toBeDefined();
    expect(linha("Clientes perdidos", "BETA", "2")).toContain("3333-1010");
    expect(linhas("Carteira").filter((l) => ["ALFA", "BETA", "GAMA", "DELTA"].includes(String(l[0])))).toHaveLength(4);
    expect(linha("Validação", "*ANA")).toBeDefined();
  });

  it("dá ao arquivo o nome do período", () => {
    expect(nomeDoRelatorio(analise)).toMatch(/^relatorio-analise-clientes-junho[a-z0-9-]*-a-agosto[a-z0-9-]*\.xlsx$/);
  });
});

describe("planilha-modelo", () => {
  const bytes = readFileSync("src/assets/modelo-planilha-vendas.xlsx");
  const modelo = analyzeWorkbook(new Uint8Array(bytes).buffer);

  it("é lida inteira pela própria ferramenta", () => {
    expect(modelo.periodos).toHaveLength(6);
    expect(modelo.leitura.abasIgnoradas).toEqual([]);
    expect(modelo.inconsistencias).toEqual([]);
    for (const p of modelo.periodos) expect(p.totalFaturamento).toBeCloseTo(1594.28, 2);
  });

  it("separa o nome dos campos mesmo sem espaço antes do traço", () => {
    for (const c of modelo.classificacaoCarteira) {
      expect(c.nome).not.toMatch(/compra|fone|celular/i);
      expect(c.dataUltimaCompra).toMatch(/^\d\d\/\d\d\/\d{4}$/);
      expect(c.celular).toBeDefined();
    }
    const r = lerCabecalhoCliente(["Cliente: 7 - PADARIA AB-10- Data da última compra: 05/11/2026- Fone: 3333-1010"]);
    expect(r).toMatchObject({ nome: "PADARIA AB-10", dataUltimaCompra: "05/11/2026", fone: "3333-1010" });
  });

  it("fica disponível para baixar na tela inicial", () => {
    render(<Index />);
    expect(screen.getByRole("link", { name: /Opção 1/ })).toHaveAttribute("download", "modelo-planilha-vendas.xlsx");
    expect(screen.getByRole("link", { name: /Opção 2/ })).toHaveAttribute("download", "modelo-planilha-vendas-opcao-2.xlsx");
    expect(screen.queryByRole("button", { name: "Baixar relatório" })).toBeNull();
  });
});
