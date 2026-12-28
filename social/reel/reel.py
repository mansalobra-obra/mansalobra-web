"""Munta un Reel (vídeo vertical 1080x1920, 30 fps) a partir d'un reel.json.

    python3 social/reel/reel.py social/posts/AAAA-MM-DD-slug

Deixa a la carpeta reel.mp4 (vídeo amb veu i subtítols) i portada.jpg.
El format de reel.json és a social/INSTRUCCIONES.md («Reels»).
"""
import asyncio, base64, html, io, json, pathlib, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageOps

AQUI = pathlib.Path(__file__).resolve().parent
ARREL = AQUI.parent.parent
sys.path.insert(0, str(AQUI))
import voz  # noqa: E402

FPS, W, H = 30, 1080, 1920
TIPOS = {"gancho", "fotos", "lista", "antesdespues", "dato", "mapa", "cierre", "plano", "cine"}
MINIMS = {"gancho": 2.6, "fotos": 2.4, "lista": 3.0, "antesdespues": 5.4, "dato": 3.0, "mapa": 5.0, "cierre": 3.6, "plano": 7.0, "cine": 2.0}

# Pobles on treballem (lat, lon) i com s'escriuen
POBLES = {
    "sabadell": (41.5463, 2.1086, "Sabadell", "Sabadell"),
    "sant-cugat-del-valles": (41.4720, 2.0866, "Sant Cugat", "Sant Cugat"),
    "terrassa": (41.5610, 2.0089, "Terrassa", "Terrassa"),
    "rubi": (41.4933, 2.0329, "Rubí", "Rubí"),
    "sant-quirze-del-valles": (41.5317, 2.0811, "Sant Quirze", "Sant Quirze"),
    "castellar-del-valles": (41.6136, 2.0878, "Castellar", "Castellar"),
    "barbera-del-valles": (41.5159, 2.1246, "Barberà", "Barberà"),
    "badia-del-valles": (41.5085, 2.0880, "Badia", "Badia"),
    "polinya": (41.5578, 2.1547, "Polinyà", "Polinyà"),
    "santa-perpetua-de-mogoda": (41.5354, 2.1823, "Santa Perpètua", "Santa Perpètua"),
    "la-garriga": (41.6803, 2.2838, "La Garriga", "La Garriga"),
}

LOGO = ('<svg viewBox="0 0 64 64"><polyline points="13,49 13,25 22.5,15.5 32,25 41.5,15.5 51,25 51,49" fill="none" '
        'stroke="#F6F1E9" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>'
        '<rect x="27" y="35" width="10" height="14" rx="1.5" fill="#E0A93B"/></svg>')


def b64(data, mime):
    return f"data:{mime};base64," + base64.b64encode(data).decode()


def font(fam, w, f):
    return f"@font-face{{font-family:'{fam}';font-weight:{w};src:url({b64((ARREL / 'fonts' / f).read_bytes(), 'font/woff2')}) format('woff2')}}"


_fotos = {}


def foto(ruta):
    """Foto del repo reduïda, com a data URI, i si és apaïsada."""
    if ruta not in _fotos:
        f = ARREL / ruta
        if not f.exists():
            raise SystemExit(f"No trobo la foto {ruta}")
        im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
        im.thumbnail((1500, 1500))
        b = io.BytesIO(); im.save(b, "JPEG", quality=86)
        _fotos[ruta] = (b64(b.getvalue(), "image/jpeg"), im.width / im.height > 0.8)
        _dims[ruta] = (im.width, im.height)
    return _fotos[ruta]


_dims = {}


def t(s):
    """Text amb *accent* → HTML."""
    s = html.escape(str(s or ""))
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)


def capa_foto(ruta, cls=""):
    uri, ample = foto(ruta)
    if not ample:
        return f'<div class="ph {cls}"><div class="kb" style="background-image:url({uri})"></div></div>'
    # Foto apaïsada: fons desenfocat i la foto sencera en una targeta
    return (f'<div class="ph card {cls}"><div class="kb blur" style="background-image:url({uri})"></div>'
            f'<div class="kb fg"><img src="{uri}"></div></div>')


