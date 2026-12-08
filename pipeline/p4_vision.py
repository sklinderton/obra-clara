"""Paso 4 (opcional) - Modelos de vision sobre las fotos crudas de las camaras.

Las carpetas publicas de dIAra en Google Drive guardan miles de fotos por obra
(una cada ~5 minutos), pero el portal solo analiza unas pocas. Este paso toma
una foto por dia de cada carpeta y aplica dos modelos de tipo transformer:

1. DINOv2 (Meta, ViT-S/14): convierte cada foto en un vector que resume lo que
   se ve. Comparando el vector de un dia con el del dia anterior se obtiene un
   "indice de cambio visual" (0 = misma escena, 1 = escena distinta), y
   comparando los vectores de cada parche de 14x14 pixeles se obtiene un mapa
   de DONDE cambio la escena entre dos fechas. Es el mismo tipo de modelo que
   Meta uso para el mapa mundial de altura de dosel ("Global Canopy Height",
   en la lista de herramientas de Pablo Robles).
2. Swin2SR (Swin Transformer V2 para super-resolucion de imagenes comprimidas
   en JPEG): reconstruye detalle en recortes de fotos borrosas. Se usa solo
   para mirar mejor, nunca para contar: el modelo puede inventar detalle.

Ademas mide nitidez (varianza del laplaciano) y brillo de cada foto, y arma
un timelapse con FFmpeg (otra herramienta de la lista de Pablo).

Requisitos: pipeline/requisitos-vision.txt (torch, transformers, pillow,
numpy, imageio, imageio-ffmpeg). Se ejecuta con:
    python pipeline/ejecutar.py --vision
Las fotos descargadas quedan en datos/cache_imagenes/ (no se suben al repo);
lo que se publica son los indices, los mapas de cambio, los recortes de
nitidez y el timelapse.
"""
from __future__ import annotations

import hashlib
import html
import re
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from comun import AGENTE, PROCESADOS, RAIZ, ahora_iso, escribir_json, leer_json

CACHE = RAIZ / "datos" / "cache_imagenes"
MEDIOS = RAIZ / "web" / "medios"
MODELO_VIT = "facebook/dinov2-small"
MODELO_SR = "caidas/swin2SR-compressed-sr-x4-48"
HORA_OBJETIVO = 11 * 60  # 11:00: buena luz y obra en marcha

# Cada camara: carpeta de dias (procesada en el paso 2b) y si esta montada al reves.
CAMARAS = {
    "puente-circunvalacion": {"dias": "puente_camara.json", "girar": True},
    "limoncito": {"dias": "limoncito_drive.json", "girar": False},
}
# Dia de la crecida registrada en blockchain: se guardan todas las fotos de la tarde.
CRECIDA = ("puente-circunvalacion", "2025-10-23", "13:30", "16:30")


def bajar(url: str, intentos: int = 3) -> bytes:
    for k in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": AGENTE})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            err = e
            time.sleep(2 * (k + 1))
    raise RuntimeError(f"No se pudo descargar {url}: {err}")


def listar_carpeta(id_carpeta: str) -> list[tuple[str, str]]:
    h = bajar(f"https://drive.google.com/embeddedfolderview?id={id_carpeta}").decode("utf-8")
    return [(i, html.unescape(t).strip()) for i, t in re.findall(r'id="entry-([A-Za-z0-9_-]+)".*?flip-entry-title">([^<]+)', h, re.S)]


def hora_de(nombre: str) -> int | None:
    """'20251023-144726.jpg' o '2025-10-23_14-47-26.jpg' -> minutos desde medianoche."""
    m = re.search(r"[-_T](\d{2})[-:]?(\d{2})[-:]?(\d{2})\.jpe?g$", nombre, re.I)
    return int(m[1]) * 60 + int(m[2]) if m else None


def foto(id_archivo: str, obra: str) -> Path:
    ruta = CACHE / obra / f"{id_archivo}.jpg"
    if not ruta.exists():
        ruta.parent.mkdir(parents=True, exist_ok=True)
        ruta.write_bytes(bajar(f"https://drive.google.com/uc?export=download&id={id_archivo}"))
        time.sleep(0.2)
    return ruta


