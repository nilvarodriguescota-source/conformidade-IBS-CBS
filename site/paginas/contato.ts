/** Fale Conosco: confere os campos, envia a mensagem e mostra a confirmação. */
import { produto } from "../config/produto.js";
import { enviarMensagem, linkDeEmail, type Mensagem } from "../servicos/mensagem.js";
import { $, aguardar, esc, icone } from "../ui/comum.js";
import { emailValido, erroNoCampo, limparErros, mostrarAlerta } from "../ui/formularios.js";

const form = $<HTMLFormElement>("[data-form-contato]")!;
const retorno = $("[data-retorno]")!;
const campo = (nome: string) => form.elements.namedItem(nome) as HTMLInputElement | HTMLTextAreaElement;
form.noValidate = true;

function conferir(): boolean {
  limparErros(form);
  if (!campo("nome").value.trim()) erroNoCampo(campo("nome"), "Informe seu nome.");
  if (!emailValido(campo("email").value)) erroNoCampo(campo("email"), "Informe um e-mail válido.");
  if (!campo("subject").value.trim()) erroNoCampo(campo("subject"), "Informe o assunto.");
  if (!campo("mensagem").value.trim()) erroNoCampo(campo("mensagem"), "Escreva sua mensagem.");
  const primeiro = form.querySelector<HTMLElement>("[aria-invalid=true]");
  primeiro?.focus();
  return !primeiro;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  mostrarAlerta(retorno, "");
  if (!conferir()) return;
  const m: Mensagem = {
    nome: campo("nome").value,
    email: campo("email").value,
    assunto: campo("subject").value,
    mensagem: campo("mensagem").value,
  };
  const botao = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  aguardar(botao, true, "Enviando...");
  try {
    await enviarMensagem(m, campo("site").value);
    $("[data-enviada-email]")!.textContent = m.email.trim();
    form.hidden = true;
    const enviada = $("[data-enviada]")!;
    enviada.hidden = false;
    enviada.focus({ preventScroll: true });
    enviada.parentElement!.scrollIntoView({ block: "start", behavior: "instant" });
  } catch (erro) {
    console.error(erro);
    const destino = produto.contato.emailSuporte;
    mostrarAlerta(retorno, "Não foi possível enviar agora. Seu texto continua aqui: tente de novo em instantes.");
    if (destino) retorno.innerHTML = `${icone("alerta")}<span>Não foi possível enviar agora. Seu texto continua aqui: tente de novo ou <a href="${esc(linkDeEmail(destino, m))}"><b>envie pelo seu e-mail</b></a>.</span>`;
  } finally {
    aguardar(botao, false);
  }
});
