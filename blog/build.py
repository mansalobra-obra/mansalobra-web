#!/usr/bin/env python3
"""Genera el blog estàtic de mansalobra.com.

Entrada: blog/posts/*.md amb capçalera
---
titol: ...
descripcio: ...            (meta description, <= 155 caràcters)
data: 2026-12-13
idioma: es | ca
slug: quant-costa-pintar-pis
clau: pintar-pis-80   (igual a les dues versions, castellà i català)
---
cos en Markdown

Sortida: blog/<slug>/index.html, blog/index.html (castellà), blog/ca/index.html (català) i sitemap.xml.
Ús: python3 blog/build.py   (des de l'arrel del repo; cal `pip install markdown`)
"""
import datetime as dt
import html
import json
import pathlib
import re

import markdown

ROOT = pathlib.Path(__file__).resolve().parent.parent
BLOG = ROOT / "blog"
SITE = "https://www.mansalobra.com"

T = {
    "es": {"blog": "Blog", "calc": "Calcula el precio", "min": "min de lectura",
           "cta_t": "¿Cuánto costaría en tu casa?",
           "cta_p": "Calcula un precio orientativo en 5 minutos. Después vamos a verlo sin compromiso y te damos el presupuesto por escrito.",
           "cta_b": "Calcula tu presupuesto", "mail": "Escríbenos",
           "idx_t": "Blog de reformas en el Vallès",
           "idx_p": "Precios reales, consejos y errores que encarecen una obra. Escrito por Llorenç y David, de Mans a l'Obra.",
           "leer": "Leer", "back": "Todos los artículos", "other": "Llegir en català", "idx": "/blog/",
           "months": ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]},
    "ca": {"blog": "Blog", "calc": "Calcula el preu", "min": "min de lectura",
           "cta_t": "Quant costaria a casa teva?",
           "cta_p": "Calcula un preu orientatiu en 5 minuts. Després venim a veure-ho sense compromís i et donem el pressupost per escrit.",
           "cta_b": "Calcula el teu pressupost", "mail": "Escriu-nos",
           "idx_t": "Blog de reformes al Vallès",
           "idx_p": "Preus reals, consells i errors que encareixen una obra. Escrit per en Llorenç i en David, de Mans a l'Obra.",
           "leer": "Llegir", "back": "Tots els articles", "other": "Leer en castellano", "idx": "/blog/ca/",
           "months": ["gener", "febrer", "març", "abril", "maig", "juny", "juliol", "agost", "setembre", "octubre", "novembre", "desembre"]},
}
MAIL = "reformesmansalobra@gmail.com"
WA = "34747015239"

LOGO = ('<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#B4462A"/>'
        '<polyline points="13,49 13,25 22.5,15.5 32,25 41.5,15.5 51,25 51,49" fill="none" stroke="#fff" stroke-width="6" '
        'stroke-linejoin="round" stroke-linecap="round"/><rect x="27" y="35" width="10" height="14" rx="1.5" fill="#E0A93B"/></svg>')

