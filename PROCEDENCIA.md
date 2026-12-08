# Registro de procedencia de los datos

_Generado automáticamente por `pipeline/p3_integrar.py` el 2026-12-08T18:26:17+00:00. No editar a mano._

## 1. Fuentes

| Fuente | Archivos | Qué aporta |
|---|---:|---|
| obrapublica.info (CGR, dIAra) | 161 | Análisis por imagen hecho por IA, resúmenes diarios, metadatos de obras, serie del tablero Taras–La Lima |
| MapaInversiones (MIDEPLAN) | 226 | Costo, fases con fechas, avance físico y financiero; listados por cantón y nacional para el cruce |
| Google Drive de dIAra (CGR) | 3 | Carpetas públicas con las fotos crudas de las cámaras del puente y de Limoncito; control.csv del puente |
| Prensa (fuente secundaria) | 6 | Plan del puente sobre el río María Aguilar (inicio, plazo, monto, apertura), que no tiene ficha en MapaInversiones |

Cada archivo crudo tiene URL, fecha y hora de descarga, estado HTTP, tamaño y huella SHA-256 en `datos/crudos/_registro_descargas.json`. Muestra:

| Archivo | URL | Descargado | SHA-256 (12) |
|---|---|---|---|
| `obrapublica/limoncito/manifest.json` | https://www.obrapublica.info/static/limoncito/data/json/manifest.json | 2026-12-08T18:23:19+00:00 | `889d8f3e4d7a` |
| `obrapublica/limoncito/resumenes/20260101.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260101.txt | 2026-12-08T18:23:20+00:00 | `e7dd8f598453` |
| `obrapublica/limoncito/resumenes/20260102.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260102.txt | 2026-12-08T18:23:21+00:00 | `03e5b573b06c` |
| `obrapublica/limoncito/resumenes/20260105.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260105.txt | 2026-12-08T18:23:22+00:00 | `94139ddbae02` |
| `obrapublica/limoncito/resumenes/20260106.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260106.txt | 2026-12-08T18:23:23+00:00 | `b56eceedbb15` |
| `obrapublica/limoncito/resumenes/20260107.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260107.txt | 2026-12-08T18:23:24+00:00 | `8edfd4279a40` |
| `obrapublica/limoncito/resumenes/20260108.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260108.txt | 2026-12-08T18:23:25+00:00 | `e3138fabe390` |
| `obrapublica/limoncito/resumenes/20260109.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260109.txt | 2026-12-08T18:23:26+00:00 | `3ee3a2a42c2b` |
| `obrapublica/limoncito/dias/20260112.json` | https://www.obrapublica.info/static/limoncito/data/json/20260112/index.json | 2026-12-08T18:23:26+00:00 | `1081db305021` |
| `obrapublica/limoncito/resumenes/20260112.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260112.txt | 2026-12-08T18:23:27+00:00 | `98cff7ec6715` |
| `obrapublica/limoncito/dias/20260113.json` | https://www.obrapublica.info/static/limoncito/data/json/20260113/index.json | 2026-12-08T18:23:27+00:00 | `bec75044061c` |
| `obrapublica/limoncito/resumenes/20260113.txt` | https://www.obrapublica.info/static/limoncito/data/resumenes/20260113.txt | 2026-12-08T18:23:28+00:00 | `2494c43addbd` |

## 2. Bitácora de limpieza y transformación

| Fuente | Regla aplicada | Registros | Detalle |
|---|---|---:|---|
| Limoncito | Imágenes con error 'Imagen no analizable' conservadas y marcadas analizable=false (no se borran) | 19 |  |
| Limoncito | Etapa constructiva en formato lista o texto con comas convertida a lista canónica ordenada | 28 |  |
| Limoncito | Etapa vacía o 'No determinable' convertida a dato faltante explícito | 66 |  |
| Limoncito | Tildes restituidas en etiquetas del vocabulario (Mampostería, Grúa torre, Camión, Sí, etc.) | 579 | Andamios metalicos: 199, Grua torre: 161, Si: 73, Generador electrico: 49, Camion mixer: 45, Grua movil: 25, Mamposteria: 18, Camion de volteo: 9 |
| Limoncito | 'Andamios metálicos' reclasificados de maquinaria a estructura temporal | 193 |  |
| Limoncito | Conteo de 0 personas con visibilidad 'Mala' marcado como no verificable | 125 |  |
| Limoncito | Accesibilidad universal 0 % antes de acabados tratada como 'no evaluable' (null) | 365 |  |
| Limoncito | Registros sin campo 'elementos_constructivos' completados con lista vacía | 1 |  |
| Limoncito | Días con lecturas de etapa sin ninguna etapa en común entre imágenes (contradicción marcada, no corregida) | 17 |  |
| Limoncito | Cobertura: días hábiles sin imágenes entre la primera y la última fecha | 0 | 77 días hábiles entre 2026-01-01 y 2026-04-17 |
| Taras-La Lima | Serie diaria reordenada cronológicamente (el tablero original la muestra desordenada) | 5 |  |
| Taras-La Lima | Fechas citadas en máximos/mínimos que no existen en la serie publicada | 4 | 2024-06-09, 2024-06-16, 2024-06-22, 2024-06-26 |
| Mapas | Metadatos de obras extraídos del código del mapa (nombre, descripción, coordenadas, enlaces) | 2 |  |
| MapaInversiones | Fechas dd/mm/aaaa y porcentajes con coma decimal convertidos a ISO 8601 y número | 4 |  |
| MapaInversiones | Discrepancia: avance físico del encabezado distinto al de la fase en ejecución (se muestran ambos) | 1 | encabezado 54.4 % vs fase 54.0 % |
| MapaInversiones | Listados paginados unidos en una tabla; espacios sobrantes en nombres eliminados | 264 |  |
| Drive dIAra | Puente: subcarpetas con nombre AAAAMMDD convertidas a fecha ISO | 164 | Se ignoran 2 elementos que no son días: imagenes_tratadas, control.csv |
| Drive dIAra | Puente: control.csv agregado a fotos por día y por hora (nombre AAAAMMDD-HHMMSS.jpg) | 19992 | 0 filas con nombre de archivo no reconocible se descartan |
| Drive dIAra | Limoncito: subcarpetas con nombre AAAA-MM-DD convertidas a fecha ISO | 217 | Se ignoran 1 elementos que no son días: Pruebas |
| Blockchain obrapublica.info | Registros decodificados (campo datosJSON) y reducidos a fecha, riesgos, medición del agua y acciones | 1 | Red Sepolia Testnet, contrato 0x7681DD612e3Be3B22B673B91445f7Bf417686Da3 |
| MapaInversiones | Listado nacional: páginas unidas y proyectos repetidos entre páginas eliminados | 851 | 171 páginas |
| Prensa | Plan del puente: cada dato comprobado contra la copia descargada de la nota (frase textual) | 14 | 0 datos no se pudieron comprobar y se marcan como no verificados |
| Prensa | Fin previsto calculado: inicio + plazo en días | 1 | 2025-07-03 + 380 días = 2026-07-18 |

