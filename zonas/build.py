#!/usr/bin/env python3
"""Pàgines locals de mansalobra.com: una per població i una per servei, en català i en castellà.

Sortida:
  reformes/index.html, reformes/<poble>/index.html, serveis/<servei>/index.html      (català)
  reformas/index.html, reformas/<pueblo>/index.html, servicios/<servicio>/index.html (castellà)
  zonas/urls.txt (el fa servir blog/build.py per al sitemap.xml)

Els preus surten de la mateixa taula que la calculadora (src/src.html, const P). Si canvieu
preus allà, canvieu-los també a PRE aquí sota i torneu a executar: python3 zonas/build.py
"""
import html
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "blog"))
from build import CSS, LOGO, MAIL, SITE, WA, foot, head  # noqa: E402

TEL = "747 015 239"
E = html.escape

# Mateixos preus que la calculadora (sense IVA)
PRE = dict(pint=(22.5, 28), pintMin=450, pintGote=(35, 50), pintColor=(3, 5),
           plat=(1900, 2800), bany=(1300, 1900), banyMin=5500,
           cuinaMunt=(200, 300), cuinaMuntMin=450, cuina=(750, 1100), cuinaMin=4500, cuinaMobles=(900, 1500),
           lam=(40, 55), nat=(70, 100), polir=(25, 35), treure=(10, 15), terraMin=600,
           hora1=(60, 80), horaExtra=(35, 45),
           integral={"basica": (600, 800), "mitjana": (850, 1100), "alta": (1150, 1500)})


def rnd(lo, hi):
    b = 10 if lo < 2000 else 50
    return round(lo / b) * b, round(hi / b) * b


def eur(n):
    return f"{n:,.0f}".replace(",", ".") + " €"


def rang(lo, hi):
    a, b = rnd(lo, hi)
    return f"{eur(a)} – {eur(b)}"


P = PRE
EX = {  # exemples de preu: (català, castellà, preu)
    "pintura": [
        ("Pis de 60 m², parets i sostres en blanc", "Piso de 60 m², paredes y techos en blanco", rang(max(P["pintMin"], 60 * P["pint"][0]), 60 * P["pint"][1])),
        ("Pis de 80 m², parets i sostres en blanc", "Piso de 80 m², paredes y techos en blanco", rang(80 * P["pint"][0], 80 * P["pint"][1])),
        ("Pis de 80 m² en color", "Piso de 80 m² en color", rang(80 * (P["pint"][0] + P["pintColor"][0]), 80 * (P["pint"][1] + P["pintColor"][1]))),
        ("Pis de 80 m² traient el gotelé", "Piso de 80 m² quitando el gotelé", rang(80 * (P["pint"][0] + P["pintGote"][0]), 80 * (P["pint"][1] + P["pintGote"][1]))),
    ],
    "bany": [
        ("Canviar la banyera per un plat de dutxa", "Cambiar la bañera por un plato de ducha", rang(*P["plat"])),
        ("Bany complet de 4 m², qualitat mitjana", "Baño completo de 4 m², calidad media", rang(max(P["banyMin"], 4 * P["bany"][0]), max(P["banyMin"] * 1.4, 4 * P["bany"][1]))),
        ("Bany complet de 6 m², qualitat mitjana", "Baño completo de 6 m², calidad media", rang(6 * P["bany"][0], 6 * P["bany"][1])),
    ],
    "cuina": [
        ("Muntar una cuina de 4 metres lineals", "Montar una cocina de 4 metros lineales", rang(max(P["cuinaMuntMin"], 4 * P["cuinaMunt"][0]), max(P["cuinaMuntMin"] * 1.4, 4 * P["cuinaMunt"][1]))),
        ("Reformar una cuina de 8 m² (sense mobles)", "Reformar una cocina de 8 m² (sin muebles)", rang(8 * P["cuina"][0], 8 * P["cuina"][1])),
        ("Cuina de 8 m² amb 4 m de mobles nous", "Cocina de 8 m² con 4 m de muebles nuevos", rang(8 * P["cuina"][0] + 4 * P["cuinaMobles"][0], 8 * P["cuina"][1] + 4 * P["cuinaMobles"][1])),
    ],
    "parquet": [
        ("Terra laminat a 60 m²", "Suelo laminado en 60 m²", rang(60 * P["lam"][0], 60 * P["lam"][1])),
        ("Parquet natural a 60 m²", "Parquet natural en 60 m²", rang(60 * P["nat"][0], 60 * P["nat"][1])),
        ("Polir i envernissar parquet de 60 m²", "Pulir y barnizar parquet de 60 m²", rang(60 * P["polir"][0], 60 * P["polir"][1])),
        ("Treure el terra vell (per m²)", "Quitar el suelo viejo (por m²)", f"{P['treure'][0]} – {P['treure'][1]} €/m²"),
    ],
    "petites": [
        ("Feina d’una hora", "Trabajo de una hora", rang(*P["hora1"])),
        ("Mig matí, unes 3 hores", "Media mañana, unas 3 horas", rang(P["hora1"][0] + 2 * P["horaExtra"][0], P["hora1"][1] + 2 * P["horaExtra"][1])),
        ("Cada hora més", "Cada hora más", f"{P['horaExtra'][0]} – {P['horaExtra'][1]} €"),
    ],
    "integral": [
        ("Qualitat bàsica (per m² de pis)", "Calidad básica (por m² de piso)", f"{P['integral']['basica'][0]} – {P['integral']['basica'][1]} €/m²"),
        ("Qualitat mitjana (per m² de pis)", "Calidad media (por m² de piso)", f"{P['integral']['mitjana'][0]} – {P['integral']['mitjana'][1]} €/m²"),
        ("Qualitat alta (per m² de pis)", "Calidad alta (por m² de piso)", f"{eur(P['integral']['alta'][0])[:-2]} – {eur(P['integral']['alta'][1])[:-2]} €/m²"),
        ("Pis de 70 m², qualitat mitjana", "Piso de 70 m², calidad media", rang(70 * P["integral"]["mitjana"][0], 70 * P["integral"]["mitjana"][1])),
    ],
}
DESDE = {"pintura": rnd(P["pintMin"], 0)[0], "bany": rnd(P["plat"][0], 0)[0], "cuina": rnd(max(P["cuinaMuntMin"], 4 * P["cuinaMunt"][0]), 0)[0],
         "parquet": P["terraMin"], "petites": P["hora1"][0], "integral": None}

