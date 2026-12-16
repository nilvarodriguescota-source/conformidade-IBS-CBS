/**
 * Ferramenta Precificação (precificacao.html): as duas abas da planilha de formação de preços.
 * Aba 1 parte do preço de venda e mostra a margem; aba 2 parte da margem desejada e calcula o
 * preço. Os cálculos ficam em servicos/precificacao.ts; aqui só a tela. Os valores digitados
 * ficam guardados no navegador (localStorage), sem ir para nenhum servidor.
 */
import "./empresa.js";
import {
  margemMaxima,
  margemPeloPreco,
  precoPelaMargem,
  type Aliquotas,
  type Financeiro,
  type ResultadoPrecificacao,
} from "../servicos/precificacao.js";
import { $, $$, esc } from "../ui/comum.js";

type Modo = "preco" | "margem";

const CHAVE = "se-precificacao-v1";
const form = $<HTMLFormElement>("[data-formulario]")!;
const painel = $("#painel-calculo")!;
const campos = $$<HTMLInputElement>("input", form);
const padrao = Object.fromEntries(campos.map((c) => [c.name, c.value]));

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimal = (casas: number) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const reais = (v: number) => moeda.format(Math.abs(v) < 0.005 ? 0 : v);

let modo: Modo = "preco";

/** "1.234,56", "1234.56" ou "18" → número; vazio → 0; inválido → NaN. */
function lerNumero(texto: string): number {
  let t = texto.trim().replace(/\s|R\$|%/g, "");
  if (!t) return 0;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  return /^-?\d*\.?\d+$/.test(t) ? Number(t) : NaN;
}

function valor(nome: string): number {
  const campo = form.elements.namedItem(nome) as HTMLInputElement;
  return lerNumero(campo.value);
}

const saida = (nome: string, texto: string) => {
  for (const el of $$(`[data-saida="${nome}"]`)) el.textContent = texto;
};

function marcarInvalidos(): boolean {
  let ok = true;
  for (const c of campos) {
    if (c.name === "nome") continue;
    const ativo = !c.closest(modo === "preco" ? ".so-margem" : ".so-preco");
    const v = lerNumero(c.value);
    const invalido = ativo && (!Number.isFinite(v) || v < 0);
    c.closest(".campo")?.classList.toggle("invalido", invalido);
    c.setAttribute("aria-invalid", String(invalido));
    if (invalido) ok = false;
  }
  return ok;
}

function mostrarErro(mensagem: string | null): void {
  const el = $("[data-erro]")!;
  el.hidden = !mensagem;
  el.innerHTML = mensagem ?? "";
  painel.classList.toggle("com-erro", !!mensagem);
}

const CORES: Record<string, string> = {
  custo: "var(--verde-700)",
  tributos: "var(--ouro-600)",
  variaveis: "var(--verde-400)",
  margem: "var(--ok-claro)",
};

function desenharComposicao(r: ResultadoPrecificacao): void {
  const v = Object.fromEntries(r.linhas.map((l) => [l.chave, l.valor]));
  const base = r.precoVendaReal;
  const partes = [
    { chave: "custo", rotulo: "Custo (menos crédito de ICMS)", valor: -(v.custo! + v.creditoIcms!) },
    { chave: "tributos", rotulo: "Tributos", valor: -(v.debitoIcms! + v.icmsCbs! + v.pis! + v.cofins! + v.irpj! + v.csll!) },
    { chave: "variaveis", rotulo: "Comissão, frete e outros", valor: -(v.comissao! + v.frete! + v.outros!) },
    { chave: "margem", rotulo: "Margem de contribuição", valor: r.margem },
  ];
  const bloco = $("[data-composicao]")!;
  const valido = base > 0 && partes.every((p) => p.valor >= -1e-9);
  bloco.hidden = !valido;
  if (!valido) return;
  $("[data-barra]")!.innerHTML = partes
    .filter((p) => p.valor > 1e-9)
    .map((p) => `<span style="flex-grow:${p.valor / base};background:${CORES[p.chave]}" title="${esc(p.rotulo)}: ${pct.format(p.valor / base)}"></span>`)
    .join("");
  $("[data-legenda]")!.innerHTML = partes
    .map(
      (p) =>
        `<li><i style="background:${CORES[p.chave]}"></i><span>${esc(p.rotulo)}</span><b>${pct.format(p.valor / base)}</b><small>${reais(p.valor)}</small></li>`,
    )
    .join("");
}

function limparResultados(): void {
  for (const n of ["precoVenda", "margem", "margemPct", "precoNotaFiscal", "cbs", "markup", "margemTabela", "margemPctTabela", "cbsTabela", "precoNotaTabela"])
    saida(n, "—");
  $("[data-linhas]")!.innerHTML = "";
  $("[data-composicao]")!.hidden = true;
  $("[data-usar]")!.hidden = true;
}