def so_whoosh(n, intens=0.05):
    """Un «whoosh» suau (soroll filtrat) per als canvis d'escena."""
    from scipy.signal import butter, lfilter
    rng = np.random.default_rng(7)
    x = rng.standard_normal(n).astype("float32")
    b, a = butter(2, [400 / 24000, 3500 / 24000], btype="band")
    x = lfilter(b, a, x)
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return (x / (np.abs(x).max() + 1e-9) * env * intens).astype("float32")


def musica_cine(n, SR, talls):
    """Fons musical de «cine» fet aquí mateix: dron greu que respira, pols suau (90 bpm) i un cop greu a l'inici i a cada tall."""
    t = np.arange(n) / SR
    env = np.minimum(1, t / 1.2) * np.minimum(1, (t[-1] - t) / 1.5)
    lfo = .6 + .4 * np.sin(2 * np.pi * .11 * t)
    dron = (np.sin(2 * np.pi * 55 * t) + .55 * np.sin(2 * np.pi * 82.4 * t + .7) + .3 * np.sin(2 * np.pi * 110.3 * t) + .18 * np.sin(2 * np.pi * 164.8 * t + 1.3)) * lfo
    so = .05 * dron * env
    bat = 60 / 90
    k = int(.35 * SR); tk = np.arange(k) / SR
    kick = np.sin(2 * np.pi * (48 + 60 * np.exp(-tk * 30)) * tk) * np.exp(-tk * 9)
    for b in np.arange(.0, t[-1] - .4, bat):
        s = int(b * SR); so[s:s + k] += .07 * kick[: n - s] * env[s] if s < n else 0
    m = int(1.6 * SR); tm = np.arange(m) / SR
    boom = np.sin(2 * np.pi * (36 + 30 * np.exp(-tm * 6)) * tm) * np.exp(-tm * 2.2)
    for c in [0.0] + list(talls[3::3]):
        s = int(max(0, c - .05) * SR)
        if s < n: so[s:s + m] += .16 * boom[: n - s]
    return so.astype("float32")


