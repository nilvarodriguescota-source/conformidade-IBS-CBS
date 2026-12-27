/** Leitura do resultado em linguagem de cliente: conclusão, pontos de atenção e próximos passos. Sem DOM. */
import { calcular, viradaHibrido, viradaLucroReal, type Entrada, type Parametros, type Regime, type Resultado } from "./calculo.js";

export const NOME: Record<Regime, string> = {
  "LUCRO PRESUMIDO": "Lucro Presumido", "LUCRO REAL": "Lucro Real", "SIMPLES NACIONAL": "Simples Nacional", "SIMPLES HÍBRIDO": "Simples Híbrido",
};
const milhar = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
export const reais = (v: number) => (Math.round(v) < 0 ? "-" : "") + "R$\u00a0" + milhar.format(Math.abs(Math.round(v)));
export const pct = (v: number, casas = 1) => (100 * v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) + "%";

export interface Ponto { nivel: "alerta" | "atencao" | "informacao"; titulo: string; texto: string }
export interface Passo { titulo: string; prazo: string; texto: string }
export interface Parecer { manchete: string; resumo: string; apertada: boolean; economiaAnual: number; pontos: Ponto[]; passos: Passo[]; semPrazo: boolean }

const ehSimples = (r: Regime) => r === "SIMPLES NACIONAL" || r === "SIMPLES HÍBRIDO";

