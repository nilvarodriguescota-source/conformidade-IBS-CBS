# Diagnóstico Tributário 2027

Sistema de diagnóstico rápido, com base na planilha "Planejamento Tributário 2027": compara Lucro Presumido, Lucro Real, Simples Nacional e Simples Híbrido e gera o relatório em PDF com a identidade da Sabores Estratégicos.

**Para usar:** abra a página `/diagnostico` do site (menu Ferramentas → Diagnóstico Tributário). Abre com login e acesso liberado; nos endereços de teste, abre direto.

Esta pasta é independente do sistema de Conformidade IBS/CBS: tem `package.json`, código e testes próprios, e nada dela entra no cálculo nem nos testes de lá. Veio do repositório `nilvarodriguescota-source/diagn-sticoempresa` (commit `a7c5b77`).

1. Preencha as etapas 1 a 3. A etapa 4 traz as alíquotas para conferência.
2. Veja o resultado em **Diagnóstico**.
3. Clique em **Gerar relatório**, depois em **Salvar em PDF**, e escolha "Salvar como PDF" na janela de impressão.

O preenchimento fica guardado só no navegador em uso e reaparece na próxima visita; nada é enviado para fora.

Cada relatório gerado com dados diferentes vira uma nova versão da empresa em **Meus relatórios**. Dali é possível abrir de novo, salvar em PDF ou usar os dados daquela versão para outro teste. O sistema guarda os dados, não o arquivo PDF, e monta o relatório outra vez ao abrir.

## Manutenção

| O quê | Onde |
|---|---|
| Cálculo e tabelas do Simples | `src/calculo.ts`, `src/tabelas.ts` |
| Conclusão, alertas, plano de ação e cenários | `src/parecer.ts` |
| Leitura da planilha (sem botão na tela desde dez/2026) | `src/importar.ts`, `app/leitor-xlsx.ts` |
| Tela, gráficos e relatório | `app/` |

- Rode os comandos dentro desta pasta. Requer Node 20 ou mais novo. Rode `npm install` na primeira vez.
- `npm run gerar` gera de novo `site/html/diagnostico.html`, o arquivo publicado. Rode depois de qualquer mudança e envie o arquivo junto: o build do site só o copia. Não edite esse HTML à mão.
- `npm test` roda os testes. `test/diagnostico.test.ts` compara o cálculo com a planilha em 64 cenários fictícios. Se as fórmulas da planilha mudarem, gere os cenários com `python3 scripts/cenarios.py PLANILHA.xlsx`.
- O ponto de virada entre Real e Presumido, o teste de cenários e os alertas são acréscimos do sistema; não existem na planilha.
- No navegador, os dados ficam em `sabores-diagnostico` (e `sabores-diagnostico-2027`, da versão antiga). Não use esses nomes em outras páginas do site.
- A marca fica em `marca/`; contatos e CNPJ do relatório, em `app/marca.ts`.
- Dados de clientes não entram neste repositório: planilhas, cópias de segurança e PDFs são ignorados pelo Git.