def munta(carpeta):
    d = pathlib.Path(carpeta)
    R = json.loads((d / "reel.json").read_text(encoding="utf-8"))
    idioma = R.get("idioma", "es")
    esc = R["escenes"] if "escenes" in R else R["escenas"]
    for e in esc:
        if e.get("tipo") not in TIPOS:
            raise SystemExit(f"Tipus d'escena desconegut: {e.get('tipo')} (vàlids: {', '.join(sorted(TIPOS))})")

    # 1) Veu de cada escena i línia de temps
    SR = 48000
    pistes, linies, escenes = [], [], []
    tt = 0.0
    for i, e in enumerate(esc):
        veus = e.get("voz") or []
        if isinstance(veus, str):
            veus = [veus]
        if e["tipo"] == "plano":
            # Una frase per pas (+ entrada i final opcionals): així cada marca surt quan se'n parla
            pasos = e.get("pasos") or []
            if not pasos or not e.get("antes") or not e.get("despues"):
                raise SystemExit(f"L'escena {i + 1} (plano) necessita «antes», «despues» i «pasos»")
            fin = (e.get("final") or {}).get("voz")
            veus = ([e["voz"]] if isinstance(e.get("voz"), str) else []) + [p["voz"] for p in pasos] + ([fin] if fin else [])
            e = {**e, "intro": 1 if isinstance(e.get("voz"), str) else 0, "npasos": len(pasos), "hayfinal": 1 if fin else 0}
        if e["tipo"] == "cine":
            # Pla de cine: una frase de veu per pla, talls ràpids
            planos = e.get("planos") or []
            if not planos or any(not p.get("foto") or not p.get("voz") for p in planos):
                raise SystemExit(f"L'escena {i + 1} (cine) necessita «planos» amb «foto» i «voz»")
            veus = [p["voz"] for p in planos]
            e = {**e, "nplanos": len(planos)}
        subs = e.get("subtitulo") or veus
        if isinstance(subs, str):
            subs = [subs]
        a = tt
        cur = tt + (0.15 if i == 0 else 0.3)
        tl = []
        for j, v in enumerate(veus):
            x, dur = voz.diu(v, idioma)
            pistes.append((cur, x))
            tl.append([round(cur, 3), round(cur + dur, 3)])
            linies.append({"a": round(cur, 3), "b": round(cur + dur, 3), "s": subs[j] if j < len(subs) else v, "e": i})
            cur += dur + (0.1 if e["tipo"] == "cine" else 0.28)
        fi = max(cur + 0.15, a + MINIMS[e["tipo"]])
        escenes.append({**e, "a": round(a, 3), "b": round(fi, 3), "veus": tl})
        tt = fi
    total = round(tt + 0.6, 2)

    # 2) Àudio: veu + whoosh als canvis
    so = np.zeros(int((total + .3) * SR), dtype="float32")
    for a, x in pistes:
        s = int(a * SR); so[s:s + len(x)] += x[: len(so) - s] * 0.9
    for e in escenes[1:]:
        w = so_whoosh(int(.42 * SR)); s = int(max(0, e["a"] - .2) * SR); so[s:s + len(w)] += w[: len(so) - s]
    for e in escenes:
        if e["tipo"] == "antesdespues":
            w = so_whoosh(int(.3 * SR), .08); s = int((e["a"] + min(1.6, (e["b"] - e["a"]) * .32)) * SR); so[s:s + len(w)] += w[: len(so) - s]
    for e in escenes:
        if e["tipo"] == "plano" and e.get("hayfinal") and e["veus"]:
            w = so_whoosh(int(.35 * SR), .09); s = int(max(0, e["veus"][-1][0] - .35) * SR); so[s:s + len(w)] += w[: len(so) - s]
    if any(e["tipo"] == "cine" for e in escenes):
        for e in escenes:
            if e["tipo"] != "cine":
                continue
            for v in e["veus"][1:]:
                w = so_whoosh(int(.28 * SR), .07); s = int(max(0, v[0] - .2) * SR); so[s:s + len(w)] += w[: len(so) - s]
        so = so / max(1e-6, np.abs(so).max()) * 0.92
        so += musica_cine(len(so), SR, [v[0] for e in escenes if e["tipo"] == "cine" for v in e["veus"]])
    so = so / max(1e-6, np.abs(so).max()) * 0.92

    # 3) Pàgina animada
    pagina = html_reel(R, idioma, escenes, linies, total)
    tmp = pathlib.Path(tempfile.mkdtemp())
    (tmp / "reel.html").write_text(pagina, encoding="utf-8")
    import soundfile as sf
    sf.write(tmp / "veu.wav", so, SR)
    import os
    if os.environ.get("FOTOGRAMES"):  # prova: només uns quants fotogrames
        asyncio.run(fotogrames(tmp, d, [float(x) for x in os.environ["FOTOGRAMES"].split(",")]))
        print(json.dumps([[e["tipo"], e["a"], e["b"]] for e in escenes]), total)
        return
    asyncio.run(filma(tmp, total, d, escenes))
    print(f"OK {d}/reel.mp4 ({total:.1f} s, {len(escenes)} escenes)")


async def fotogrames(tmp, d, ts):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": W, "height": H})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto((tmp / "reel.html").as_uri()); await pg.evaluate("document.fonts.ready"); await pg.wait_for_timeout(300)
        for x in ts:
            await pg.evaluate(f"render({x})"); await pg.screenshot(path=str(d / f"f_{x}.jpg"), type="jpeg", quality=80)
        await b.close()
    if errs: raise SystemExit("Errors: " + "; ".join(errs))


