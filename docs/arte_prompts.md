# Artes para la web (prompts para generarlas con IA)

Son 6 ilustraciones decorativas. La web ya tiene su lugar listo: mientras falte una, se ve un degradado.
Guárdelas en `web/medios/arte/` con el nombre exacto de la tabla, en **JPG**. Si salen en PNG o con otro
tamaño, igual sirven: se recortan y comprimen después.

| Archivo | Dónde aparece | Tamaño sugerido |
|---|---|---|
| `portada.jpg` | Portada, a la derecha del título | 1500 × 1200 (5:4) |
| `obra-puente-circunvalacion.jpg` | Tarjeta de la obra y cabecera de su página | 1600 × 1100 |
| `obra-taras-la-lima.jpg` | Tarjeta de la obra y cabecera de su página | 1600 × 1100 |
| `obra-limoncito.jpg` | Tarjeta de la obra y cabecera de su página | 1600 × 1100 |
| `avisos.jpg` | Página de Avisos y franja "Recibir avisos" de la portada | 1600 × 1100 |
| `fuentes.jpg` | Cabecera de Fuentes y método | 1600 × 1100 |

Reglas para todas:

- **Sin texto, letras ni logos.** La IA deforma las letras, y un logo real (WhatsApp, MOPT) no se puede usar.
- **Lo importante en el centro.** Las de obras se recortan a 16:9 en la tarjeta y a 21:9 en celular.
- **Mismo estilo en las seis**: pegue siempre el bloque de estilo al final del prompt.
- Las ilustraciones no son evidencia: el pie de página ya dice que son decorativas y generadas con IA.

## Bloque de estilo (pegar al final de cada prompt)

```
Flat editorial vector illustration, soft gradients, clean geometric shapes, gentle grain texture,
warm morning daylight. Limited color palette: civic blue #256ABF, warm orange #EB6834, fresh green
#1BAF7A, sand #F6E2D3, off-white background #F6F5F2, dark navy details #104281. Calm, optimistic,
modern civic-tech style, generous negative space. No text, no letters, no numbers, no logos,
no watermarks. People only as small distant figures without detailed faces.
```

## Prompts

**1. `portada.jpg`**

```
Panoramic view of Costa Rica's Central Valley in the morning: green mountains and a volcano
silhouette in the background; in the middle ground a modern concrete bridge over a small river,
a highway interchange with curved ramps, and a school building under construction with a yellow
tower crane. In the foreground, two small citizens on a sidewalk look at a large smartphone that
floats slightly, showing abstract bar charts and a check mark. Keep the left third of the image
simple and light. [ESTILO]
```

**2. `obra-puente-circunvalacion.jpg`**

```
A wide eight-lane urban concrete bridge crossing a narrow tropical river in San José, Costa Rica.
Lush green vegetation on the riverbanks, a few cars crossing, low city buildings and blue
mountains in the background, sunny afternoon, slight reflections on the water. Subject centered.
[ESTILO]
```

**3. `obra-taras-la-lima.jpg`**

```
A highway interchange under construction in Cartago, Costa Rica: curved overpass ramps of fresh
concrete, an excavator and a road roller, rows of orange traffic cones, farmland and vegetable
fields around it, and the silhouette of the Irazú volcano on the horizon. Subject centered.
[ESTILO]
```

**4. `obra-limoncito.jpg`**

```
A three-story public school building under construction on the Caribbean coast of Costa Rica
(Limón): exposed concrete frame, metal scaffolding, a yellow tower crane, coconut palm trees and
a humid tropical sky with soft clouds; tiny workers with helmets seen from afar. Subject centered.
[ESTILO]
```

**5. `avisos.jpg`**

```
A hand holding a smartphone that shows a messaging channel: three short notification cards with
abstract lines (no readable text) and tiny icons of a bridge, a road and a school; a generic green
chat bubble floats next to the phone. Soft-focus background of a friendly Costa Rican neighborhood
with colorful houses and neighbors chatting. [ESTILO]
```

**6. `fuentes.jpg`**

```
Concept illustration of checking public data: a large magnifying glass over a stack of documents,
a construction site camera on a pole, a satellite orbiting above a simple map, and floating data
cards with simple charts connected by thin lines, all in a calm, balanced composition. [ESTILO]
```

Reemplace `[ESTILO]` por el bloque de estilo.
