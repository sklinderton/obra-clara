# ObraClara · ¿Cómo va la obra?

Prototipo funcional de la **Fase III** del Proyecto Integrador de Visualización de Datos (Universidad Lead, 2026).
Equipo: Jason Barrantes, Deykel Bernard y Nicole Camacho.

ObraClara toma la evidencia de campo que publica la Contraloría (proyecto dIAra, en obrapublica.info) y la
cruza con el plan oficial que publica MIDEPLAN (MapaInversiones), para que una persona sin formación técnica
pueda responder desde el celular tres preguntas: **qué se construye y dónde**, **si va según lo planeado** y
**qué tan confiables son los datos**. Regla de diseño: *ningún dato se muestra sin decir de cuándo es, de dónde
viene y qué significa*.

## Estructura

```
obra-clara/
├── pipeline/                 # Preparación de datos (Python 3.10+, solo biblioteca estándar)
│   ├── p1_descargar.py       # 1. Extracción: descarga cruda + registro de procedencia (URL, hora, SHA-256)
│   ├── p2_transformar.py     # 2. Limpieza y transformación por fuente + bitácora de reglas
│   ├── p2b_fuentes_nuevas.py # 2b. Drive de dIAra, blockchain, listado nacional y prensa (puente)
│   ├── p3_integrar.py        # 3. Cruce entre fuentes, indicadores y datos para la web
│   ├── p4_vision.py          # 4. (opcional) DINOv2 + Swin2SR + FFmpeg sobre las fotos del Drive
│   ├── p5_avisos.py          # 5. Resumen diario: canal de WhatsApp/Telegram + RSS
│   ├── satelite_sentinel2.py # Extra: recortes Sentinel-2 de Taras–La Lima
│   ├── requisitos-vision.txt # Dependencias solo para el paso 4
│   └── ejecutar.py           # Corre los pasos en orden
├── datos/
│   ├── crudos/               # Archivos tal como se descargaron (no se editan)
│   │   └── _registro_descargas.json
│   └── procesados/           # Tablas limpias (CSV/JSON), bitácora y cruce de fuentes
├── web/                      # Sitio estático (HTML + CSS + JS sin dependencias)
│   ├── index.html, estilos.css, graficos.js, app.js
│   ├── avisos.xml            # RSS de los avisos (generado)
│   ├── medios/               # Timelapses, mapas de cambio, comparaciones de nitidez e imágenes satelitales
│   └── datos/                # JSON generados por el pipeline (+ canal.json, enlaces del canal)
├── PROCEDENCIA.md            # Registro legible de fuentes, limpieza y cruces (generado)
└── .github/workflows/actualizar-datos.yml   # Actualización automática diaria
```

## Cómo reproducirlo

```bash
python pipeline/ejecutar.py                 # descarga todo y regenera (unos 2 minutos)
python pipeline/ejecutar.py --sin-descarga  # solo reprocesa los datos crudos guardados
pip install -r pipeline/requisitos-vision.txt
python pipeline/ejecutar.py --sin-descarga --vision   # agrega el paso 4 (descarga ~400 fotos, 20-40 min en CPU)
python pipeline/p4_vision.py --rehacer-medios        # rehace mapas, nitidez y miniaturas sin volver a listar el Drive
python -m http.server 8765 --directory web  # abrir http://localhost:8765
```

La web necesita servirse por HTTP (no abre con doble clic porque carga los JSON con `fetch`). Para publicarla,
basta con GitHub Pages apuntando a la carpeta `web/`.

## Fuentes

