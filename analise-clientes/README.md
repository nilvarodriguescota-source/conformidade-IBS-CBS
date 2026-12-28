# Análise de Clientes

Lê a planilha de vendas (.xls ou .xlsx, uma aba por mês) e compara os períodos: evolução do faturamento, clientes novos e perdidos, e produtos.

**Para usar:** abra a página `/analise-clientes` do site (menu Ferramentas → Análise de Clientes). O acesso é livre, sem login. A planilha é lida no próprio navegador; nada é enviado para fora nem fica guardado.

Esta pasta é independente do sistema de Conformidade IBS/CBS: tem `package.json`, código e testes próprios. Veio do repositório `nilvarodriguescota-source/client-evolution-tracker` (commit `c734d2b`); mudanças feitas lá não chegam aqui sozinhas.

## Manutenção

- Rode os comandos dentro desta pasta. Requer Node 20 ou mais novo. Rode `npm install` na primeira vez.
- `npm run gerar` gera de novo `site/html/analise-clientes.html`, o arquivo publicado. Rode depois de qualquer mudança e envie o arquivo junto: o build do site só o copia. Não edite esse HTML à mão.
- `npm test` roda os testes; `npm run dev` abre a ferramenta em http://localhost:8080.
- Leitura e cálculo: `src/lib/`. Tela: `src/pages/Index.tsx` e `src/components/`.
- Dados de clientes não entram neste repositório: planilhas e PDFs são ignorados pelo Git.