export function montarParecer(e: Entrada, p: Parametros, r: Resultado): Parecer {
  const melhor = r.melhor!, nome = NOME[melhor.regime], atual = NOME[r.atual.regime];
  const economiaAnual = Math.max(0, r.economia ?? 0);
  const jaEsta = melhor.regime === r.atual.regime || (r.economia != null && r.economia < 1);
  const apertada = r.segundo != null && r.vantagem < 0.005 * r.receita;
  const semPrazo = ehSimples(melhor.regime) && !ehSimples(r.atual.regime);
  const virada = viradaLucroReal(e, p, r);

  const manchete = r.economia == null ? `O regime indicado é o ${nome}`
    : jaEsta ? `A empresa já está no regime mais vantajoso` : `Mudar para o ${nome} reduz a carga em ${reais(economiaAnual)} por ano`;
  const criterio = "considerados os tributos da empresa e o crédito de CBS/IBS que os clientes PJ aproveitam";
  const resumo = r.economia == null
    ? `Com receita de ${reais(r.receita)}, a empresa não pode permanecer no ${atual}. Entre os regimes permitidos, o ${nome} tem a menor carga, ${criterio}.`
    : jaEsta
      ? `Para os dados informados, o ${nome} tem a menor carga entre os regimes permitidos, ${criterio}.${r.segundo ? ` A vantagem sobre o ${NOME[r.segundo.regime]} é de ${reais(r.vantagem)} por ano.` : ""}`
      : `O ${nome} tem a menor carga entre os regimes permitidos, ${criterio}. A diferença para o ${atual}, regime atual, equivale a ${reais(economiaAnual / 12)} por mês.`;

  const pontos: Ponto[] = [];
  const ponto = (nivel: Ponto["nivel"], titulo: string, texto: string) => pontos.push({ nivel, titulo, texto });
  if (r.economia == null) ponto("alerta", "Regime atual não permitido", `A receita informada ultrapassa o limite do ${atual}. O enquadramento precisa ser corrigido para 2027.`);
  if (semPrazo) ponto("alerta", "Prazo do Simples para 2027", `Para empresas já abertas, a opção pelo Simples em 2027 terminou em 15/10/2026. Se ela não foi feita, o ${nome} só fica disponível para 2028${melhorDisponivel(r) ? `; em 2027, a melhor alternativa é o ${melhorDisponivel(r)}` : ""}.`);
  if (melhor.regime === "SIMPLES HÍBRIDO" && r.atual.regime === "SIMPLES NACIONAL") ponto("alerta", "Economia parcial em 2027", "O valor anual supõe o Híbrido em todo o período da CBS. Quem não optou em 2026 só pode aderir para o 2º semestre de 2027, então a economia deste ano será menor.");
  if (r.lucroReal < 0) ponto("alerta", "Prejuízo projetado", `Os números indicam prejuízo de ${reais(-r.lucroReal)} em 12 meses, já descontados os tributos do Lucro Real. Com prejuízo não há IRPJ nem CSLL no Lucro Real, mas a operação consome caixa. Confirme receitas, compras e despesas com a contabilidade.`);
  if (virada.lucro != null) {
    const real = melhor.regime === "LUCRO REAL";
    if (real || r.segundo?.regime === "LUCRO REAL") ponto("atencao", "O lucro decide entre Real e Presumido", `O Lucro Real custa menos que o Presumido enquanto o lucro anual, antes de IRPJ e CSLL, ficar abaixo de ${reais(virada.lucro)} (${pct(virada.lucro / r.receita)} da receita). Acima disso, a vantagem passa ao Presumido.`);
  }
  if (apertada && r.segundo) ponto("atencao", "Diferença pequena entre os regimes", `A vantagem de ${reais(r.vantagem)} é menor que 0,5% da receita. Valide os dados antes de mudar de regime.`);
  if (r.menorImposto && r.menorImposto.regime !== melhor.regime) ponto("atencao", "Menor imposto não é a melhor escolha", `O ${NOME[r.menorImposto.regime]} paga menos imposto próprio, mas transfere menos crédito aos clientes PJ. Contando esse crédito, o ${nome} fica à frente.`);
  const servicos = e.receitas.servicosIII + e.receitas.servicosIV + e.receitas.servicosV;
  if (servicos > 0 && p.iss === 0) ponto("alerta", "ISS não informado", "Há receita de serviços com ISS de 0%. Informe a alíquota do município para concluir o comparativo.");
  if (melhor.regime !== "SIMPLES NACIONAL" && e.gastos.demais > 0 && e.fornecedores.demaisCreditoCbs > 0) {
    const sem = calcular({ ...e, fornecedores: { ...e.fornecedores, demaisCreditoCbs: 0 } }, p);
    const aumento = sem.regimes[1]!.tributos.cbs + sem.regimes[1]!.tributos.ibs - r.regimes[1]!.tributos.cbs - r.regimes[1]!.tributos.ibs;
    if (aumento > 0.001 * r.receita) ponto("atencao", "Créditos das demais despesas", `O cálculo supõe que ${pct(e.fornecedores.demaisCreditoCbs, 0)} das demais despesas (${reais(e.gastos.demais)}) geram crédito de CBS/IBS. Sem esse crédito, a CBS e o IBS do regime regular sobem até ${reais(aumento)}. Confira quais despesas têm nota fiscal com destaque.`);
  }
  if (e.gastos.proLabore === 0) ponto("atencao", "Pró-labore zerado", "Nenhum pró-labore foi informado. Se os sócios trabalham na empresa, a retirada deve ser registrada e altera o INSS e o Fator R.");
  if (e.receitas.comercio + e.receitas.industria > 0) {
    const icms = r.regimes[1]!.tributos.icms;
    if (icms > 0) ponto("informacao", "ICMS sem benefícios", `O ICMS de ${reais(icms)} foi calculado com a alíquota cheia de ${pct(p.icmsInterno)}. Benefícios estaduais, substituição tributária e base reduzida podem diminuir esse valor em todos os regimes.`);
  }
  if (e.receitas.servicosV > 0) ponto("informacao", "Fator R", `A folha representa ${pct(r.fatorR)} da receita. ${r.fatorR >= p.fatorRMinimo ? "Como passa" : "Como fica abaixo"} de ${pct(p.fatorRMinimo, 0)}, os serviços do Anexo V são tributados pelo Anexo ${r.fatorR >= p.fatorRMinimo ? "III" : "V"}.`);
  if (r.elegivelSimples && r.receita > 0.85 * p.limiteSimples) ponto("atencao", "Receita perto do limite do Simples", `A receita está a ${reais(p.limiteSimples - r.receita)} do limite de ${reais(p.limiteSimples)}. Acompanhe o faturamento mês a mês.`);
  if (!r.elegivelSimples) ponto("informacao", "Simples Nacional fora de alcance", `A receita de ${reais(r.receita)} supera o limite anual de ${reais(p.limiteSimples)}.`);
  if (r.saldoCredor > 0) ponto("informacao", "Saldo credor de CBS/IBS", `Os créditos superam os débitos em ${reais(r.saldoCredor)} em 12 meses. O valor foi tratado como zero a pagar, sem contar o ressarcimento.`);

  const passos: Passo[] = [{ titulo: "Validar os números", prazo: "Imediato", texto: "Conferir receitas, compras, folha e despesas dos últimos 12 meses com balancete e livros fiscais, incluindo os pontos de atenção deste relatório." }];
  if (melhor.regime === "LUCRO REAL") {
    if (!jaEsta) passos.push({ titulo: "Preparar a contabilidade para o Lucro Real", prazo: "Janeiro de 2027", texto: "Organizar escrituração completa, inventário de estoques, controle do Lalur e documentação de créditos e despesas dedutíveis." });
    passos.push({ titulo: "Formalizar a opção pelo Lucro Real", prazo: "Primeiro recolhimento de 2027", texto: "A forma de apuração se confirma no primeiro pagamento de IRPJ do ano e vale para todo o ano-calendário." });
  } else if (melhor.regime === "LUCRO PRESUMIDO") {
    passos.push({ titulo: jaEsta ? "Confirmar a permanência no Lucro Presumido" : "Formalizar a opção pelo Lucro Presumido", prazo: "Abril de 2027", texto: "A opção se confirma no pagamento da primeira quota do IRPJ do 1º trimestre e vale para todo o ano-calendário." });
  } else if (semPrazo) {
    passos.push({ titulo: "Conferir a situação no Portal do Simples", prazo: "Imediato", texto: "Verificar se a opção para 2027 foi registrada até 15/10/2026. Se não foi, aplicar em 2027 a melhor alternativa permitida e programar a opção para 2028." });
  } else {
    passos.push(melhor.regime === "SIMPLES HÍBRIDO"
      ? { titulo: "Decidir a opção pelo Simples Híbrido", prazo: "1º a 31 de março de 2027", texto: "Janela prevista para recolher CBS e IBS fora do DAS no 2º semestre de 2027. Confirmar o prazo no Portal do Simples Nacional." }
      : { titulo: "Reavaliar o Simples Híbrido", prazo: "1º a 31 de março de 2027", texto: "Janela prevista para a opção do 2º semestre. Refazer a conta se a parcela de vendas a empresas que tomam crédito aumentar." });
  }
  passos.push({ titulo: "Adequar notas, cadastros e preços à CBS/IBS", prazo: "Até 28 de fevereiro de 2027", texto: "PIS e COFINS valem até fevereiro; CBS e IBS começam em 1º de março. Revisar NCM, CST, cClassTrib e a formação de preços." });
  if (e.fornecedores.simples + e.fornecedores.semCredito > 0) passos.push({ titulo: "Revisar fornecedores", prazo: "1º trimestre de 2027", texto: `${pct(e.fornecedores.simples + e.fornecedores.semCredito, 0)} das compras geram pouco ou nenhum crédito. Comparar o custo líquido entre fornecedores antes de renovar contratos.` });
  passos.push({ titulo: "Refazer o diagnóstico com dados reais", prazo: "Julho de 2027", texto: "Comparar o projetado com o apurado no 1º semestre e corrigir a rota para 2028." });
  return { manchete, resumo, apertada, economiaAnual: jaEsta ? 0 : economiaAnual, pontos, passos, semPrazo };
}

