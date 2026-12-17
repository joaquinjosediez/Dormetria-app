#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Prepara un release: version, hashes de assets, version.json, sw.js y staging.

    python3 herramientas/publicar.py mod309

Por qué esto es un archivo del repo y no un script que se escribe cada vez:
tres releases seguidos se rompieron igual, y siempre por lo mismo —

    io.open(ruta, 'w').write(re.sub(..., io.open(ruta).read()))

Abrir en modo 'w' TRUNCA el archivo antes de que corra el read() de adentro,
así que sw.js quedaba vacío. Un service worker vacío es sintaxis válida: no
falla nada, simplemente la app deja de actualizarse en el teléfono de todos.
Lo agarró la prueba 72 las tres veces, pero agarrarlo tres veces es señal de
que el script tenía que dejar de reescribirse de memoria.

Acá se lee primero, se verifica que haya contenido, y recién después se
escribe. Y al final se vuelve a leer todo para comprobarlo.
"""
import hashlib
import io
import json
import os
import re
import shutil
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BANNER = (
    "\n// BANNER DE STAGING. Esta copia apunta al MISMO proyecto de Supabase\n"
    "// que produccion: lo que se guarde aca toca datos de pacientes reales.\n"
    "try{document.addEventListener('DOMContentLoaded',function(){\n"
    "  var b=document.createElement('div');\n"
    "  b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;"
    "background:#991b1b;color:#fff;font:600 12px/1.4 system-ui,sans-serif;"
    "text-align:center;padding:5px 8px;letter-spacing:.02em';\n"
    "  b.textContent='STAGING \\u2014 misma base que producci\\u00f3n. "
    "Prob\\u00e1 solo con cuentas demo.';\n"
    "  document.body.appendChild(b);\n"
    "});}catch(_){}\n"
)


def leer(ruta):
    with io.open(os.path.join(RAIZ, ruta), encoding="utf-8") as f:
        return f.read()


def escribir(ruta, texto, minimo=1):
    """Escribe sólo si hay algo que escribir. El `minimo` es la red: ningún
    archivo de este proyecto puede quedar en cero bytes por un release."""
    if len(texto) < minimo:
        raise SystemExit("ABORTADO: %s quedaría con %d bytes (mínimo %d)"
                         % (ruta, len(texto), minimo))
    with io.open(os.path.join(RAIZ, ruta), "w", encoding="utf-8") as f:
        f.write(texto)


def sha(ruta):
    with io.open(os.path.join(RAIZ, ruta), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:8]


def cache_name(texto, valor):
    return re.sub(r"(CACHE\s*=\s*['\"])[^'\"]+(['\"])",
                  r"\1dormetria-" + valor + r"\2", texto, count=1)


def main():
    if len(sys.argv) < 2 or not re.match(r"^mod\d+$", sys.argv[1]):
        raise SystemExit("uso: python3 herramientas/publicar.py modNNN")
    V = sys.argv[1]
    S = "stg" + V[3:]

    # ── Producción ───────────────────────────────────────────────────
    h = leer("index.html")
    h = re.sub(r"const APP_VERSION\s*=\s*'[^']+'",
               "const APP_VERSION='" + V + "'", h, count=1)
    h = re.sub(r'(?:href|src)="((?:js|css)/[^"?]+)\?v=([^"]+)"',
               lambda m: m.group(0).replace(m.group(2), V + "-" + sha(m.group(1))), h)
    escribir("index.html", h, minimo=100000)

    escribir("version.json", json.dumps({"version": V}) + "\n", minimo=10)

    sw = leer("sw.js")                      # LEER primero, siempre
    escribir("sw.js", cache_name(sw, V), minimo=500)

    # ── Staging ──────────────────────────────────────────────────────
    for sub in ("js", "css"):
        destino = os.path.join(RAIZ, "staging", sub)
        os.makedirs(destino, exist_ok=True)
        for f in os.listdir(os.path.join(RAIZ, sub)):
            if f.endswith((".js", ".css")):
                shutil.copyfile(os.path.join(RAIZ, sub, f),
                                os.path.join(destino, f))

    hs = leer("index.html")
    hs = hs.replace("const APP_VERSION='" + V + "'",
                    "const APP_VERSION='" + S + "'", 1)
    hs = re.sub(r"\?v=" + V + "-", "?v=" + S + "-", hs)
    ancla = "const APP_VERSION='" + S + "'"
    i = hs.index(ancla) + len(ancla)
    j = hs.index("\n", i)
    hs = hs[:j + 1] + BANNER + hs[j + 1:]
    escribir("staging/index.html", hs, minimo=100000)
    escribir("staging/version.json", json.dumps({"version": S}) + "\n", minimo=10)
    escribir("staging/sw.js", cache_name(leer("sw.js"), S), minimo=500)

    # ── Verificación: se vuelve a leer todo ──────────────────────────
    problemas = []
    for ruta, esperado in (("sw.js", "dormetria-" + V),
                           ("staging/sw.js", "dormetria-" + S)):
        t = leer(ruta)
        if len(t) < 500:
            problemas.append("%s tiene %d bytes" % (ruta, len(t)))
        if esperado not in t:
            problemas.append("%s no dice %s" % (ruta, esperado))
    if ("const APP_VERSION='" + V + "'") not in leer("index.html"):
        problemas.append("index.html no quedó en " + V)
    if ("const APP_VERSION='" + S + "'") not in leer("staging/index.html"):
        problemas.append("staging/index.html no quedó en " + S)
    if problemas:
        raise SystemExit("VERIFICACIÓN FALLIDA:\n  - " + "\n  - ".join(problemas))

    print("Publicado " + V + " (staging " + S + ")")
    for m in re.finditer(r'src="(js/[^"?]+)\?v=([^"]+)"', leer("index.html")):
        print("   %-40s %s" % (m.group(1), m.group(2)))
    print("\nAhora: npm test, y recién después el commit.")


if __name__ == "__main__":
    main()
