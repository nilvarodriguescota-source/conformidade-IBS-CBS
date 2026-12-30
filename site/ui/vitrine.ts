/** Áreas da vitrine lidas de config/vitrine.ts e config/planos-ferramentas.ts: vídeo, comentários, logos e planos. */
import { acessoLivreParaTestes } from "../config/ambiente.js";
import { planosFerramentas, type FerramentaId, type PlanoFerramenta } from "../config/planos-ferramentas.js";
import { produto } from "../config/produto.js";
import { codigoDoVideo } from "../config/treinamento.js";
import { vitrine } from "../config/vitrine.js";
import { $, $$, esc, icone, numeroDoPreco } from "./comum.js";

/** Molduras de "o material entra aqui": só nos endereços de teste e no computador. */
const mostrarMolduras = () => acessoLivreParaTestes() || ["localhost", "127.0.0.1"].includes(location.hostname);

/** Vídeo do YouTube: o player só carrega depois do clique (nada do YouTube antes disso). */
function iniciarVideos(): void {
  for (const area of $$("[data-video]")) {
    const codigo = codigoDoVideo(vitrine.videos[area.dataset.video as keyof typeof vitrine.videos] ?? "");
    if (!codigo) continue; // fica o que está no HTML: aviso "em breve" ou área escondida
    const quadro = $("[data-video-quadro]", area)!;
    quadro.innerHTML = `<button type="button" class="v-video-botao"><span class="v-video-play">${icone("play")}</span><b>Assistir à demonstração</b><small>O vídeo abre aqui mesmo, pelo YouTube</small></button>`;
    $("button", quadro)!.addEventListener("click", () => {
      quadro.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${codigo}?autoplay=1&rel=0" title="Demonstração em vídeo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    });
    area.hidden = false;
  }
}

function iniciarComentarios(): void {
  const area = $("[data-comentarios]");
  if (!area) return;
  const itens = vitrine.comentarios.map(
    (c) => `<figure class="v-comentario"><blockquote>${esc(c.texto)}</blockquote><figcaption><b>${esc(c.autor)}</b>${c.negocio ? `<span>${esc(c.negocio)}</span>` : ""}${c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">Ver no Instagram</a>` : ""}</figcaption></figure>`,
  );
  if (!itens.length && mostrarMolduras())
    itens.push(...Array.from({ length: 3 }, () => `<div class="v-moldura"><b>Espaço para comentário</b><span>Texto e nome do cliente, como no Instagram</span></div>`));
  $("[data-comentarios-lista]", area)!.innerHTML = itens.join("");
  area.hidden = !itens.length;
}

function iniciarClientes(): void {
  const area = $("[data-clientes]");
  if (!area) return;
  const itens = vitrine.clientes.map((c) => {
    const img = `<img src="${esc(c.logo)}" alt="${esc(c.nome)}" loading="lazy">`;
    return `<li>${c.site ? `<a href="${esc(c.site)}" target="_blank" rel="noopener">${img}</a>` : img}</li>`;
  });
  if (!itens.length && mostrarMolduras()) itens.push(...Array.from({ length: 6 }, () => `<li class="v-moldura"><b>Logo do cliente</b></li>`));
  $("[data-clientes-lista]", area)!.innerHTML = itens.join("");
  area.hidden = !itens.length;
}

function linkDoPlano(ferramenta: string, p: PlanoFerramenta): string {
  if (p.link) return `href="${esc(p.link)}" target="_blank" rel="noopener"`;
  const assunto = encodeURIComponent(`Quero contratar: ${ferramenta} - plano ${p.nome}`);
  const corpo = encodeURIComponent(`Olá! Tenho interesse no plano ${p.nome} da ferramenta ${ferramenta}.\n\nNome:\nEmpresa:\nTelefone:\n`);
  return produto.contato.emailSuporte ? `href="mailto:${produto.contato.emailSuporte}?subject=${assunto}&body=${corpo}"` : `href="index.html#contato"`;
}

function cartao(ferramenta: string, p: PlanoFerramenta): string {
  const preco = p.preco == null ? `<span class="v-plano-consulta">Sob consulta</span>` : `<small>R$</small><b>${numeroDoPreco(p.preco)}</b><span>${esc(p.periodo)}</span>`;
  return `<article class="v-plano${p.destaque ? " destaque" : ""}">
    <h3>${esc(p.nome)}</h3>
    <p class="v-plano-desc">${esc(p.descricao)}</p>
    <p class="v-plano-preco">${preco}</p>
    <p class="v-plano-cobranca">${esc(p.cobranca)}</p>
    <dl>${p.limites.map((l) => `<div><dt>${esc(l.rotulo)}</dt><dd>${esc(l.valor)}</dd></div>`).join("")}</dl>
    <ul>${p.itens.map((i) => `<li>${icone("check", "i-sm")}<span>${esc(i)}</span></li>`).join("")}</ul>
    <a class="btn ${p.destaque ? "btn-ouro" : "btn-fantasma"} btn-grande btn-bloco" ${linkDoPlano(ferramenta, p)}>${p.preco == null ? "Pedir orçamento" : "Quero este plano"}<span class="sr">: ${esc(p.nome)}</span></a>
  </article>`;
}

function iniciarPlanosDaFerramenta(): void {
  const grade = $("[data-planos-ferramenta]");
  const oferta = grade && planosFerramentas[grade.dataset.planosFerramenta as FerramentaId];
  if (!grade || !oferta) return;
  grade.classList.toggle("quatro", oferta.planos.length === 4);
  grade.innerHTML = oferta.planos.map((p) => cartao(oferta.nome, p)).join("");
}

export function iniciarVitrine(): void {
  iniciarVideos();
  iniciarComentarios();
  iniciarClientes();
  iniciarPlanosDaFerramenta();
}
