# Conformidade IBS/CBS por XML

Substitui a planilha "Conformidade por XML V4.1". Confere o CST e o cClassTrib
de IBS/CBS informados nos XMLs de saída, aponta o que precisa de validação
humana, separa economia de risco e guarda a trilha de cada resultado.

Escopo: só IBS e CBS. ICMS, ST, DIFAL, PIS/Cofins, IPI, CEST e CSOSN ficam fora.

## Publicar (Hostinger)

O site oficial fica na Hostinger. A cada push na branch principal, o GitHub Actions
(`.github/workflows/hostinger.yml`) roda os testes, gera `public/` e grava o resultado na branch
`hostinger`, que a Hostinger puxa pelo recurso Git do hPanel. O `.htaccess` (de
`site/hospedagem/`) dá os endereços sem `.html` e os cabeçalhos de segurança.

O Netlify continua servindo de prévia: o `netlify.toml` roda `npm run build` e publica `public/`.

A raiz do site é o site institucional da Sabores Estratégicos (`index.html`, `consultoria.html`);
a Conformidade IBS/CBS é uma das ferramentas da empresa, com apresentação em `ferramenta-ibs-cbs.html`,
página de venda (planos) em `ibs-cbs.html` e o sistema em `/sistema.html`, sem nenhuma mudança. Arquitetura e
pontos de integração (login, pagamento, assinatura, treinamento): `site/README.md`.

Venda e login: a assinatura é vendida pela Kiwify e o login fica no Supabase; o webhook (uma
função do Supabase, código em `webhook/`) libera o acesso e convida o comprador por e-mail. Cada
plano tem um limite de XMLs de venda por mês, contado no banco. Configuração passo a passo:
`docs/kiwify-supabase/PASSO-A-PASSO.md`.

Na versão publicada o sistema roda inteiro no navegador (Web Worker), com o mesmo
código do servidor: a análise não passa por servidor nem banco de dados. A análise (XMLs,
respostas e resultados) fica salva no navegador de quem usa (IndexedDB) e continua
lá ao reabrir a página; outro computador ou navegador começa com a análise vazia.

Capacidade: até 10.000 XMLs por envio. Imposto Seletivo (IS): tributo separado do IBS/CBS, com base própria (`data/imposto-seletivo.json`), motor
próprio (`src/imposto-seletivo.ts`), validação em Pendências → IMPOSTO SELETIVO (separada da de IBS/CBS e com o
mesmo funcionamento) e a modalidade "IMPOSTO SELETIVO" no Relatório Final, só com os produtos validados. Regras, fontes, alíquotas
da MP 1.399/2026 e a análise dos produtos: `docs/imposto-seletivo/README.md`.

Validação em Pendências: cada escolha é marcada na hora e gravada em seguida, sem reprocessar
a análise. Os resultados são refeitos uma vez, com todas as escolhas, ao abrir Análise, Dashboard,
Resultados ou o Relatório Final (ou pelo botão "Atualizar resultados agora"). Produtos já validados
continuam em Pendências, em "Validados nesta análise", com a escolha marcada e alterável.

"Nova análise (limpar dados)" interrompe um processamento
em andamento, apaga tudo o que está na memória e no IndexedDB e só avisa depois de conferir que
ficou vazio. Testes de volume (precisam de `npm run build` antes):

```bash
node scripts/teste_volume_navegador.mjs   # site publicado num Chromium (precisa do Playwright): 1.400 a 10.000 XMLs, limpeza e interrupção
node scripts/teste_10000_xml.mjs          # servidor local: 10.000 XMLs num envio
node scripts/teste_imposto_seletivo.mjs     # site publicado num Chromium: Imposto Seletivo (XMLs reais, fabricante em 2027 e 10.000 XMLs)
node scripts/teste_validacao_relatorios.mjs  # site publicado num Chromium: escolhas em Pendências e as 4 modalidades do Relatório Final (1.400 e 10.000 XMLs)
```

## Como rodar no computador