| Fuente | Qué aporta | Acceso |
|---|---|---|
| obrapublica.info – portal Limoncito (CGR, dIAra) | 385 imágenes analizadas por IA (77 días hábiles, 1 ene – 17 abr 2026) y resúmenes diarios | `/static/limoncito/data/json/manifest.json` y un JSON por día |
| obrapublica.info – tablero Taras–La Lima | Serie de detecciones diarias (5 días de 2024) | Datos incrustados en el HTML del tablero |
| obrapublica.info – mapas | Nombre, descripción, coordenadas y enlaces de cada obra | Código del mapa (Folium) |
| MapaInversiones (MIDEPLAN) – proyecto 18394 | Costo, fases con fechas, avance físico y financiero | Atributos `data-profile` y `data-avance` de la ficha |
| MapaInversiones – listados por cantón y nacional | Búsqueda de correspondencias entre obras (851 proyectos) | `/api/serviciosproyectos/listado` |
| Google Drive público de dIAra (CGR) | Archivo completo de las cámaras: ~20 000 fotos del puente (2 oct 2025 – 17 abr 2026) y 217 días de Limoncito | `embeddedfolderview` y `control.csv` |
| obrapublica.info/blockchain | Evaluación de riesgo por IA de la crecida del 23 oct 2025, registrada en Sepolia | `/api/blockchain/obras` |
| Prensa (fuente secundaria) | Plan, monto y apertura del puente sobre el río María Aguilar | 6 notas descargadas; cada cifra se comprueba contra su frase textual |
| Copernicus Sentinel-2 (ESA) | Imágenes satelitales de Taras–La Lima (2020, 2023, 2026) | Catálogo STAC de Element 84 |

El detalle completo (cada archivo con su huella, cada regla de limpieza y cada cruce con su confianza) está en
[PROCEDENCIA.md](PROCEDENCIA.md).

## Decisiones de visualización

| Pregunta ciudadana | Forma | Por qué |
|---|---|---|
| ¿Va según lo planeado? | Barras sobre escala 0–100 %: plazo transcurrido vs avance físico vs avance financiero | Posición sobre escala común, la tarea más precisa según Cleveland y McGill |
| ¿Cuáles son los hitos y plazos? | Línea de tiempo de fases con línea “Hoy” y tramo rayado de atraso | El atraso se ve como longitud, sin cálculo mental |
| ¿Qué se estuvo construyendo? | Mapa de calor semana × etapa (escala secuencial de un solo tono) | Muestra la secuencia y la incertidumbre (porcentaje de imágenes), no una sola etiqueta por día |
| ¿Cuánta gente trabajó? | Rango diario (mín.–máx.) con mediana y tramo rayado “sin imágenes” | Reemplaza el gráfico desordenado y el circular del tablero original; el hueco no se lee como “cero trabajo” |
| ¿Qué tan confiables son los datos? | Barras de porcentaje de problemas de calidad | Divulga la incertidumbre en vez de esconderla |
| ¿Puedo comprobarlo? | Calendario de días disponibles + visor de foto junto a la lectura de la IA | Resuelve el selector de fechas confuso de la prueba de usabilidad |
| ¿Va según lo planeado? (puente) | Cronología: plazo anunciado, tiempo real, periodo con cámara y periodo sin cámara | Las tres duraciones comparten eje; el hueco de evidencia queda a la vista |
| ¿Cambió algo en la obra? | Índice de cambio diario (DINOv2) con marcas de cambio de encuadre, mapa de cambio por mes y timelapse | Resume miles de fotos sin revisarlas una por una; separa cambio real de cambio de cámara |
| ¿Puedo ver mejor una foto mala? | Comparador original/Swin2SR con aviso de alucinación | Ayuda a mirar, sin presentar la IA como medición |
| ¿Qué me llega sin entrar? | Resumen diario automático en canal de WhatsApp/Telegram + RSS, y mensajes con botón por obra | Canal complementario propuesto en la Fase II, ahora sin intervención manual |

Accesibilidad: tipografía Atkinson Hyperlegible, botón “A+” para agrandar el texto, alertas con ícono y texto
(nunca solo color), tooltips accesibles con teclado, tabla de datos bajo cada gráfico, modo oscuro y nada que
desaparezca solo.

## Canal comunitario (WhatsApp y Telegram)

**Estado: activo.** El canal de WhatsApp **ObraClara** está conectado y recibe el resumen automáticamente:
<https://whatsapp.com/channel/0029Vb9YQmqGJP8CZ6L8zc01>. El primer aviso se publicó el 8 de diciembre de 2026.
Telegram todavía no está configurado.

**Frecuencia.** El flujo de GitHub Actions corre todos los días a las 5:23 (hora de Costa Rica), con una corrida de respaldo a las 8:47, y
`pipeline/p5_avisos.py` publica el resumen. Es diario solo para la demostración: la prueba gratuita de
Whapi.Cloud dura cinco días (vence el 14 de diciembre de 2026) y así se ven varios avisos reales en ese plazo.
En uso real lo dejaríamos **semanal** (`cron: "23 11 * * 1"`, una línea del flujo):