function melhorDisponivel(r: Resultado): string | null {
  const x = r.regimes.filter((g) => g.elegivel && !ehSimples(g.regime)).sort((a, b) => a.comparavel - b.comparavel)[0];
  return x ? NOME[x.regime] : null;
}

export function textoVirada(e: Entrada, r: Resultado): string {
  const v = viradaHibrido(e, r);
  if (!r.elegivelSimples) return "O Simples Híbrido não se aplica: a receita está acima do limite do Simples Nacional.";
  if (v.tipo === "virada") return `O Simples Híbrido passa a compensar em relação ao Simples Nacional a partir de ${pct(v.parcela!)} de vendas a PJ que toma crédito.`;
  return { sempre: "O Simples Híbrido já compensa em relação ao Simples Nacional, mesmo sem vendas a PJ.", nunca: "O Simples Híbrido não supera o Simples Nacional nem com 100% de vendas a PJ.", "nao-se-aplica": "O ponto de virada para o Simples Híbrido não se aplica com os dados informados." }[v.tipo];
}

/** Teste de sensibilidade: o mesmo cálculo com uma mudança por vez. O primeiro é a base. */
export function cenarios(e: Entrada, p: Parametros): { nome: string; resultado: Resultado }[] {
  const escala = (o: Entrada, k: number): Entrada => ({
    ...o, receitas: Object.fromEntries(Object.entries(o.receitas).map(([n, v]) => [n, v * k])) as Entrada["receitas"],
    gastos: { ...o.gastos, comprasInternas: o.gastos.comprasInternas * k, comprasInterestaduais: o.gastos.comprasInterestaduais * k, comprasImportadas: o.gastos.comprasImportadas * k, insumosServicos: o.gastos.insumosServicos * k },
  });
  const lista: [string, Entrada][] = [
    ["Dados informados", e],
    ["Vendas e compras 10% maiores", escala(e, 1.1)],
    ["Vendas e compras 10% menores", escala(e, 0.9)],
  ];
  if (e.gastos.demais > 0) lista.push(["Demais despesas pela metade", { ...e, gastos: { ...e.gastos, demais: e.gastos.demais / 2 } }]);
  if (e.gastos.demais > 0 && e.fornecedores.demaisCreditoCbs > 0) lista.push(["Demais despesas sem crédito de CBS/IBS", { ...e, fornecedores: { ...e.fornecedores, demaisCreditoCbs: 0 } }]);
  lista.push(["Só clientes pessoa física", { ...e, clientes: { ...e.clientes, pf: 1, pjCredito: 0, pjSimples: 0 } }]);
  lista.push(["Só clientes PJ que tomam crédito", { ...e, clientes: { ...e.clientes, pf: 0, pjCredito: 1, pjSimples: 0 } }]);
  return lista.map(([nome, x]) => ({ nome, resultado: calcular(x, p) }));
}
