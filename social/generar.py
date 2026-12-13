"""Genera les imatges (JPEG 1080x1350) d'una publicació a partir de social/posts/<carpeta>/post.json.
Ús: python3 social/generar.py social/posts/2026-12-14-exemple
Requereix: pip install playwright pillow && python3 -m playwright install chromium
"""
import asyncio, base64, html, json, pathlib, re, sys
from playwright.async_api import async_playwright

ARREL = pathlib.Path(__file__).resolve().parent.parent
F = ARREL / "fonts"
def ff(fam, w, f): return f"@font-face{{font-family:'{fam}';font-weight:{w};src:url(data:font/woff2;base64,{base64.b64encode((F/f).read_bytes()).decode()}) format('woff2')}}"
FONTS = ff('B', 800, 'BricolageGrotesque-800.woff2') + ff('D', 400, 'DMSans-400.woff2') + ff('D', 700, 'DMSans-700.woff2')
# fons: (fons, text, accent, suau, línia)
COL = {'crema': ('#F6F1E9', '#1F2B33', '#B4462A', '#55626B', '#EADFCC'),
       'terra': ('#B4462A', '#FFFFFF', '#E0A93B', '#F3D9CF', '#8C3219'),
       'tinta': ('#1F2B33', '#FFFFFF', '#E0A93B', '#C9D1D6', '#2C3A44')}

def t(s):
    """Escapa i converteix **paraula** en negreta i *paraula* en èmfasi de color."""
    s = html.escape(s or "", quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)

def logo(c, d):
    return f'<svg viewBox="0 0 64 64"><polyline points="13,49 13,25 22.5,15.5 32,25 41.5,15.5 51,25 51,49" fill="none" stroke="{c}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><rect x="27" y="35" width="10" height="14" rx="1.5" fill="{d}"/></svg>'

def cos(s):
    k = f'<div class="k">{t(s.get("kicker"))}</div>' if s.get("kicker") else ""
    tit = s.get("titulo", "")
    mida = "" if len(tit) < 34 else " m" if len(tit) < 60 else " s"
    h = f'<h1 class="{mida.strip()}">{t(tit)}</h1>' if tit else ""
    tipo = s.get("tipo", "portada")
    out = k + h
    if tipo == "portada":
        if s.get("precio"): out += f'<div class="big">{t(s["precio"])}</div>'
        if s.get("texto"): out += f'<p class="p">{t(s["texto"])}</p>'
    elif tipo == "lista":
        out += "<ul>" + "".join(f'<li><span>{t(i[0])}{f"<small>{t(i[2])}</small>" if len(i) > 2 and i[2] else ""}</span>{f"<b>{t(i[1])}</b>" if len(i) > 1 and i[1] else ""}</li>' for i in s.get("items", [])) + "</ul>"
        if s.get("texto"): out += f'<p class="p">{t(s["texto"])}</p>'
    elif tipo == "pasos":
        out += '<div class="st">' + "".join(f'<div class="n">{n}</div><div><h3>{t(p[0])}</h3><p>{t(p[1] if len(p) > 1 else "")}</p></div>' for n, p in enumerate(s.get("pasos", []), 1)) + "</div>"
    elif tipo == "etiquetas":
        d = int(s.get("destacadas", 0))
        out += '<div class="tagz">' + "".join(f'<span class="{"on" if n < d else ""}">{t(e)}</span>' for n, e in enumerate(s.get("etiquetas", []))) + "</div>"
        if s.get("texto"): out += f'<p class="p">{t(s["texto"])}</p>'
    elif tipo == "texto":
        out += f'<p class="p">{t(s.get("texto"))}</p>'
    return f'<div class="in">{out}</div>'

def pagina(fons, s, n, total):
    b, fg, ac, mu, ln = COL[fons]
    cnt = f'<span class="cnt">{n}/{total}</span>' if total > 1 else ""
    on_txt = '#1F2B33' if fons != 'crema' else '#fff'
    return f"""<html><head><meta charset="utf-8"><style>{FONTS}
*{{margin:0;box-sizing:border-box}}body{{width:1080px;height:1350px;background:{b};color:{fg};font-family:D;position:relative;overflow:hidden}}
.in{{position:absolute;left:96px;right:96px;top:140px;bottom:190px}}
.k{{font:700 34px D;color:{ac};margin-bottom:30px}}
h1{{font:800 104px/1.0 B;letter-spacing:-3px}} h1.m{{font-size:84px;letter-spacing:-2.5px}} h1.s{{font-size:68px;letter-spacing:-2px}}
h1 em{{font-style:normal;color:{ac}}}
.p{{font:400 38px/1.4 D;color:{mu};margin-top:36px;max-width:860px}} .p b{{color:{fg};font-weight:700}} .p em{{font-style:normal;color:{fg};font-weight:700}}
ul{{list-style:none;padding:0;margin-top:40px}} li{{font:400 36px/1.3 D;padding:18px 0;border-top:2px solid {ln};display:flex;justify-content:space-between;gap:30px}}
li:last-child{{border-bottom:2px solid {ln}}} li b{{font:800 40px B;color:{ac};white-space:nowrap}} li small{{display:block;font:400 26px/1.3 D;color:{mu};margin-top:4px}} li em{{font-style:normal;font-weight:700}}
.st{{display:grid;grid-template-columns:100px 1fr;gap:6px 24px;margin-top:44px;align-items:start}}
.st .n{{font:800 80px/1 B;color:{ac}}} .st h3{{font:800 44px/1.1 B;margin-top:4px}} .st p{{font:400 31px/1.35 D;color:{mu};margin:8px 0 28px}}
.big{{font:800 190px/0.95 B;letter-spacing:-6px;color:{ac};margin-top:40px}}
.tagz{{display:flex;flex-wrap:wrap;gap:16px;margin-top:44px}} .tagz span{{font:700 38px D;padding:16px 26px;border-radius:999px;background:{ln};color:{fg}}} .tagz span.on{{background:{ac};color:{on_txt}}}
.foot{{position:absolute;left:96px;right:96px;bottom:84px;display:flex;align-items:center;gap:18px;font:700 32px D;color:{mu}}}
.foot svg{{width:58px;height:58px}} .foot .w{{margin-left:auto}} .cnt{{font:700 28px D;color:{mu};margin-left:28px}}
</style></head><body>{cos(s)}
<div class="foot">{logo(fg if fons != 'crema' else '#B4462A', '#E0A93B')}<span>Mans a l'Obra</span>{cnt}<span class="w">mansalobra.com</span></div></body></html>"""

async def main(carpeta):
    d = pathlib.Path(carpeta)
    post = json.loads((d / "post.json").read_text(encoding="utf-8"))
    slides = post["slides"][:10]
    fons = post.get("fondo", "crema")
    for f in d.glob("*.jpg"): f.unlink()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1080, "height": 1350})
        for n, s in enumerate(slides, 1):
            await pg.set_content(pagina(s.get("fondo", fons), s, n, len(slides)))
            await pg.evaluate("document.fonts.ready"); await pg.wait_for_timeout(150)
            sobra = await pg.evaluate("(()=>{const i=document.querySelector('.in');return i.scrollHeight-i.clientHeight})()")
            if sobra > 2: raise SystemExit(f"La diapositiva {n} no cap: sobren {sobra}px. Escurça el text.")
            await pg.screenshot(path=str(d / f"{n}.jpg"), type="jpeg", quality=90)
        await b.close()
    print("OK", len(slides), "imatges a", d)

if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
