#!/usr/bin/env python3
"""Xifra el resultat de l'agent del correu i el deixa a buzon/AAAAMMDD-HHMMSS.enc.

El repo és públic: MAI no s'ha de pujar el JSON sense xifrar. Ús:
    python3 buzon/enviar.py /tmp/buzon.json      # escriu buzon/<data>.enc i esborra /tmp/buzon.json
Format del JSON: {"gastos": [...], "tareas": [...], "avisos": [...]}  (vegeu buzon/INSTRUCCIONES.md)
Només la funció «buzon» de Supabase té la clau per desxifrar-ho.
"""
import base64, datetime, json, os, pathlib, sys

try:
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
except ImportError:  # instal·la-ho i torna-ho a provar
    os.system(f"{sys.executable} -m pip install -q --break-system-packages cryptography")
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

AQUI = pathlib.Path(__file__).resolve().parent


def main(ruta):
    dades = json.loads(pathlib.Path(ruta).read_text(encoding="utf-8"))
    for k in ("gastos", "tareas", "avisos"):
        if not isinstance(dades.get(k, []), list):
            raise SystemExit(f"«{k}» ha de ser una llista")
    if not any(dades.get(k) for k in ("gastos", "tareas", "avisos")):
        print("No hi ha res a enviar.")
        return
    pub = serialization.load_pem_public_key((AQUI / "clave.pem").read_bytes())
    clau = AESGCM.generate_key(bit_length=256)
    iv = os.urandom(12)
    xifrat = AESGCM(clau).encrypt(iv, json.dumps(dades, ensure_ascii=False).encode(), None)
    k = pub.encrypt(clau, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
    b = lambda x: base64.b64encode(x).decode()
    nom = AQUI / (datetime.datetime.now().strftime("%Y%m%d-%H%M%S") + ".enc")
    nom.write_text(json.dumps({"k": b(k), "iv": b(iv), "d": b(xifrat)}), encoding="utf-8")
    pathlib.Path(ruta).unlink()
    print(f"Xifrat: {nom.relative_to(AQUI.parent)}  ({len(dades.get('gastos', []))} gastos, "
          f"{len(dades.get('tareas', []))} tareas, {len(dades.get('avisos', []))} avisos)")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/tmp/buzon.json")