def abrir(ruta: Path, girar: bool) -> Image.Image:
    im = Image.open(ruta).convert("RGB")
    return im.rotate(180) if girar else im


def nitidez_y_brillo(im: Image.Image) -> tuple[float, float]:
    g = np.asarray(im.convert("L").resize((640, 512)), dtype=np.float32)
    lap = g[1:-1, 1:-1] * -4 + g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]
    return float(lap.var()), float(g.mean())


def seleccionar(obra: str, cfg: dict) -> list[dict]:
    """Una foto por dia: la mas cercana a las 11:00 entre las 8:00 y las 15:00."""
    dias = leer_json(PROCESADOS / cfg["dias"])["dias"]
    elegidas = []
    for k, d in enumerate(dias, 1):
        try:
            archivos = [(i, n, hora_de(n)) for i, n in listar_carpeta(d["id_carpeta"])]
        except RuntimeError as e:
            print(f"  aviso: {e}")
            continue
        diurnas = [a for a in archivos if a[2] is not None and 8 * 60 <= a[2] <= 15 * 60]
        if not diurnas:
            continue
        i, n, h = min(diurnas, key=lambda a: abs(a[2] - HORA_OBJETIVO))
        elegidas.append({"fecha": d["fecha"], "hora": f"{h // 60:02d}:{h % 60:02d}", "id": i, "archivo": n,
                         "fotos_del_dia": len(archivos)})
        if obra == CRECIDA[0] and d["fecha"] == CRECIDA[1]:
            a, b = (int(x[:2]) * 60 + int(x[3:]) for x in CRECIDA[2:])
            elegidas[-1]["crecida"] = [{"hora": f"{h2 // 60:02d}:{h2 % 60:02d}", "id": i2, "archivo": n2}
                                       for i2, n2, h2 in sorted(archivos, key=lambda x: x[2] or 0) if h2 and a <= h2 <= b]
        if k % 25 == 0:
            print(f"  {obra}: {k}/{len(dias)} dias listados")
    return elegidas


class Vit:
    def __init__(self) -> None:
        import torch
        from transformers import AutoImageProcessor, AutoModel
        self.torch = torch
        self.proc = AutoImageProcessor.from_pretrained(MODELO_VIT)
        self.modelo = AutoModel.from_pretrained(MODELO_VIT).eval()

    def vectores(self, im: Image.Image) -> tuple[np.ndarray, np.ndarray]:
        """Vector global (CLS) normalizado y vectores por parche (rejilla 16x16)."""
        x = self.proc(images=im, return_tensors="pt")
        with self.torch.no_grad():
            h = self.modelo(**x).last_hidden_state[0].numpy()
        cls, parches = h[0], h[1:]
        lado = int(len(parches) ** 0.5)
        parches = parches[: lado * lado].reshape(lado, lado, -1)
        return cls / np.linalg.norm(cls), parches / np.linalg.norm(parches, axis=-1, keepdims=True)


def mapa_cambio(im_a: Image.Image, im_b: Image.Image, pa: np.ndarray, pb: np.ndarray, destino: Path, titulo: str) -> float:
    """Superpone sobre la foto mas reciente un mapa de calor del cambio por parche.

    La escala es relativa a cada par de fotos: en un mes cambian la luz, el color
    de la camara y el encuadre, y con una escala fija casi toda la foto queda
    marcada. Se colorea solo lo que mas cambio: desde el percentil 70 (nada)
    hasta el percentil 98 (maximo) del cambio por parche.
    """
    cambio = 1 - (pa * pb).sum(-1)  # 0 = igual, ~1 = distinto
    lo, hi = np.percentile(cambio, 70), np.percentile(cambio, 98)
    lim = np.clip((cambio - lo) / max(hi - lo, 1e-6), 0, 1)
    ancho, alto = 640, 512
    base = im_b.resize((ancho, alto)).convert("RGB")
    calor = Image.fromarray(np.uint8(lim * 255)).resize((ancho, alto), Image.BICUBIC)
    rojo = Image.new("RGB", (ancho, alto), (230, 80, 20))
    mezcla = Image.composite(rojo, base, calor.point(lambda v: int(v * 0.65)))
    lienzo = Image.new("RGB", (ancho * 2 + 8, alto), (20, 20, 20))
    lienzo.paste(im_a.resize((ancho, alto)), (0, 0))
    lienzo.paste(mezcla, (ancho + 8, 0))
    sello(lienzo, titulo)
    destino.parent.mkdir(parents=True, exist_ok=True)
    lienzo.save(destino, quality=80, optimize=True)
    return float(cambio.mean())


