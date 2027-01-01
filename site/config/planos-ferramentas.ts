/**
 * Planos das ferramentas Precificação, Análise de Clientes e Diagnóstico Tributário
 * (páginas ferramenta-precificacao, ferramenta-analise-clientes e ferramenta-diagnostico).
 * Os planos da Conformidade IBS/CBS continuam em planos.ts.
 *
 * `link`: endereço do checkout (Kiwify). Enquanto estiver null, o botão abre um e-mail para a
 * consultoria já com o nome do plano. O acesso é liberado por cliente na tabela
 * acessos_ferramentas (sql/supabase.sql); o limite de cada plano ainda não é contado pelas ferramentas.
 */
export type FerramentaId = "precificacao" | "analise-clientes" | "diagnostico";

export interface PlanoFerramenta {
  nome: string;
  descricao: string;
  /** null = sob consulta. */
  preco: number | null;
  /** Ao lado do preço, ex.: "/mês". */
  periodo: string;
  /** Linha abaixo do preço. */
  cobranca: string;
  limites: { rotulo: string; valor: string }[];
  itens: string[];
  destaque?: boolean;
  link: string | null;
}

export interface OfertaFerramenta {
  nome: string;
  planos: PlanoFerramenta[];
}

const PRECIFICACAO = ["Encontrar a margem do preço atual", "Calcular o preço pela margem desejada", "Relatório em PDF de cada cálculo"];
const CLIENTES = ["Painel de faturamento, clientes e produtos", "Quem entrou, voltou, diminuiu e parou de comprar", "Relatórios em PDF e Excel"];
const DIAGNOSTICO = ["Presumido, Real, Simples e Simples Híbrido lado a lado", "Teste de cenários e plano de ação"];

export const planosFerramentas: Record<FerramentaId, OfertaFerramenta> = {
  precificacao: {
    nome: "Precificação",
    planos: [
      { nome: "Essencial", descricao: "Para revisar os produtos principais.", preco: 127, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "Consultas", valor: "até 100" }], itens: PRECIFICACAO, link: null },
      { nome: "Profissional", descricao: "Para acompanhar o cardápio ou o catálogo inteiro.", preco: 197, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "Consultas", valor: "até 500" }], itens: PRECIFICACAO, destaque: true, link: null },
      { nome: "Avançado", descricao: "Para indústrias e operações com muitos itens.", preco: 347, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "Consultas", valor: "até 2.000" }], itens: PRECIFICACAO, link: null },
      { nome: "Ilimitado", descricao: "Para quem calcula preços todos os dias.", preco: 500, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "Consultas", valor: "sem limite" }], itens: PRECIFICACAO, link: null },
    ],
  },
  "analise-clientes": {
    nome: "Análise de Clientes",
    planos: [
      { nome: "Essencial", descricao: "Para carteiras menores, com atendimento próximo.", preco: 247, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "Clientes na carteira", valor: "até 150" }], itens: CLIENTES, link: null },
      { nome: "Profissional", descricao: "Para equipes de venda com carteira em crescimento.", preco: 347, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "Clientes na carteira", valor: "até 500" }], itens: CLIENTES, destaque: true, link: null },
      { nome: "Avançado", descricao: "Para indústrias e distribuidoras com muitos pontos de venda.", preco: 597, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "Clientes na carteira", valor: "até 1.000" }], itens: CLIENTES, link: null },
      { nome: "Sob medida", descricao: "Orçamento ajustado à realidade da sua empresa.", preco: null, periodo: "", cobranca: "Valor definido na proposta", limites: [{ rotulo: "Clientes na carteira", valor: "acima de 1.000" }], itens: CLIENTES, link: null },
    ],
  },
  diagnostico: {
    nome: "Diagnóstico Tributário",
    planos: [
      { nome: "30 dias", descricao: "Para decidir o regime da sua empresa agora.", preco: 497, periodo: "", cobranca: "Pagamento único, 30 dias de acesso", limites: [{ rotulo: "CNPJ", valor: "1" }], itens: [...DIAGNOSTICO, "Relatório em PDF"], link: null },
      { nome: "Anual", descricao: "Para refazer a conta durante o ano, com os números reais.", preco: 997, periodo: "/ano", cobranca: "ou 12x de R$ 97,00", limites: [{ rotulo: "CNPJ", valor: "1" }], itens: [...DIAGNOSTICO, "Relatórios em PDF", "Histórico de relatórios liberado"], destaque: true, link: null },
      { nome: "Até 10 CNPJs", descricao: "Para grupos do setor e para quem atende empresas de alimentos.", preco: 397, periodo: "/mês", cobranca: "Cobrança mensal", limites: [{ rotulo: "CNPJs", valor: "até 10" }], itens: [...DIAGNOSTICO, "Relatórios em PDF ilimitados", "Histórico de relatórios liberado"], link: null },
    ],
  },
};
