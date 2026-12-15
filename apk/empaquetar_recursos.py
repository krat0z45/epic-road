"""
Epic Road · mete los recursos del juego (/assets) dentro de la APK.

Lee el manifiesto que publica el servidor (client/version.json ->
client/manifests/<version>.json), comprueba la huella sha256 de cada archivo
y lo deja en android/app/paquete/r/<sha256>.<ext>, junto con r/indice.txt
(una línea por archivo: "sha256 ext tamaño").

La app (MainActivity + SonAlmacen) busca cada recurso por su huella: si está
dentro de la APK lo lee de ahí sin descargar nada; si el servidor tiene una
versión nueva (otra huella), la descarga como siempre.

Uso (desde la carpeta apk):
    python empaquetar_recursos.py
Después, compilar la APK con gradlew assembleDebug.

Los archivos se enlazan (hardlink) en lugar de copiarse cuando se puede, así
no ocupan espacio extra en el disco.
"""
import hashlib
import json
import os
import shutil
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
CLIENTE = os.path.normpath(os.path.join(AQUI, "..", "client"))
DESTINO = os.path.join(AQUI, "android", "app", "paquete", "r")


def sha256(ruta):
    h = hashlib.sha256()
    with open(ruta, "rb") as f:
        for bloque in iter(lambda: f.read(1 << 20), b""):
            h.update(bloque)
    return h.hexdigest()


def main():
    ver = json.load(open(os.path.join(CLIENTE, "version.json"), encoding="utf-8"))
    manifiesto = os.path.join(CLIENTE, ver["manifestUrl"].lstrip("/").replace("/", os.sep))
    if sha256(manifiesto) != ver["manifestSha256"]:
        sys.exit("El manifiesto no coincide con version.json; regenéralo antes de empaquetar.")
    archivos = json.load(open(manifiesto, encoding="utf-8"))["files"]

    # Una entrada por huella (varios nombres pueden tener el mismo contenido).
    por_huella = {}
    for ruta, d in sorted(archivos.items()):
        if d["h"] not in por_huella:
            ext = os.path.splitext(ruta)[1].lstrip(".").lower() or "bin"
            por_huella[d["h"]] = (ruta, ext, d["s"])

    os.makedirs(DESTINO, exist_ok=True)
    queridos = {f"{h}.{ext}" for h, (_, ext, _) in por_huella.items()}
    for viejo in os.listdir(DESTINO):
        if viejo != "indice.txt" and viejo not in queridos:
            os.remove(os.path.join(DESTINO, viejo))

    faltan, malos, total = [], [], 0
    lineas = []
    for i, (h, (ruta, ext, tam)) in enumerate(sorted(por_huella.items()), 1):
        origen = os.path.join(CLIENTE, "assets", ruta.replace("/", os.sep))
        dest = os.path.join(DESTINO, f"{h}.{ext}")
        if not os.path.isfile(origen):
            faltan.append(ruta)
            continue
        if not (os.path.isfile(dest) and os.path.getsize(dest) == tam):
            if sha256(origen) != h:
                malos.append(ruta)
                continue
            if os.path.exists(dest):
                os.remove(dest)
            try:
                os.link(origen, dest)
            except OSError:
                shutil.copyfile(origen, dest)
        lineas.append(f"{h} {ext} {tam}")
        total += tam
        if i % 1000 == 0:
            print(f"  {i}/{len(por_huella)}")

    with open(os.path.join(DESTINO, "indice.txt"), "w", encoding="ascii", newline="\n") as f:
        f.write(f"# manifiesto {ver['manifestSha256']} version {ver['version']}\n")
        f.write("\n".join(lineas) + "\n")

    print(f"Recursos en la APK: {len(lineas)} archivos, {total / 2**20:.0f} MB")
    if faltan:
        print(f"Faltan en client/assets ({len(faltan)}), se descargarán del servidor:", faltan[:5])
    if malos:
        print(f"Huella distinta ({len(malos)}), se descargarán del servidor:", malos[:5])


if __name__ == "__main__":
    main()
