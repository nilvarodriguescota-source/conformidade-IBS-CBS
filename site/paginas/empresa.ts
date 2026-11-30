/**
 * Páginas institucionais da Sabores Estratégicos (início, consultoria e apresentação da
 * ferramenta Conformidade IBS/CBS): cabeçalho com o menu "Ferramentas", item ativo do menu
 * e links de contato lidos de config/produto.ts.
 */
import { produto } from "../config/produto.js";
import { rotas } from "../servicos/rotas.js";
import { $, $$, iniciarPagina } from "../ui/comum.js";
import { iniciarTopo } from "../ui/topo.js";

/** Menu suspenso "Ferramentas": abre ao passar o mouse (CSS) e ao clicar/teclar (aqui). */
function iniciarMenuSuspenso(): void {
  for (const grupo of $$("[data-suspenso]")) {
    const botao = $<HTMLButtonElement>(".menu-suspenso-botao", grupo);
    if (!botao) continue;
    const definir = (aberto: boolean) => {
      botao.setAttribute("aria-expanded", String(aberto));
      grupo.classList.toggle("aberto", aberto);
    };
    botao.addEventListener("click", (e) => {
      e.stopPropagation();
      definir(botao.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("click", (e) => {
      if (!grupo.contains(e.target as Node)) definir(false);
    });
    grupo.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && grupo.classList.contains("aberto")) {
        definir(false);
        botao.focus();
      }
    });
    grupo.addEventListener("focusout", (e) => {
      if (!grupo.contains(e.relatedTarget as Node | null)) definir(false);
    });
  }
}

/** Marca no menu a página atual (body[data-pagina] = data-menu do link). */
function marcarPaginaAtual(): void {
  const pagina = document.body.dataset.pagina;
  if (!pagina) return;
  for (const el of $$(`.topo-nav [data-menu="${pagina}"]`)) {
    el.classList.add("ativo");
    el.setAttribute("aria-current", "page");
  }
}

function preencherLinksDeContato(): void {
  const { instagram, emailSuporte } = produto.contato;
  for (const a of $$<HTMLAnchorElement>("[data-link-instagram]")) {
    if (instagram) {
      a.href = `https://www.instagram.com/${instagram}/`;
      a.target = "_blank";
      a.rel = "noopener";
    } else a.href = "#contato";
  }
  for (const a of $$<HTMLAnchorElement>("[data-link-email]")) {
    a.href = emailSuporte ? `mailto:${emailSuporte}?subject=${encodeURIComponent("Contato pelo site - Sabores Estratégicos")}` : "#contato";
  }
  // "Acessar Ferramenta" leva ao sistema existente (que pede login a quem não entrou)
  for (const a of $$<HTMLAnchorElement>("[data-acessar-ferramenta]")) a.href = rotas.sistema;
}

/** Acima de 1080px o menu completo volta ao topo: fecha o menu do celular se estiver aberto. */
function fecharMenuMovelNoDesktop(): void {
  const botao = $<HTMLButtonElement>("[data-abrir-menu]");
  matchMedia("(min-width: 1081px)").addEventListener("change", (m) => {
    if (m.matches && botao?.getAttribute("aria-expanded") === "true") botao.click();
  });
}

iniciarPagina();
iniciarTopo();
iniciarMenuSuspenso();
marcarPaginaAtual();
preencherLinksDeContato();
fecharMenuMovelNoDesktop();