def fuente(tam: int):
    for nombre in ("arialbd.ttf", "DejaVuSans-Bold.ttf", "Arial Bold.ttf"):
        try:
            return ImageFont.truetype(nombre, tam)
        except OSError:
            continue
    return ImageFont.load_default()


def sello(im: Image.Image, texto: str) -> None:
    d = ImageDraw.Draw(im)
    f = fuente(20)
    x0, y0, x1, y1 = d.textbbox((10, 10), texto, font=f)
    d.rectangle((x0 - 6, y0 - 4, x1 + 6, y1 + 4), fill=(0, 0, 0))
    d.text((10, 10), texto, font=f, fill=(255, 255, 255))


def timelapse(obra: str, filas: list[dict], girar: bool) -> str | None:
    try:
        import imageio.v2 as imageio
    except ImportError:
        return None
    destino = MEDIOS / f"{obra}_timelapse.mp4"
    destino.parent.mkdir(parents=True, exist_ok=True)
    escritor = imageio.get_writer(destino, fps=6, codec="libx264", quality=6, pixelformat="yuv420p",
                                  macro_block_size=16, ffmpeg_log_level="error")
    for f in filas:
        im = abrir(foto(f["id"], obra), girar).resize((640, 512))
        sello(im, f"{f['fecha']}  {f['hora']}")
        escritor.append_data(np.asarray(im))
    escritor.close()
    abrir(foto(filas[-1]["id"], obra), girar).resize((640, 512)).save(MEDIOS / f"{obra}_timelapse.jpg", quality=80)
    return f"medios/{destino.name}"


def nitidez_sr(casos: list[dict]) -> list[dict]:
    """Swin2SR x4 sobre recortes de 192x160 px: antes (ampliado simple) y despues."""
    import torch
    from transformers import AutoImageProcessor, Swin2SRForImageSuperResolution
    proc = AutoImageProcessor.from_pretrained(MODELO_SR)
    modelo = Swin2SRForImageSuperResolution.from_pretrained(MODELO_SR).eval()
    salida = []
    for c in casos:
        im = abrir(foto(c["id"], c["obra"]), c["girar"])
        x, y = c["recorte"]
        rec = im.crop((x, y, x + 192, y + 160))
        t0 = time.time()
        with torch.no_grad():
            out = modelo(**proc(rec, return_tensors="pt")).reconstruction[0]
        arr = out.clamp(0, 1).permute(1, 2, 0).numpy()
        despues = Image.fromarray(np.uint8(arr * 255)).crop((0, 0, 768, 640))  # el procesador puede rellenar bordes
        antes = rec.resize((768, 640), Image.BICUBIC)
        base = f"nitidez/{c['obra']}_{c['fecha']}_{c['hora'].replace(':', '')}"
        (MEDIOS / "nitidez").mkdir(parents=True, exist_ok=True)
        antes.save(MEDIOS / f"{base}_antes.jpg", quality=85)
        despues.save(MEDIOS / f"{base}_despues.jpg", quality=85)
        na, _ = nitidez_y_brillo(antes)
        nd, _ = nitidez_y_brillo(despues)
        salida.append({"obra": c["obra"], "fecha": c["fecha"], "hora": c["hora"], "que_muestra": c["que_muestra"],
                       "antes": f"medios/{base}_antes.jpg", "despues": f"medios/{base}_despues.jpg",
                       "nitidez_antes": round(na), "nitidez_despues": round(nd), "segundos": round(time.time() - t0, 1)})
        print(f"  Swin2SR {c['obra']} {c['fecha']} {c['hora']}: nitidez {na:.0f} -> {nd:.0f}")
    return salida


