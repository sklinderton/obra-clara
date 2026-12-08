"""Extra (opcional) - Recortes Sentinel-2 de la interseccion Taras-La Lima.

Herramienta de la lista de Pablo Robles: Copernicus / Sentinel-2 (imagenes
abiertas, 10 m por pixel). Las escenas se buscan en el catalogo STAC publico
de Element 84 (earth-search.aws.element84.com, coleccion sentinel-2-l2a) y se
lee solo la ventana alrededor de la obra del COG "visual" (color verdadero).

Uso:  python pipeline/satelite_sentinel2.py web/medios/satelite 750 <id_escena> [...]
      (750 = media anchura de la ventana en metros: recorte de 1,5 km x 1,5 km)

Requiere rasterio, numpy y pillow (no se ejecuta en GitHub Actions).
"""
import json, sys, urllib.request
import numpy as np, rasterio
from rasterio.windows import from_bounds
from rasterio.warp import transform
from PIL import Image
out, media = sys.argv[1], float(sys.argv[2])
lat, lon = 9.868798734157592, -83.94424806124493
for sid in sys.argv[3:]:
    f = json.loads(urllib.request.urlopen(f"https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/{sid}", timeout=60).read())
    with rasterio.open(f["assets"]["visual"]["href"]) as src:
        xs, ys = transform("EPSG:4326", src.crs, [lon], [lat])
        arr = src.read(window=from_bounds(xs[0]-media, ys[0]-media, xs[0]+media, ys[0]+media, src.transform))
    img = Image.fromarray(np.moveaxis(arr, 0, -1).astype("uint8"))
    img = img.resize((900, 900), Image.LANCZOS)
    img.save(f"{out}/{sid[:-4]}_{int(media)}.png")
    print(sid, f["properties"]["datetime"][:10], f["properties"]["eo:cloud_cover"])
