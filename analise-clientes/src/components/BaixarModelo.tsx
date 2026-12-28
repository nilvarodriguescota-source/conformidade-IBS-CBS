import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import modelo from "@/assets/modelo-planilha-vendas.xlsx";

/** The example spreadsheet the client downloads, fills in and uploads back. */
export function BaixarModelo() {
  return (
    <div className="mx-auto mt-8 max-w-2xl rounded-lg border border-border bg-card p-6">
      <h2 className="text-base font-semibold text-foreground">Ainda não tem a planilha pronta?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Baixe a planilha-modelo, troque os dados de exemplo pelos da sua empresa, com uma aba para
        cada mês, e envie o arquivo no campo acima.
      </p>
      <a
        href={modelo}
        download="modelo-planilha-vendas.xlsx"
        className={buttonVariants({ className: "mt-4" })}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Baixar planilha-modelo
      </a>
    </div>
  );
}
