/**
 * Gráficos em SVG, usados na tela e no relatório. Cada marca leva `data-dica` com o texto da dica
 * (linhas separadas por \n), exibido por app.ts com textContent.
 * Cor segue o regime ou o grupo de tributo, nunca a posição. Paletas validadas para daltonismo.
 */
import { GRUPOS, REGIMES, TRIBUTOS, type Entrada, type Parametros, type Regime, type Resultado, type ResultadoRegime } from "../../src/diagnostico/calculo.js";
import { cargaPorParcelaPj, viradaLucroReal } from "../../src/diagnostico/calculo.js";
import { NOME, pct, reais } from "../../src/diagnostico/parecer.js";

export const COR: Record<Regime, string> = { "LUCRO PRESUMIDO": "#B8862F", "LUCRO REAL": "#1F7A4D", "SIMPLES NACIONAL": "#3F6FB5", "SIMPLES HÍBRIDO": "#C0502F" };
export const COR_GRUPO: Record<string, string> = { consumo: "#00918C", vendas: "#C9773A", lucro: "#5667B8", folha: "#A8476B", das: "#7F8F2A" };
const TINTA = "#1D2922", TINTA2 = "#46544B", TINTA3 = "#626E66", GRADE = "#E6E0D3", FUNDO = "#FFFDF9", NEUTRO = "#8A958D", RISCO = "#A53E33", VERDE = "#2C4233";

export const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number) => (Math.round(v * 100) / 100).toString();
export const curto = (v: number) => {
  const a = Math.abs(v), s = v < 0 ? "-" : "";
  const f = (x: number, c: number) => x.toLocaleString("pt-BR", { maximumFractionDigits: c, minimumFractionDigits: 0 });
  return a >= 999_500 ? `${s}R$ ${f(a / 1e6, 2)} mi` : a >= 10_000 ? `${s}R$ ${f(a / 1e3, 0)} mil` : `${s}R$ ${f(a, 0)}`;
};
const texto = (x: number, y: number, t: string, o: { a?: string; c?: string; t?: number; p?: number } = {}) =>
  `<text x="${n(x)}" y="${n(y)}" text-anchor="${o.a ?? "start"}" fill="${o.c ?? TINTA2}" font-size="${o.t ?? 12}" font-weight="${o.p ?? 400}">${esc(t)}</text>`;
const svg = (l: number, a: number, rotulo: string, miolo: string) =>
  `<svg class="grafico" viewBox="0 0 ${l} ${a}" role="img" aria-label="${esc(rotulo)}" xmlns="http://www.w3.org/2000/svg">${miolo}</svg>`;
/** Largura do desenho: menor na tela, para o texto não encolher em meia coluna. */
let L = 680;
export const definirLargura = (v: number) => { L = v; };
const larguraTexto = (t: string, tam: number) => t.length * tam * 0.56;

/** Barra horizontal: quadrada na base, 4px de raio na ponta. */
function barra(x: number, y: number, l: number, a: number, cor: string, dica: string, o: { ponta?: boolean; op?: number } = {}) {
  if (l <= 0) return "";
  const r = o.ponta === false ? 0 : Math.min(4, l);
  return `<path d="M${n(x)} ${n(y)}h${n(l - r)}q${r} 0 ${r} ${r}v${n(a - 2 * r)}q0 ${r} ${-r} ${r}h${n(-(l - r))}z" fill="${cor}" fill-opacity="${o.op ?? 1}" data-dica="${esc(dica)}"/>`;
}
/** Marcas redondas do eixo. */
function eixo(min: number, max: number, alvo = 5) {
  const bruto = (max - min) / alvo || 1, pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((x) => x >= bruto)!;
  const marcas: number[] = [];
  for (let v = Math.floor(min / passo) * passo; v <= max + passo * 0.999; v += passo) marcas.push(Math.abs(v) < passo / 1e6 ? 0 : v);
  return marcas;
}
export const legenda = (itens: { nome: string; cor: string; op?: number; linha?: boolean }[]) =>
  `<ul class="legenda">${itens.map((i) => `<li><i class="${i.linha ? "linha" : ""}" style="background:${i.cor};opacity:${i.op ?? 1}"></i>${esc(i.nome)}</li>`).join("")}</ul>`;