async def filma(tmp, total, d, escenes):
    from playwright.async_api import async_playwright
    n = int(total * FPS)
    sortida = d / "reel.mp4"
    parcial = tmp / "v.mp4"
    ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", str(parcial)], stdin=subprocess.PIPE)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": W, "height": H})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto((tmp / "reel.html").as_uri())
        await pg.evaluate("document.fonts.ready")
        await pg.wait_for_timeout(400)
        for i in range(n):
            await pg.evaluate(f"render({i / FPS})")
            ff.stdin.write(await pg.screenshot(type="jpeg", quality=92))
        # Portada: el ganxo amb el títol ja sencer
        e0 = escenes[0]
        await pg.evaluate(f"render({min(e0['b'] - .2, e0['a'] + 1.6)})")
        await pg.evaluate("document.getElementById('cap').style.display='none';document.getElementById('bar').style.display='none'")
        await pg.screenshot(path=str(d / "portada.jpg"), type="jpeg", quality=90)
        await b.close()
        if errs:
            raise SystemExit("Errors a la pàgina: " + "; ".join(errs))
    ff.stdin.close()
    if ff.wait() != 0:
        raise SystemExit("ffmpeg ha fallat")
    tmpout = tmp / "final.mp4"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(parcial), "-i", str(tmp / "veu.wav"), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
                    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-shortest", "-movflags", "+faststart", str(tmpout)], check=True)
    tmpout.replace(sortida)


def html_reel(R, idioma, escenes, linies, total):
    ca = idioma == "ca"
    capes = []
    for i, e in enumerate(escenes):
        k, tit = e["tipo"], t(e.get("titulo"))
        if k in ("gancho", "fotos"):
            fotos = e.get("fotos") or []
            if not fotos:
                raise SystemExit(f"L'escena {i + 1} ({k}) necessita «fotos»")
            ph = "".join(capa_foto(f, f"f{j}") for j, f in enumerate(fotos))
            big = "big" if k == "gancho" else "mid"
            sub = f'<div class="sub w">{t(e.get("subtitulo_grande"))}</div>' if e.get("subtitulo_grande") else ""
            capes.append(f'<div class="sc" id="s{i}">{ph}<div class="shade"></div>'
                         f'<div class="top"><div class="{big}">{words(e.get("titulo"))}</div>{sub}</div></div>')
        elif k == "lista":
            passos = "".join(f'<div class="st"><span class="n">{j + 1}</span><span class="tx">{t(p)}</span>'
                             f'<svg class="ck" viewBox="0 0 40 40"><path d="M9 21l8 8 15-17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>'
                             for j, p in enumerate(e.get("pasos", [])))
            capes.append(f'<div class="sc crema" id="s{i}"><div class="lh">{words(e.get("titulo"))}</div><div class="steps">{passos}</div></div>')
        elif k == "antesdespues":
            ab, de = ("Abans", "Després") if ca else ("Antes", "Después")
            capes.append(f'<div class="sc" id="s{i}">{capa_foto(e["antes"], "a")}{capa_foto(e["despues"], "d")}<div class="flash"></div>'
                         f'<div class="shade"></div><span class="chip ca">{ab}</span><span class="chip t cd">{de}</span>'
                         f'<div class="top"><div class="mid">{words(e.get("titulo"))}</div></div></div>')
        elif k == "dato":
            capes.append(f'<div class="sc tinta" id="s{i}"><div class="dk">{t(e.get("antes_numero"))}</div>'
                         f'<div class="dn"><span class="pre">{html.escape(e.get("prefijo", ""))}</span><span class="num">0</span><span class="suf">{html.escape(e.get("sufijo", ""))}</span></div>'
                         f'<div class="dl">{t(e.get("texto"))}</div><div class="dnota">{t(e.get("nota"))}</div></div>')
        elif k == "mapa":
            capes.append(f'<div class="sc tinta" id="s{i}"><div class="mt">{words(e.get("titulo"))}</div><svg class="map" viewBox="0 0 1080 1000">{mapa_svg(e, ca)}</svg></div>')
        elif k == "plano":
            capes.append(plano_html(e, i, ca))
        elif k == "cine":
            capes.append(cine_html(e, i))
        elif k == "cierre":
            l1 = e.get("linea1") or "Visita gratis"
            l2 = e.get("linea2") or ("Ho fem tot nosaltres" if ca else "Lo hacemos todo nosotros")
            capes.append(f'<div class="sc tinta" id="s{i}"><div class="endlogo">{LOGO}</div><div class="endname">Mans a l’Obra</div>'
                         f'<div class="e1">{t(l1)}</div><div class="e2">{t(l2)}</div><div class="e3">mansalobra.com</div><div class="e4">WhatsApp 747 015 239</div></div>')
    data = json.dumps({"S": [{k: v for k, v in e.items() if k in ("tipo", "a", "b", "veus", "fotos", "pueblos", "numero", "decimales", "intro", "npasos", "hayfinal", "nplanos", "movs")} for e in escenes],
                       "L": linies, "T": total}, ensure_ascii=False)
    # Avís fix tot el vídeo (p. ex. «Imágenes creadas con IA · idea de reforma»): obligatori si les fotos són fetes amb IA
    aviso = f'<div class="aviso">{html.escape(R["aviso"])}</div>' if R.get("aviso") else ""
    css = (AQUI / "reel.css").read_text(encoding="utf-8")
    js = (AQUI / "reel.js").read_text(encoding="utf-8")
    fonts = font('B', 800, 'BricolageGrotesque-800.woff2') + font('D', 400, 'DMSans-400.woff2') + font('D', 700, 'DMSans-700.woff2')
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{fonts}{css}</style></head><body>'
            f'{"".join(capes)}{aviso}<div class="cap" id="cap"></div><div id="bar"></div><script>const D={data};{js}</script></body></html>')