# ---------------------------------------------------------------- serveis
SV = {
    "pintura": dict(
        ca=dict(slug="pintar-pis", nom="Pintar el pis", h1="Pintar un pis al Vallès: preu i com ho fem",
                desc="Quant costa pintar un pis a Sabadell, Sant Cugat i el Vallès: preus per m², gotelé, color i com treballem. Visita i pressupost gratis.",
                lead="Pintem pisos sencers, habitacions soltes, escales i locals. Protegim terres i mobles, reparem forats i esquerdes petites abans de pintar i ho deixem tot net.",
                inclou=["Protegir terres, portes i mobles", "Tapar forats i esquerdes petites", "Dues mans de pintura plàstica de qualitat", "Treure el gotelé si cal", "Neteja final"],
                faq=[("Quant es triga a pintar un pis de 80 m²?", "Normalment 3 dies treballant dues persones. Si s’ha de treure el gotelé, cal comptar uns dies més."),
                     ("Cal treure els mobles?", "No. Els ajuntem al mig de cada habitació i els tapem. Només cal que treguis les coses petites i fràgils."),
                     ("La pintura està inclosa?", "Sí. Els preus inclouen pintura de qualitat, material de protecció i mà d’obra.")]),
        es=dict(slug="pintar-piso", nom="Pintar el piso", h1="Pintar un piso en el Vallès: precio y cómo lo hacemos",
                desc="Cuánto cuesta pintar un piso en Sabadell, Sant Cugat y el Vallès: precios por m², gotelé, color y cómo trabajamos. Visita y presupuesto gratis.",
                lead="Pintamos pisos enteros, habitaciones sueltas, escaleras y locales. Protegemos suelos y muebles, reparamos agujeros y grietas pequeñas antes de pintar y lo dejamos todo limpio.",
                inclou=["Proteger suelos, puertas y muebles", "Tapar agujeros y grietas pequeñas", "Dos manos de pintura plástica de calidad", "Quitar el gotelé si hace falta", "Limpieza final"],
                faq=[("¿Cuánto se tarda en pintar un piso de 80 m²?", "Normalmente 3 días trabajando dos personas. Si hay que quitar el gotelé, hay que contar unos días más."),
                     ("¿Hay que sacar los muebles?", "No. Los juntamos en el centro de cada habitación y los tapamos. Solo tienes que quitar las cosas pequeñas y frágiles."),
                     ("¿La pintura está incluida?", "Sí. Los precios incluyen pintura de calidad, material de protección y mano de obra.")])),
    "bany": dict(
        ca=dict(slug="reforma-bany", nom="Reformar el bany", h1="Reformar el bany al Vallès: preus i terminis",
                desc="Preu de reformar un bany o canviar la banyera per plat de dutxa a Sabadell, Sant Cugat i el Vallès. Pressupost detallat i data per escrit.",
                lead="Des de canviar la banyera per un plat de dutxa fins al bany complet: enderroc, fontaneria, electricitat, rajola, sanitaris i mampara. Ho fem tot nosaltres.",
                inclou=["Enderroc i retirada de runa", "Fontaneria i desguassos nous", "Electricitat i llums del bany", "Rajola, plat de dutxa i mampara", "Sanitaris, aixeta i moble de lavabo", "Neteja final"],
                faq=[("Quant dura la reforma d’un bany?", "Un bany complet sol ser d’una a dues setmanes. Canviar la banyera per un plat de dutxa, d’un a tres dies."),
                     ("Puc triar els materials?", "Sí. A la visita t’ensenyem opcions de rajola, plat i sanitaris de diferents qualitats i preus, i el pressupost ho detalla tot."),
                     ("I si trobem alguna sorpresa en obrir?", "T’ho ensenyem i et diem el preu abans de fer res. Cap extra sense el teu sí.")]),
        es=dict(slug="reforma-bano", nom="Reformar el baño", h1="Reformar el baño en el Vallès: precios y plazos",
                desc="Precio de reformar un baño o cambiar la bañera por plato de ducha en Sabadell, Sant Cugat y el Vallès. Presupuesto detallado y fecha por escrito.",
                lead="Desde cambiar la bañera por un plato de ducha hasta el baño completo: derribo, fontanería, electricidad, azulejo, sanitarios y mampara. Lo hacemos todo nosotros.",
                inclou=["Derribo y retirada de escombros", "Fontanería y desagües nuevos", "Electricidad y luces del baño", "Azulejo, plato de ducha y mampara", "Sanitarios, grifo y mueble de lavabo", "Limpieza final"],
                faq=[("¿Cuánto dura la reforma de un baño?", "Un baño completo suele ser de una a dos semanas. Cambiar la bañera por un plato de ducha, de uno a tres días."),
                     ("¿Puedo elegir los materiales?", "Sí. En la visita te enseñamos opciones de azulejo, plato y sanitarios de distintas calidades y precios, y el presupuesto lo detalla todo."),
                     ("¿Y si aparece una sorpresa al abrir?", "Te lo enseñamos y te decimos el precio antes de hacer nada. Ningún extra sin tu sí.")])),
    "cuina": dict(
        ca=dict(slug="reforma-cuina", nom="Reformar la cuina", h1="Reformar o muntar la cuina al Vallès",
                desc="Preu de reformar la cuina o muntar mobles de cuina a Sabadell, Sant Cugat i el Vallès. Visita gratis i pressupost detallat per escrit.",
                lead="Muntem cuines que ja has comprat i fem reformes completes: enderroc, instal·lacions, rajola o revestiment, mobles, taulell i electrodomèstics.",
                inclou=["Muntatge de mobles, taulell i electrodomèstics", "Fontaneria i electricitat de la cuina", "Enderroc i revestiments", "Terra nou si cal", "Neteja final"],
                faq=[("Munteu cuines comprades a Ikea o en una botiga?", "Sí. Muntem mobles de qualsevol botiga, amb els ajustos, el taulell i les connexions."),
                     ("Quant dura una reforma de cuina?", "Entre una i tres setmanes segons si cal fer instal·lacions noves i quan arriben els mobles."),
                     ("Em puc quedar sense cuina molts dies?", "T’ho planifiquem perquè siguin els mínims possibles i te’n diem la data per escrit.")]),
        es=dict(slug="reforma-cocina", nom="Reformar la cocina", h1="Reformar o montar la cocina en el Vallès",
                desc="Precio de reformar la cocina o montar muebles de cocina en Sabadell, Sant Cugat y el Vallès. Visita gratis y presupuesto detallado por escrito.",
                lead="Montamos cocinas que ya has comprado y hacemos reformas completas: derribo, instalaciones, azulejo o revestimiento, muebles, encimera y electrodomésticos.",
                inclou=["Montaje de muebles, encimera y electrodomésticos", "Fontanería y electricidad de la cocina", "Derribo y revestimientos", "Suelo nuevo si hace falta", "Limpieza final"],
                faq=[("¿Montáis cocinas compradas en Ikea o en una tienda?", "Sí. Montamos muebles de cualquier tienda, con los ajustes, la encimera y las conexiones."),
                     ("¿Cuánto dura una reforma de cocina?", "Entre una y tres semanas según si hay que hacer instalaciones nuevas y cuándo llegan los muebles."),
                     ("¿Me quedaré muchos días sin cocina?", "Lo planificamos para que sean los mínimos posibles y te damos la fecha por escrito.")])),
    "parquet": dict(
        ca=dict(slug="parquet-terres", nom="Parquet i terres", h1="Posar parquet, laminat o polir el terra al Vallès",
                desc="Preu per m² de terra laminat, parquet natural i polir parquet a Sabadell, Sant Cugat i el Vallès. Pressupost detallat i visita gratis.",
                lead="Posem terra laminat i parquet natural, polim i envernissem parquet antic i, si cal, traiem el terra vell. Sòcols i remats inclosos.",
                inclou=["Treure el terra vell si cal", "Anivellar i preparar la base", "Posar laminat o parquet", "Sòcols i remats de portes", "Polir i envernissar parquet existent"],
                faq=[("Laminat o parquet natural?", "El laminat és més econòmic i resistent; el natural dura més i es pot polir. A la visita t’ensenyem mostres i preus de tots dos."),
                     ("Es pot posar a sobre del terra que tinc?", "Moltes vegades sí, si està pla i en bon estat. Ho mirem a la visita."),
                     ("Quant es triga?", "Un pis de 60 m² sol estar en dos o tres dies.")]),
        es=dict(slug="parquet-suelos", nom="Parquet y suelos", h1="Poner parquet, laminado o pulir el suelo en el Vallès",
                desc="Precio por m² de suelo laminado, parquet natural y pulir parquet en Sabadell, Sant Cugat y el Vallès. Presupuesto detallado y visita gratis.",
                lead="Ponemos suelo laminado y parquet natural, pulimos y barnizamos parquet antiguo y, si hace falta, quitamos el suelo viejo. Rodapiés y remates incluidos.",
                inclou=["Quitar el suelo viejo si hace falta", "Nivelar y preparar la base", "Poner laminado o parquet", "Rodapiés y remates de puertas", "Pulir y barnizar parquet existente"],
                faq=[("¿Laminado o parquet natural?", "El laminado es más económico y resistente; el natural dura más y se puede pulir. En la visita te enseñamos muestras y precios de los dos."),
                     ("¿Se puede poner encima del suelo que tengo?", "Muchas veces sí, si está plano y en buen estado. Lo miramos en la visita."),
                     ("¿Cuánto se tarda?", "Un piso de 60 m² suele estar en dos o tres días.")])),
    "petites": dict(
        ca=dict(slug="feines-petites", nom="Feines petites i reparacions", h1="Feines petites i reparacions a casa al Vallès",
                desc="Penjar llums, arreglar persianes, portes, endolls, aixetes i petites reparacions a Sabadell, Sant Cugat i el Vallès. Preu per hores.",
                lead="Aquelles feines que fa temps que esperen: llums, persianes, portes que freguen, aixetes que gotegen, prestatges, silicones… Venim, ho arreglem i ho deixem net.",
                inclou=["Penjar llums, quadres i prestatges", "Arreglar persianes i portes", "Canviar endolls, interruptors i aixetes", "Silicones i petites reparacions de rajola", "Muntar mobles"],
                faq=[("Com es cobra?", "Per hores: la primera hora té un preu i, a partir d’aquí, cada hora més és més barata. Els materials, a part."),
                     ("Veniu per una feina molt petita?", "Sí. I si en tens unes quantes, les fem totes en la mateixa visita i et surt més a compte."),
                     ("Quan podeu venir?", "Escriu-nos per WhatsApp amb una foto i et diem el dia.")]),
        es=dict(slug="trabajos-pequenos", nom="Trabajos pequeños y reparaciones", h1="Trabajos pequeños y reparaciones en casa en el Vallès",
                desc="Colgar lámparas, arreglar persianas, puertas, enchufes, grifos y pequeñas reparaciones en Sabadell, Sant Cugat y el Vallès. Precio por horas.",
                lead="Esos trabajos que llevan tiempo esperando: lámparas, persianas, puertas que rozan, grifos que gotean, estanterías, siliconas… Venimos, lo arreglamos y lo dejamos limpio.",
                inclou=["Colgar lámparas, cuadros y estanterías", "Arreglar persianas y puertas", "Cambiar enchufes, interruptores y grifos", "Siliconas y pequeñas reparaciones de azulejo", "Montar muebles"],
                faq=[("¿Cómo se cobra?", "Por horas: la primera hora tiene un precio y, a partir de ahí, cada hora más es más barata. Los materiales, aparte."),
                     ("¿Venís para un trabajo muy pequeño?", "Sí. Y si tienes varios, los hacemos todos en la misma visita y te sale más a cuenta."),
                     ("¿Cuándo podéis venir?", "Escríbenos por WhatsApp con una foto y te decimos el día.")])),
    "integral": dict(
        ca=dict(slug="reforma-integral", nom="Reforma integral", h1="Reforma integral de pis al Vallès: preu per m²",
                desc="Quant costa una reforma integral d’un pis a Sabadell, Sant Cugat i el Vallès: preu per m² segons qualitat, terminis i com treballem.",
                lead="Tot el pis de cap a peus: distribució, instal·lacions, bany, cuina, terres, portes i pintura. Una sola empresa, un pressupost detallat i una data d’entrega per escrit.",
                inclou=["Enderrocs i nova distribució", "Electricitat i fontaneria noves", "Bany i cuina", "Terres, portes i fusteria", "Pintura i neteja final", "Ajuda amb els tràmits de l’Ajuntament"],
                faq=[("Quant dura una reforma integral?", "Un pis de 70–90 m² sol durar entre 6 i 10 setmanes, segons el que s’hi faci."),
                     ("Necessito permís de l’Ajuntament?", "Sí. Si es toca la distribució o l’estructura, normalment cal llicència d’obres. T’ho expliquem a la visita i t’ajudem amb el tràmit."),
                     ("Puc viure al pis durant l’obra?", "En una reforma integral no ho recomanem: hi ha pols, soroll i dies sense aigua ni llum.")]),
        es=dict(slug="reforma-integral", nom="Reforma integral", h1="Reforma integral de piso en el Vallès: precio por m²",
                desc="Cuánto cuesta una reforma integral de un piso en Sabadell, Sant Cugat y el Vallès: precio por m² según calidad, plazos y cómo trabajamos.",
                lead="Todo el piso de arriba abajo: distribución, instalaciones, baño, cocina, suelos, puertas y pintura. Una sola empresa, un presupuesto detallado y una fecha de entrega por escrito.",
                inclou=["Derribos y nueva distribución", "Electricidad y fontanería nuevas", "Baño y cocina", "Suelos, puertas y carpintería", "Pintura y limpieza final", "Ayuda con los trámites del Ayuntamiento"],
                faq=[("¿Cuánto dura una reforma integral?", "Un piso de 70–90 m² suele durar entre 6 y 10 semanas, según lo que se haga."),
                     ("¿Necesito permiso del Ayuntamiento?", "Sí. Si se toca la distribución o la estructura, normalmente hace falta licencia de obras. Te lo explicamos en la visita y te ayudamos con el trámite."),
                     ("¿Puedo vivir en el piso durante la obra?", "En una reforma integral no lo recomendamos: hay polvo, ruido y días sin agua ni luz.")])),
}
ORDRE = ["pintura", "bany", "cuina", "parquet", "petites", "integral"]

