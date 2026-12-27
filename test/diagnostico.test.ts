import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calcular, cargaPorParcelaPj, creditoPorMil, entradaVazia, parametrosPadrao, TRIBUTOS, viradaHibrido, viradaLucroReal, type Entrada, type Parametros } from "../src/diagnostico/calculo.js";
import { converterPlanilha } from "../src/diagnostico/importar.js";
import { cenarios, montarParecer, textoVirada } from "../src/diagnostico/parecer.js";

interface Caso {
  entrada: Entrada; parametros: Partial<Parametros>;
  planilha: {
    situacao: string; melhor: string; segundo: string; menorImposto: string; vantagem: number; economia: number | null; fatorR: number; lucroReal: number;
    tributos: number[][]; totais: (number | null)[]; comparaveis: (number | null)[]; posicoes: (number | null)[]; creditoPorMil: (number | null)[];
    curva: (number | null)[][]; textoVirada: string;
  };
}
const casos: Caso[] = JSON.parse(readFileSync("test/fixtures/diagnostico/cenarios.json", "utf8"));

function perto(obtido: number | null, esperado: number | null, onde: string) {
  if (obtido == null || esperado == null) return assert.equal(obtido, esperado, onde);
  assert.ok(Math.abs(obtido - esperado) <= 0.005 + Math.abs(esperado) * 1e-9, `${onde}: sistema ${obtido} x planilha ${esperado}`);
}

for (const [n, caso] of casos.entries()) {
  test(`diagnóstico: cenário ${n + 1} igual à planilha`, () => {
    const p = { ...parametrosPadrao(), ...caso.parametros }, r = calcular(caso.entrada, p), x = caso.planilha;
    assert.equal(r.situacao, x.situacao);
    r.regimes.forEach((g, i) => {
      perto(g.elegivel ? g.total : null, x.totais[i]!, `${g.regime} total`);
      perto(g.elegivel ? g.comparavel : null, x.comparaveis[i]!, `${g.regime} comparável`);
      assert.equal(g.posicaoComparavel, x.posicoes[i], `${g.regime} posição`);
      if (g.elegivel) TRIBUTOS.forEach(([id, nome], j) => perto(g.tributos[id], x.tributos[i]![j]!, `${g.regime} ${nome}`));
    });
    assert.equal(r.melhor?.regime, x.melhor);
    assert.equal(r.segundo?.regime ?? "-", x.segundo);
    assert.equal(r.menorImposto?.regime, x.menorImposto);
    perto(r.vantagem, x.vantagem, "vantagem");
    perto(r.economia, x.economia, "economia");
    perto(r.lucroReal, x.lucroReal, "lucro");
    perto(r.fatorR, x.fatorR, "fator R");
    creditoPorMil(caso.entrada, p, r).forEach((v, i) => perto(v, x.creditoPorMil[i]!, `crédito por mil ${i}`));
    cargaPorParcelaPj(caso.entrada, r).forEach((l, i) => l.cargas.forEach((v, j) => perto(v, x.curva[i]![j]!, `curva ${i}/${j}`)));
    const v = viradaHibrido(caso.entrada, r);
    const esperado = { "nao-se-aplica": "Não se aplica", sempre: "já compensa", nunca: "não compensa", virada: "a partir de" }[v.tipo];
    assert.ok(x.textoVirada.includes(esperado), `${v.tipo} x ${x.textoVirada}`);
  });
}

test("diagnóstico: os cenários cobrem todos os regimes elegíveis e a perda de elegibilidade", () => {
  const melhores = new Set(casos.map((c) => c.planilha.melhor));
  assert.ok(melhores.size >= 3, [...melhores].join());
  assert.ok(casos.some((c) => c.planilha.totais[2] == null) && casos.some((c) => c.planilha.totais[0] == null));
});

test("diagnóstico: percentuais que não fecham e receita zerada pedem revisão", () => {
  const e = entradaVazia(), p = parametrosPadrao();
  assert.equal(calcular(e, p).situacao, "Informe as receitas");
  e.receitas.comercio = 1000; e.clientes.pf = 0.5;
  assert.match(calcular(e, p).situacao, /100%/);
});

test("diagnóstico: no lucro de virada, Lucro Real e Presumido custam o mesmo", () => {
  const e = entradaVazia(), p = parametrosPadrao();
  e.receitas.comercio = 6_000_000; e.gastos.comprasInternas = 3_000_000; e.gastos.demais = 2_500_000; e.fornecedores.demaisCreditoPis = 1;
  const r = calcular(e, p), v = viradaLucroReal(e, p, r);
  assert.ok(v.lucro != null && v.lucro > 0);
  assert.ok(Math.abs(v.totalReal(v.lucro) - r.regimes[0]!.total) < 0.01);
});

test("diagnóstico: o parecer sai completo em todos os cenários e avisa sobre o prazo do Simples", () => {
  let avisos = 0;
  for (const c of casos) {
    const p = { ...parametrosPadrao(), ...c.parametros }, r = calcular(c.entrada, p), par = montarParecer(c.entrada, p, r);
    const texto = JSON.stringify(par) + textoVirada(c.entrada, r);
    assert.doesNotMatch(texto, /NaN|undefined|Infinity/);
    assert.ok(par.passos.length >= 3);
    assert.equal(cenarios(c.entrada, p)[0]!.resultado.melhor!.regime, r.melhor!.regime);
    const foraDoSimples = !c.entrada.regimeAtual.startsWith("SIMPLES") && r.melhor!.regime.startsWith("SIMPLES");
    assert.equal(par.pontos.some((x) => x.titulo.startsWith("Prazo do Simples")), foraDoSimples);
    if (foraDoSimples) avisos++;
  }
  assert.ok(avisos > 0);
});

test("diagnóstico: arquivo que não é a planilha é recusado, e texto em campo numérico aponta a célula", () => {
  assert.throws(() => converterPlanilha({}, {}), /não é a planilha/);
  assert.throws(() => converterPlanilha({ C1: "1. Entrada de Dados", J5: "Salários", H5: "abc" }, {}), /H5/);
});
