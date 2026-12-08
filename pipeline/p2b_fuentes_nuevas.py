"""Paso 2b - Limpieza de las fuentes agregadas en la Fase III (segunda vuelta).

1. Archivo de camaras de dIAra en Google Drive: dias con fotos del puente
   sobre el rio Maria Aguilar (carpeta "proeri_proyecto1") y de Limoncito, y
   control.csv con cada foto del puente que dIAra proceso.
2. Registro en blockchain de obrapublica.info: la evaluacion de riesgo por IA
   de la crecida del 23 de octubre de 2025 en el puente.
3. Listado nacional de MapaInversiones: tabla de los ~850 proyectos.
4. Plan del puente tomado de la prensa (datos/manual/puente_plan_prensa.json):
   se comprueba que cada frase citada aparezca en la copia descargada de la
   nota. Lo que no se pueda comprobar queda marcado.

Agrega sus reglas a la misma bitacora del paso 2.
"""
from __future__ import annotations

import csv
import html
import io
import json
import re
import sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone

from comun import CRUDOS, PROCESADOS, RAIZ, ahora_iso, escribir_json, leer_json

pasos: list[dict] = []


def anotar(etapa: str, regla: str, afectados: int | None = None, detalle: str = "") -> None:
    p = {"etapa": etapa, "regla": regla}
    if afectados is not None:
        p["registros_afectados"] = afectados
    if detalle:
        p["detalle"] = detalle
    pasos.append(p)
    print(f"  [{etapa}] {regla}" + (f" ({afectados})" if afectados is not None else ""))


def entradas_drive(ruta) -> list[tuple[str, str]]:
    """(id, nombre) de cada elemento de una vista publica de carpeta de Drive."""
    h = ruta.read_text(encoding="utf-8")
    return [(i, html.unescape(t).strip()) for i, t in re.findall(r'id="entry-([A-Za-z0-9_-]+)".*?flip-entry-title">([^<]+)', h, re.S)]


def a_iso(nombre: str) -> str | None:
    """'20251023' o '2025-10-23' -> '2025-10-23'; cualquier otra cosa -> None."""
    m = re.fullmatch(r"(\d{4})-?(\d{2})-?(\d{2})", nombre)
    if not m:
        return None
    try:
        return date(int(m[1]), int(m[2]), int(m[3])).isoformat()
    except ValueError:
        return None


def transformar_drive() -> None:
    # --- Puente: carpetas por dia + control.csv
    ent = entradas_drive(CRUDOS / "drive" / "puente_carpetas.html")
    dias = {a_iso(n): i for i, n in ent if a_iso(n)}
    otras = [n for i, n in ent if not a_iso(n)]
    anotar("Drive dIAra", "Puente: subcarpetas con nombre AAAAMMDD convertidas a fecha ISO", len(dias),
           f"Se ignoran {len(otras)} elementos que no son días: {', '.join(otras)}")

    texto = (CRUDOS / "drive" / "puente_control.csv").read_text(encoding="utf-8")
    filas = list(csv.DictReader(io.StringIO(texto)))
    por_dia: Counter = Counter()
    por_hora: Counter = Counter()
    malas = 0
    for f in filas:
        m = re.fullmatch(r"(\d{8})-(\d{2})(\d{2})(\d{2})\.jpg", f["original_filename"].strip())
        if not m:
            malas += 1
            continue
        por_dia[a_iso(m[1])] += 1
        por_hora[int(m[2])] += 1
    anotar("Drive dIAra", "Puente: control.csv agregado a fotos por día y por hora (nombre AAAAMMDD-HHMMSS.jpg)", len(filas) - malas,
           f"{malas} filas con nombre de archivo no reconocible se descartan")
    dias_ord = sorted(dias)
    diurnas = sum(n for h, n in por_hora.items() if 6 <= h < 18)
    escribir_json(PROCESADOS / "puente_camara.json", {
        "carpeta": "https://drive.google.com/drive/folders/1exZiyEb-kjdiXqWap2Cnwkv1h2Y09vlY",
        "nombre_carpeta": "proeri_proyecto1",
        "primer_dia": dias_ord[0],
        "ultimo_dia": dias_ord[-1],
        "dias_con_carpeta": len(dias_ord),
        "fotos_en_control": len(filas) - malas,
        "control_hasta": max(por_dia),
        "fotos_diurnas": diurnas,
        "fotos_nocturnas": len(filas) - malas - diurnas,
        "fotos_por_hora": {str(h): por_hora[h] for h in range(24)},
        "dias": [{"fecha": d, "id_carpeta": dias[d], "fotos": por_dia.get(d)} for d in dias_ord],
    })

    # --- Limoncito: carpetas por dia
    ent = entradas_drive(CRUDOS / "drive" / "limoncito_carpetas.html")
    dl = sorted({a_iso(n): i for i, n in ent if a_iso(n)}.items())
    otras = [n for i, n in ent if not a_iso(n)]
    anotar("Drive dIAra", "Limoncito: subcarpetas con nombre AAAA-MM-DD convertidas a fecha ISO", len(dl),
           f"Se ignoran {len(otras)} elementos que no son días: {', '.join(otras)}")
    escribir_json(PROCESADOS / "limoncito_drive.json", {
        "carpeta": "https://drive.google.com/drive/folders/1IDkR3ZYVwlbXj4WPV1xvpy7oibhOIU_n",
        "primer_dia": dl[0][0], "ultimo_dia": dl[-1][0], "dias_con_carpeta": len(dl),
        "dias": [{"fecha": d, "id_carpeta": i} for d, i in dl],
    })