# ---------------------------------------------------------------- «plano»: el pla de la reforma dibuixat sobre la foto d'abans
COLORS = {"rojo": "#FF4D4D", "blanco": "#F6F1E9", "azul": "#4C8DF6", "verde": "#3DCB6E", "naranja": "#F2A33A", "amarillo": "#E0A93B"}
RODA = ["blanco", "azul", "verde", "naranja", "amarillo"]


def a_frame(ruta, x, y):
    """Posició en % de la foto -> píxels del vídeo (la foto omple 1080x1920 retallada pel centre)."""
    foto(ruta); w, h = _dims[ruta]
    k = max(W / w, H / h)
    return (x / 100 * w * k - (w * k - W) / 2, y / 100 * h * k - (h * k - H) / 2)


def marca_svg(ruta, m, pas, j, color_def):
    x0, y0 = a_frame(ruta, m.get("x", 0), m.get("y", 0))
    x1, y1 = a_frame(ruta, m.get("x", 0) + m.get("w", 10), m.get("y", 0) + m.get("h", 10))
    x0, x1 = max(14, min(x0, x1)), min(W - 14, max(x0, x1)); y0, y1 = max(14, min(y0, y1)), min(H - 14, max(y0, y1))
    tipo = m.get("tipo", "caja")
    col = COLORS.get(m.get("color") or ("rojo" if tipo == "x" else color_def), "#F6F1E9")
    trazos = []
    if tipo == "x":
        pad = min(x1 - x0, y1 - y0) * .08
        for (a, b, c, d) in ((x0 + pad, y0 + pad, x1 - pad, y1 - pad), (x1 - pad, y0 + pad, x0 + pad, y1 - pad)):
            L = ((c - a) ** 2 + (d - b) ** 2) ** .5
            trazos.append(f'<path class="s" data-l="{L:.0f}" d="M{a:.0f} {b:.0f}L{c:.0f} {d:.0f}" stroke-dasharray="{L:.0f}" stroke-dashoffset="{L:.0f}"/>')
    elif tipo == "circulo":
        cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        L = 2 * 3.1416 * ((rx * rx + ry * ry) / 2) ** .5
        trazos.append(f'<ellipse class="s" data-l="{L:.0f}" cx="{cx:.0f}" cy="{cy:.0f}" rx="{rx:.0f}" ry="{ry:.0f}" stroke-dasharray="{L:.0f}" stroke-dashoffset="{L:.0f}"/>')
    else:  # caja: rectangle traçat des d'una cantonada, amb un punt que el «dibuixa»
        L = 2 * ((x1 - x0) + (y1 - y0))
        trazos.append(f'<path class="s" data-l="{L:.0f}" d="M{x0:.0f} {y0:.0f}H{x1:.0f}V{y1:.0f}H{x0:.0f}Z" stroke-dasharray="{L:.0f}" stroke-dashoffset="{L:.0f}"/>')
    et = ""
    if m.get("etiqueta"):
        ty = y0 - 18 if y0 > 90 else y1 + 52
        et = f'<text class="mket" x="{max(26, x0 + 6):.0f}" y="{ty:.0f}" fill="{col}">{html.escape(m["etiqueta"])}</text>'
    return f'<g class="mk" data-p="{pas}" data-j="{j}" stroke="{col}">{"".join(trazos)}{et}</g>'