/** Carga comparável (cheia) + crédito dos clientes (clara) = tributos próprios. */
export function graficoRegimes(r: Resultado) {
  const x0 = 158, largura = L - x0 - 92, linha = 50;
  const max = Math.max(...r.regimes.filter((x) => x.elegivel).map((x) => x.total), 1);
  const corpo = r.regimes.map((g, i) => {
    const y = i * linha + 12, melhor = g === r.melhor;
    const nome = texto(x0 - 14, y + (melhor ? 9 : 16), NOME[g.regime], { a: "end", c: TINTA, t: 13.5, p: melhor ? 700 : 500 });
    if (!g.elegivel) return nome + texto(x0 + 8, y + 16, "Não permitido para esta receita", { c: TINTA3, t: 12 });
    const l1 = (Math.max(0, g.comparavel) / max) * largura, l2 = (Math.min(g.creditoClientes, g.total) / max) * largura, rot = curto(g.comparavel);
    const dica = `${NOME[g.regime]}\nCarga comparável: ${reais(g.comparavel)}\nCrédito dos clientes PJ: ${reais(g.creditoClientes)}\nTributos próprios: ${reais(g.total)} (${pct(g.total / r.receita)} da receita)`;
    return nome + (melhor ? texto(x0 - 14, y + 24, "indicado", { a: "end", c: "#7E6531", t: 11, p: 600 }) : "")
      + barra(x0, y, l1, 24, COR[g.regime], dica, { ponta: l2 < 3 }) + (l2 >= 3 ? barra(x0 + l1 + 2, y, l2 - 2, 24, COR[g.regime], dica, { op: 0.32 }) : "")
      + (l1 > larguraTexto(rot, 12) + 20 ? texto(x0 + 10, y + 16.5, rot, { c: "#fff", p: 600 }) : "")
      + texto(x0 + l1 + l2 + 8, y + 16.5, curto(g.total), { c: TINTA, t: 12.5, p: 600 });
  }).join("");
  return svg(L, r.regimes.length * linha, "Carga de cada regime em reais por ano", `<line x1="${x0}" x2="${x0}" y1="4" y2="${r.regimes.length * linha - 6}" stroke="${GRADE}"/>${corpo}`)
    + `<ul class="legenda"><li><i class="duplo cheia"></i>Carga comparável (valor dentro da barra)</li><li><i class="duplo clara"></i>Crédito aproveitado pelos clientes PJ</li><li>Na ponta: total de tributos próprios</li></ul>`;
}

/** Diferença por grupo de tributo entre dois regimes. */
export function graficoGrupos(a: ResultadoRegime, b: ResultadoRegime) {
  const soma = (g: ResultadoRegime, ids: readonly string[]) => ids.reduce((s, t) => s + g.tributos[t as keyof typeof g.tributos], 0);
  const linhas = GRUPOS.map((g) => ({ g, va: soma(a, g.tributos), vb: soma(b, g.tributos) })).filter((x) => x.va + x.vb > 0.5);
  const x0 = 158, largura = L - x0 - 92, alt = linhas.length > 4 ? 47 : 54, max = Math.max(...linhas.flatMap((x) => [x.va, x.vb]), 1);
  const corpo = linhas.map((x, i) => {
    const y = i * alt + 6;
    const uma = (v: number, r: ResultadoRegime, dy: number) => {
      const l = (v / max) * largura;
      return barra(x0, y + dy, Math.max(l, v > 0 ? 2 : 0), 16, COR[r.regime], `${x.g.nome} · ${NOME[r.regime]}\n${reais(v)}\n${x.g.detalhe}`) + texto(x0 + l + 8, y + dy + 12.5, curto(v), { c: TINTA, p: 600, t: 12 });
    };
    return texto(x0 - 14, y + 14, x.g.nome, { a: "end", c: TINTA, t: 13, p: 600 }) + texto(x0 - 14, y + 29, x.g.detalhe.length > 24 ? x.g.detalhe.replace("INSS, terceiros, RAT, CPRB e FGTS", "INSS, RAT, FGTS e outros") : x.g.detalhe, { a: "end", c: TINTA3, t: 10.5 }) + uma(x.va, a, 0) + uma(x.vb, b, 18);
  }).join("");
  return svg(L, linhas.length * alt, `Tributos por grupo: ${NOME[a.regime]} e ${NOME[b.regime]}`, `<line x1="${x0}" x2="${x0}" y1="0" y2="${linhas.length * alt - 8}" stroke="${GRADE}"/>${corpo}`)
    + legenda([a, b].map((x) => ({ nome: NOME[x.regime], cor: COR[x.regime] })));
}

