"""Paso 1 - Extraccion.

Descarga, sin modificar, los datos publicos que usa ObraClara y deja un
registro de procedencia por archivo (URL, fecha y hora, estado HTTP, tamano y
huella SHA-256). Los archivos crudos nunca se editan a mano: toda correccion
ocurre en el paso 2 y queda en la bitacora.

Fuentes:
  A. obrapublica.info (CGR, proyecto dIAra)
     - Portal de la Escuela/Colegio de Limoncito: manifiesto, analisis por
       imagen (JSON por dia) y resumen diario generado por IA (TXT por dia).
     - Mapa de Cartago y de San Jose: metadatos de las obras (nombre,
       coordenadas, enlaces).
     - Tablero Taras-La Lima: serie diaria incrustada en el HTML.
  B. MapaInversiones (MIDEPLAN)
     - Ficha del proyecto 18394 (intercambios La Lima y Taras): costo,
       fases con fechas, avance fisico y financiero.
     - Listados por canton (Limon 701, Cartago 301, San Jose 101) para buscar
       la correspondencia entre obras.
     - Listado nacional completo (todas las paginas), para confirmar que una
       obra no esta en el banco de proyectos.
  C. Archivo de camaras de dIAra en Google Drive (carpetas publicas de la
     cuenta diara@cgr.go.cr): listado de dias con fotos y control.csv.
  D. Registro en blockchain de obrapublica.info (API publica): evaluacion de
     riesgo por IA del Puente Circunvalacion.
  E. Prensa (fuente secundaria): notas con el plan del puente sobre el rio
     Maria Aguilar, que no tiene ficha en MapaInversiones. Se descargan una
     sola vez porque no cambian.
"""
from __future__ import annotations

import json
import sys
import threading
import urllib.parse
from concurrent.futures import ThreadPoolExecutor

from comun import CRUDOS, REGISTRO_DESCARGAS, ahora_iso, descargar, escribir_json, sha256

OP = "https://www.obrapublica.info"
MI = "https://rendircuentas.mideplan.go.cr"

registro: list[dict] = []


# Si una fuente no responde (p. ej. MapaInversiones caido el 10 dic 2026), se
# conserva la copia de la corrida anterior con su registro original, para que
# una sola fuente caida no detenga el pipeline ni el aviso. Despues del primer
# fallo de un servidor, el resto de sus archivos usa la copia sin reintentar.
_previo: dict[str, dict] | None = None
_caidos: set[str] = set()
_reutilizados: list[str] = []
_cerrojo = threading.Lock()


def _registro_previo() -> dict[str, dict]:
    global _previo
    with _cerrojo:
        if _previo is None:
            _previo = {}
            if REGISTRO_DESCARGAS.exists():
                _previo = {a["archivo"]: a for a in json.loads(REGISTRO_DESCARGAS.read_text(encoding="utf-8"))["archivos"]}
        return _previo


def _copia_anterior(destino: str, motivo: str) -> bytes | None:
    ruta = CRUDOS / destino
    anterior = _registro_previo().get(destino)
    if not ruta.exists() or anterior is None:
        return None
    registro.append({**anterior, "reutilizado": ahora_iso(), "motivo": motivo[:200]})
    with _cerrojo:
        _reutilizados.append(destino)
    return ruta.read_bytes()


def guardar(url: str, destino: str, fuente: str, descripcion: str) -> bytes:
    servidor = urllib.parse.urlsplit(url).netloc
    if servidor in _caidos:
        copia = _copia_anterior(destino, f"{servidor} no respondio en esta corrida")
        if copia is not None:
            return copia
    try:
        contenido, estado, tipo = descargar(url)
    except RuntimeError as e:
        with _cerrojo:
            _caidos.add(servidor)
        copia = _copia_anterior(destino, str(e))
        if copia is None:
            raise
        print(f"  aviso: {servidor} no respondio; se usa la copia anterior de {destino}")
        return copia
    ruta = CRUDOS / destino
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_bytes(contenido)
    registro.append({
        "archivo": destino,
        "fuente": fuente,
        "descripcion": descripcion,
        "url": url,
        "descargado": ahora_iso(),
        "estado_http": estado,
        "tipo_contenido": tipo,
        "bytes": len(contenido),
        "sha256": sha256(contenido),
    })
    return contenido


