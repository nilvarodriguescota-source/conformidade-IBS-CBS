/**
 * Página Precificação (site/servicos/precificacao.ts): os números da planilha
 * "Formação de Preços – RTC" (aba 1 pelo preço, aba 2 pela margem) com os valores de exemplo dela.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { fatorDiario, margemMaxima, margemPeloPreco, precoPelaMargem, type Aliquotas, type Financeiro } from "../site/servicos/precificacao.js";

const aliquotas: Aliquotas = { creditoIcms: 0.18, debitoIcms: 0.18, comissao: 0, pis: 0, cofins: 0, irpj: 0, csll: 0, frete: 0, outros: 0, cbs: 0.088 };
const semPrazo: Financeiro = { custoMensalPct: 1.14, prazoRecebimento: 0, prazoPagamento: 0 };
const perto = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);

test("aba 1: preço R$ 15,50 e custo R$ 10,00 dão margem de R$ 4,3087 (27,80%)", () => {
  const r = margemPeloPreco(15.5, 10, aliquotas, semPrazo);
  const v = Object.fromEntries(r.linhas.map((l) => [l.chave, l.valor]));
  perto(v.creditoIcms!, 1.8);
  perto(v.debitoIcms!, -2.79);
  perto(r.cbs, (15.5 - 2.79) * 0.088); // 1,11848, por fora
  perto(v.icmsCbs!, -r.cbs * 0.18);
  perto(r.margem, 15.5 - 10 + 1.8 - 2.79 - 1.11848 * 0.18);
  perto(r.margemPct, r.margem / 15.5);
  perto(r.precoNotaFiscal, 15.5 + r.cbs);
});

test("aba 2: custo R$ 10,00 e margem de 27,8% dão o preço da planilha (≈ R$ 15,5007)", () => {
  const r = precoPelaMargem(10, 0.278, aliquotas, semPrazo)!;
  perto(r.precoVenda, 8.2 / (1 - 0.278 - 0.18 - 0.82 * 0.088 * 0.18));
  perto(r.margemPct, 0.278);
});

test("as abas são inversas, também com PIS/COFINS, comissão e prazos", () => {
  const a: Aliquotas = { ...aliquotas, pis: 0.0065, cofins: 0.03, comissao: 0.03, frete: 0.02, outros: 0.01, irpj: 0.012, csll: 0.0108 };
  const fin: Financeiro = { custoMensalPct: 1.14, prazoRecebimento: 30, prazoPagamento: 45 };
  const r = precoPelaMargem(42, 0.2, a, fin)!;
  perto(r.margemPct, 0.2);
  perto(margemPeloPreco(r.precoVenda, 42, a, fin).margem, r.margem);
  perto(fatorDiario(1.14) ** 30, 1.0114);
});

test("margem inalcançável devolve null", () => {
  assert.equal(precoPelaMargem(10, margemMaxima(aliquotas, semPrazo), aliquotas, semPrazo), null);
  assert.equal(precoPelaMargem(10, 0.9, aliquotas, semPrazo), null);
});