/** Composição dos tributos de um regime. */
export function graficoComposicao(g: ResultadoRegime, receita: number) {
  const partes = GRUPOS.map((x) => ({ ...x, v: x.tributos.reduce((s, t) => s + g.tributos[t], 0) })).filter((x) => x.v > 0.5);
  const T = 220, R = 100, r = 70, c = T / 2, total = g.total || 1, folga = partes.length > 1 ? 1 : 0;
  let a0 = -Math.PI / 2;
  const arcos = partes.map((x) => {
    const da = (x.v / total) * 2 * Math.PI, a1 = a0 + da, dica = `${x.nome}\n${reais(x.v)}\n${pct(x.v / total)} dos tributos`;
    let d: string;
    if (partes.length === 1) d = `M${c} ${c - R}a${R} ${R} 0 1 1 -0.01 0zM${c} ${c - r}a${r} ${r} 0 1 0 0.01 0z`;
    else {
      const e = Math.min(folga / R, da / 4), i = Math.min(folga / r, da / 4), pt = (raio: number, ang: number) => `${n(c + raio * Math.cos(ang))} ${n(c + raio * Math.sin(ang))}`, g2 = da > Math.PI ? 1 : 0;
      d = `M${pt(R, a0 + e)}A${R} ${R} 0 ${g2} 1 ${pt(R, a1 - e)}L${pt(r, a1 - i)}A${r} ${r} 0 ${g2} 0 ${pt(r, a0 + i)}z`;
    }
    a0 = a1;
    return `<path d="${d}" fill-rule="evenodd" fill="${COR_GRUPO[x.id]}" data-dica="${esc(dica)}"/>`;
  }).join("");
  return `<div class="composicao">${svg(T, T, `Composição dos tributos no ${NOME[g.regime]}`, arcos + texto(c, c - 14, "Tributos", { a: "middle", c: TINTA3, t: 11 }) + texto(c, c + 8, curto(g.total), { a: "middle", c: TINTA, t: 19, p: 700 }) + texto(c, c + 26, `${pct(g.total / receita)} da receita`, { a: "middle", c: TINTA3, t: 11 }))}
  <table class="chave"><tbody>${partes.map((x) => `<tr><td><i style="background:${COR_GRUPO[x.id]}"></i>${esc(x.nome)}<small>${esc(x.detalhe)}</small></td><td>${reais(x.v)}</td><td>${pct(x.v / total)}</td></tr>`).join("")}</tbody></table></div>`;
}

