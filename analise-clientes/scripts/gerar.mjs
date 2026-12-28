// Gera site/html/analise-clientes.html (página /analise-clientes do site): a ferramenta em um
// único arquivo, com estilo, código e planilha-modelo embutidos. O build do site só copia esse arquivo.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(raiz); // o Tailwind procura as classes a partir da pasta atual
const { output } = await build({ root: raiz, logLevel: "warn", build: { write: false, rollupOptions: { output: { inlineDynamicImports: true } }, chunkSizeWarningLimit: 2000, assetsInlineLimit: 1024 * 1024 } });

const scripts = output.filter((a) => a.type === "chunk");
const estilos = output.filter((a) => a.fileName.endsWith(".css"));
const pagina = output.find((a) => a.fileName === "index.html");
const sobras = output.filter((a) => a !== pagina && !scripts.includes(a) && !estilos.includes(a));
if (scripts.length !== 1 || estilos.length !== 1 || sobras.length) {
  throw new Error(`Esperado 1 script e 1 estilo; vieram: ${output.map((a) => a.fileName).join(", ")}`);
}

const codigo = scripts[0].code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
const html = pagina.source
  .replace(/\s*<script type="module"[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${estilos[0].source}</style>`)
  .replace("</body>", () => `<script type="module">${codigo}</script>\n  </body>`);
if (/(src|href)="\/assets\//.test(html)) throw new Error("Sobrou referência a /assets/ na página.");

const saida = join(raiz, "..", "site", "html", "analise-clientes.html");
writeFileSync(saida, html);
console.log(`${saida} (${Math.round(html.length / 1024)} KB)`);
