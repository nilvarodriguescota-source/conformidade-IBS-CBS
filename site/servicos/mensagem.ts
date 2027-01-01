/**
 * Mensagem da página Fale Conosco. Quem recebe e encaminha ao e-mail é o formulário do Netlify
 * (docs/formulario-contato.md). Sem o formulário ativo, o servidor responde 404 e a página avisa.
 */
export interface Mensagem {
  nome: string;
  email: string;
  assunto: string;
  mensagem: string;
}

/** Corpo no formato que o Netlify espera: "subject" é o assunto do e-mail e "email", a resposta. */
export function corpoDaMensagem(m: Mensagem, armadilha = ""): string {
  return new URLSearchParams({
    "form-name": "contato",
    site: armadilha,
    nome: m.nome.trim(),
    email: m.email.trim(),
    subject: m.assunto.trim(),
    mensagem: m.mensagem.trim(),
  }).toString();
}

/** Link que abre o programa de e-mail com o texto já digitado, para o envio que falhou não se perder. */
export function linkDeEmail(destino: string, m: Mensagem): string {
  const corpo = `${m.mensagem.trim()}\n\n${m.nome.trim()}\n${m.email.trim()}`;
  return `mailto:${destino}?subject=${encodeURIComponent(m.assunto.trim())}&body=${encodeURIComponent(corpo)}`;
}

export async function enviarMensagem(m: Mensagem, armadilha = ""): Promise<void> {
  const r = await fetch("/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: corpoDaMensagem(m, armadilha),
  });
  if (!r.ok) throw new Error(`Envio da mensagem recusado (${r.status})`);
}