/** Da receita ao resultado, no regime indicado. */
export function graficoCascata(e: Entrada, r: Resultado, g: ResultadoRegime) {
  const c = e.gastos;
  const saidas = [
    { nome: "Compras e insumos", v: c.comprasInternas + c.comprasInterestaduais + c.comprasImportadas + c.insumosServicos, cor: NEUTRO },
    { nome: "Salários e pró-labore", v: c.salarios + c.proLabore, cor: NEUTRO },
    { nome: "Outras despesas", v: c.energiaAluguelFrete + c.depreciacao + c.demais, cor: NEUTRO },
    { nome: "Tributos", v: g.total, cor: "#B8862F" },
  ];
  const resultado = r.receita - saidas.reduce((s, x) => s + x.v, 0);
  const A = 270, topo = 24, base = 34, m = eixo(Math.min(0, resultado), r.receita, 4), min = m[0]!, max = m[m.length - 1]!;
  const y = (v: number) => topo + ((max - v) / (max - min)) * (A - topo - base), x0 = 62, passo = (L - x0) / 6, lb = 58;
  const coluna = (i: number, de: number, ate: number, cor: string, nome: string, v: number) => {
    const cima = y(Math.max(de, ate)), h = Math.max(1.5, Math.abs(y(de) - y(ate))), x = x0 + i * passo + (passo - lb) / 2, k = Math.min(4, h / 2);
    const rot = curto(v), palavras = nome.split(" "), meio = Math.ceil(palavras.length / 2);
    const abaixo = v < 0 && i === 5;
    return `<rect x="${n(x)}" y="${n(cima)}" width="${lb}" height="${n(h)}" rx="${n(k)}" fill="${cor}" data-dica="${esc(`${nome}\n${reais(v)}\n${pct(v / r.receita)} da receita`)}"/>`
      + texto(x + lb / 2, abaixo ? cima - 6 : cima - 6, rot, { a: "middle", c: TINTA, t: 11.5, p: 600 })
      + (nome.length > 13 ? texto(x + lb / 2, A - 17, palavras.slice(0, meio).join(" "), { a: "middle", t: 11.5 }) + texto(x + lb / 2, A - 4, palavras.slice(meio).join(" "), { a: "middle", t: 11.5 }) : texto(x + lb / 2, A - 17, nome, { a: "middle", t: 11.5 }));
  };
  let saldo = r.receita;
  const grade = m.map((v) => `<line x1="${x0}" x2="${L}" y1="${n(y(v))}" y2="${n(y(v))}" stroke="${v === 0 ? "#B9B2A2" : GRADE}"/>` + texto(x0 - 8, y(v) + 4, v === 0 ? "0" : curto(v).replace("R$ ", ""), { a: "end", c: TINTA3, t: 10.5 })).join("");
  const colunas = coluna(0, 0, r.receita, VERDE, "Receita", r.receita)
    + saidas.map((x, i) => { const de = saldo; saldo -= x.v; const xl = x0 + i * passo + (passo + lb) / 2; return `<line x1="${n(xl)}" x2="${n(xl + passo - lb)}" y1="${n(y(de))}" y2="${n(y(de))}" stroke="#B9B2A2"/>` + coluna(i + 1, de, saldo, x.cor, x.nome, x.v); }).join("")
    + coluna(5, 0, resultado, resultado < 0 ? RISCO : "#1F7A4D", resultado < 0 ? "Prejuízo" : "Lucro", resultado);
  return svg(L, A, "Da receita ao resultado", grade + colunas);
}

