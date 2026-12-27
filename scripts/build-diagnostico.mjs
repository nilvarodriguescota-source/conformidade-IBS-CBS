// Gera diagnostico-tributario/Diagnostico-Tributario-2027.html: o sistema de diagnóstico em um único
// arquivo, com fontes, marca e código embutidos. Abre com dois cliques e funciona sem internet.
import { build, transform } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = join(raiz, "diagnostico-tributario", "app");
const dados = (tipo, ...caminho) => `data:${tipo};base64,${readFileSync(join(raiz, ...caminho)).toString("base64")}`;
const png = (nome) => dados("image/png", "site", "imagens", nome);
const imagens = { corujaNegativa: png("coruja-negativa-grande.png"), corujaPositiva: png("coruja-positiva-grande.png"), assinaturaNegativa: png("assinatura-negativa-grande.png"), assinaturaPositiva: png("assinatura-positiva-grande.png") };

const js = await build({ entryPoints: [join(app, "app.ts")], bundle: true, write: false, minify: true, format: "iife", target: "es2020", charset: "utf8", legalComments: "none", define: { __IMAGENS__: JSON.stringify(imagens) } });
const css = (await transform(readFileSync(join(app, "estilo.css"), "utf8"), { loader: "css", minify: true })).code.replace(/url\(["']?fonte:([\w-]+)["']?\)/g, (_, f) => `url(${dados("font/woff2", "site", "fontes", `${f}.woff2`)})`);
const codigo = js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const trocas = { estilo: css, codigo, coruja: imagens.corujaNegativa, icone: dados("image/png", "web", "marca", "icone.png") };
const html = readFileSync(join(app, "index.html"), "utf8").replace(/\/\*@(\w+)\*\//g, (_, k) => trocas[k]);
const saida = join(raiz, "diagnostico-tributario", "Diagnostico-Tributario-2027.html");
writeFileSync(saida, html);
console.log(`${saida} (${Math.round(html.length / 1024)} KB)`);
