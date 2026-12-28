import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import opcao1 from "@/assets/modelo-planilha-vendas.xlsx";
import opcao2 from "@/assets/modelo-planilha-vendas-opcao-2.xlsx";

const MODELOS = [
  {
    titulo: "Opção 1",
    descricao:
      "Cada cliente em uma linha de cabeçalho, com código, nome, última compra, fone e celular.",
    arquivo: opcao1,
    nome: "modelo-planilha-vendas.xlsx",
  },
  {
    titulo: "Opção 2",
    descricao:
      "Cliente e última compra em colunas próprias. Não tem telefone: esse dado fica sem informação no resultado.",
    arquivo: opcao2,
    nome: "modelo-planilha-vendas-opcao-2.xlsx",
  },
];

/** The example spreadsheets the client downloads, fills in and uploads back. */
export function BaixarModelo() {
  return (
    <section className="mx-auto mt-8 max-w-3xl">
      <h2 className="text-base font-semibold text-foreground">Ainda não tem a planilha pronta?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Escolha uma das planilhas-modelo, troque os dados de exemplo pelos da sua empresa, com uma
        aba para cada mês, e envie o arquivo no campo acima.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {MODELOS.map((m) => (
          <div
            key={m.nome}
            className="flex flex-col items-center rounded-lg border border-border bg-card p-6"
          >
            <h3 className="font-semibold text-foreground">{m.titulo}</h3>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">{m.descricao}</p>
            <a
              href={m.arquivo}
              download={m.nome}
              className={buttonVariants({ className: "mt-auto" })}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Baixar planilha · {m.titulo}
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