interface Serie { nome: string; cor: string; pontos: [number, number][] }
function linhas(o: { series: Serie[]; rotuloX: string; x: (v: number) => string; marcasX: number[]; dica: (x: number) => string; faixas: number[]; vertical?: { x: number; nome: string; tracejada: boolean }[]; rotulo: string; altura?: number }) {
  const A = o.altura ?? 280, x0 = 62, x1 = L - 128, topo = 26, y1 = A - 42;
  const xs = o.series.flatMap((s) => s.pontos.map((p) => p[0])), ys = o.series.flatMap((s) => s.pontos.map((p) => p[1]));
  const xm = Math.min(...xs), xM = Math.max(...xs), amp = Math.max(...ys) - Math.min(...ys) || Math.max(...ys) || 1;
  const m = eixo(Math.max(0, Math.min(...ys) - amp * 0.08), Math.max(...ys) + amp * 0.05, 4), min = m[0]!, max = m[m.length - 1]!;
  const X = (v: number) => x0 + ((v - xm) / (xM - xm || 1)) * (x1 - x0), Y = (v: number) => topo + ((max - v) / (max - min || 1)) * (y1 - topo);
  const casas = max >= 999_500 && m.length > 1 && m[1]! - m[0]! < 100_000 ? 2 : 1;
  const eixoY = (v: number) => (v === 0 ? "0" : max >= 999_500 ? `${(v / 1e6).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: 2 })} mi` : max >= 10_000 ? `${Math.round(v / 1e3).toLocaleString("pt-BR")} mil` : Math.round(v).toLocaleString("pt-BR"));
  const grade = m.map((v) => `<line x1="${x0}" x2="${x1}" y1="${n(Y(v))}" y2="${n(Y(v))}" stroke="${GRADE}"/>` + texto(x0 - 8, Y(v) + 4, eixoY(v), { a: "end", c: TINTA3, t: 10.5 })).join("")
    + o.marcasX.map((v) => texto(X(v), y1 + 17, o.x(v), { a: "middle", c: TINTA3, t: 10.5 })).join("") + texto((x0 + x1) / 2, A - 6, o.rotuloX, { a: "middle", c: TINTA3, t: 11 });
  // Rótulos no fim das linhas, afastados entre si, com guia quando saem do lugar
  const pontas = o.series.map((s) => ({ s, y: Y(s.pontos[s.pontos.length - 1]![1]) })).sort((a, b) => a.y - b.y).map((p) => ({ ...p, alvo: p.y }));
  for (let i = 1; i < pontas.length; i++) pontas[i]!.alvo = Math.max(pontas[i]!.y, pontas[i - 1]!.alvo + 17);
  const sobra = (pontas[pontas.length - 1]?.alvo ?? 0) - y1; if (sobra > 0) pontas.forEach((p) => (p.alvo -= sobra));
  const traços = o.series.map((s) => `<polyline points="${s.pontos.map(([a, b]) => `${n(X(a))},${n(Y(b))}`).join(" ")}" fill="none" stroke="${s.cor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`).join("");
  const rotulos = pontas.map((p) => `<line x1="${x1 + 6}" x2="${x1 + 18}" y1="${n(p.y)}" y2="${n(p.alvo)}" stroke="${p.s.cor}" stroke-width="1"/><circle cx="${x1}" cy="${n(p.y)}" r="4.5" fill="${p.s.cor}" stroke="${FUNDO}" stroke-width="2"/>` + texto(x1 + 22, p.alvo + 4, p.s.nome, { c: TINTA, t: 11.5, p: 600 })).join("");
  const verticais = (o.vertical ?? []).map((v, i, t) => {
    const px = X(v.x), perto = t.some((w, j) => j !== i && Math.abs(X(w.x) - px) < 150), dir = perto ? v.x > t[1 - i]!.x || (v.x === t[1 - i]!.x && i === 1) : px < (x0 + x1) / 2;
    return `<line x1="${n(px)}" x2="${n(px)}" y1="${topo - 6}" y2="${y1}" stroke="${v.tracejada ? TINTA2 : VERDE}" stroke-width="1.5" ${v.tracejada ? 'stroke-dasharray="6 4"' : ""}/>` + texto(px + (dir ? 6 : -6), topo - 10, v.nome, { a: dir ? "start" : "end", c: TINTA, t: 11, p: 600 });
  }).join("");
  const largura = (x1 - x0) / (o.faixas.length - 1 || 1);
  const alvos = o.faixas.map((v) => `<g class="faixa"><rect x="${n(X(v) - largura / 2)}" y="${topo}" width="${n(largura)}" height="${y1 - topo}" fill="transparent" data-dica="${esc(o.dica(v))}"/><line x1="${n(X(v))}" x2="${n(X(v))}" y1="${topo}" y2="${y1}" stroke="${TINTA3}"/></g>`).join("");
  return svg(L, A, o.rotulo, grade + verticais + traços + rotulos + alvos);
}

export function graficoParcelaPj(e: Entrada, r: Resultado) {
  const t = cargaPorParcelaPj(e, r);
  const series = REGIMES.flatMap((g, i) => (r.regimes[i]!.elegivel ? [{ nome: NOME[g], cor: COR[g], pontos: t.map((l) => [l.parcela, l.cargas[i]!] as [number, number]) }] : []));
  return linhas({
    series, rotulo: "Carga comparável conforme a parcela de vendas a PJ que toma crédito", rotuloX: "Parcela das vendas para PJ que toma crédito", x: (v) => pct(v, 0), marcasX: [0, 0.2, 0.4, 0.6, 0.8, 1], faixas: t.map((l) => l.parcela),
    vertical: [{ x: e.clientes.pjCredito, nome: `Hoje: ${pct(e.clientes.pjCredito, 0)}`, tracejada: true }],
    dica: (v) => { const l = t[Math.round(v * 10)]!; return [`${pct(v, 0)} das vendas a PJ com crédito`, ...REGIMES.flatMap((g, i) => (l.cargas[i] == null ? [] : [`${NOME[g]}: ${reais(l.cargas[i]!)}`])), `Melhor: ${NOME[l.melhor!]}`].join("\n"); },
  });
}