def plano_html(e, i, ca):
    A, Dp = e["antes"], e["despues"]
    uA, _ = foto(A); uD, _ = foto(Dp)
    marques = []
    for k, p in enumerate(e["pasos"]):
        col = p.get("color") or RODA[k % len(RODA)]
        for j, m in enumerate(p.get("marcas") or []):
            marques.append(marca_svg(A, m, k, j, col))
    chips = "".join(f'<span class="pchip">{k + 1} · {html.escape(p.get("titulo", ""))}</span>' for k, p in enumerate(e["pasos"]))
    fin = e.get("final") or {}
    etiqueta = f'<span class="pet">{html.escape(e["etiqueta"])}</span>' if e.get("etiqueta") else ""
    return (f'<div class="sc" id="s{i}">'
            f'<div class="pl a"><img src="{uA}"><svg class="mks" viewBox="0 0 {W} {H}">{"".join(marques)}</svg></div>'
            f'<div class="pl d"><img src="{uD}"></div><div class="flash"></div><div class="pshade"></div>'
            f'<div class="ptop"><span class="pt1">{words(e.get("titulo"))}</span><span class="pt2">{words(fin.get("titulo"))}</span></div>'
            f'{etiqueta}{chips}<span class="pchip fin">{html.escape(fin.get("etiqueta") or ("Mateix espai." if ca else "Mismo espacio."))}</span></div>')


# ---------------------------------------------------------------- «cine»: plans de cine (imatges) amb càmera, focus, llum, partícules i gra
MOVS = ["in", "izq", "out", "sube", "der", "in", "baja"]


def gra_b64():
    import random
    rnd = random.Random(7)
    im = Image.new("L", (256, 256))
    im.putdata([max(0, min(255, int(rnd.gauss(128, 46)))) for _ in range(256 * 256)])
    b = io.BytesIO(); im.save(b, "PNG")
    return b64(b.getvalue(), "image/png")


def cine_html(e, i):
    import random
    rnd = random.Random(i + 3)
    pl = []
    for k, p in enumerate(e["planos"]):
        u, _ = foto(p["foto"])
        pl.append(f'<div class="cp" data-k="{k}" data-m="{p.get("mov") or MOVS[k % len(MOVS)]}"><img src="{u}"><div class="sweep"></div></div>')
    pts = "".join(
        f'<i class="pt" data-x="{rnd.random():.3f}" data-y="{rnd.random():.3f}" data-v="{.02 + .06 * rnd.random():.3f}" data-s="{4 + 18 * rnd.random() ** 3:.1f}" data-f="{rnd.random() * 6.28:.2f}"></i>'
        for _ in range(46))
    return (f'<div class="sc cine" id="s{i}">{"".join(pl)}<div class="pts">{pts}</div>'
            f'<div class="viny"></div><div class="gra" style="background-image:url({gra_b64()})"></div><div class="flash"></div></div>')


def words(s):
    """Títol paraula a paraula (cada paraula entra per separat); *x* = color d'accent."""
    out = ""
    for k, tros in enumerate(re.split(r"\*([^*]+)\*", str(s or ""))):
        for m in re.finditer(r"\S+", tros):
            sep = " " if out and (m.start() > 0 or tros[:1].isspace() or k % 2) else ""
            if out and k % 2 == 0 and m.start() == 0 and not tros[:1].isspace():
                sep = ""  # signe enganxat a la paraula d'abans, p. ex. «Vallès*?»
            out += sep + f'<span class="w{" ac" if k % 2 else ""}">{html.escape(m.group())}</span>'
    return out


