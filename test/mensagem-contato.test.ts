import { test } from "node:test";
import assert from "node:assert/strict";
import { corpoDaMensagem, linkDeEmail } from "../site/servicos/mensagem.js";

const m = { nome: " Ana ", email: "ana@exemplo.com.br ", assunto: "Dúvida & preço", mensagem: "Olá!\nQuero saber mais." };

test("mensagem vai no formato do formulário do Netlify, com assunto e e-mail de resposta", () => {
  const c = new URLSearchParams(corpoDaMensagem(m));
  assert.equal(c.get("form-name"), "contato");
  assert.equal(c.get("nome"), "Ana");
  assert.equal(c.get("email"), "ana@exemplo.com.br");
  assert.equal(c.get("subject"), "Dúvida & preço");
  assert.equal(c.get("mensagem"), "Olá!\nQuero saber mais.");
});

test("se o envio falhar, o link de e-mail leva o texto digitado", () => {
  const u = new URL(linkDeEmail("contato@exemplo.com.br", m));
  assert.equal(u.pathname, "contato@exemplo.com.br");
  assert.equal(u.searchParams.get("subject"), "Dúvida & preço");
  assert.equal(u.searchParams.get("body"), "Olá!\nQuero saber mais.\n\nAna\nana@exemplo.com.br");
});