# ---------------------------------------------------------------- poblacions
POB = [
    dict(slug="sabadell", nom="Sabadell", ca="Som de Sabadell. Fem reformes, banys, cuines, pintura i feines petites a tots els barris de la ciutat: el Centre, Gràcia, la Creu Alta, Can Rull, Ca n’Oriac, Can Feu, Torre-romeu, Sant Oleguer, la Concòrdia…",
         es="Somos de Sabadell. Hacemos reformas, baños, cocinas, pintura y trabajos pequeños en todos los barrios de la ciudad: el Centre, Gràcia, la Creu Alta, Can Rull, Ca n’Oriac, Can Feu, Torre-romeu, Sant Oleguer, la Concòrdia…",
         nota_ca="", nota_es=""),
    dict(slug="sant-cugat-del-valles", nom="Sant Cugat del Vallès", ca="Pisos i cases a tot Sant Cugat: el centre, Volpelleres, les Planes, Mira-sol, la Floresta i Valldoreix. Des de pintar una habitació fins a una reforma integral.",
         es="Pisos y casas en todo Sant Cugat: el centro, Volpelleres, les Planes, Mira-sol, la Floresta y Valldoreix. Desde pintar una habitación hasta una reforma integral.",
         nota_ca="A Valldoreix, els tràmits d’obres no es fan a l’Ajuntament de Sant Cugat sinó a l’Entitat Municipal Descentralitzada (EMD) de Valldoreix.",
         nota_es="En Valldoreix, los trámites de obras no se hacen en el Ayuntamiento de Sant Cugat sino en la Entidad Municipal Descentralizada (EMD) de Valldoreix."),
    dict(slug="la-garriga", nom="La Garriga", ca="Cases i pisos a la Garriga i als pobles del voltant del Vallès Oriental, amb el mateix pressupost detallat i la data per escrit que a Sabadell.",
         es="Casas y pisos en La Garriga y los pueblos de alrededor del Vallès Oriental, con el mismo presupuesto detallado y la fecha por escrito que en Sabadell.",
         nota_ca="", nota_es=""),
    dict(slug="terrassa", nom="Terrassa", ca="Treballem a Terrassa, a pocs minuts de Sabadell: pintura, banys, cuines, terres i reformes de pisos a tots els barris.",
         es="Trabajamos en Terrassa, a pocos minutos de Sabadell: pintura, baños, cocinas, suelos y reformas de pisos en todos los barrios.",
         nota_ca="L’Ajuntament de Terrassa té al seu web un qüestionari d’obres que et diu quin tràmit necessites. Si vols, el fem amb tu a la visita.",
         nota_es="El Ayuntamiento de Terrassa tiene en su web un cuestionario de obras que te dice qué trámite necesitas. Si quieres, lo hacemos contigo en la visita."),
    dict(slug="sant-quirze-del-valles", nom="Sant Quirze del Vallès", ca="Sant Quirze és tocant a Sabadell i hi venim sovint: pisos i cases, des de feines petites fins a reformes completes.",
         es="Sant Quirze está pegado a Sabadell y venimos a menudo: pisos y casas, desde trabajos pequeños hasta reformas completas.", nota_ca="", nota_es=""),
    dict(slug="rubi", nom="Rubí", ca="Fem reformes i reparacions a Rubí: pintar el pis, canviar la banyera per un plat de dutxa, posar terra nou o reformar la cuina.",
         es="Hacemos reformas y reparaciones en Rubí: pintar el piso, cambiar la bañera por un plato de ducha, poner suelo nuevo o reformar la cocina.", nota_ca="", nota_es=""),
    dict(slug="barbera-del-valles", nom="Barberà del Vallès", ca="Barberà és al costat de Sabadell. Hi fem pintura, banys, cuines, terres i feines petites en pisos i cases.",
         es="Barberà está al lado de Sabadell. Hacemos pintura, baños, cocinas, suelos y trabajos pequeños en pisos y casas.", nota_ca="", nota_es=""),
    dict(slug="castellar-del-valles", nom="Castellar del Vallès", ca="A Castellar, just al nord de Sabadell, fem reformes de pisos i cases: banys, cuines, terres, pintura i reparacions.",
         es="En Castellar, justo al norte de Sabadell, hacemos reformas de pisos y casas: baños, cocinas, suelos, pintura y reparaciones.", nota_ca="", nota_es=""),
    dict(slug="badia-del-valles", nom="Badia del Vallès", ca="Pisos de Badia: pintar, canviar la banyera per un plat de dutxa, reformar la cuina o posar terra nou, amb el preu clar des del principi.",
         es="Pisos de Badia: pintar, cambiar la bañera por un plato de ducha, reformar la cocina o poner suelo nuevo, con el precio claro desde el principio.", nota_ca="", nota_es=""),
    dict(slug="polinya", nom="Polinyà", ca="Polinyà és a pocs minuts de Sabadell. Hi fem feines petites, pintura, banys, cuines i reformes de cases i pisos.",
         es="Polinyà está a pocos minutos de Sabadell. Hacemos trabajos pequeños, pintura, baños, cocinas y reformas de casas y pisos.", nota_ca="", nota_es=""),
    dict(slug="santa-perpetua-de-mogoda", nom="Santa Perpètua de Mogoda", ca="A Santa Perpètua fem reformes de banys i cuines, pintura, terres i reparacions de casa.",
         es="En Santa Perpètua hacemos reformas de baños y cocinas, pintura, suelos y reparaciones de casa.", nota_ca="", nota_es=""),
]