function calcular(): void {
  const nome = (form.elements.namedItem("nome") as HTMLInputElement).value.trim();
  const produto = $("[data-saida=produto]")!;
  produto.hidden = !nome;
  produto.textContent = nome;

  const a: Aliquotas = {
    creditoIcms: valor("creditoIcms") / 100,
    debitoIcms: valor("debitoIcms") / 100,
    comissao: valor("comissao") / 100,
    pis: valor("pis") / 100,
    cofins: valor("cofins") / 100,
    irpj: valor("irpj") / 100,
    csll: valor("csll") / 100,
    frete: valor("frete") / 100,
    outros: valor("outros") / 100,
    cbs: valor("cbs") / 100,
  };
  const fin: Financeiro = {
    custoMensalPct: valor("custoMensal"),
    prazoRecebimento: valor("prazoRecebimento"),
    prazoPagamento: valor("prazoPagamento"),
  };
  const fd = Math.pow(fin.custoMensalPct / 100 + 1, 1 / 30);
  saida("fatorDiario", Number.isFinite(fd) ? decimal(6).format(fd) : "—");

  if (!marcarInvalidos()) {
    limparResultados();
    mostrarErro("Confira os campos destacados: use apenas números positivos (ex.: <b>15,50</b> ou <b>18</b>).");
    return;
  }

  const custo = valor("custo");
  let r: ResultadoPrecificacao | null;
  if (modo === "preco") {
    r = margemPeloPreco(valor("precoVenda"), custo, a, fin);
  } else {
    const desejada = valor("margemDesejada") / 100;
    r = precoPelaMargem(custo, desejada, a, fin);
    if (!r) {
      limparResultados();
      const max = margemMaxima(a, fin);
      mostrarErro(
        max > 0
          ? `Com essas alíquotas, a margem precisa ficar abaixo de <b>${pct.format(max)}</b>: acima disso, tributos e custos variáveis consomem todo o preço.`
          : "Com essas alíquotas, tributos e custos variáveis já consomem todo o preço. Revise os percentuais.",
      );
      return;
    }
  }
  mostrarErro(null);

  saida("precoVenda", reais(r.precoVenda));
  saida("margem", reais(r.margem));
  saida("margemPct", pct.format(r.margemPct));
  saida("precoNotaFiscal", reais(r.precoNotaFiscal));
  saida("cbs", reais(r.cbs));
  saida("markup", r.markup > 0 ? `${decimal(4).format(r.markup)}×` : "—");
  saida("margemTabela", reais(r.margem));
  saida("margemPctTabela", pct.format(r.margemPct));
  saida("cbsTabela", reais(r.cbs));
  saida("precoNotaTabela", reais(r.precoNotaFiscal));
  painel.classList.toggle("margem-negativa", r.margem < -0.005);

  const temPrazo = fin.prazoRecebimento > 0 || fin.prazoPagamento > 0;
  $("[data-linhas]")!.innerHTML = r.linhas
    .filter((l) => Math.abs(l.valor) >= 0.005 || ["preco", "custo", "creditoIcms", "debitoIcms"].includes(l.chave))
    .map((l) => {
      const rotulo = temPrazo && l.chave === "preco" ? "Preço de venda (valor presente)" : temPrazo && l.chave === "custo" ? "Custo da mercadoria (valor presente)" : l.rotulo;
      return `<tr class="${l.valor < 0 ? "saida" : "entrada"}"><th scope="row">${esc(rotulo)}</th><td>${reais(l.valor)}</td></tr>`;
    })
    .join("");
  desenharComposicao(r);

  // Atalho entre as abas: leva o resultado de uma para a outra
  const usar = $<HTMLButtonElement>("[data-usar]")!;
  usar.hidden = false;
  usar.dataset.valor = modo === "preco" ? decimal(2).format(r.margemPct * 100) : decimal(2).format(r.precoVenda);
  usar.innerHTML =
    modo === "preco"
      ? `Simular outra margem a partir deste custo <svg class="i i-sm i-seta" aria-hidden="true"><use href="#i-seta"/></svg>`
      : `Conferir este preço na aba "Encontrar a margem atual" <svg class="i i-sm i-seta" aria-hidden="true"><use href="#i-seta"/></svg>`;
}

function guardar(): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ modo, valores: Object.fromEntries(campos.map((c) => [c.name, c.value])) }));
  } catch {
    /* navegação privada: segue sem guardar */
  }
}

function restaurarGuardado(): void {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as { modo?: Modo; valores?: Record<string, string> } | null;
    if (!salvo) return;
    for (const c of campos) if (typeof salvo.valores?.[c.name] === "string") c.value = salvo.valores[c.name]!;
    if (salvo.modo === "margem" || salvo.modo === "preco") modo = salvo.modo;
  } catch {
    /* dados antigos ou inválidos: usa o exemplo */
  }
}

function definirModo(novo: Modo, focar = false): void {
  modo = novo;
  painel.dataset.modoAtual = novo;
  for (const aba of $$<HTMLButtonElement>("[role=tab]")) {
    const ativa = aba.dataset.modo === novo;
    aba.setAttribute("aria-selected", String(ativa));
    aba.tabIndex = ativa ? 0 : -1;
    if (ativa) {
      painel.setAttribute("aria-labelledby", aba.id);
      if (focar) aba.focus();
    }
  }
  calcular();
  guardar();
}

function iniciarAbas(): void {
  const abas = $$<HTMLButtonElement>("[role=tab]");
  for (const aba of abas) {
    aba.addEventListener("click", () => definirModo(aba.dataset.modo as Modo));
    aba.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const i = abas.indexOf(aba);
      const proxima = abas[(i + (e.key === "ArrowRight" ? 1 : abas.length - 1)) % abas.length]!;
      definirModo(proxima.dataset.modo as Modo, true);
    });
  }
}

restaurarGuardado();
iniciarAbas();
form.addEventListener("input", () => {
  calcular();
  guardar();
});
form.addEventListener("submit", (e) => e.preventDefault());
$("[data-restaurar]")!.addEventListener("click", () => {
  for (const c of campos) c.value = padrao[c.name] ?? "";
  calcular();
  guardar();
});
$("[data-usar]")!.addEventListener("click", (e) => {
  const v = (e.currentTarget as HTMLButtonElement).dataset.valor ?? "";
  const destino = modo === "preco" ? "margemDesejada" : "precoVenda";
  (form.elements.namedItem(destino) as HTMLInputElement).value = v;
  definirModo(modo === "preco" ? "margem" : "preco");
  $("#calculadora")!.scrollIntoView({ behavior: "smooth", block: "start" });
});
definirModo(modo);
