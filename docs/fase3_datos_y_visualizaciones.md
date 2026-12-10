# Fase III · Preparación de datos y desarrollo de las visualizaciones

Texto base para el informe (responsable: Jason Barrantes). Las cifras salen de `PROCEDENCIA.md` y de
`datos/procesados/`, generados el 11 de noviembre de 2026.

## 1. Preparación, limpieza, transformación e integración de los datos, con registro de procedencia

**Fuentes.** Usamos dos fuentes públicas complementarias. La primera es obrapublica.info (CGR, proyecto dIAra),
que muestra lo que se ve en la obra. De ahí tomamos el análisis por IA de 385 imágenes de la Escuela de Limoncito
(77 días hábiles, del 1 de enero al 17 de abril de 2026), sus resúmenes diarios, la serie del tablero
Taras–La Lima y los metadatos de las obras en el mapa. La segunda es MapaInversiones (MIDEPLAN), que muestra lo
que dice el plan: costo, fases con fechas y avance físico y financiero del proyecto 18394, además de los listados
de 265 proyectos de los cantones de Limón, Cartago y San José, que usamos para cruzar las obras.

**Proceso reproducible en tres pasos** (`pipeline/`, Python sin dependencias externas):

1. *Extracción.* Se descargan 214 archivos sin modificarlos. Por cada uno queda la URL, la fecha y hora, el estado
   HTTP, el tamaño y la huella SHA-256 (`datos/crudos/_registro_descargas.json`). La huella permite detectar si
   la fuente cambió entre una descarga y otra.
2. *Limpieza y transformación.* Ninguna corrección se hace a mano. Cada regla queda en una bitácora con el número
   de registros que modificó. Las principales:
   - La etapa constructiva llegaba en cuatro formatos (texto, texto con comas, lista serializada y vacío). Se
     convirtió a una lista canónica ordenada según la secuencia constructiva (28 registros) y los 66 vacíos o “No
     determinable” pasaron a ser un dato faltante explícito.
   - Se restituyeron 579 tildes en el vocabulario (Mampostería, Grúa torre, Sí…).
   - Los andamios metálicos se reclasificaron de maquinaria a estructura temporal (193 imágenes), porque inflaban
     el conteo de maquinaria.
   - Los 125 conteos de “0 personas” tomados con visibilidad “Mala” se marcaron como no verificables.
   - La accesibilidad universal valía 0 % en 365 imágenes de una obra en estructura. Se trató como “no evaluable”
     y no como 0 %.
   - Las 19 imágenes con error se conservaron marcadas, sin borrarse.
   - En Taras–La Lima, la serie se reordenó cronológicamente. Además, se documentó que el tablero cita máximos de
     4 días que no publica y que su promedio de personas (1,74) no sale de los datos publicados (2,55).
   - En MapaInversiones, las fechas dd/mm/aaaa y los decimales con coma se pasaron a ISO 8601. Se registró la
     discrepancia entre el avance físico del encabezado (54,40 %) y el de la fase (54,00 %).
   - Las inconsistencias se marcan, no se corrigen. Por ejemplo, hay 17 días con lecturas de etapa sin nada en
     común entre imágenes del mismo día.
3. *Integración.* dIAra y MapaInversiones no comparten un identificador, así que cruzamos las obras por nombre y
   ubicación y declaramos la confianza de cada cruce:
   - Taras–La Lima corresponde al proyecto 18394, con confianza alta: el nombre coincide y las coordenadas
     corresponden a La Lima de Taras, según OpenStreetMap.
   - La Escuela de Limoncito no aparece en MapaInversiones.
   - El Puente Circunvalación no tiene ficha en MapaInversiones (se revisaron los 851 proyectos del listado
     nacional). Se identificó por otras fuentes; vea la sección 3.

   Con los datos integrados se calculan indicadores de frescura (días desde la última imagen), completitud (días
   hábiles cubiertos) y confiabilidad (imágenes analizables, visibilidad mala, etapa no determinable y días
   contradictorios).

**Automatización.** Un flujo de GitHub Actions ejecuta el pipeline todos los días y publica los cambios. Esto atiende
la recomendación de los evaluadores externos de automatizar la actualización.

## 2. Desarrollo de las visualizaciones y de la experiencia funcional en el canal seleccionado

**Canal.** Es una web pensada primero para el celular, como propusimos en la Fase II, complementada con mensajes
para WhatsApp: un resumen semanal y una alerta de plazo, que se envían con un botón. No requiere instalar nada.

**Experiencia.** Tiene cuatro vistas:

- **Inicio:** las obras con su estado y una tabla para compararlas.
- **Ficha por obra:** sigue el orden de las preguntas orientadoras: qué se construye, si va según lo planeado,
  hitos, actividad y confiabilidad.
- **Explorador de días:** permite comprobar cada lectura de la IA frente a su foto.
- **Fuentes y método:** muestra el registro de procedencia dentro de la propia web.

**Visualizaciones y principios aplicados (Cairo, 2013):**

