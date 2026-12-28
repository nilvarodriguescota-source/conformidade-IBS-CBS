import { useState } from "react";
import { FileUpload } from "@/components/FileUpload";
import { AnalysisResults } from "@/components/AnalysisResults";
import { BaixarModelo } from "@/components/BaixarModelo";
import { BaixarRelatorio } from "@/components/BaixarRelatorio";
import { analyzeWorkbook, type AnalysisResult } from "@/lib/excel-analyzer";
import { ArrowLeft, BarChart3, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const Index = () => {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (buffer: ArrayBuffer, _fileName: string) => {
    try {
      setError(null);
      const analysis = analyzeWorkbook(buffer);
      setResult(analysis);
    } catch (e: any) {
      setError(e.message || "Erro ao processar planilha.");
      setResult(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight text-foreground">
              Análise de Clientes
            </h1>
            <p className="text-xs text-muted-foreground">
              Comparativo de períodos • Clientes &amp; Produtos
            </p>
          </div>
          <a
            href="/"
            className="ml-auto flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar ao site
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-6 py-8">
        <FileUpload onFileLoaded={handleFile} />

        {error && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="flex items-center gap-3 py-4">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </CardContent>
          </Card>
        )}

        {result && (
          <>
            <BaixarRelatorio result={result} />
            <AnalysisResults result={result} />
          </>
        )}

        {/* Also shown after an error: the model is what fixes a file that was not read */}
        {!result && (
          <div className="py-8 text-center">
            <p className="text-lg text-muted-foreground">
              Carregue uma planilha Excel (.xls ou .xlsx) com pelo menos duas abas para começar a análise.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Colunas esperadas: Código, Descrição, UN, Qtd. venda, Preço médio venda, Venda bruta
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Os clientes podem vir em linhas de cabeçalho no formato "Cliente: CÓDIGO - NOME - ..." (opção 1)
              ou em colunas próprias, "cliente" e "última compra" (opção 2)
            </p>
            <BaixarModelo />
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