def transformar_blockchain() -> None:
    obras = leer_json(CRUDOS / "obrapublica" / "blockchain_obras.json")["obras"]
    stats = leer_json(CRUDOS / "obrapublica" / "blockchain_stats.json")
    salida = []
    for o in obras:
        d = o.get("datos") or json.loads(o.get("datosJSON") or "{}")
        ig = d.get("informacionGeneral", {})
        salida.append({
            "id": o["id"],
            "activo": o["activo"],
            "fecha_analisis": ig.get("fechaAnalisis"),
            "registrado": datetime.fromtimestamp(o["timestamp"], timezone.utc).isoformat(timespec="seconds"),
            "registrado_por": o["reportadoPor"],
            "red": d.get("metadata", {}).get("network"),
            "lat": ig.get("coordenadas", {}).get("latitud"),
            "lon": ig.get("coordenadas", {}).get("longitud"),
            "tipo_obra": ig.get("tipoObra"),
            "fase_observada": ig.get("faseConstructiva"),
            "riesgos": [{"categoria": r["categoria"], "severidad": r["severidad"], "descripcion": r["descripcion"]}
                        for r in d.get("evaluacionRiesgos", [])],
            "medicion_agua": next((m for m in d.get("analisisDimensionalReferenciado", []) if "agua" in m["elementoMedido"].lower()), None),
            "acciones_inmediatas": d.get("planAccionPriorizado", {}).get("accionesInmediatas", []),
            "acciones_preventivas": d.get("planAccionPriorizado", {}).get("accionesPreventivas", []),
            "video": d.get("multimedia", {}).get("videoYoutube"),
        })
    anotar("Blockchain obrapublica.info", "Registros decodificados (campo datosJSON) y reducidos a fecha, riesgos, medición del agua y acciones",
           len(salida), f"Red {stats.get('network')}, contrato {stats.get('contractAddress')}")
    escribir_json(PROCESADOS / "blockchain_registros.json", {
        "contrato": stats.get("contractAddress"), "red": stats.get("network"),
        "ultimo_bloque": stats.get("blockNumber"), "registros": salida,
        "explorador": f"https://sepolia.etherscan.io/address/{stats.get('contractAddress')}",
    })