- *¿Va según lo planeado?* (Taras–La Lima). Usamos barras sobre una escala común de 0 a 100 % para comparar el
  plazo transcurrido (140 %, vencido), el avance físico (54 %) y el avance financiero (55 %), y una línea de
  tiempo de fases con la línea “Hoy” y el atraso rayado. Así la respuesta (“No: el plazo venció hace 20 meses”)
  queda escrita en lenguaje claro y además se ve. Se eligió la posición sobre una escala común por ser la más
  precisa según Cleveland y McGill.
- *¿Qué se estuvo construyendo?* (Limoncito). Un mapa de calor de semana por etapa con escala secuencial de un
  solo tono muestra la secuencia (la estructura de concreto domina y la cubierta aparece desde marzo) y la
  incertidumbre. Los puntos naranjas marcan las semanas con lecturas contradictorias.
- *¿Cuánta gente trabajó?* Un gráfico de rango diario (mínimo–máximo y mediana), en orden cronológico, reemplaza
  el gráfico de líneas desordenado y el circular del tablero original. Un tramo rayado con eje cortado muestra
  los 208 días sin imágenes, para que el hueco no se lea como ausencia de trabajo. Una nota fija recuerda que más
  personas no significa más avance.
- *Divulgación de incertidumbre.* Cada página empieza con la antigüedad de sus datos (“Estos datos tienen 7
  meses”). Un gráfico de confiabilidad indica que en el 45 % de las imágenes la visibilidad es mala. Cuando no hay
  dato, la página lo dice (“No se puede saber con los datos públicos”) en lugar de inventarlo.
- *Información útil sin conocer el avance real.* Atendiendo a los evaluadores externos, para Limoncito, que no
  tiene plan oficial, mostramos señales observables: 56 de 77 días con trabajo visible, la grúa torre presente
  en 43 días y la secuencia de etapas. Las presentamos explícitamente como señales de actividad, no de avance.
- *Accesibilidad e inclusión.* Usamos la tipografía Atkinson Hyperlegible, un botón “A+”, alertas con ícono y
  texto (nunca solo color), tooltips operables con teclado, una tabla de datos bajo cada gráfico, modo oscuro y
  un trato de “usted” consistente. Ningún mensaje se cierra solo.

**Respuesta a la retroalimentación de la Fase II.** Los bocetos “poco amigables” pasaron a ser un prototipo
funcional:

- El selector de fechas que confundió al participante ahora es un calendario que distingue los días con
  imágenes, los fines de semana y los días sin datos.
- Las detecciones que no se podían verificar se muestran junto a su foto, con el aviso de que dIAra no publica
  dónde detectó a cada persona.

## 3. Revisión del prototipo: qué le faltaba y qué agregamos

Revisamos el prototipo contra las preguntas orientadoras y la retroalimentación. Encontramos cuatro brechas.

| Brecha | Por qué importaba | Qué hicimos |
|---|---|---|
| El Puente Circunvalación aparecía “sin datos” | Una de las tres obras no respondía ninguna pregunta | La identificamos con tres fuentes nuevas y le hicimos una ficha completa |
| Las fotos solo se usaban a través del análisis de dIAra | Miles de fotos sin revisar; dependencia de una sola IA que no publica su error | Agregamos visión por computadora propia: DINOv2 y Swin2SR |
| El mensaje de WhatsApp dependía de que alguien lo enviara | Un canal que nadie alimenta deja de existir | Lo automatizamos: canal comunitario de WhatsApp activo, con historial y RSS |
| No usábamos herramientas del invitado | Puntos extra del curso; además, faltaba evidencia independiente de las cámaras | Usamos Sentinel-2, la idea de Global Canopy Height (DINOv2), FFmpeg y monitores de crecidas |

**El puente, resuelto.** Es el puente de la Circunvalación (Ruta 39) sobre el río María Aguilar, cerca de la
rotonda de la Y Griega. Lo ejecutan el MOPT y el CONAVI con el programa PROERI (fondos del BCIE). Tres fuentes
lo documentan:

- El Drive público de dIAra tiene la carpeta “proeri_proyecto1”, con unas 20 000 fotos de su cámara entre el
  2 de octubre de 2025 y el 17 de abril de 2026.
- obrapublica.info/blockchain registra una evaluación de riesgo por IA de la crecida del 23 de octubre de 2025.
- La prensa, como fuente secundaria, da el plan: inicio el 3 de julio de 2025, plazo de 380 días y
  US$ 4,66 millones. Al abrir, el 12 de agosto de 2026, costó más de US$ 5,3 millones.

Cada cifra de prensa se comprueba automáticamente contra la frase textual en la copia descargada de la nota. La
ficha muestra lo que el discurso oficial no dice:

- Abrió 25 días después del plazo anunciado, aunque el MOPT habló de “antes de lo previsto”.
- El costo subió un 14 %.
- En noviembre de 2025 informó un 25 % de avance cuando ya había pasado el 36 % del plazo.
- La cámara se apagó cuatro meses antes de la apertura.

**Visión por computadora (`pipeline/p4_vision.py`).** Tomamos una foto por día del archivo del Drive, la más
cercana a las 11:00, y aplicamos dos modelos.