CSS = """
@font-face{font-family:B;font-weight:800;font-display:swap;src:url(/fonts/BricolageGrotesque-800.woff2) format('woff2')}
@font-face{font-family:D;font-weight:400;font-display:swap;src:url(/fonts/DMSans-400.woff2) format('woff2')}
@font-face{font-family:D;font-weight:700;font-display:swap;src:url(/fonts/DMSans-700.woff2) format('woff2')}
:root{--crema:#F6F1E9;--arena:#EADFCC;--tinta:#1F2B33;--suave:#55626B;--terra:#B4462A;--terra-o:#8C3219;--mostaza:#E0A93B;--linea:#D8CCB8}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--crema);color:var(--tinta);font:400 18px/1.65 D,system-ui,sans-serif}
a{color:var(--terra)}a:focus-visible,button:focus-visible{outline:3px solid var(--mostaza);outline-offset:2px}
.wrap{max-width:1080px;margin:0 auto;padding-inline:20px}
header{border-bottom:1px solid var(--linea);background:var(--crema)}
.bar{display:flex;align-items:center;gap:20px;height:64px}
.brand{display:flex;align-items:center;gap:10px;white-space:nowrap;font:800 20px/1 B;color:var(--tinta);text-decoration:none;margin-right:auto}
.brand svg{width:34px;height:34px}
.bar nav a{color:var(--tinta);text-decoration:none;font-weight:700;font-size:15px}
.bar nav a[aria-current]{color:var(--terra)}
.btn{display:inline-flex;align-items:center;gap:8px;background:var(--terra);color:#fff;text-decoration:none;font:700 16px/1 D;padding:14px 20px;border-radius:10px}
.btn:hover{background:var(--terra-o)}
.btn.line{background:transparent;color:var(--tinta);box-shadow:inset 0 0 0 2px var(--tinta)}
article{max-width:700px;margin:0 auto;padding:48px 20px 24px}
.meta{color:var(--suave);font-size:15px;margin:0 0 12px}
h1{font:800 clamp(32px,6vw,48px)/1.05 B;letter-spacing:-.02em;margin:0 0 18px}
.lead{font-size:20px;color:var(--suave);margin:0 0 32px}
h2{font:800 28px/1.15 B;letter-spacing:-.01em;margin:44px 0 12px}
h3{font:700 20px/1.3 D;margin:28px 0 8px}
p,ul,ol{margin:0 0 18px}li{margin:0 0 6px}
strong{font-weight:700}
table{width:100%;border-collapse:collapse;margin:8px 0 24px;font-size:16px;background:#fff;border-radius:10px;overflow:hidden}
th,td{text-align:left;padding:11px 14px;border-bottom:1px solid var(--linea);vertical-align:top}
th{background:var(--arena);font-weight:700}
td:last-child,th:last-child{text-align:right;white-space:nowrap}
blockquote{margin:24px 0;padding:16px 20px;background:var(--arena);border-left:4px solid var(--terra);border-radius:0 10px 10px 0}
blockquote p{margin:0}
.cta{max-width:700px;margin:24px auto 64px;padding:28px;background:var(--tinta);color:#fff;border-radius:16px}
.cta h2{color:#fff;margin:0 0 8px}.cta p{color:#d6dde1;margin:0 0 20px}
.cta .row{display:flex;flex-wrap:wrap;gap:12px}.cta .btn.line{color:#fff;box-shadow:inset 0 0 0 2px #fff}
.autor{display:flex;gap:12px;align-items:center;color:var(--suave);font-size:15px;margin:32px 0 0;padding-top:20px;border-top:1px solid var(--linea)}
.autor svg{width:40px;height:40px;flex:none}
.idx{padding:56px 20px 24px;max-width:860px;margin:0 auto}
.idx h1{margin-bottom:10px}.idx ul+p{margin:28px 0 0;font-size:16px}.idx>p{color:var(--suave);font-size:20px;margin:0 0 36px;max-width:640px}
.list{list-style:none;padding:0;margin:0;display:grid;gap:16px}
.list li{margin:0}
.list a{display:block;background:#fff;border:1px solid var(--linea);border-radius:14px;padding:22px 24px;text-decoration:none;color:var(--tinta)}
.list a:hover{border-color:var(--terra)}
.list h2{font-size:24px;margin:0 0 6px}.list p{margin:0;color:var(--suave);font-size:16px}
.list .meta{margin:0 0 6px;font-size:14px}
footer{border-top:1px solid var(--linea);padding:28px 0 40px;color:var(--suave);font-size:14px}
footer .wrap{display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between}
@media (max-width:640px){.bar nav{display:none}.bar .btn{padding:10px 14px;font-size:14px}.brand{font-size:18px}body{font-size:17px}article{padding-top:32px}td,th{padding:9px 10px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
"""


