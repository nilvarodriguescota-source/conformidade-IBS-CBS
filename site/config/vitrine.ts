/**
 * Conteúdo da vitrine que depende de material da empresa: vídeos, comentários de clientes e logos.
 *
 * Regra: só entra aqui o que é real e autorizado pelo cliente. Lista vazia: no site publicado a
 * área não aparece; nos endereços de teste (config/ambiente.ts) aparecem molduras tracejadas
 * mostrando onde o material vai entrar.
 *
 * Imagens: salve em site/imagens/clientes/ e use o caminho "site/imagens/clientes/arquivo.webp".
 */
export const vitrine = {
  /** Vídeo mostrando cada sistema em uso: cole o link do YouTube. Sem link, a página avisa "em breve" (Conformidade) ou não mostra a área. */
  videos: {
    conformidade: null,
    precificacao: null,
    "analise-clientes": null,
    diagnostico: null,
  } as Record<"conformidade" | "precificacao" | "analise-clientes" | "diagnostico", string | null>,

  /** Comentários recebidos no Instagram. Exemplo: { texto: "...", autor: "Nome", negocio: "Padaria X", link: "https://www.instagram.com/p/..." } */
  comentarios: [] as { texto: string; autor: string; negocio?: string; link?: string }[],

  /** Clientes atendidos. Exemplo: { nome: "Padaria X", logo: "site/imagens/clientes/padaria-x.webp" } */
  clientes: [] as { nome: string; logo: string; site?: string }[],
};
