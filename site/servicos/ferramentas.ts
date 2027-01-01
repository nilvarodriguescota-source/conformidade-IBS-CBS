/**
 * Acesso às ferramentas vendidas à parte: Precificação, Análise de Clientes e Diagnóstico Tributário.
 * Mesma ideia de sistema.ts (Conformidade IBS/CBS): só abre para quem entrou e tem a ferramenta
 * liberada no banco (tabela acessos_ferramentas). A assinatura da Conformidade não libera estas.
 */
import { acessoLivreParaTestes } from "../config/ambiente.js";
import { planosFerramentas, type FerramentaId } from "../config/planos-ferramentas.js";
import { ferramentaLiberada } from "./acesso.js";
import { autenticacao, carregarConta, pagamento } from "./conta.js";
import { rotas } from "./rotas.js";

/** Depois de criar a senha: área do cliente ou, para quem só tem uma ferramenta à parte, a própria ferramenta. */
export async function destinoDepoisDaSenha(): Promise<string> {
  try {
    const conta = await carregarConta();
    if (!conta.sessao || conta.assinatura) return rotas.conta;
    const acessos = await pagamento.acessosFerramentas(conta.sessao.usuario);
    const id = (Object.keys(planosFerramentas) as FerramentaId[]).find((f) => ferramentaLiberada(acessos, f));
    return id ? rotas.ferramentaPaga(id) : rotas.conta;
  } catch {
    return rotas.conta;
  }
}

/** Para onde mandar quem não pode abrir a ferramenta (null = pode abrir). */
export async function destinoSemFerramenta(id: FerramentaId): Promise<string | null> {
  // Ambiente de testes: abre direto, sem login (config/ambiente.ts)
  if (acessoLivreParaTestes()) return null;
  const sessao = await autenticacao.sessaoAtual();
  if (!sessao) return rotas.acessoFerramenta(id);
  const acessos = await pagamento.acessosFerramentas(sessao.usuario);
  return ferramentaLiberada(acessos, id) ? null : rotas.acessoFerramenta(id, true);
}