L = {
    "ca": dict(base="reformes", serv="serveis", calc="Calcula el preu", calcb="Calcula el teu pressupost", wa="WhatsApp " + TEL,
               serveis="Què hi fem", desde="des de", veure="Veure preus", permis="Cal permís de l’Ajuntament?",
               permis_t="Per a obres a l’interior del pis que no toquen la distribució, l’estructura ni la façana (pintar, canviar el terra, reformar el bany o la cuina), normalment n’hi ha prou amb una comunicació prèvia a l’Ajuntament. Si es tiren envans o es toca l’estructura, cal llicència d’obres. A la visita et diem quin tràmit toca i t’ajudem a preparar-lo.",
               com="Com treballem", passos=[("Visita gratis", "Venim a veure-ho, prenem mides i t’ensenyem opcions i preus de materials."),
                                            ("Pressupost detallat", "Te l’enviem per WhatsApp: cada partida amb el seu preu i la forma de pagament. L’acceptes amb un clic."),
                                            ("Data per escrit", "Et diem quin dia comencem i quin dia acabem."),
                                            ("Ho fem tot nosaltres", "En Llorenç i en David a l’obra, del primer dia a la neteja final. Cap extra sense el teu sí.")],
               faq="Preguntes freqüents", preus="Preus orientatius", iva="Preus sense IVA. En moltes reformes d’habitatge s’aplica l’IVA reduït del 10 %. El preu final te’l donem a la visita, que és gratis.",
               inclou="Què inclou", on="On ho fem", altres="Altres poblacions", cta_t="Quant costaria a casa teva?",
               cta_p="Calcula un preu orientatiu en 5 minuts o escriu-nos amb una foto. Després venim a veure-ho sense compromís.",
               idx_t="Reformes al Vallès", idx_d="Reformes, pintura, banys, cuines i petites reparacions a Sabadell, Sant Cugat, la Garriga i el Vallès. Preus orientatius i visita gratis.",
               idx_p="Som en Llorenç i en David, de Sabadell. Fem reformes i reparacions a casa al Vallès, i ho fem tot nosaltres.",
               pobles="Poblacions", tots="Tots els serveis", inici="Inici", other="Leer en castellano",
               tit_pob="Reformes a {n}: banys, cuines, pintura i reparacions", desc_pob="Empresa de reformes a {n}: pintura, banys, cuines, terres i feines petites. Preus orientatius, visita gratis i pressupost detallat. WhatsApp " + TEL + ".",
               h1_pob="Reformes a {n}"),
    "es": dict(base="reformas", serv="servicios", calc="Calcula el precio", calcb="Calcula tu presupuesto", wa="WhatsApp " + TEL,
               serveis="Qué hacemos", desde="desde", veure="Ver precios", permis="¿Hace falta permiso del Ayuntamiento?",
               permis_t="Para obras en el interior del piso que no tocan la distribución, la estructura ni la fachada (pintar, cambiar el suelo, reformar el baño o la cocina), normalmente basta con una comunicación previa al Ayuntamiento. Si se tiran tabiques o se toca la estructura, hace falta licencia de obras. En la visita te decimos qué trámite toca y te ayudamos a prepararlo.",
               com="Cómo trabajamos", passos=[("Visita gratis", "Venimos a verlo, tomamos medidas y te enseñamos opciones y precios de materiales."),
                                             ("Presupuesto detallado", "Te lo enviamos por WhatsApp: cada partida con su precio y la forma de pago. Lo aceptas con un clic."),
                                             ("Fecha por escrito", "Te decimos qué día empezamos y qué día terminamos."),
                                             ("Lo hacemos todo nosotros", "Llorenç y David en la obra, del primer día a la limpieza final. Ningún extra sin tu sí.")],
               faq="Preguntas frecuentes", preus="Precios orientativos", iva="Precios sin IVA. En muchas reformas de vivienda se aplica el IVA reducido del 10 %. El precio final te lo damos en la visita, que es gratis.",
               inclou="Qué incluye", on="Dónde lo hacemos", altres="Otras poblaciones", cta_t="¿Cuánto costaría en tu casa?",
               cta_p="Calcula un precio orientativo en 5 minutos o escríbenos con una foto. Después vamos a verlo sin compromiso.",
               idx_t="Reformas en el Vallès", idx_d="Reformas, pintura, baños, cocinas y pequeñas reparaciones en Sabadell, Sant Cugat, La Garriga y el Vallès. Precios orientativos y visita gratis.",
               idx_p="Somos Llorenç y David, de Sabadell. Hacemos reformas y reparaciones en casa en el Vallès, y lo hacemos todo nosotros.",
               pobles="Poblaciones", tots="Todos los servicios", inici="Inicio", other="Llegir en català",
               tit_pob="Reformas en {n}: baños, cocinas, pintura y reparaciones", desc_pob="Empresa de reformas en {n}: pintura, baños, cocinas, suelos y trabajos pequeños. Precios orientativos, visita gratis y presupuesto detallado. WhatsApp " + TEL + ".",
               h1_pob="Reformas en {n}"),
}
OTHER = {"ca": "es", "es": "ca"}

