import { FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import type { AnalysisResult } from "@/lib/excel-analyzer";
import { gerarRelatorio, nomeDoRelatorio } from "@/lib/relatorio-excel";
import { gerarPdf } from "@/lib/relatorio-pdf";
import { recursosPdf } from "@/lib/relatorio-pdf-recursos";

const TIPOS = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

/** Downloads the analysis: a PDF to present, or an Excel with every detail. */
export function BaixarRelatorio({ result }: { result: AnalysisResult }) {
  const baixar = (extensao: "xlsx" | "pdf") => {
    try {
      const dados = extensao === "pdf" ? gerarPdf(result, recursosPdf) : gerarRelatorio(result);
      const url = URL.createObjectURL(new Blob([dados], { type: TIPOS[extensao] }));
      const link = document.createElement("a");
      link.href = url;
      link.download = nomeDoRelatorio(result, extensao);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      console.error("[BaixarRelatorio]", e);
      toast.error("Não foi possível gerar o relatório. Tente novamente.");
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Resultado da análise</h2>
        <p className="text-sm text-muted-foreground">
          Em PDF, com gráficos, pronto para apresentar; em Excel, com todas as informações, uma aba
          por assunto.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => baixar("pdf")}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          Baixar relatório em PDF
        </Button>
        <Button variant="outline" onClick={() => baixar("xlsx")}>
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          Baixar relatório em Excel
        </Button>
      </div>
    </div>
  );
}