# On va l'etiqueta de cada poble al mapa (perquè no se solapin)
ETIQ = {"sabadell": "n", "sant-cugat-del-valles": "s", "terrassa": "s", "rubi": "s", "sant-quirze-del-valles": "w",
        "castellar-del-valles": "n", "barbera-del-valles": "e", "badia-del-valles": "sw", "polinya": "e",
        "santa-perpetua-de-mogoda": "sw", "la-garriga": "sw"}


def mapa_svg(e, ca):
    pobles = e.get("pueblos") or list(POBLES)
    base = e.get("base", "sabadell")
    tots = pobles + ([base] if base not in pobles else [])
    b0 = POBLES[base]
    # Els pobles molt lluny (p. ex. La Garriga) no fan petit el mapa: van a la vora
    a_prop = [p for p in tots if abs(POBLES[p][0] - b0[0]) < .11 and abs(POBLES[p][1] - b0[1]) < .13]
    lats = [POBLES[p][0] for p in a_prop]; lons = [POBLES[p][1] for p in a_prop]
    lon0, lon1 = min(lons) - .02, max(lons) + .02
    lat0, lat1 = min(lats) - .015, max(lats) + .015
    k = min(860 / (lon1 - lon0), 860 * 0.749 / (lat1 - lat0))
    ox = 110 + (860 - (lon1 - lon0) * k) / 2
    def xy(lat, lon):
        return min(990, max(90, ox + (lon - lon0) * k)), min(960, max(110, 70 + (lat1 - lat) * k / 0.749))
    bx, by = xy(*POBLES[base][:2])
    g = ['<defs><radialGradient id="gl"><stop offset="0" stop-color="#E0A93B" stop-opacity=".35"/><stop offset="1" stop-color="#E0A93B" stop-opacity="0"/></radialGradient></defs>']
    for r in (170, 340, 510):
        g.append(f'<circle class="ring" cx="{bx:.0f}" cy="{by:.0f}" r="{r}" fill="none" stroke="#F6F1E9" stroke-opacity=".12" stroke-width="2" stroke-dasharray="6 10"/>')
    g.append(f'<circle class="glow" cx="{bx:.0f}" cy="{by:.0f}" r="260" fill="url(#gl)"/>')
    orden = [p for p in pobles if p != base]
    if base in pobles:
        orden = [base] + orden
    for j, p in enumerate(orden):
        lat, lon, nca, nes = POBLES[p]
        x, y = xy(lat, lon)
        nom = nca if ca else nes
        d = ETIQ.get(p, "e")
        dx = -28 if "w" in d else (28 if "e" in d else 0)
        dy = -34 if d.startswith("n") else (54 if d.startswith("s") else 15)
        anchor = "end" if "w" in d else ("start" if "e" in d else "middle")
        es_base = p == base
        linia = "" if es_base else f'<line class="ln" x1="{bx:.0f}" y1="{by:.0f}" x2="{x:.0f}" y2="{y:.0f}" stroke="#E0A93B" stroke-opacity=".45" stroke-width="3"/>'
        g.append(f'<g class="pin" data-i="{j}">{linia}'
                 f'<circle class="rp" cx="{x:.0f}" cy="{y:.0f}" r="20" fill="none" stroke="#E0A93B" stroke-width="4"/>'
                 f'<circle class="dt" cx="{x:.0f}" cy="{y:.0f}" r="{22 if es_base else 14}" fill="{"#B4462A" if es_base else "#E0A93B"}" stroke="#F6F1E9" stroke-width="5"/>'
                 f'<text x="{x + dx:.0f}" y="{y + dy:.0f}" text-anchor="{anchor}" class="lb{" base" if es_base else ""}">{html.escape(nom)}</text></g>')
    return "".join(g)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    munta(sys.argv[1])