EXTRA_CSS = """
.obres{display:grid;gap:18px;margin:14px 0 8px}.obra{margin:0}.obra .ob2{position:relative;display:inline-block;width:calc(50% - 4px);margin-right:8px;vertical-align:top}.obra .ob2:nth-child(2){margin-right:0}.obra img{width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;border-radius:10px;display:block}.obra .ob2 span{position:absolute;top:8px;left:8px;font:800 12px/1 system-ui,sans-serif;letter-spacing:1px;text-transform:uppercase;background:#F6F1E9;color:#1F2B33;padding:6px 8px;border-radius:6px}.obra .ob2 span.d{background:#B4462A;color:#fff}.obra.v img{aspect-ratio:4/5}.obra figcaption{font-weight:700;margin-top:6px}
.zp{max-width:820px;margin:0 auto;padding:48px 20px 16px}
.bc{font-size:14px;color:var(--suave);margin:0 0 14px}.bc a{color:var(--suave)}
.hero-cta{display:flex;flex-wrap:wrap;gap:12px;margin:4px 0 8px}
.cards{list-style:none;padding:0;margin:0 0 8px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.cards li{margin:0}.cards a{display:block;height:100%;background:#fff;border:1px solid var(--linea);border-radius:14px;padding:18px 20px;text-decoration:none;color:var(--tinta)}
.cards a:hover{border-color:var(--terra)}.cards b{display:block;font:800 20px/1.2 B;margin-bottom:4px}.cards span{color:var(--suave);font-size:15px}
.steps{list-style:none;padding:0;margin:0;display:grid;gap:12px;counter-reset:p}
.steps li{counter-increment:p;background:#fff;border:1px solid var(--linea);border-radius:14px;padding:16px 20px 16px 64px;position:relative;margin:0}
.steps li::before{content:counter(p);position:absolute;left:18px;top:16px;width:30px;height:30px;border-radius:50%;background:var(--terra);color:#fff;font:800 16px/30px B;text-align:center}
.steps b{display:block}.steps span{color:var(--suave);font-size:16px}
.nota{background:var(--arena);border-radius:12px;padding:16px 20px;font-size:16px}
details{background:#fff;border:1px solid var(--linea);border-radius:12px;padding:14px 18px;margin:0 0 10px}
summary{font-weight:700;cursor:pointer}details p{margin:10px 0 0}
.pobles{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:8px}
.pobles a{display:inline-block;background:#fff;border:1px solid var(--linea);border-radius:999px;padding:8px 14px;text-decoration:none;color:var(--tinta);font-size:15px}
.pobles a:hover,.pobles a[aria-current]{border-color:var(--terra);color:var(--terra)}
.small{font-size:15px;color:var(--suave)}
@media (max-width:640px){.cards{grid-template-columns:1fr}}
"""


