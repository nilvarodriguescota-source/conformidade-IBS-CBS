"""
Gera test/fixtures/diagnostico/cenarios.json: preenche a planilha "Planejamento Tributário 2027" com
cenários fictícios, recalcula no LibreOffice e guarda os resultados para comparar com src/diagnostico/calculo.ts.
Nenhum dado de cliente é gravado: todas as entradas da planilha são substituídas.

Uso: python3 scripts/cenarios_diagnostico.py PLANILHA.xlsx   (requer openpyxl e LibreOffice)
"""
import json, random, subprocess, sys, tempfile, warnings
from pathlib import Path
import openpyxl

warnings.simplefilter("ignore")
ENT, ALI, RES, PJ, CAL = "Entrada de Dados", "Aliquota de Impostos", "Resultados", "Venda PF x PJ", "Calculo CBS IBS"
RECEITAS = dict(zip(["comercio", "comercioSt", "industria", "servicosIII", "servicosIV", "servicosV"], [f"H{i}" for i in range(5, 11)]))
GASTOS = dict(zip(["salarios", "proLabore", "comprasInternas", "comprasInterestaduais", "comprasImportadas", "insumosServicos", "energiaAluguelFrete", "depreciacao", "demais"], [f"K{i}" for i in range(5, 14)]))
CLIENTES = {"pf": "E22", "pjCredito": "E23", "pjSimples": "E24", "pesoCredito": "E26"}
VENDAS = {"reducao60": "H22", "bares": "H23", "reducao30": "H24", "zero": "H25", "pisCofinsZero": "H29"}
FORN = {"regular": "K22", "simples": "K23", "semCredito": "K24", "mercadorias60": "K26", "mercadoriasZero": "K27", "demaisCreditoCbs": "K28", "demaisCreditoPis": "K29"}
PARAM = {"iss": "E6", "rat": "E7", "icmsInterno": "E10", "ipiVenda": "E5", "ipiEntrada": "E13", "mesesPisCofins": "E21"}
SIMNAO = {"aplicarLc224": "H27", "excluirCbsDaBase": "K27", "cobrarDifal": "K28"}


def cenario(rnd, i):
    alvo = [90e3, 180e3, 250e3, 360e3, 600e3, 1.2e6, 1.8e6, 2.4e6, 3.4e6, 3.6e6, 4.2e6, 4.8e6, 5.6e6, 12e6, 60e6, 90e6][i % 16] * (1 if i < 16 else rnd.uniform(0.75, 1.0))
    chaves = list(RECEITAS)
    pesos = [rnd.random() if rnd.random() < 0.4 else 0 for _ in chaves]
    if sum(pesos) == 0 or i < 6:
        pesos = [1 if j == i % 6 else 0 for j in range(6)]
    rec = {k: round(alvo * p / sum(pesos), 2) for k, p in zip(chaves, pesos)}
    tot = sum(rec.values())
    g = {k: round(tot * rnd.uniform(0, m), 2) for k, m in zip(GASTOS, [.3, .08, .35, .15, .08, .05, .1, .03, .2])}
    a = round(rnd.uniform(0, .8), 2); b = round(rnd.uniform(0, 1 - a), 2)
    s = round(rnd.uniform(0, .5), 2); t = round(rnd.uniform(0, .3), 2)
    q = lambda m: rnd.choice([0, 0, round(rnd.uniform(0, m), 2)])
    ent = {
        "empresa": f"Empresa fictícia {i + 1}", "atividade": "TESTE",
        "regimeAtual": rnd.choice(["LUCRO PRESUMIDO", "LUCRO REAL", "SIMPLES NACIONAL", "SIMPLES HÍBRIDO"]),
        "periodo": "Março/2027 em diante" if i % 5 == 4 else "Ano 2027",
        "desonerada": i % 7 == 3, "aliquotaCprb": 0.045 if i % 7 == 3 else 0, "prejuizoAcumulado": rnd.choice([0, 0, round(tot * .1, 2)]),
        "receitas": rec, "gastos": g,
        "clientes": {"pf": a, "pjCredito": b, "pjSimples": round(1 - a - b, 2), "pesoCredito": rnd.choice([1, 1, .5, 0])},
        "vendas": {"reducao60": q(.3), "bares": q(.3), "reducao30": q(.2), "zero": q(.2), "pisCofinsZero": q(.5)},
        "fornecedores": {"regular": round(1 - s - t, 2), "simples": s, "semCredito": t, "mercadorias60": q(.4), "mercadoriasZero": q(.4), "demaisCreditoCbs": rnd.choice([0, .5, 1]), "demaisCreditoPis": q(.5)},
        "markup": 0,
    }
    par = {"iss": rnd.choice([0, .02, .05]), "rat": rnd.choice([.01, .02, .03]), "icmsInterno": rnd.choice([.17, .18, .195]), "ipiVenda": q(.1), "ipiEntrada": q(.05), "mesesPisCofins": 2,
           "aplicarLc224": rnd.random() < .7, "excluirCbsDaBase": rnd.random() < .7, "cobrarDifal": rnd.random() < .7}
    return {"entrada": ent, "parametros": par}