def analizar(obra: str, cfg: dict, vit: Vit) -> dict:
    filas = seleccionar(obra, cfg)
    print(f"  {obra}: {len(filas)} fotos elegidas (una por dia)")
    vec, parches = [], []
    for f in filas:
        ruta = foto(f["id"], obra)
        f["sha256"] = hashlib.sha256(ruta.read_bytes()).hexdigest()
        im = abrir(ruta, cfg["girar"])
        f["nitidez"], f["brillo"] = (round(v, 1) for v in nitidez_y_brillo(im))
        c, p = vit.vectores(im)
        vec.append(c)
        parches.append(p)
    v = np.stack(vec)
    # oscura (noche o lente tapado) y sobreexpuesta (foto blanca) no sirven para comparar
    for f in filas:
        f["calidad"] = "oscura" if f["brillo"] < 45 else "sobreexpuesta" if f["brillo"] > 230 else "ok"
    util = [k for k, f in enumerate(filas) if f["calidad"] == "ok"]
    umbral_borrosa = float(np.percentile([filas[k]["nitidez"] for k in util], 10))
    for k in util:
        if filas[k]["nitidez"] < umbral_borrosa:
            filas[k]["calidad"] = "borrosa"
    # encuadres: un salto grande respecto de los 5 dias previos indica que la camara se movio
    # solo se comparan fotos utiles; el cambio es contra la foto util anterior
    encuadre, encuadres = 0, [{"desde": filas[util[0]]["fecha"]}]
    for f in filas:
        f["cambio_dia_previo"] = None
        f["encuadre"] = None
    for j, k in enumerate(util):
        f = filas[k]
        if j > 0:
            f["cambio_dia_previo"] = round(float(1 - v[k] @ v[util[j - 1]]), 3)
        previos = v[util[max(0, j - 5):j]]
        if j >= 3 and float((previos @ v[k]).max()) < 0.55:
            encuadre += 1
            encuadres[-1]["hasta"] = filas[util[j - 1]]["fecha"]
            encuadres.append({"desde": f["fecha"]})
            f["nuevo_encuadre"] = True
        f["encuadre"] = encuadre
    encuadres[-1]["hasta"] = filas[util[-1]]["fecha"]
    # cambio acumulado dentro de cada encuadre, respecto de su primer dia
    for e_id in range(encuadre + 1):
        idx = [k for k, f in enumerate(filas) if f["encuadre"] == e_id]
        for k in idx:
            filas[k]["cambio_desde_inicio"] = round(float(1 - v[k] @ v[idx[0]]), 3)
    mapas = mapas_por_mes(obra, cfg, filas, lambda k: parches[k])
    video = timelapse(obra, [f for f in filas if f["calidad"] in ("ok", "borrosa")], cfg["girar"])
    return {"girada_180": cfg["girar"], "umbral_borrosa": round(umbral_borrosa, 1), "encuadres": encuadres,
            "mapas_cambio": mapas, "timelapse": video, "fotos": filas}


def mapas_por_mes(obra: str, cfg: dict, filas: list[dict], parches_de) -> list[dict]:
    """Mapa de cambio entre el primer y el ultimo dia util de cada mes, dentro de un mismo encuadre."""
    mapas = []
    for mes in sorted({f["fecha"][:7] for f in filas}):
        idx = [k for k, f in enumerate(filas) if f["fecha"][:7] == mes and f["calidad"] == "ok"]
        if len(idx) < 2 or filas[idx[0]]["encuadre"] != filas[idx[-1]]["encuadre"]:
            continue
        a, b = idx[0], idx[-1]
        ruta = MEDIOS / "cambio" / f"{obra}_{mes}.jpg"
        media = mapa_cambio(abrir(foto(filas[a]["id"], obra), cfg["girar"]), abrir(foto(filas[b]["id"], obra), cfg["girar"]),
                            parches_de(a), parches_de(b), ruta, f"{filas[a]['fecha']}  ->  {filas[b]['fecha']}")
        mapas.append({"mes": mes, "desde": filas[a]["fecha"], "hasta": filas[b]["fecha"], "cambio_medio": round(media, 3),
                      "imagen": f"medios/cambio/{ruta.name}"})
    return mapas