/** Lucro Real x Presumido conforme a margem de lucro antes de IRPJ e CSLL. */
export function graficoVirada(e: Entrada, p: Parametros, r: Resultado) {
  const v = viradaLucroReal(e, p, r), pres = r.regimes[0]!, hoje = r.lucroReal / r.receita, corte = v.lucro == null ? null : v.lucro / r.receita;
  const min = Math.min(-0.1, Math.floor((hoje - 0.04) * 20) / 20), max = Math.max(0.2, Math.ceil(((corte ?? 0) + 0.08) * 20) / 20, Math.ceil((hoje + 0.04) * 20) / 20);
  const passos = Array.from({ length: 41 }, (_, i) => min + ((max - min) * i) / 40), real = (x: number) => v.totalReal(x * r.receita);
  const marca = max - min > 0.6 ? 0.2 : max - min > 0.35 ? 0.1 : 0.05, marcasX: number[] = [];
  for (let x = Math.ceil(min / marca - 1e-9) * marca; x <= max + 1e-9; x += marca) marcasX.push(Math.abs(x) < 1e-9 ? 0 : x);
  return linhas({
    series: [{ nome: "Lucro Presumido", cor: COR["LUCRO PRESUMIDO"], pontos: passos.map((x) => [x, pres.total]) }, { nome: "Lucro Real", cor: COR["LUCRO REAL"], pontos: passos.map((x) => [x, real(x)]) }],
    rotulo: "Tributos no Lucro Real e no Presumido conforme a margem de lucro", rotuloX: "Lucro antes de IRPJ e CSLL, em % da receita", x: (x) => pct(x, 0), marcasX, faixas: passos.filter((_, i) => i % 2 === 0),
    vertical: [{ x: hoje, nome: `Projetado: ${pct(hoje)}`, tracejada: true }, ...(corte == null ? [] : [{ x: corte, nome: `Virada: ${pct(corte)}`, tracejada: false }])],
    dica: (x) => `Lucro de ${pct(x)} da receita (${reais(x * r.receita)})\nLucro Real: ${reais(real(x))}\nLucro Presumido: ${reais(pres.total)}`,
  });
}

/** Barra segmentada: para quem a empresa vende. */
export function graficoClientes(e: Entrada, receita: number) {
  const partes = [{ nome: "Pessoa física", v: e.clientes.pf, cor: "#1F7A4D" }, { nome: "PJ que toma crédito", v: e.clientes.pjCredito, cor: "#B8862F" }, { nome: "PJ do Simples", v: e.clientes.pjSimples, cor: "#3F6FB5" }].filter((x) => x.v > 0);
  const util = L - 2 * (partes.length - 1);
  let x = 0;
  const corpo = partes.map((q) => { const l = q.v * util, i = x; x += l + 2; return `<rect x="${n(i)}" width="${n(l)}" height="28" rx="4" fill="${q.cor}" data-dica="${esc(`${q.nome}\n${pct(q.v, 0)} das vendas\n${reais(q.v * receita)} por ano`)}"/>` + (l > 44 ? texto(i + 10, 19, pct(q.v, 0), { c: "#fff", t: 13, p: 600 }) : ""); }).join("");
  return svg(L, 28, "Para quem a empresa vende", corpo) + legenda(partes.map((q) => ({ nome: q.v * util > 44 ? q.nome : `${q.nome} (${pct(q.v, 0)})`, cor: q.cor })));
}

/** Transição de 2027: até fevereiro PIS/COFINS, depois CBS/IBS. */
export function graficoCalendario(meses: number) {
  const passo = L / 12, nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const bloco = (de: number, ate: number, cor: string, t: string) => ate <= de ? "" : `<rect x="${n(de * passo + 1)}" y="0" width="${n((ate - de) * passo - 2)}" height="28" rx="4" fill="${cor}"/>` + texto(de * passo + 11, 18.5, t, { c: "#fff", t: 12, p: 600 });
  return svg(L, 50, "Calendário de 2027", bloco(0, meses, "#96794A", "PIS e COFINS") + bloco(meses, 12, VERDE, "CBS (10,4%) e IBS (0,1%)") + nomes.map((m, i) => texto(i * passo + passo / 2, 45, m, { a: "middle", c: TINTA3, t: 11 })).join(""));
}

export { TRIBUTOS };