- Las fuentes cambian poco de un día a otro (las cámaras de dIAra dejaron de subir fotos en abril de 2026), así
  que un aviso diario repetiría casi el mismo mensaje y la gente terminaría silenciando el canal.
- Cada envío consume cupo de una API de pago.

**Por qué 5:23 y un respaldo.** GitHub no garantiza la hora de los flujos programados: con mucha carga los
atrasa horas o los descarta, sobre todo los que caen en hora exacta. El 9 de diciembre de 2026 el cron de las
6:00 nunca corrió y el canal se quedó sin aviso. Ahora se usa un minuto poco común y una segunda corrida a las
8:47; si la primera ya envió el aviso del día, la segunda ve la misma huella y no lo repite. La fecha del aviso
se toma en hora de Costa Rica (`TZ: America/Costa_Rica`), no en UTC.

**Disparador local de respaldo.** El 10 de diciembre GitHub no corrió ninguna corrida programada a su hora: la primera llegó a las 22:31, más de 13 horas tarde. Por eso
una tarea del Programador de tareas de Windows ("ObraClara - aviso diario", en la computadora de Jason)
ejecuta `pipeline/disparar_aviso.ps1` cada hora de 6:05 a 20:05. Si ese día todavía no hubo una corrida
buena, el script la dispara con `gh workflow run`; si ya la hubo, no hace nada. Deja bitácora en
`%TEMP%\obraclara-disparador.log`. Para quitarla: `Unregister-ScheduledTask "ObraClara - aviso diario"`.

**Si una fuente no responde.** Esa misma corrida falló porque MapaInversiones no respondía. Ahora
`p1_descargar.py` conserva la copia de la corrida anterior de cada archivo que no se pudo descargar, con su
registro original y la marca `reutilizado` en `_registro_descargas.json`, y el pipeline sigue hasta el aviso.
Las fechas de consulta que muestra la web siguen siendo las de la última descarga real.

Cuando venza la prueba, el envío a WhatsApp falla sin detener el flujo: el aviso se sigue guardando en `#/avisos`
y en el RSS.

**Cómo se configuró** (para repetirlo en otro canal):

1. Crear el canal de WhatsApp (WhatsApp → Novedades → Canales → Crear canal) y, si se quiere, un canal de Telegram.
2. WhatsApp no tiene API oficial para publicar en canales: crear una cuenta en [Whapi.Cloud](https://whapi.cloud),
   vincular el número administrador del canal y obtener el token y el ID del canal (termina en `@newsletter`).
   Para Telegram, crear un bot con @BotFather y hacerlo administrador del canal.
3. En GitHub → Settings → Secrets and variables → Actions, agregar `WHAPI_TOKEN`, `WHATSAPP_CANAL`,
   `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CANAL` (solo los del canal que se use).
4. Poner el enlace público del canal en `web/datos/canal.json` para que aparezca en la página `#/avisos`.

Sin credenciales el paso funciona en modo simulación: genera el aviso, el historial y el RSS, pero no envía nada.

Whapi.Cloud está detrás de Cloudflare, que rechaza el agente por defecto de Python con un 403 (error 1010); por
eso `p5_avisos.py` envía con un `User-Agent` propio.

## Limitaciones

- dIAra no publica cajas de detección ni la confianza del modelo, por lo que no se pueden marcar detecciones sobre la foto.
- MapaInversiones no publica la fecha de corte del avance físico.
- La Escuela de Limoncito no aparece en MapaInversiones: no hay plan oficial con qué comparar.
- Las imágenes se enlazan desde obrapublica.info y Google Drive; si se retiran, el visor muestra un aviso.
- El plan del puente sobre el río María Aguilar viene de la prensa: no hay contrato ni cronograma oficiales publicados.
- Las cámaras de dIAra dejaron de subir fotos en abril de 2026.
- El índice de cambio de DINOv2 no mide avance, y Swin2SR puede inventar o borrar detalles.
- El paso de visión no corre en GitHub Actions (necesita PyTorch y descargar cientos de fotos).
