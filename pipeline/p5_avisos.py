"""Paso 5 - Aviso para el canal comunitario (WhatsApp y Telegram).

Cada vez que corre el pipeline (por GitHub Actions: a diario durante la
demostracion, semanal en uso real; ver .github/workflows/actualizar-datos.yml):
1. Arma un mensaje corto por obra a partir de web/datos/obras.json.
2. Lo compara con el ultimo aviso: si una fuente cambio algo (nuevas fotos,
   nuevo avance, nueva fase), lo dice primero, en "Novedades".
3. Lo guarda en web/datos/avisos.json (historial) y en web/avisos.xml (RSS),
   para que cualquiera pueda seguirlo sin WhatsApp.
4. Si hay credenciales en variables de entorno, lo publica:
   - Canal de WhatsApp, con la API de Whapi.Cloud (los canales de WhatsApp no
     tienen API oficial para publicar):  WHAPI_TOKEN y WHATSAPP_CANAL
     (identificador del canal, termina en @newsletter).
   - Canal de Telegram, con la API oficial de bots:  TELEGRAM_BOT_TOKEN y
     TELEGRAM_CANAL (por ejemplo @obraclara).
   Sin credenciales funciona en modo simulacion: genera todo, no envia nada.
   No repite el mismo aviso el mismo dia (compara una huella del contenido).

Solo usa la biblioteca estandar.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import date
from email.utils import format_datetime
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from comun import RAIZ, WEB_DATOS, ahora_iso, escribir_json, leer_json

URL_WEB = os.environ.get("OBRACLARA_URL", "https://sklinderton.github.io/obra-clara/")
MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
EMOJI = {"puente-circunvalacion": "🌉", "taras-la-lima": "🛣️", "limoncito": "🏫"}


def f_larga(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{d.day} {MESES[d.month - 1]} {d.year}"


def hace(dias: int) -> str:
    if dias < 60:
        return f"{dias} días"
    meses = round(dias / 30.44)
    return f"{meses} meses" if meses < 24 else f"{dias / 365.25:.1f} años".replace(".", ",")


def estado(o: dict) -> dict:
    """Lo que se compara de un aviso al siguiente para detectar novedades."""
    p = o.get("plan_oficial") or {}
    return {"evidencia_hasta": o.get("evidencia_hasta"), "imagenes": o.get("imagenes"),
            "avance_fisico": p.get("avance_fisico"), "avance_financiero": p.get("avance_financiero"),
            "fase": p.get("fase_actual"), "fin_previsto": p.get("ejecucion_fin_previsto")}


NOMBRES = {"evidencia_hasta": "última foto", "imagenes": "fotos publicadas", "avance_fisico": "avance físico (%)",
           "avance_financiero": "avance financiero (%)", "fase": "fase", "fin_previsto": "fin previsto"}


def lineas_obra(o: dict, hoy: date) -> list[str]:
    out = [f"{EMOJI.get(o['id'], '🏗️')} *{o['nombre']}*"]
    p, pp = o.get("plan_oficial"), o.get("plan_prensa")
    if p:
        if hoy.isoformat() > p["ejecucion_fin_previsto"] and p["avance_fisico"] < 100:
            atraso = (hoy - date.fromisoformat(p["ejecucion_fin_previsto"])).days
            out.append(f"🔴 Fuera de plazo: debía terminar el {f_larga(p['ejecucion_fin_previsto'])} (hace {hace(atraso)}).")
        out.append(f"• Avance físico reportado: {p['avance_fisico']:.0f} % · dinero gastado: {p['avance_financiero']:.0f} %".replace(".", ","))
    elif pp:
        tarde = pp["dias_despues_del_plazo"]
        cuando = f"{tarde} días después del plazo inicial" if tarde > 0 else "dentro del plazo inicial"
        out.append(f"✅ Abrió a ocho carriles el {f_larga(pp['apertura'])}, {cuando} ({pp['plazo_dias']} días).")
        sube = 100 * (pp["monto_final_usd"] / pp["monto_inicial_usd"] - 1)
        out.append(f"• Costo: de US$ {pp['monto_inicial_usd'] / 1e6:.2f} millones anunciados a más de US$ "
                   f"{pp['monto_final_usd'] / 1e6:.1f} millones (+{sube:.0f} %). Fuente: prensa.".replace(".", ",", 2))
    else:
        out.append("• Sin plazo ni monto oficial publicado: no se puede saber si va atrasada.")
    if o.get("evidencia_hasta"):
        dias = (hoy - date.fromisoformat(o["evidencia_hasta"])).days
        icono = "⏱️" if dias > 30 else "📷"
        out.append(f"{icono} Fotos de la cámara de dIAra: la última es del {f_larga(o['evidencia_hasta'])} (hace {hace(dias)}).")
    return out


def construir(obras: list[dict], previo: dict | None, hoy: date) -> tuple[str, list[str], dict]:
    snap = {o["id"]: estado(o) for o in obras}
    novedades = []
    if previo:
        for o in obras:
            antes = previo.get("estado", {}).get(o["id"], {})
            for k, v in snap[o["id"]].items():
                if antes and antes.get(k) != v and v is not None:
                    novedades.append(f"• {o['nombre']}: {NOMBRES[k]} pasó de {antes.get(k) or 'sin dato'} a {v}.")
    texto = [f"🏗️ *ObraClara · Resumen* ({f_larga(hoy.isoformat())})", ""]
    texto += ["🔔 *Novedades en las fuentes*", *novedades, ""] if novedades else \
             ["Sin novedades: ninguna fuente pública cambió desde el último aviso.", ""]
    for o in sorted(obras, key=lambda o: o["id"] != "puente-circunvalacion"):
        texto += lineas_obra(o, hoy) + [""]
    texto += ["Más personas o máquinas no significa más avance. Cada dato dice de cuándo es y de dónde viene:",
              URL_WEB]
    return "\n".join(texto), novedades, snap


def huella(texto: str) -> str:
    """Huella sin la primera linea (la fecha), para no reenviar el mismo contenido."""
    return hashlib.sha256("\n".join(texto.splitlines()[1:]).encode()).hexdigest()[:16]


def post_json(url: str, datos: dict, cabeceras: dict) -> tuple[int, str]:
    req = urllib.request.Request(url, data=json.dumps(datos).encode(), method="POST",
                                 # Whapi está detrás de Cloudflare, que rechaza el agente por defecto
                                 # de Python ("Python-urllib") con 403 / error 1010.
                                 headers={"Content-Type": "application/json",
                                          "User-Agent": "ObraClara/1.0 (+https://sklinderton.github.io/obra-clara/)",
                                          **cabeceras})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode()[:300]
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:300]
    except Exception as e:  # noqa: BLE001
        return 0, str(e)[:300]


def enviar(texto: str) -> dict:
    resultado = {}
    token, canal = os.environ.get("WHAPI_TOKEN"), os.environ.get("WHATSAPP_CANAL")
    if token and canal:
        cod, resp = post_json("https://gate.whapi.cloud/messages/text", {"to": canal, "body": texto},
                              {"Authorization": f"Bearer {token}"})
        resultado["whatsapp"] = {"estado_http": cod, "ok": 200 <= cod < 300, "respuesta": resp if cod >= 300 else ""}
    else:
        resultado["whatsapp"] = {"ok": False, "simulacion": True}
    token, canal = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CANAL")
    if token and canal:
        cod, resp = post_json(f"https://api.telegram.org/bot{token}/sendMessage",
                              {"chat_id": canal, "text": texto.replace("*", ""), "disable_web_page_preview": False}, {})
        resultado["telegram"] = {"estado_http": cod, "ok": 200 <= cod < 300, "respuesta": resp if cod >= 300 else ""}
    else:
        resultado["telegram"] = {"ok": False, "simulacion": True}
    return resultado


def rss(avisos: list[dict]) -> str:
    items = "".join(
        f"<item><title>Resumen {escape(a['fecha'])}</title><link>{escape(URL_WEB)}</link>"
        f"<guid isPermaLink=\"false\">obraclara-{escape(a['huella'])}-{escape(a['fecha'])}</guid>"
        f"<pubDate>{format_datetime(datetime.fromisoformat(a['generado']).astimezone(timezone.utc))}</pubDate>"
        f"<description>{escape(a['texto'].replace('*', ''))}</description></item>" for a in reversed(avisos[-20:]))
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>ObraClara · Avisos</title>'
            f"<link>{escape(URL_WEB)}</link><description>Resumen de obras públicas con datos abiertos</description>"
            f"<language>es-cr</language>{items}</channel></rss>\n")


def main() -> None:
    print("Paso 5 - Aviso para el canal")
    obras = leer_json(WEB_DATOS / "obras.json")["obras"]
    ruta = WEB_DATOS / "avisos.json"
    hist = leer_json(ruta) if ruta.exists() else {"avisos": []}
    previo = hist["avisos"][-1] if hist["avisos"] else None
    hoy = date.today()
    hay_credenciales = any(os.environ.get(v) for v in ("WHAPI_TOKEN", "TELEGRAM_BOT_TOKEN"))
    if (previo and previo["fecha"] == hoy.isoformat() and hay_credenciales
            and not any(r.get("ok") for r in previo.get("envio", {}).values())):
        # El aviso de hoy solo se simuló (no había credenciales): se reemplaza y se envía de verdad.
        hist["avisos"].pop()
        previo = hist["avisos"][-1] if hist["avisos"] else None
    texto, novedades, snap = construir(obras, previo, hoy)
    h = huella(texto)
    if previo and previo["huella"] == h and previo["fecha"] == hoy.isoformat():
        print("  El aviso de hoy ya se generó con el mismo contenido: no se repite.")
        return
    envio = enviar(texto)
    hist["avisos"].append({"fecha": hoy.isoformat(), "generado": ahora_iso(), "huella": h, "texto": texto,
                           "novedades": len(novedades), "envio": envio, "estado": snap})
    hist["avisos"] = hist["avisos"][-52:]  # un año de historial
    escribir_json(ruta, hist)
    (RAIZ / "web" / "avisos.xml").write_text(rss(hist["avisos"]), encoding="utf-8")
    for canal, r in envio.items():
        print(f"  {canal}: " + ("simulación (sin credenciales)" if r.get("simulacion") else f"HTTP {r.get('estado_http')}"))
    print(f"  {len(novedades)} novedades · aviso guardado en web/datos/avisos.json y web/avisos.xml")


if __name__ == "__main__":
    sys.exit(main())
