/**
 * Fontes e imagens da marca usadas no PDF. No build viram endereços "data:",
 * embutidos na página: nada é baixado de fora.
 *
 * As fontes são as do site (Cormorant Garamond e Outfit, licença OFL) em TTF,
 * o único formato que o jsPDF aceita, com os algarismos já alinhados.
 */
import cormorant from "@/assets/pdf/cormorant-700.ttf?inline";
import outfit from "@/assets/pdf/outfit-400.ttf?inline";
import outfitForte from "@/assets/pdf/outfit-600.ttf?inline";
import assinaturaNegativa from "@/assets/pdf/assinatura-negativa.png?inline";
import corujaNegativa from "@/assets/pdf/coruja-negativa.png?inline";
import corujaPositiva from "@/assets/pdf/coruja-positiva.png?inline";

const base64 = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);

/** Everything in base64, without the "data:" prefix */
export interface RecursosPdf {
  cormorant: string;
  outfit: string;
  outfitForte: string;
  assinaturaNegativa: string;
  corujaNegativa: string;
  corujaPositiva: string;
}

export const recursosPdf: RecursosPdf = {
  cormorant: base64(cormorant),
  outfit: base64(outfit),
  outfitForte: base64(outfitForte),
  assinaturaNegativa: base64(assinaturaNegativa),
  corujaNegativa: base64(corujaNegativa),
  corujaPositiva: base64(corujaPositiva),
};