def descargar_limoncito() -> None:
    base = f"{OP}/static/limoncito/data"
    man = json.loads(guardar(f"{base}/json/manifest.json", "obrapublica/limoncito/manifest.json",
                             "obrapublica.info (CGR - dIAra)", "Manifiesto de fechas y estadisticas del portal Limoncito"))
    fechas = man.get("dates", [])
    print(f"Limoncito: {len(fechas)} fechas en el manifiesto")
    for i, f in enumerate(fechas, 1):
        guardar(f"{base}/json/{f}/index.json", f"obrapublica/limoncito/dias/{f}.json",
                "obrapublica.info (CGR - dIAra)", f"Analisis por imagen del {f}")
        try:
            guardar(f"{base}/resumenes/{f}.txt", f"obrapublica/limoncito/resumenes/{f}.txt",
                    "obrapublica.info (CGR - dIAra)", f"Resumen diario generado por IA del {f}")
        except RuntimeError as e:
            print(f"  aviso: sin resumen para {f}: {e}")
        if i % 10 == 0:
            print(f"  {i}/{len(fechas)} dias")


def descargar_obrapublica_mapas() -> None:
    for ciudad, archivo in [("Cartago, Costa Rica", "mapa_cartago.html"), ("San José, Costa Rica", "mapa_san_jose.html")]:
        url = f"{OP}/map?city={urllib.parse.quote(ciudad)}"
        guardar(url, f"obrapublica/{archivo}", "obrapublica.info (CGR - dIAra)", f"Mapa de obras: {ciudad}")
    guardar(f"{OP}/taras-lima", "obrapublica/tablero_taras_lima.html", "obrapublica.info (CGR - dIAra)",
            "Tablero de la obra Taras-La Lima (serie diaria incrustada)")
    guardar(f"{OP}/list-csv", "obrapublica/list_csv.json", "obrapublica.info (CGR - dIAra)",
            "Lista de archivos que usa el chatbot (el CSV no es descargable)")


def descargar_mideplan() -> None:
    guardar(f"{MI}/proyecto/perfilproyecto/18394", "mapainversiones/perfil_18394.html",
            "MapaInversiones (MIDEPLAN)", "Ficha: intercambios viales La Lima y Taras, RN 2, Cartago")
    for canton, nombre in [("701", "limon"), ("301", "cartago"), ("101", "san_jose")]:
        pagina, total = 1, 1
        while pagina <= total:
            url = f"{MI}/api/serviciosproyectos/listado?page={pagina}&departamento={canton}"
            datos = json.loads(guardar(url, f"mapainversiones/listado_{nombre}_p{pagina:02d}.json",
                                       "MapaInversiones (MIDEPLAN)", f"Listado de proyectos del canton {canton}, pagina {pagina}"))
            total = datos.get("totalPages", 1)
            pagina += 1
        print(f"MapaInversiones canton {canton}: {total} paginas")


def descargar_mideplan_nacional() -> None:
    """Todas las paginas del banco de proyectos (unas 170): sirve para afirmar
    con evidencia que una obra no tiene ficha, no solo que no esta en un canton."""
    def pagina(n: int) -> bytes:
        return guardar(f"{MI}/api/serviciosproyectos/listado?page={n}", f"mapainversiones/nacional/p{n:03d}.json",
                       "MapaInversiones (MIDEPLAN)", f"Listado nacional de proyectos, pagina {n}")

    inicio = len(registro)
    total = json.loads(pagina(1)).get("totalPages", 1)
    with ThreadPoolExecutor(max_workers=6) as ex:  # el servidor responde lento: unas pocas consultas a la vez
        list(ex.map(pagina, range(2, total + 1)))
    registro[inicio:] = sorted(registro[inicio:], key=lambda a: a["archivo"])  # orden estable para el historial
    print(f"MapaInversiones nacional: {total} paginas")


def drive_carpeta(id_carpeta: str) -> str:
    """Vista publica de una carpeta de Drive (no requiere credenciales)."""
    return f"https://drive.google.com/embeddedfolderview?id={id_carpeta}"


# Carpetas compartidas por la CGR (cuenta diara@cgr.go.cr), con acceso por enlace.
DRIVE_PUENTE = "1exZiyEb-kjdiXqWap2Cnwkv1h2Y09vlY"          # "proeri_proyecto1": camara del puente Maria Aguilar
DRIVE_PUENTE_CONTROL = "18VONJdYXWYXbBrtPJpoREr8p_V0M5xcc"  # control.csv: bitacora de fotos procesadas
DRIVE_LIMONCITO = "1IDkR3ZYVwlbXj4WPV1xvpy7oibhOIU_n"       # "diara_limoncito/imagenes_tratadas"