def parse(path):
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", raw, re.S)
    if not m:
        raise SystemExit(f"{path.name}: falta la capçalera ---")
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip()
    for k in ("titol", "descripcio", "data", "idioma", "slug", "clau"):
        if not meta.get(k):
            raise SystemExit(f"{path.name}: falta «{k}» a la capçalera")
    if meta["idioma"] not in T:
        raise SystemExit(f"{path.name}: idioma ha de ser es o ca")
    if not re.fullmatch(r"[a-z0-9-]+", meta["slug"]) or meta["slug"] == "ca":
        raise SystemExit(f"{path.name}: slug només amb a-z, 0-9 i guions")
    if len(meta["descripcio"]) > 160:
        raise SystemExit(f"{path.name}: descripcio massa llarga ({len(meta['descripcio'])} > 160)")
    meta["date"] = dt.date.fromisoformat(meta["data"])
    meta["body"] = m.group(2).strip()
    return meta


def fecha(d, lang):
    mo = T[lang]["months"][d.month - 1]
    return f"{d.day} de {mo} de {d.year}" if lang == "es" else f"{d.day} {('d’' if mo[0] in 'aeiou' else 'de ')}{mo} de {d.year}"


def head(title, desc, url, lang, extra="", alts=None):
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}"><link rel="icon" type="image/png" href="/icon.png">
<meta property="og:type" content="article"><meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/icon.png"><meta name="theme-color" content="#B4462A">
<link rel="preload" href="/fonts/BricolageGrotesque-800.woff2" as="font" type="font/woff2" crossorigin>
<style>{CSS}</style>{"".join(f'<link rel="alternate" hreflang="{l}" href="{u}">' for l, u in (alts or {}).items())}{extra}</head><body>"""


def topbar(lang, current=False):
    t = T[lang]
    cur = ' aria-current="page"' if current else ""
    return (f'<header><div class="wrap bar"><a class="brand" href="/">{LOGO}Mans a l’Obra</a>'
            f'<nav aria-label="Blog"><a href="{t["idx"]}"{cur}>{t["blog"]}</a></nav>'
            f'<a class="btn" href="/#calcula">{t["calc"]}</a></div></header>')


def foot():
    y = dt.date.today().year
    return (f'<footer><div class="wrap"><span>© {y} Mans a l’Obra. Reformes al Vallès.</span>'
            f'<span><a href="/">mansalobra.com</a> · <a href="mailto:{MAIL}">{MAIL}</a></span></div></footer></body></html>')


def page(p, tr=None):
    t = T[p["idioma"]]
    url = f"{SITE}/blog/{p['slug']}/"
    body_html = markdown.markdown(p["body"], extensions=["tables", "sane_lists"])
    words = len(re.findall(r"\w+", p["body"]))
    mins = max(2, round(words / 220))
    paras = body_html.split("</p>", 1)
    if paras[0].startswith("<p>") and len(paras) == 2:
        body_html = paras[0].replace("<p>", '<p class="lead">', 1) + "</p>" + paras[1]
    ld = {"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["titol"],
          "description": p["descripcio"], "datePublished": p["data"], "inLanguage": p["idioma"],
          "mainEntityOfPage": url, "image": f"{SITE}/icon.png",
          "author": {"@type": "Organization", "name": "Mans a l'Obra", "url": SITE + "/"},
          "publisher": {"@type": "Organization", "name": "Mans a l'Obra", "logo": {"@type": "ImageObject", "url": f"{SITE}/icon.png"}}}
    extra = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'
    mail = f"mailto:{MAIL}?subject={html.escape(p['titol'])}"
    alts = {p["idioma"]: url}
    other = ""
    if tr:
        alts[tr["idioma"]] = f"{SITE}/blog/{tr['slug']}/"
        other = f' · <a href="/blog/{tr["slug"]}/" hreflang="{tr["idioma"]}" lang="{tr["idioma"]}">{t["other"]}</a>'
    return (head(f"{p['titol']} | Mans a l'Obra", p["descripcio"], url, p["idioma"], extra, alts) + topbar(p["idioma"]) +
            f'<main><article><p class="meta"><a href="{t["idx"]}">{t["blog"]}</a> · {fecha(p["date"], p["idioma"])} · {mins} {t["min"]}{other}</p>'
            f'<h1>{html.escape(p["titol"])}</h1>{body_html}'
            f'<p class="autor">{LOGO}<span>Llorenç i David · Mans a l’Obra · <a href="{t["idx"]}">{t["back"]}</a></span></p></article>'
            f'<section class="cta"><h2>{t["cta_t"]}</h2><p>{t["cta_p"]}</p><div class="row">'
            f'<a class="btn" href="/#calcula">{t["cta_b"]}</a><a class="btn line" href="https://wa.me/{WA}" target="_blank" rel="noopener">WhatsApp 747 015 239</a><a class="btn line" href="{mail}">{t["mail"]}</a></div></section></main>' + foot())


def index(posts, lang):
    t = T[lang]
    posts = [p for p in posts if p["idioma"] == lang]
    alts = {"es": f"{SITE}/blog/", "ca": f"{SITE}/blog/ca/"}
    sw = ('<p><a href="/blog/ca/" hreflang="ca" lang="ca">Blog en català</a></p>' if lang == "es"
          else '<p><a href="/blog/" hreflang="es" lang="es">Blog en castellano</a></p>')
    items = "".join(
        f'<li><a href="/blog/{p["slug"]}/"><p class="meta">{fecha(p["date"], p["idioma"])}</p>'
        f'<h2>{html.escape(p["titol"])}</h2><p>{html.escape(p["descripcio"])}</p></a></li>' for p in posts)
    return (head(f"{t['idx_t']} | Mans a l'Obra", t["idx_p"], SITE + t["idx"], lang, "", alts) + topbar(lang, True) +
            f'<main class="idx"><h1>{t["idx_t"]}</h1><p>{t["idx_p"]}</p><ul class="list">{items}</ul>{sw}</main>' + foot())


def sitemap(posts):
    last = posts[0]["data"] if posts else dt.date.today().isoformat()
    urls = [(f"{SITE}/", dt.date.today().isoformat()), (f"{SITE}/blog/", last), (f"{SITE}/blog/ca/", last)]
    urls += [(f"{SITE}/blog/{p['slug']}/", p["data"]) for p in posts]
    zonas = ROOT / "zonas" / "urls.txt"  # pàgines locals (zonas/build.py)
    if zonas.exists():
        d = dt.date.fromtimestamp(zonas.stat().st_mtime).isoformat()
        urls += [(u, d) for u in zonas.read_text(encoding="utf-8").split() if u]
    rows = "".join(f"  <url><loc>{u}</loc><lastmod>{d}</lastmod></url>\n" for u, d in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}</urlset>\n'


def main():
    posts = [parse(f) for f in sorted((BLOG / "posts").glob("*.md"))]
    slugs = [p["slug"] for p in posts]
    if len(slugs) != len(set(slugs)):
        raise SystemExit("Hi ha dos articles amb el mateix slug")
    posts.sort(key=lambda p: p["date"], reverse=True)
    by_key = {}
    for p in posts:
        by_key.setdefault(p["clau"], {})
        if p["idioma"] in by_key[p["clau"]]:
            raise SystemExit(f"Dos articles en {p['idioma']} amb la clau {p['clau']}")
        by_key[p["clau"]][p["idioma"]] = p
    for p in posts:
        tr = next((q for l, q in by_key[p["clau"]].items() if l != p["idioma"]), None)
        if tr is None:
            print(f"AVÍS: «{p['slug']}» no té versió en {'ca' if p['idioma'] == 'es' else 'es'}")
        out = BLOG / p["slug"] / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page(p, tr), encoding="utf-8")
    (BLOG / "index.html").write_text(index(posts, "es"), encoding="utf-8")
    (BLOG / "ca").mkdir(exist_ok=True)
    (BLOG / "ca" / "index.html").write_text(index(posts, "ca"), encoding="utf-8")
    (ROOT / "sitemap.xml").write_text(sitemap(posts), encoding="utf-8")
    print(f"OK: {len(posts)} articles -> blog/")


if __name__ == "__main__":
    main()