def miniaturas(resultado: dict) -> None:
    """Miniaturas locales (240 px) de cada foto elegida y de la tarde de la crecida.

    Las miniaturas de Google Drive (drive.google.com/thumbnail) se bloquean cuando
    se piden muchas seguidas, asi que la web usa estas copias pequenas.
    """
    for obra, cfg in CAMARAS.items():
        carpeta = MEDIOS / "mini" / obra
        carpeta.mkdir(parents=True, exist_ok=True)
        for f in resultado["obras"][obra]["fotos"]:
            for x in [f] + f.get("crecida", []):
                nombre = f"{f['fecha']}_{x['hora'].replace(':', '')}.jpg"
                destino = carpeta / nombre
                if not destino.exists():
                    im = abrir(foto(x["id"], obra), cfg["girar"])
                    im.thumbnail((240, 240))
                    im.save(destino, quality=70, optimize=True)
                x["mini"] = f"medios/mini/{obra}/{nombre}"


def rehacer_medios() -> None:
    """Regenera mapas de cambio y recortes de nitidez desde vision.json y la cache, sin volver a listar el Drive."""
    print("Paso 4 - Rehacer mapas de cambio y nitidez (sin volver a listar las carpetas)")
    vit = Vit()
    resultado = leer_json(PROCESADOS / "vision.json")
    for obra, cfg in CAMARAS.items():
        filas = resultado["obras"][obra]["fotos"]
        resultado["obras"][obra]["mapas_cambio"] = mapas_por_mes(
            obra, cfg, filas, lambda k: vit.vectores(abrir(foto(filas[k]["id"], obra), cfg["girar"]))[1])
    resultado["nitidez"] = nitidez_sr(elegir_casos_nitidez(resultado))
    miniaturas(resultado)
    escribir_json(PROCESADOS / "vision.json", resultado)
    print("Listo: datos/procesados/vision.json y web/medios/")


def main() -> None:
    if "--rehacer-medios" in sys.argv:
        return rehacer_medios()
    print("Paso 4 - Modelos de vision (DINOv2 y Swin2SR)")
    vit = Vit()
    resultado = {"generado": ahora_iso(),
                 "modelos": {"vit": MODELO_VIT, "super_resolucion": MODELO_SR},
                 "obras": {}}
    for obra, cfg in CAMARAS.items():
        resultado["obras"][obra] = analizar(obra, cfg, vit)
    casos = elegir_casos_nitidez(resultado)
    resultado["nitidez"] = nitidez_sr(casos)
    miniaturas(resultado)
    escribir_json(PROCESADOS / "vision.json", resultado)
    print("Listo: datos/procesados/vision.json y web/medios/")


def elegir_casos_nitidez(res: dict) -> list[dict]:
    """Recortes fijos (elegidos mirando las fotos) donde hay algo que se quiere ver mejor."""
    casos = []
    p = res["obras"]["puente-circunvalacion"]
    crecida = next((f for f in p["fotos"] if f.get("crecida")), None)
    if crecida:
        # la foto mas cercana a las 14:47, hora del pico de crecida segun el registro en blockchain
        pico = min(crecida["crecida"], key=lambda f: abs(int(f["hora"][:2]) * 60 + int(f["hora"][3:]) - (14 * 60 + 47)))
        casos.append({"obra": "puente-circunvalacion", "id": pico["id"], "fecha": crecida["fecha"], "hora": pico["hora"],
                      "girar": True, "recorte": (640, 440), "que_muestra": "Cuadrilla sobre la losa del puente, tarde de la crecida"})
    # Limoncito no tiene caso: sus fotos menos nitidas son de niebla o lente empanado,
    # y un recorte gris no tiene detalle que recuperar (se probo y quedo igual).
    return casos


if __name__ == "__main__":
    sys.exit(main())
