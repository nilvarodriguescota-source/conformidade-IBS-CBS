/** Lê os valores das células das duas primeiras abas da planilha, direto no navegador. */
import { strFromU8, unzipSync } from "fflate";
import { converterPlanilha, type Celulas } from "../../src/diagnostico/importar.js";

export function lerPlanilha(bytes: Uint8Array) {
  let zip: Record<string, Uint8Array>;
  try { zip = unzipSync(bytes, { filter: (f) => /^xl\/(workbook|sharedStrings|_rels\/workbook|worksheets\/sheet\d+)\.xml(\.rels)?$/.test(f.name) }); }
  catch { throw new Error("Não foi possível abrir o arquivo. Envie a planilha em formato .xlsx."); }
  const xml = (nome: string) => { const b = zip[nome]; return b ? new DOMParser().parseFromString(strFromU8(b), "application/xml") : null; };
  const livro = xml("xl/workbook.xml"), rels = xml("xl/_rels/workbook.xml.rels");
  if (!livro || !rels) throw new Error("O arquivo não é uma planilha .xlsx válida.");
  const textos = [...(xml("xl/sharedStrings.xml")?.getElementsByTagName("si") ?? [])].map((si) => [...si.getElementsByTagName("t")].map((t) => t.textContent ?? "").join(""));
  const destinos = new Map([...rels.getElementsByTagName("Relationship")].map((x) => [x.getAttribute("Id"), x.getAttribute("Target")!.replace(/^\/?(xl\/)?/, "xl/")]));
  const aba = (nome: string): Celulas => {
    const s = [...livro.getElementsByTagName("sheet")].find((x) => x.getAttribute("name") === nome);
    const doc = s && xml(destinos.get(s.getAttribute("r:id")) ?? "");
    if (!doc) throw new Error(`A aba "${nome}" não foi encontrada. Envie a planilha Planejamento Tributário 2027.`);
    const cel: Celulas = {};
    for (const c of doc.getElementsByTagName("c")) {
      const ref = c.getAttribute("r"), tipo = c.getAttribute("t"), v = c.getElementsByTagName("v")[0]?.textContent;
      if (!ref) continue;
      if (tipo === "inlineStr") cel[ref] = c.getElementsByTagName("t")[0]?.textContent ?? "";
      else if (v != null) cel[ref] = tipo === "s" ? textos[Number(v)] ?? "" : tipo === "str" || tipo === "e" ? v : Number(v);
    }
    return cel;
  };
  return converterPlanilha(aba("Entrada de Dados"), aba("Aliquota de Impostos"));
}