def url_pob(lang, slug=None):
    b = L[lang]["base"]
    return f"/{b}/{slug}/" if slug else f"/{b}/"


def url_sv(lang, key):
    return f"/{L[lang]['serv']}/{SV[key][lang]['slug']}/"


def bar(lang):
    t = L[lang]
    return (f'<header><div class="wrap bar"><a class="brand" href="/">{LOGO}Mans a l’Obra</a>'
            f'<nav aria-label="Menú"><a href="{url_pob(lang)}">{t["idx_t"]}</a> &nbsp; <a href="{"/blog/" if lang == "es" else "/blog/ca/"}">Blog</a></nav>'
            f'<a class="btn" href="/#calcula">{t["calc"]}</a></div></header>')


def cta(lang, extra_txt=""):
    t = L[lang]
    msg = ("Hola! Voldria un pressupost" if lang == "ca" else "¡Hola! Querría un presupuesto") + (f" {extra_txt}" if extra_txt else "") + "."
    from urllib.parse import quote
    return (f'<section class="cta"><h2>{t["cta_t"]}</h2><p>{t["cta_p"]}</p><div class="row">'
            f'<a class="btn" href="/#calcula">{t["calcb"]}</a>'
            f'<a class="btn line" href="https://wa.me/{WA}?text={quote(msg)}" target="_blank" rel="noopener">{t["wa"]}</a>'
            f'<a class="btn line" href="mailto:{MAIL}">{MAIL}</a></div></section>')


def ld_business(lang, area):
    return {"@context": "https://schema.org", "@type": "HomeAndConstructionBusiness", "name": "Mans a l'Obra",
            "url": SITE + "/", "telephone": "+34747015239", "email": MAIL, "image": SITE + "/icon.png",
            "address": {"@type": "PostalAddress", "addressLocality": "Sabadell", "addressRegion": "Barcelona", "addressCountry": "ES"},
            "areaServed": area, "knowsLanguage": ["ca", "es"]}


def ld_faq(faq):
    return {"@context": "https://schema.org", "@type": "FAQPage",
            "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}


def ld_bc(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(items)]}


def scripts(*objs):
    return "".join(f'<script type="application/ld+json">{json.dumps(o, ensure_ascii=False)}</script>' for o in objs)


def page_head(title, desc, path, lang, alt_path, lds):
    alts = {lang: SITE + path, OTHER[lang]: SITE + alt_path}
    return head(title, desc, SITE + path, lang, f"<style>{EXTRA_CSS}</style>" + scripts(*lds), alts)


def faq_html(faq):
    return "".join(f"<details><summary>{E(q)}</summary><p>{E(a)}</p></details>" for q, a in faq)


def serveis_cards(lang):
    t = L[lang]
    out = []
    for k in ORDRE:
        s = SV[k][lang]
        d = DESDE[k]
        sub = f'{t["desde"]} {eur(d)}' if d else ("des de " if lang == "ca" else "desde ") + f'{P["integral"]["basica"][0]} €/m²'
        out.append(f'<li><a href="{url_sv(lang, k)}"><b>{E(s["nom"])}</b><span>{E(sub)} · {t["veure"]}</span></a></li>')
    return '<ul class="cards">' + "".join(out) + "</ul>"


def pobles_list(lang, actual=None):
    return '<ul class="pobles">' + "".join(
        f'<li><a href="{url_pob(lang, p["slug"])}"{" aria-current=\"page\"" if p["slug"] == actual else ""}>{E(p["nom"])}</a></li>' for p in POB) + "</ul>"


def passos(lang):
    return '<ol class="steps">' + "".join(f"<li><b>{E(a)}</b><span>{E(b)}</span></li>" for a, b in L[lang]["passos"]) + "</ol>"