- **DINOv2 ViT-S/14**, un *vision transformer* de Meta. Es el mismo modelo que usa el mapa Global Canopy Height
  de la lista de Pablo Robles. Con él calculamos tres cosas:
  - Un índice de cambio entre días: 1 menos la similitud coseno de los vectores de cada foto.
  - Mapas de cambio por mes: comparamos los 256 parches de cada foto y marcamos en naranja dónde cambió.
  - Los cambios de encuadre de la cámara, para no confundirlos con obra.
- **Swin2SR**, un transformer de super-resolución ×4 para fotos comprimidas. Permite ver mejor un recorte, con
  un aviso explícito: el modelo también inventa y borra detalles.

Con FFmpeg armamos un timelapse por obra. La calidad de cada foto se mide con el brillo y la varianza del
laplaciano; las fotos borrosas se distinguen por color en el gráfico.

Analizamos 161 fotos del puente y 215 de Limoncito. El análisis encontró un problema que el portal no muestra:
en Limoncito, 47 fotos de septiembre y octubre de 2025 están totalmente blancas (sobreexpuestas) y 4 están
oscuras. Esas fotos no se comparan, porque inventarían cambios de encuadre. Los mapas de cambio usan una escala
relativa a cada mes (del percentil 70 al 98 del cambio por parche). Con una escala fija, la luz y el color de la
cámara pintaban casi toda la foto.

**Canal comunitario automatizado (`pipeline/p5_avisos.py`).** Todos los días a las 5:23 (con un respaldo a las 8:47, porque GitHub a veces se salta los flujos programados), el mismo flujo de
GitHub Actions que actualiza los datos hace lo siguiente:

- Arma un resumen de las tres obras.
- Lo compara con el aviso anterior y pone primero las novedades de las fuentes.
- Lo publica en un canal de WhatsApp mediante Whapi.Cloud (WhatsApp no ofrece una API oficial para canales) y
  en Telegram, con la API oficial de bots.
- Guarda el historial y un RSS en la página `#/avisos`.

No repite un aviso el mismo día y, sin credenciales, funciona en modo simulación.

*Estado.* El canal de WhatsApp **ObraClara** está activo
(<https://whatsapp.com/channel/0029Vb9YQmqGJP8CZ6L8zc01>) y recibió su primer aviso automático el 8 de diciembre
de 2026. Telegram quedó listo en el código, pero sin configurar. En la primera prueba, Whapi.Cloud respondió 403:
Cloudflare bloquea el agente por defecto de Python. Se resolvió enviando con un `User-Agent` propio.

*Frecuencia.* Para la demostración el envío es diario, porque la prueba gratuita de Whapi.Cloud dura solo cinco
días (vence el 14 de diciembre de 2026) y así se pueden mostrar varios avisos reales. En uso real lo dejaríamos
semanal, que es un cambio de una línea en el flujo: las fuentes cambian poco de un día a otro (las cámaras de dIAra
dejaron de subir fotos en abril de 2026), un aviso diario repetiría casi el mismo mensaje y la comunidad terminaría
silenciando el canal, y cada envío consume cupo de una API de pago. Cuando venza la prueba, el envío a WhatsApp
falla sin detener la actualización: el aviso sigue en la página `#/avisos` y en el RSS.

**Herramientas del invitado (josepablorobles.com/tools).**

- *Copernicus/Sentinel-2:* tres imágenes de 2020, 2023 y 2026 muestran el intercambio Taras–La Lima
  construyéndose, aunque las cámaras solo cubrieron cinco días de 2024.
- *Global Canopy Height:* inspiró el uso de DINOv2.
- *FFmpeg:* arma los timelapses.
- *Google Flood Hub y Global Flood Monitoring:* se enlazan junto al riesgo de crecida del puente.

## Referencias

Cairo, A. (2013). *The functional art: An introduction to information graphics and visualization*. New Riders.

Contraloría General de la República. (2026). *Obra Pública: Monitoreo ciudadano*. https://www.obrapublica.info/

Ministerio de Planificación Nacional y Política Económica. (2026). *MapaInversiones Costa Rica, proyecto 18394*.
https://rendircuentas.mideplan.go.cr/proyecto/perfilproyecto/18394

Oquab, M., Darcet, T., Moutakanni, T., et al. (2024). DINOv2: Learning robust visual features without supervision.
*Transactions on Machine Learning Research*. https://arxiv.org/abs/2304.07193

Conde, M. V., Choi, U.-J., Burchi, M., & Timofte, R. (2022). Swin2SR: SwinV2 transformer for compressed image
super-resolution and restoration. *ECCV Workshops*. https://arxiv.org/abs/2209.11345

Tolan, J., Yang, H.-I., Nosarzewski, B., et al. (2024). Very high resolution canopy height maps from RGB imagery
using self-supervised vision transformer and convolutional decoder trained on aerial lidar. *Remote Sensing of
Environment, 300*. https://doi.org/10.1016/j.rse.2023.113888

Robles, J. P. (2026). *Tools*. https://josepablorobles.com/tools.html
