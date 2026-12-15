import { test } from "node:test";
import assert from "node:assert/strict";
import { acessoLivreParaTestes } from "../site/config/ambiente.js";

test("acesso sem login só em Deploy Preview do Netlify", () => {
  assert.equal(acessoLivreParaTestes("deploy-preview-23--conformidadeibscbs.netlify.app", "1"), true);
  // Site de testes do Netlify: livre em qualquer build
  assert.equal(acessoLivreParaTestes("conformidadeibscbsatualizado.netlify.app", ""), true);
  assert.equal(acessoLivreParaTestes("conformidade-ibs-cbs.netlify.app", ""), true);
  assert.equal(acessoLivreParaTestes("conformidadeibscbssite.netlify.app", ""), true);
  assert.equal(acessoLivreParaTestes("conformidadeibscbssite2.netlify.app", ""), true);
  // Projeto novo do Netlify (qualquer nome): livre, sem cadastrar o endereço
  assert.equal(acessoLivreParaTestes("conformidadeibscbssite3.netlify.app", ""), true);
  assert.equal(acessoLivreParaTestes("projeto-novo-qualquer.netlify.app", ""), true);
  assert.equal(acessoLivreParaTestes("Projeto-Novo.Netlify.App", ""), true);
  assert.equal(acessoLivreParaTestes("main--projeto-novo.netlify.app", ""), true);
  // Endereço que só imita o Netlify: login obrigatório
  assert.equal(acessoLivreParaTestes("projeto.netlify.app.exemplo.com", ""), false);
  assert.equal(acessoLivreParaTestes("netlify.app", ""), false);
  // Produção do Netlify, Hostinger, branch deploy e build que não é de prévia: login obrigatório
  assert.equal(acessoLivreParaTestes("conformidadeibscbs.netlify.app", "1"), false);
  assert.equal(acessoLivreParaTestes("saboresestrategicos.com.br", "1"), false);
  assert.equal(acessoLivreParaTestes("claude-teste--conformidadeibscbs.netlify.app", "1"), false);
  assert.equal(acessoLivreParaTestes("deploy-preview-23--conformidadeibscbs.netlify.app", ""), false);
  assert.equal(acessoLivreParaTestes("deploy-preview-23--conformidadeibscbs.netlify.app.exemplo.com", "1"), false);
});