def transformar_mideplan_nacional() -> None:
    proyectos = {}
    paginas = sorted((CRUDOS / "mapainversiones" / "nacional").glob("p*.json"))
    for ruta in paginas:
        for o in leer_json(ruta)["objects"]:
            pid = int(o["url"].rsplit("/", 1)[-1])
            proyectos[pid] = {"id": pid, "nombre": " ".join(o["name"].split()), "etapa": o["state"],
                              "ejecutor": (o.get("Ejecutor") or "").strip()}
    anotar("MapaInversiones", "Listado nacional: páginas unidas y proyectos repetidos entre páginas eliminados", len(proyectos),
           f"{len(paginas)} páginas")
    escribir_json(PROCESADOS / "mideplan_nacional.json", sorted(proyectos.values(), key=lambda p: p["id"]))


def texto_plano(ruta) -> str:
    t = re.sub(r"<script.*?</script>|<style.*?</style>", " ", ruta.read_text(encoding="utf-8", errors="replace"), flags=re.S)
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", t)).split())


def transformar_prensa() -> None:
    plan = leer_json(RAIZ / "datos" / "manual" / "puente_plan_prensa.json")
    registro = {a["archivo"]: a for a in leer_json(CRUDOS / "_registro_descargas.json")["archivos"]}
    textos = {}
    for ruta in (CRUDOS / "prensa").glob("*.html"):
        textos[ruta.stem] = texto_plano(ruta).lower()
    verificados = 0
    datos = {}
    for d in plan["datos"]:
        ok = d["frase"].lower() in textos.get(d["nota"], "")
        verificados += ok
        reg = registro.get(f"prensa/{d['nota']}.html", {})
        datos[d["clave"]] = d | {"verificado": ok, "url": reg.get("url"), "sha256": reg.get("sha256")}
    anotar("Prensa", "Plan del puente: cada dato comprobado contra la copia descargada de la nota (frase textual)",
           verificados, f"{len(plan['datos']) - verificados} datos no se pudieron comprobar y se marcan como no verificados")

    inicio = date.fromisoformat(datos["inicio"]["valor"])
    fin = inicio + timedelta(days=datos["plazo_dias"]["valor"])
    apertura = date.fromisoformat(datos["apertura"]["valor"])
    av = datos["avance_reportado"]
    f_av = date.fromisoformat(av["fecha"])
    plazo_al_reporte = round(100 * (f_av - inicio).days / datos["plazo_dias"]["valor"], 1)
    anotar("Prensa", "Fin previsto calculado: inicio + plazo en días", 1, f"{inicio} + {datos['plazo_dias']['valor']} días = {fin}")
    escribir_json(PROCESADOS / "puente_plan.json", {
        "obra": plan["obra"], "ejecutor": plan["ejecutor"], "financiamiento": plan["financiamiento"],
        "inicio": inicio.isoformat(), "plazo_dias": datos["plazo_dias"]["valor"], "fin_previsto": fin.isoformat(),
        "apertura": apertura.isoformat(), "dias_despues_del_plazo": (apertura - fin).days,
        "avance_reportado": av["valor"], "fecha_avance": av["fecha"], "plazo_transcurrido_al_reporte": plazo_al_reporte,
        "monto_inicial_usd": datos["monto_contrato_usd"]["valor"], "monto_final_usd": datos["monto_final_usd"]["valor"],
        "datos": list(datos.values()),
    })


def main() -> None:
    print("Paso 2b - Fuentes nuevas (Drive, blockchain, listado nacional, prensa)")
    transformar_drive()
    transformar_blockchain()
    transformar_mideplan_nacional()
    transformar_prensa()
    ruta = PROCESADOS / "bitacora_limpieza.json"
    bit = leer_json(ruta)
    bit["pasos"] = [p for p in bit["pasos"] if p["etapa"] not in {"Drive dIAra", "Blockchain obrapublica.info", "Prensa"}
                    and not p["regla"].startswith("Listado nacional")] + pasos
    bit["generado"] = ahora_iso()
    escribir_json(ruta, bit)
    print(f"Listo: {len(pasos)} reglas agregadas a la bitacora")


if __name__ == "__main__":
    sys.exit(main())