def obra_sabadell(lang, slug):
    """Fotos reals d'una obra nostra a Sabadell (només a la pàgina de Sabadell)."""
    if slug != "sabadell": return ""
    ca = lang == "ca"
    parts = [("salon", "Sala" if ca else "Salón"), ("cocina", "Cuina" if ca else "Cocina"), ("bano", "Bany" if ca else "Baño")]
    ab, de = ("Abans", "Després") if ca else ("Antes", "Después")
    figs = "".join(
        f'<figure class="obra"><div class="ob2"><img src="/img/obres/ba-{k}-antes.jpg" alt="{E(nom)} {ab.lower()} de la reforma" width="1200" height="900" loading="lazy"><span>{ab}</span></div>'
        f'<div class="ob2"><img src="/img/obres/ba-{k}-despues.jpg" alt="{E(nom)} {de.lower()} de la reforma" width="1200" height="900" loading="lazy"><span class="d">{de}</span></div>'
        f'<figcaption>{E(nom)}</figcaption></figure>' for k, nom in parts)
    h = "Una obra nostra a Sabadell" if ca else "Una obra nuestra en Sabadell"
    tx = ("Reforma d’un pis sencer: vam treure envans per unir sala, menjador i cuina, vam fer parets i sostres de pladur amb llum encastada, terra laminat, la cuina nova amb taulell i barra de roure i el bany de zero. Ho vam fer tot nosaltres."
          if ca else
          "Reforma de un piso entero: quitamos tabiques para unir salón, comedor y cocina, hicimos paredes y techos de pladur con luz empotrada, suelo laminado, la cocina nueva con encimera y barra de roble y el baño de cero. Lo hicimos todo nosotros.")
    return f'<h2>{h}</h2><p>{E(tx)}</p><div class="obres">{figs}</div>'

def pagina_poble(p, lang):
    t = L[lang]
    n = p["nom"]
    path, alt = url_pob(lang, p["slug"]), url_pob(OTHER[lang], p["slug"])
    faq = ([(f"Treballeu a tot {n}?", f"Sí. Som a Sabadell i ens movem per tot {n} i els pobles del voltant. La visita és gratis."),
            ("Quant costa la visita?", "Res. Venim, ho mirem i et donem el pressupost detallat sense compromís."),
            ("Subcontracteu els oficis?", "No. Ho fem tot nosaltres, en Llorenç i en David, del primer dia a la neteja final.")]
           if lang == "ca" else
           [(f"¿Trabajáis en todo {n}?", f"Sí. Estamos en Sabadell y nos movemos por todo {n} y los pueblos de alrededor. La visita es gratis."),
            ("¿Cuánto cuesta la visita?", "Nada. Venimos, lo miramos y te damos el presupuesto detallado sin compromiso."),
            ("¿Subcontratáis los oficios?", "No. Lo hacemos todo nosotros, Llorenç y David, del primer día a la limpieza final.")])
    nota = p["nota_" + lang]
    lds = [ld_business(lang, n), ld_faq(faq), ld_bc([(t["inici"], "/"), (t["idx_t"], url_pob(lang)), (n, path)])]
    body = (f'<main><div class="zp"><p class="bc"><a href="/">{t["inici"]}</a> › <a href="{url_pob(lang)}">{t["idx_t"]}</a> › {E(n)}'
            f' · <a href="{alt}" hreflang="{OTHER[lang]}" lang="{OTHER[lang]}">{t["other"]}</a></p>'
            f'<h1>{E(t["h1_pob"].format(n=n))}</h1><p class="lead">{E(p[lang])}</p>'
            f'<div class="hero-cta"><a class="btn" href="/#calcula">{t["calcb"]}</a><a class="btn line" href="https://wa.me/{WA}" target="_blank" rel="noopener">{t["wa"]}</a></div>'
            + obra_sabadell(lang, p["slug"]) +
            f'<h2>{t["serveis"]} {"a" if lang == "ca" else "en"} {E(n)}</h2>' + serveis_cards(lang) +
            f'<p class="small">{E(t["iva"])}</p>'
            f'<h2>{t["com"]}</h2>{passos(lang)}'
            f'<h2>{t["permis"]}</h2><p>{E(t["permis_t"])}</p>' + (f'<p class="nota">{E(nota)}</p>' if nota else "") +
            f'<h2>{t["faq"]}</h2>{faq_html(faq)}'
            f'<h2>{t["altres"]}</h2>{pobles_list(lang, p["slug"])}</div>' + cta(lang, ("a " if lang == "ca" else "en ") + n) + "</main>")
    return page_head(t["tit_pob"].format(n=n) + " | Mans a l'Obra", t["desc_pob"].format(n=n), path, lang, alt, lds) + bar(lang) + body + foot()


def pagina_servei(k, lang):
    t = L[lang]
    s = SV[k][lang]
    path, alt = url_sv(lang, k), url_sv(OTHER[lang], k)
    i = 0 if lang == "ca" else 1
    files = "".join(f"<tr><td>{E(ex[i])}</td><td>{E(ex[2])}</td></tr>" for ex in EX[k])
    th = ("Feina", "Preu orientatiu") if lang == "ca" else ("Trabajo", "Precio orientativo")
    lds = [ld_business(lang, [p["nom"] for p in POB]), ld_faq(s["faq"]), ld_bc([(t["inici"], "/"), (t["idx_t"], url_pob(lang)), (s["nom"], path)]),
           {"@context": "https://schema.org", "@type": "Service", "name": s["nom"], "serviceType": s["nom"],
            "provider": {"@type": "HomeAndConstructionBusiness", "name": "Mans a l'Obra", "url": SITE + "/"},
            "areaServed": [p["nom"] for p in POB], "description": s["desc"]}]
    body = (f'<main><div class="zp"><p class="bc"><a href="/">{t["inici"]}</a> › <a href="{url_pob(lang)}">{t["idx_t"]}</a> › {E(s["nom"])}'
            f' · <a href="{alt}" hreflang="{OTHER[lang]}" lang="{OTHER[lang]}">{t["other"]}</a></p>'
            f'<h1>{E(s["h1"])}</h1><p class="lead">{E(s["lead"])}</p>'
            f'<div class="hero-cta"><a class="btn" href="/#calcula">{t["calcb"]}</a><a class="btn line" href="https://wa.me/{WA}" target="_blank" rel="noopener">{t["wa"]}</a></div>'
            f'<h2>{t["preus"]}</h2><table><thead><tr><th>{th[0]}</th><th>{th[1]}</th></tr></thead><tbody>{files}</tbody></table>'
            f'<p class="small">{E(t["iva"])}</p>'
            f'<h2>{t["inclou"]}</h2><ul>' + "".join(f"<li>{E(x)}</li>" for x in s["inclou"]) + "</ul>"
            f'<h2>{t["com"]}</h2>{passos(lang)}'
            f'<h2>{t["faq"]}</h2>{faq_html(s["faq"])}'
            f'<h2>{t["on"]}</h2>{pobles_list(lang)}'
            f'<h2>{t["tots"]}</h2>{serveis_cards(lang)}</div>' + cta(lang, s["nom"].lower()) + "</main>")
    return page_head(s["h1"] + " | Mans a l'Obra", s["desc"], path, lang, alt, lds) + bar(lang) + body + foot()


