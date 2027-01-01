/**
 * Porta das ferramentas vendidas à parte. O build (scripts/build-site.mjs) põe este script em
 * precificacao.html, analise-clientes.html e diagnostico.html, com a página escondida até a conta
 * ser conferida. Nada muda dentro das ferramentas.
 */
import type { FerramentaId } from "../config/planos-ferramentas.js";
import { destinoSemFerramenta } from "../servicos/ferramentas.js";
import { rotas } from "../servicos/rotas.js";

const raiz = document.documentElement;
const id = raiz.dataset.guarda as FerramentaId;

destinoSemFerramenta(id)
  .then((destino) => {
    if (destino) location.replace(destino);
    else raiz.style.visibility = "";
  })
  .catch((e) => {
    console.error("Não foi possível conferir o acesso:", e);
    document.body.innerHTML =
      '<main style="max-width:520px;margin:15vh auto;padding:0 20px;font:16px/1.6 system-ui,sans-serif;color:#1B2B21">' +
      '<h1 style="font-size:22px">Não foi possível conferir seu acesso</h1>' +
      `<p>Confira sua conexão com a internet e recarregue a página. Se continuar, <a href="${rotas.acessoFerramenta(id)}">entre de novo</a> ou fale com a gente.</p></main>`;
    raiz.style.visibility = "";
  });