def descargar_drive_y_blockchain() -> None:
    guardar(drive_carpeta(DRIVE_PUENTE), "drive/puente_carpetas.html", "Google Drive de dIAra (CGR)",
            "Carpeta proeri_proyecto1: una subcarpeta por dia con fotos de la camara del puente")
    guardar(f"https://drive.google.com/uc?export=download&id={DRIVE_PUENTE_CONTROL}", "drive/puente_control.csv",
            "Google Drive de dIAra (CGR)", "control.csv: cada foto del puente procesada por dIAra, con fecha de proceso")
    guardar(drive_carpeta(DRIVE_LIMONCITO), "drive/limoncito_carpetas.html", "Google Drive de dIAra (CGR)",
            "Carpeta diara_limoncito/imagenes_tratadas: una subcarpeta por dia con fotos de Limoncito")
    guardar(f"{OP}/api/blockchain/obras", "obrapublica/blockchain_obras.json", "obrapublica.info (CGR - dIAra)",
            "Registro en blockchain (Sepolia): evaluacion de riesgo por IA del Puente Circunvalacion")
    guardar(f"{OP}/api/blockchain/stats", "obrapublica/blockchain_stats.json", "obrapublica.info (CGR - dIAra)",
            "Contrato y ultimo bloque del registro en blockchain")


# Notas de prensa con el plan del puente sobre el rio Maria Aguilar (RN 39).
PRENSA = {
    "elmundo_2025-07-03": "https://elmundo.cr/costa-rica/inician-obras-de-reconstruccion-del-puente-sobre-el-rio-maria-aguilar-en-circunvalacion/",
    "observador_2025-07-03": "https://observador.cr/circunvalacion-tendra-paso-regulado-hasta-octubre-cerca-de-la-y-griega-por-nuevo-puente-sobre-rio-maria-aguilar/",
    "observador_2025-11-16": "https://observador.cr/mopt-aplicara-cambios-viales-desde-este-lunes-entre-zapote-y-la-rotonda-de-la-y-griega-sobre-circunvalacion/",
    "observador_2026-03-05": "https://observador.cr/construccion-de-puente-sobre-rio-maria-aguilar-obliga-a-cambios-viales-en-circunvalacion/",
    "observador_2026-08-12": "https://observador.cr/entra-en-operacion-puente-de-ocho-carriles-sobre-el-rio-maria-aguilar-en-circunvalacion/",
    "crhoy_2026-08-12": "https://crhoy.com/abren-paso-a-8-carriles-por-puente-sobre-rio-maria-aguilar-en-circunvalacion/",
}


def descargar_prensa() -> None:
    """Las notas no cambian: se descargan una vez y luego se conserva la copia
    (y su registro original), para que el historial no se llene de ruido."""
    previo = {}
    if REGISTRO_DESCARGAS.exists():
        previo = {a["archivo"]: a for a in json.loads(REGISTRO_DESCARGAS.read_text(encoding="utf-8"))["archivos"]}
    for clave, url in PRENSA.items():
        destino = f"prensa/{clave}.html"
        if (CRUDOS / destino).exists() and destino in previo:
            registro.append(previo[destino])
            continue
        try:
            guardar(url, destino, "Prensa (fuente secundaria)", f"Nota de prensa {clave.replace('_', ' del ')}")
        except RuntimeError as e:
            print(f"  aviso: no se pudo descargar {url}: {e}")


def main() -> None:
    print("Paso 1 - Descarga de fuentes publicas")
    descargar_limoncito()
    descargar_obrapublica_mapas()
    descargar_mideplan()
    descargar_mideplan_nacional()
    descargar_drive_y_blockchain()
    descargar_prensa()
    escribir_json(REGISTRO_DESCARGAS, {"generado": ahora_iso(), "archivos": registro})
    print(f"Listo: {len(registro)} archivos descargados. Registro en {REGISTRO_DESCARGAS.name}")
    if _reutilizados:
        print(f"Atencion: {len(_reutilizados)} archivos no se pudieron descargar y se usa la copia anterior "
              f"(servidores sin respuesta: {', '.join(sorted(_caidos))})")


if __name__ == "__main__":
    sys.exit(main())
