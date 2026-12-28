import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import type { AnalysisResult } from "@/lib/excel-analyzer";
import { gerarRelatorio, nomeDoRelatorio } from "@/lib/relatorio-excel";

const TIPO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Downloads everything the screen shows as a structured Excel report. */
export function BaixarRelatorio({ result }: { result: AnalysisResult }) {
  const baixar = () => {
    try {
      const url = URL.createObjectURL(new Blob([gerarRelatorio(result)], { type: TIPO_XLSX }));
      const link = document.createElement("a");
      link.href = url;
      link.download = nomeDoRelatorio(result);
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
          O relatório em Excel traz todas as informações abaixo, uma aba por assunto.
        </p>
      </div>
      <Button onClick={baixar}>
        <Download className="h-4 w-4" aria-hidden="true" />
        Baixar relatório
      </Button>
    </div>
  );
}
