/**
 * Acesso de teste sem login: SOMENTE no ambiente de testes do Netlify.
 *
 * Vale em três casos:
 *  A. o site de testes do Netlify (ENDERECOS_DE_TESTE, abaixo), em qualquer tipo de build;
 *  A2. qualquer outro projeto do Netlify (<nome>.netlify.app), para que um projeto novo já abra o
 *      sistema sem login, sem precisar cadastrar o endereço aqui. Exceção: o site oficial do
 *      Netlify (SITES_OFICIAIS_NETLIFY) e os endereços derivados dele (branch deploys e prévias);
 *  B. os Deploy Previews do Netlify, quando as duas condições valem ao mesmo tempo:
 *  1. o build foi feito pelo Netlify como Deploy Preview (CONTEXT=deploy-preview, gravado no build
 *     por scripts/build-site.mjs);
 *  2. a página está aberta num endereço de Deploy Preview (deploy-preview-NN--<site>.netlify.app).
 *
 * Em qualquer outro caso o login e a assinatura continuam obrigatórios: site oficial na Hostinger
 * (domínio próprio), conformidadeibscbs.netlify.app e os branch deploys dele. O login não foi removido do código.
 *
 * Para desligar também nos Deploy Previews: variável ACESSO_LIVRE=0 no Netlify.
 */

/** Sites de teste do Netlify (endereço exato). Para voltar a exigir login neles, tire daqui. */
const ENDERECOS_DE_TESTE = [
  "conformidadeibscbsatualizado.netlify.app",
  "conformidade-ibs-cbs.netlify.app",
  "conformidadeibscbssite.netlify.app",
  "conformidadeibscbssite2.netlify.app",
];

/** Sites oficiais no Netlify: login obrigatório (prévias só com build de Deploy Preview). */
const SITES_OFICIAIS_NETLIFY = ["conformidadeibscbs"];

/** Endereço de projeto do Netlify: <site>.netlify.app ou <prefixo>--<site>.netlify.app. */
const ENDERECO_NETLIFY = /^(?:[a-z0-9-]+--)?([a-z0-9-]+)\.netlify\.app$/i;

/** Endereço de um Deploy Preview do Netlify. */
const ENDERECO_DEPLOY_PREVIEW = /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/i;

/** "1" só em build de Deploy Preview do Netlify (scripts/build-site.mjs); "" nos demais. */
declare const __ACESSO_LIVRE__: string;

export function acessoLivreParaTestes(
  host: string = typeof location === "undefined" ? "" : location.hostname,
  buildDePrevia: string = typeof __ACESSO_LIVRE__ === "undefined" ? "" : __ACESSO_LIVRE__,
): boolean {
  const h = host.toLowerCase();
  if (ENDERECOS_DE_TESTE.includes(h)) return true;
  const netlify = ENDERECO_NETLIFY.exec(h);
  if (netlify && !SITES_OFICIAIS_NETLIFY.includes(netlify[1]!)) return true;
  return buildDePrevia === "1" && ENDERECO_DEPLOY_PREVIEW.test(host);
}
