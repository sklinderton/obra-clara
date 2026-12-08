"""Ejecuta el pipeline completo de ObraClara.

Uso:
    python pipeline/ejecutar.py                  # descarga + limpieza + integracion + aviso al canal
    python pipeline/ejecutar.py --sin-descarga   # reprocesa los datos crudos guardados
    python pipeline/ejecutar.py --vision         # ademas corre los modelos de vision (requiere
                                                 # pipeline/requisitos-vision.txt; ver README)
    python pipeline/ejecutar.py --sin-aviso      # no genera ni envia el aviso al canal
"""
import sys

import p1_descargar
import p2_transformar
import p2b_fuentes_nuevas
import p3_integrar

if __name__ == "__main__":
    if "--sin-descarga" not in sys.argv:
        p1_descargar.main()
    p2_transformar.main()
    p2b_fuentes_nuevas.main()
    if "--vision" in sys.argv:
        import p4_vision  # dependencias pesadas: solo se importan si se piden
        p4_vision.main()
    p3_integrar.main()
    if "--sin-aviso" not in sys.argv:
        import p5_avisos
        p5_avisos.main()