```bash
npm install
npm start                    # compila e abre o sistema em http://localhost:3000
npm run site                 # site completo (página comercial + sistema) em http://localhost:4173
npm test                     # testes do motor, do sistema e do webhook da Kiwify
node dist/src/cli.js --xml ./xmls --empresa ./empresa.json --saida ./saida
```

`npm run build` gera `dist/` (servidor e CLI), `public/` (o site publicado e as
bibliotecas de gráfico, Excel e PDF, servidas localmente, sem CDN) e
`supabase/functions/kiwify-webhook/index.ts` (a função do webhook, num arquivo só).

`empresa.json`:

```json
{
  "cnpj": "00000000000000",
  "regime": "normal",
  "barOuRestaurante": false,
  "naturezaPorProduto": { "P123": "preparado_no_local" },
  "aceitarProjecao": false,
  "validacoes": [
    { "ncm": "19059010", "cProd": "P123", "regraId": "19059010-200034-VII-12",
      "resposta": "SIM", "autor": "clara", "data": "2026-09-20",
      "justificativa": "Pão de forma conforme a descrição do Anexo VII." }
  ]
}
```

A pasta de XMLs pode conter subpastas e arquivos `.zip`, sem limite de
quantidade.

Na tela do sistema, o cartão "Benefício por atividade" (aba Análise) permite declarar que a
empresa atende consumo no local (bar, restaurante, lanchonete). A declaração vale só para a
análise atual (`analise-atual/atividade.json`), prevalece sobre o `barOuRestaurante` do
`empresa.json` e faz cada produto vendido receber a pergunta "preparado e servido no local
ou mercadoria" em Pendências, inclusive quando o NCM não tem regra de redução.

## Saída

| Arquivo | Conteúdo |
| --- | --- |
| `vereditos.json` | Um registro por item, com regra aplicada, motivo, base, alíquotas usadas e o que faltou |
| `indicadores.json` | Totais por estado, conformidade, economia, exposição e avisos |
| `fila-validacao.json` | Pares produto + NCM que dependem de resposta humana, do maior valor para o menor |
| `descartados.json` | Todo documento que ficou de fora e por quê |

## Estados do veredito

| Estado | Significado |
| --- | --- |
| `CORRETO` | Códigos informados conferem com a regra aplicável |
| `INCORRETO_ECONOMIA` | Havia benefício aplicável e não foi usado: imposto pago a mais |
| `INCORRETO_RISCO` | Benefício usado sem regra que o ampare, ou campo obrigatório em branco: exposição a autuação |
| `REQUER_VALIDACAO` | O NCM admite um ou mais enquadramentos; a composição do produto decide |
| `NAO_OBRIGATORIO` | Preenchimento ainda não exigido para a data e o regime do emitente |
| `INDETERMINADO` | Falta dado. O sistema diz o que falta e não calcula |

Nenhum estado é decidido por valor presumido. Sem alíquota publicada para o
período, os campos de economia e exposição voltam nulos e o motivo diz por quê.

## Estrutura

| Arquivo | Papel |
| --- | --- |
| `src/parser.ts` | Leitura de NF-e/NFC-e e eventos; seleção de vendas, deduplicação por chave |
| `src/motor.ts` | Classificação esperada e comparação; estados e efeito financeiro |
| `src/parametros.ts` | Alíquotas de referência e obrigatoriedade, com vigência e fonte |
| `src/legado.ts` | Reprodução da planilha V4.1, com os defeitos, só para regressão |
| `src/indicadores.ts` | Indicadores do painel e fila de validação |
| `scripts/extrair_base.py` | Gera `data/base-normativa.json` a partir da planilha, saneando a base |
| `sql/schema.sql` | Esquema PostgreSQL com versão da base, vereditos e validações |
| `src/servidor.ts` / `src/pagina.ts` | Rotas da API e HTML da tela |
| `src/arquivos.ts` | Hash e cabeçalho de arquivos grandes sem carregá-los inteiros (explicacoes.json passa de 500 MB) |
| `web/` | Versão do navegador: sistema de arquivos em memória, worker, gerador de .xlsx |
| `web/marca/` | Imagens da marca Sabores Estratégicos usadas na tela, na impressão e no PDF; a logo original fica em `origem/` e as demais saem de `scripts/gerar_marca.py` |
| `scripts/build-web.mjs` | Gera `public/`, o site publicado (o sistema vai para `sistema.html`) |
| `site/` | Site comercial e área do cliente; `scripts/build-site.mjs` monta em `public/` (ver `site/README.md`) |
| `docs/etapa10/` | Auditoria da planilha V4.1 frente ao sistema e às fontes oficiais (diagnóstico, mapa linha a linha, proposta D5, natureza dos produtos) |
| `test/fixtures/empresa-teste.json` | Dados fixos dos testes (o `empresa.json` da raiz é configuração e pode mudar) |