def preencher(origem, c, destino):
    wb = openpyxl.load_workbook(origem)
    e, a, ent = wb[ENT], wb[ALI], c["entrada"]
    e["E5"], e["E6"], e["E7"], e["E8"] = ent["empresa"], ent["atividade"], ent["regimeAtual"], ent["periodo"]
    e["E9"], e["E10"], e["E11"], e["E29"] = "Sim" if ent["desonerada"] else "Não", ent["aliquotaCprb"], ent["prejuizoAcumulado"], ent["markup"]
    for grupo, mapa in (("receitas", RECEITAS), ("gastos", GASTOS), ("clientes", CLIENTES), ("vendas", VENDAS), ("fornecedores", FORN)):
        for k, cel in mapa.items():
            e[cel] = ent[grupo][k]
    for k, cel in PARAM.items():
        a[cel] = c["parametros"][k]
    for k, cel in SIMNAO.items():
        a[cel] = "Sim" if c["parametros"][k] else "Não"
    wb.save(destino)


def ler(arquivo):
    wb = openpyxl.load_workbook(arquivo, data_only=True)
    r, k, p = wb[RES], wb[CAL], wb[PJ]
    num = lambda v: v if isinstance(v, (int, float)) else None
    return {
        "situacao": k["C101"].value, "melhor": k["C95"].value, "segundo": k["C96"].value, "menorImposto": k["C98"].value,
        "vantagem": num(k["C97"].value), "economia": num(k["C100"].value), "fatorR": k["C53"].value, "lucroReal": k["C64"].value,
        "tributos": [[r[f"{c}{l}"].value or 0 for l in range(6, 23)] for c in "GJMP"],
        "totais": [num(r[f"{c}23"].value) for c in "GJMP"], "comparaveis": [num(r[f"{c}26"].value) for c in "GJMP"],
        "posicoes": [num(r[f"{c}28"].value) for c in "GJMP"], "creditoPorMil": [num(p[f"{c}7"].value) for c in "EFGH"],
        "curva": [[num(p[f"{c}{l}"].value) for c in "EFGH"] for l in range(13, 24)], "textoVirada": p["E25"].value,
    }


def main():
    rnd = random.Random(2027)
    casos = [cenario(rnd, i) for i in range(64)]
    with tempfile.TemporaryDirectory() as tmp:
        ini, fim = Path(tmp, "in"), Path(tmp, "out"); ini.mkdir(); fim.mkdir()
        for i, c in enumerate(casos):
            preencher(sys.argv[1], c, ini / f"{i:03}.xlsx")
        subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", str(fim), *map(str, sorted(ini.iterdir()))], check=True, capture_output=True)
        for i, c in enumerate(casos):
            c["planilha"] = ler(fim / f"{i:03}.xlsx")
    destino = Path(__file__).resolve().parent.parent / "test" / "fixtures" / "diagnostico" / "cenarios.json"
    destino.write_text("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False) for c in casos) + "\n]\n", encoding="utf-8")
    print(len(casos), "cenários em", destino)


if __name__ == "__main__":
    main()
