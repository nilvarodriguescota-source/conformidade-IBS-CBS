# Gera src/assets/pdf/*.ttf a partir das fontes do site: python3 scripts/fontes-pdf.py (requer fonttools e brotli).
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
raiz = Path(__file__).resolve().parents[2]
src, dst = f"{raiz}/diagnostico-tributario/marca/fontes/", f"{raiz}/analise-clientes/src/assets/pdf/"
def digitos(f):
    # jsPDF não aplica recursos OpenType: grava os algarismos alinhados/tabulares direto no cmap
    if 'GSUB' not in f: return
    g=f['GSUB'].table
    for tag in ('lnum','tnum'):
        for fr in g.FeatureList.FeatureRecord:
            if fr.FeatureTag!=tag: continue
            for li in fr.Feature.LookupListIndex:
                for st in g.LookupList.Lookup[li].SubTable:
                    st=getattr(st,'ExtSubTable',st)
                    m=getattr(st,'mapping',None)
                    if m:
                        for t in f['cmap'].tables:
                            for c in range(0x30,0x3a):
                                if c in t.cmap and t.cmap[c] in m: t.cmap[c]=m[t.cmap[c]]
            break
def sai(f,n):
    digitos(f); f.flavor=None
    for t in ('GSUB','GPOS','GDEF','STAT','HVAR','MVAR'):
        if t in f: del f[t]
    f.save(dst+n); c=f.getBestCmap(); print(n,len(c),[x for x in '→−—•…·“”ãçÉ' if ord(x) not in c])
sai(TTFont(src+'cormorant-garamond-latin-700-normal.woff2'),'cormorant-700.ttf')
for w,n in ((400,'outfit-400.ttf'),(600,'outfit-600.ttf')):
    sai(instancer.instantiateVariableFont(TTFont(src+'outfit-latin-variable.woff2'),{'wght':w}),n)