## Base normativa

`data/base-normativa.json` sai da aba "Base de dados" da planilha, saneada:
1.369 regras, 1.193 NCMs, 46 deles com mais de um código possível. O relatório
da carga (`data/base-normativa-relatorio.json`) lista cada problema encontrado.

A carga definitiva deve vir da tabela oficial exportada do
[portal da conformidade](https://dfe-portal.svrs.rs.gov.br/Cff/ClassificacaoTributaria)
(CSV, Excel ou JSON), que traz o número do anexo por código. O campo `vedacoes`
do esquema existe para guardar as exceções de cada anexo, que aparecem na tela
de validação.

## Defeitos da planilha e o que mudou

| # | Defeito na V4.1 | Onde foi resolvido |
| --- | --- | --- |
| D01 | LEFT JOIN por NCM duplicava linhas e inflava o faturamento | `motor.ts`: uma linha por item; as regras candidatas ficam no veredito |
| D02 | NCM com códigos conflitantes saía CORRETO e INCORRETO | Estado `REQUER_VALIDACAO` com as opções |
| D03 | Regime de bares e restaurantes inexistente | `naturezaDoItem` + `BARES_RESTAURANTES` (art. 275) |
| D04 | Economia com 9% presumido sobre vProd | `parametros.ts` com vigência e fonte; base = vBC |
| D05 | Respostas SIM/NÃO apagadas no refresh | `validacao_beneficio` no banco, com autor, data e histórico |
| D06 | NCM fora da base presumia tributação integral | Motivo explícito; validação decide |
| D07 | Campo vazio virava não conformidade | `preenchimentoObrigatorio` por data, modelo e regime |
| D08 | Não separava risco de economia | Estados `INCORRETO_RISCO` e `INCORRETO_ECONOMIA` |
| D10-D13 | Base com texto livre, NCM de 7 dígitos, colunas deslocadas, fundamento errado | `scripts/extrair_base.py` |
| D14-D16 | Devolução, cancelamento e XML duplicado entravam no cálculo | `selecionarVendas` |
| D19, D23 | Erros sem log, limite de 1.000 XMLs, sem ZIP nem subpastas | `cli.ts` e `descartados.json` |

## Base normativa após a Etapa 10

Além das 1.369 regras da planilha, a base tem 1.066 regras de fonte oficial (decisão D5): NCMs que a
LC 214/2025 e o SVRS listam para os mesmos 12 códigos. Cada uma traz o item da lei e a entrada do SVRS
(`docs/etapa10/proposta-d5.json`). Ordem para refazer: `node scripts/proposta_d5.mjs`, `node scripts/aplicar_d5.mjs`,
`node scripts/auditoria_oficial.mjs`, `node scripts/gerar_base_v2.mjs`, `node scripts/auditoria_oficial.mjs`.

## O que falta

- Carga a partir do JSON oficial do portal da conformidade, com as vedações por anexo.
- Tela de validação (hoje as respostas entram pelo `empresa.json`).
- Alíquota de referência de 2027, quando o Senado publicar.
- Cadastro de natureza do item por produto para clientes que servem consumo no local.