def pagina_index(lang):
    t = L[lang]
    path, alt = url_pob(lang), url_pob(OTHER[lang])
    lds = [ld_business(lang, [p["nom"] for p in POB]), ld_bc([(t["inici"], "/"), (t["idx_t"], path)])]
    body = (f'<main><div class="zp"><p class="bc"><a href="/">{t["inici"]}</a> › {t["idx_t"]}'
            f' · <a href="{alt}" hreflang="{OTHER[lang]}" lang="{OTHER[lang]}">{t["other"]}</a></p>'
            f'<h1>{t["idx_t"]}</h1><p class="lead">{E(t["idx_p"])}</p>'
            f'<h2>{t["serveis"]}</h2>{serveis_cards(lang)}<p class="small">{E(t["iva"])}</p>'
            f'<h2>{t["pobles"]}</h2>{pobles_list(lang)}'
            f'<h2>{t["com"]}</h2>{passos(lang)}</div>' + cta(lang) + "</main>")
    return page_head(t["idx_t"] + " | Mans a l'Obra", t["idx_d"], path, lang, alt, lds) + bar(lang) + body + foot()


OBRES = [
    dict(id="pis-sabadell", ratio="h",
         ca=("Reforma d’un pis sencer a Sabadell",
             "Vam treure envans per unir sala, menjador i cuina, vam fer parets i sostres de pladur amb llum encastada, terra laminat, la cuina nova amb taulell i barra de roure i el bany de zero: mosaic, vàter i lavabo suspesos i columna de dutxa."),
         es=("Reforma de un piso entero en Sabadell",
             "Quitamos tabiques para unir salón, comedor y cocina, hicimos paredes y techos de pladur con luz empotrada, suelo laminado, la cocina nueva con encimera y barra de roble y el baño de cero: mosaico, inodoro y lavabo suspendidos y columna de ducha."),
         parts=[("ba-salon", "Sala", "Salón"), ("ba-cocina", "Cuina", "Cocina"), ("ba-bano", "Bany", "Baño")]),
    dict(id="posada-a-punt", ratio="v",
         ca=("Posada a punt d’un pis, sense obra gran",
             "Vam pintar de blanc el frisat de fusta, vam canviar els mobles de la cuina i hi vam posar campana, vam deixar les parets de la cuina en blanc, vam canviar els llums i vam muntar els mobles de l’habitació."),
         es=("Puesta a punto de un piso, sin obra grande",
             "Pintamos de blanco el friso de madera, cambiamos los muebles de la cocina y pusimos campana, dejamos las paredes de la cocina en blanco, cambiamos las luces y montamos los muebles del dormitorio."),
         parts=[("o2-cocina", "Cuina", "Cocina"), ("o2-salon", "Menjador", "Comedor"), ("o2-dormitorio", "Habitació", "Dormitorio")]),
]


def url_obres(lang):
    return "/obres/" if lang == "ca" else "/obras/"


def pagina_obres(lang):
    t = L[lang]
    ca = lang == "ca"
    path, alt = url_obres(lang), url_obres(OTHER[lang])
    h1 = "Les nostres obres: abans i després" if ca else "Nuestras obras: antes y después"
    lead = ("Fotos reals de feines que hem fet nosaltres, fetes des del mateix lloc abans i després. Ho fem tot nosaltres."
            if ca else "Fotos reales de trabajos que hemos hecho nosotros, tomadas desde el mismo sitio antes y después. Lo hacemos todo nosotros.")
    ab, de = ("Abans", "Després") if ca else ("Antes", "Después")
    secs = ""
    for o in OBRES:
        tit, tx = o[lang]
        figs = "".join(
            f'<figure class="obra {o["ratio"]}"><div class="ob2"><img src="/img/obres/{k}-antes.jpg" alt="{E(nca if ca else nes)}: {ab.lower()}" loading="lazy"><span>{ab}</span></div>'
            f'<div class="ob2"><img src="/img/obres/{k}-despues.jpg" alt="{E(nca if ca else nes)}: {de.lower()}" loading="lazy"><span class="d">{de}</span></div>'
            f'<figcaption>{E(nca if ca else nes)}</figcaption></figure>' for k, nca, nes in o["parts"])
        secs += f'<h2 id="{o["id"]}">{E(tit)}</h2><p>{E(tx)}</p><div class="obres">{figs}</div>'
    desc = ("Abans i després de reformes reals al Vallès: pisos sencers, cuines, banys i posades a punt. Visita gratis."
            if ca else "Antes y después de reformas reales en el Vallès: pisos enteros, cocinas, baños y puestas a punto. Visita gratis.")
    lds = [ld_bc([(t["inici"], "/"), (h1, path)])]
    body = (f'<main><div class="zp"><p class="bc"><a href="/">{t["inici"]}</a> › {E(h1)}'
            f' · <a href="{alt}" hreflang="{OTHER[lang]}" lang="{OTHER[lang]}">{t["other"]}</a></p>'
            f'<h1>{E(h1)}</h1><p class="lead">{E(lead)}</p>{secs}</div>' + cta(lang) + "</main>")
    return page_head(h1 + " | Mans a l'Obra", desc, path, lang, alt, lds) + bar(lang) + body + foot()


def main():
    urls = []

    def w(path, content):
        f = ROOT / path.strip("/") / "index.html"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(content, encoding="utf-8")
        urls.append(SITE + path)

    for lang in ("ca", "es"):
        w(url_pob(lang), pagina_index(lang))
        w(url_obres(lang), pagina_obres(lang))
        for p in POB:
            w(url_pob(lang, p["slug"]), pagina_poble(p, lang))
        for k in ORDRE:
            w(url_sv(lang, k), pagina_servei(k, lang))
    (ROOT / "zonas" / "urls.txt").write_text("\n".join(urls) + "\n", encoding="utf-8")
    print(f"OK: {len(urls)} pàgines")


if __name__ == "__main__":
    main()
