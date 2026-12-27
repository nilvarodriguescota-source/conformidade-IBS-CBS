# Diagnóstico Tributário 2027

Sistema de diagnóstico rápido, com base na planilha "Planejamento Tributário 2027": compara Lucro Presumido, Lucro Real, Simples Nacional e Simples Híbrido e gera o relatório em PDF com a identidade da Sabores Estratégicos.

**Para usar:** abra `Diagnostico-Tributario-2027.html` com dois cliques, no Chrome ou no Edge. Não precisa instalar nada nem ter internet.

1. Preencha as etapas 1 a 3, ou clique em **Importar planilha** e escolha o `.xlsx` já preenchido. A etapa 4 traz as alíquotas para conferência.
2. Veja o resultado em **Diagnóstico**.
3. Clique em **Gerar relatório**, depois em **Salvar em PDF**, e escolha "Salvar como PDF" na janela de impressão.

Os clientes ficam guardados só no navegador em uso. Em **Meus clientes** há cópia de segurança para guardar ou levar para outro computador.

## Manutenção

| O quê | Onde |
|---|---|
| Cálculo e tabelas do Simples | `src/diagnostico/calculo.ts`, `src/diagnostico/tabelas.ts` |
| Conclusão, alertas, plano de ação e cenários | `src/diagnostico/parecer.ts` |
| Leitura da planilha | `src/diagnostico/importar.ts`, `app/leitor-xlsx.ts` |
| Tela, gráficos e relatório | `app/` |

- `npm run diagnostico` gera de novo o arquivo HTML. Rode depois de qualquer mudança.
- `test/diagnostico.test.ts` compara o cálculo com a planilha em 64 cenários fictícios. Se as fórmulas da planilha mudarem, gere os cenários com `python3 scripts/cenarios_diagnostico.py PLANILHA.xlsx`.
- O ponto de virada entre Real e Presumido, o teste de cenários e os alertas são acréscimos do sistema; não existem na planilha.
- O sistema não faz parte do site publicado.
