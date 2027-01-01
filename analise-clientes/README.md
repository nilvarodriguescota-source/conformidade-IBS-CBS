# Análise de Clientes

Lê a planilha de vendas (.xls ou .xlsx, uma aba por mês) e compara os períodos: evolução do faturamento, clientes novos e perdidos, e produtos.

**Para usar:** abra a página `/analise-clientes` do site (menu Ferramentas → Análise de Clientes). Abre com login e acesso liberado; nos endereços de teste, abre direto. A planilha é lida no próprio navegador; nada é enviado para fora nem fica guardado.

A tela oferece duas planilhas-modelo para baixar e preencher (a ferramenta reconhece qual foi usada):

- **Opção 1:** o cliente vem em uma linha própria, `Cliente: CÓDIGO - NOME - Data da última compra: … - Fone: … - Celular: …`.
- **Opção 2:** o cliente vem em colunas próprias, `cliente` e `última compra`. Não tem telefone, que fica sem informação no levantamento.

Depois do upload, a tela oferece dois relatórios:

- **Baixar relatório em PDF**: documento com capa, gráficos e tabelas, em A4 deitado, pronto para apresentar. As listas longas mostram só as primeiras linhas e avisam quantas ficaram de fora.
- **Baixar relatório em Excel**: tudo o que a tela mostra, uma aba por assunto (sem os gráficos; os números deles estão nas tabelas).

Esta pasta é independente do sistema de Conformidade IBS/CBS: tem `package.json`, código e testes próprios. Veio do repositório `nilvarodriguescota-source/client-evolution-tracker` (commit `c734d2b`); mudanças feitas lá não chegam aqui sozinhas.

## Manutenção

- Rode os comandos dentro desta pasta. Requer Node 20 ou mais novo. Rode `npm install` na primeira vez.
- `npm run gerar` gera de novo `site/html/analise-clientes.html`, o arquivo publicado. Rode depois de qualquer mudança e envie o arquivo junto: o build do site só o copia. Não edite esse HTML à mão.
- `npm test` roda os testes; `npm run dev` abre a ferramenta em http://localhost:8080.
- Leitura e cálculo: `src/lib/`. Tela: `src/pages/Index.tsx` e `src/components/`.
- Relatório em Excel: `src/lib/relatorio-excel.ts`. Informação nova na tela deve entrar nele também. Textos comuns aos dois: `src/lib/apresentacao.ts`.
- Relatório em PDF: `src/lib/relatorio-pdf.ts`; fontes e imagens em `src/assets/pdf` (fontes geradas por `scripts/fontes-pdf.py`). Para ver as páginas: `PASTA_PDF=/tmp npm test -- relatorio-pdf` grava PDFs de exemplo.
- Planilhas-modelo: `src/assets/modelo-planilha-vendas.xlsx` e `modelo-planilha-vendas-opcao-2.xlsx`. Para trocar, substitua o arquivo (só com dados fictícios) e rode `npm run gerar`.
- A biblioteca `xlsx` é o `xlsx-js-style`: a mesma SheetJS 0.18.5, com cores e fontes na gravação.
- Dados de clientes não entram neste repositório: planilhas e PDFs são ignorados pelo Git.
