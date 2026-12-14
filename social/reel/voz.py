"""Voz en off per als Reels (sense serveis de pagament).

Castellà: Kokoro (veu «ef_dora»). Català: Piper «upc_ona». Els models es baixen de les
releases de GitHub de sherpa-onnx la primera vegada i es guarden a ~/.cache/mansalobra-veus.
"""
import os, pathlib, subprocess, tarfile, numpy as np

CACHE = pathlib.Path(os.environ.get("VEUS_DIR", pathlib.Path.home() / ".cache" / "mansalobra-veus"))
URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{}.tar.bz2"
MODELS = {"es": "kokoro-multi-lang-v1_0", "ca": "vits-piper-ca_ES-upc_ona-medium"}
# Com s'han de llegir algunes paraules (la veu castellana no sap català)
PRONUNCIA = {"es": {"Mans a l'Obra": "Mans a lobra", "Mans a l’Obra": "Mans a lobra", "Vallès": "Vallés", "l'Obra": "lobra"}, "ca": {}}


def baixa(nom):
    d = CACHE / nom
    if (d / "tokens.txt").exists():
        return d
    CACHE.mkdir(parents=True, exist_ok=True)
    tar = CACHE / (nom + ".tar.bz2")
    subprocess.run(["curl", "-sSL", "--retry", "3", "-o", str(tar), URL.format(nom)], check=True)
    with tarfile.open(tar) as t:
        t.extractall(CACHE)
    tar.unlink()
    return d


_tts = {}


def motor(idioma):
    import sherpa_onnx
    if idioma in _tts:
        return _tts[idioma]
    d = baixa(MODELS[idioma])
    if idioma == "es":
        m = sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
            model=str(d / "model.onnx"), voices=str(d / "voices.bin"), tokens=str(d / "tokens.txt"),
            data_dir=str(d / "espeak-ng-data"), dict_dir=str(d / "dict"),
            lexicon=f"{d / 'lexicon-us-en.txt'},{d / 'lexicon-zh.txt'}", lang="es"), num_threads=2)
        cfg = dict(sid=28, speed=1.05)
    else:
        m = sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(
            model=str(d / "ca_ES-upc_ona-medium.onnx"), tokens=str(d / "tokens.txt"),
            data_dir=str(d / "espeak-ng-data")), num_threads=2)
        cfg = dict(sid=0, speed=1.0)
    _tts[idioma] = (sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=m, max_num_sentences=1)), cfg)
    return _tts[idioma]


def diu(text, idioma):
    """Torna (mostres float32 a 48 kHz, durada en segons)."""
    from scipy.signal import resample_poly
    for a, b in PRONUNCIA[idioma].items():
        text = text.replace(a, b)
    tts, cfg = motor(idioma)
    a = tts.generate(text, **cfg)
    x = np.array(a.samples, dtype="float32")
    nz = np.where(np.abs(x) > 0.002)[0]
    if len(nz):
        x = x[max(0, nz[0] - int(.05 * a.sample_rate)): nz[-1] + int(.12 * a.sample_rate)]
    g = np.gcd(48000, a.sample_rate)
    x = resample_poly(x, 48000 // g, a.sample_rate // g).astype("float32")
    return x, len(x) / 48000