## 3. Cruce entre fuentes

| Obra (dIAra) | Método | Candidatos | Decisión | Confianza |
|---|---|---|---|---|
| limoncito | Búsqueda de 'Limoncito' o 'Cieneguita' en los 66 proyectos del cantón Limón (701) | 339 | Sin cruce: El único resultado es la canalización del río Limoncito (SENARA), que es otra obra. La escuela no aparece en MapaInversiones, así que no hay plazo ni monto oficial con qué comparar. | — |
| taras-la-lima | Búsqueda de 'Taras' o 'La Lima' en los 33 proyectos del cantón Cartago (301) y verificación de ubicación | 18394; 22915 | Cruce con 18394: El nombre coincide (intercambios de La Lima y Taras), el distrito es San Nicolás de Cartago y las coordenadas de dIAra corresponden a La Lima, Taras, San Nicolás (verificado con OpenStreetMap). Se descarta 22915 (eje ciclista, otra obra). | Alta |
| puente-circunvalacion | 1) Identificar la obra: coordenadas de dIAra en OpenStreetMap, fotos de la cámara y prensa. 2) Buscar 'Circunvalación', 'María Aguilar', 'Ruta 39', 'Y Griega' o 'PROERI' en los 851 proyectos de todo el país en MapaInversiones | 1317; 23508; 33200; 37482; 37532; 39067 | Obra identificada; sin ficha en MapaInversiones: Las coordenadas de dIAra caen sobre el puente de la Ruta 39 en el río María Aguilar, cerca de la rotonda de la Y Griega (verificado en OpenStreetMap). La carpeta de la cámara en el Drive de dIAra se llama 'proeri_proyecto1' y sus fotos muestran la losa del puente en construcción sobre el río; la prensa reporta ahí la reconstrucción del puente con el programa PROERI (fondos del BCIE). Ninguno de los candidatos es esta obra: 23508 y 33200 son pasos a desnivel en Hatillo, 1317 es Circunvalación Norte, 39067 es un puente peatonal y 37482 es otro puente sobre el María Aguilar, en la Ruta 221 (Curridabat). El plan se toma de la prensa, con cada dato comprobado contra la nota descargada. | Alta (identificación) |

## 4. Confiabilidad de la evidencia de Limoncito

- Imágenes analizables: 366 de 385 (95 %).
- Imágenes con visibilidad 'Mala': 164 (45 % de las analizables).
- Imágenes sin etapa determinable: 66.
- Conteos de 0 personas que no se pueden verificar (visibilidad mala): 125.
- Días con lecturas de etapa contradictorias: 17 de 77.

## 5. Limitaciones conocidas

- dIAra no publica las cajas de detección ni la confianza del modelo, así que no se pueden dibujar las detecciones sobre la imagen.
- El CSV que usa el chatbot (`predictions_final.csv`) no es descargable; la serie de Taras–La Lima solo trae 5 de los días que cita.
- MapaInversiones no publica la fecha de corte del avance físico ni un cronograma por actividades.
- La Escuela de Limoncito no aparece en MapaInversiones: no hay plan oficial con qué comparar el avance observado.
- El puente sobre el río María Aguilar tampoco tiene ficha en MapaInversiones: su plan viene de la prensa (fuente secundaria); cada dato se comprueba contra la copia descargada de la nota, pero no es un dato oficial.
- El registro en blockchain (red de pruebas Sepolia) garantiza que la evaluación de riesgo no se modificó después de registrarse; no garantiza que la evaluación de la IA sea correcta.
- Los índices de cambio visual (DINOv2) y las imágenes con más nitidez (Swin2SR) son ayudas para mirar, no mediciones de avance: un cambio de luz o de encuadre también cuenta como cambio, y la super-resolución puede inventar detalle.
- Las imágenes se enlazan desde obrapublica.info; si el servidor las retira, la web muestra un aviso en su lugar.
