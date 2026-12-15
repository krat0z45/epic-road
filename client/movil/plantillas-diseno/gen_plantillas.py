# Genera las plantillas de diseño del HUD móvil (tamaño real x2).
# Uso:  python gen_plantillas.py            (dentro de esta carpeta)
# Cada plantilla es un PNG transparente con guías: bordes, zonas que el
# juego rellena (en rojo) y textos con medidas. Ábrela en tu programa de
# diseño como capa de referencia, dibuja tu pieza en otra capa, oculta la
# plantilla y exporta SOLO tu dibujo con el mismo tamaño y nombre.
import os
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
X = 2  # escala: el juego dibuja a 720 de alto y el móvil tiene ~1,7x más píxeles

def fuente(t):
    for f in ("C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf"):
        if os.path.exists(f):
            return ImageFont.truetype(f, t)
    return ImageFont.load_default()

MAG = (255, 0, 200, 255)      # borde del lienzo
ROJO = (255, 40, 40, 90)      # lo pone el juego: déjalo libre
ROJO_L = (255, 60, 60, 255)
AZUL = (40, 160, 255, 255)    # zona recomendada para tu dibujo
TXT = (255, 255, 255, 255)

def lienzo(w, h):
    im = Image.new("RGBA", (w * X, h * X), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    return im, d

def borde(d, w, h):
    W, H = w * X, h * X
    paso = 12
    for x in range(0, W, paso * 2):
        d.line([(x, 0), (min(x + paso, W - 1), 0)], fill=MAG, width=2)
        d.line([(x, H - 1), (min(x + paso, W - 1), H - 1)], fill=MAG, width=2)
    for y in range(0, H, paso * 2):
        d.line([(0, y), (0, min(y + paso, H - 1))], fill=MAG, width=2)
        d.line([(W - 1, y), (W - 1, min(y + paso, H - 1))], fill=MAG, width=2)

def texto(d, xy, t, tam=14, color=TXT, centro=False):
    f = fuente(tam * X // 2 if X > 1 else tam)
    x, y = xy[0] * X, xy[1] * X
    if centro:
        b = d.textbbox((0, 0), t, font=f)
        x -= (b[2] - b[0]) / 2
        y -= (b[3] - b[1]) / 2
    d.text((x + 1, y + 1), t, font=f, fill=(0, 0, 0, 255))
    d.text((x, y), t, font=f, fill=color)

def zona_rect(d, x, y, w, h, etiqueta=None, tam=12):
    d.rectangle([x * X, y * X, (x + w) * X - 1, (y + h) * X - 1], fill=ROJO, outline=ROJO_L, width=2)
    if etiqueta:
        texto(d, (x + w / 2, y + h / 2), etiqueta, tam, centro=True)

def zona_circ(d, cx, cy, diam, etiqueta=None, tam=12):
    r = diam / 2
    d.ellipse([(cx - r) * X, (cy - r) * X, (cx + r) * X, (cy + r) * X], fill=ROJO, outline=ROJO_L, width=2)
    if etiqueta:
        texto(d, (cx, cy), etiqueta, tam, centro=True)

def circ_guia(d, cx, cy, diam, color=AZUL):
    r = diam / 2
    d.ellipse([(cx - r) * X, (cy - r) * X, (cx + r) * X, (cy + r) * X], outline=color, width=2)

def guardar(im, nombre):
    im.save(os.path.join(AQUI, "plantilla-" + nombre + ".png"))
    print(nombre, im.size)

# ---- 1. Marco del personaje 480 x 200 -------------------------------------
im, d = lienzo(480, 200); borde(d, 480, 200)
zona_circ(d, 118, 96, 120, "RETRATO", 14)
zona_rect(d, 200, 24, 182, 38, "NOMBRE", 12)
zona_rect(d, 382, 24, 92, 38, "NIVEL", 11)
zona_rect(d, 212, 84, 242, 22, "BARRA DE VIDA 242x22", 11)
zona_rect(d, 212, 120, 242, 22, "BARRA DE MANÁ 242x22", 11)
zona_circ(d, 34, 133, 18); zona_circ(d, 59, 166, 18)
texto(d, (6, 180), "maestrías ↑", 10)
texto(d, (200, 160), "marco-personaje.png  ·  960 x 400", 13, AZUL)
guardar(im, "marco-personaje")

# ---- 2. Texturas de vida y maná 242 x 22 ---------------------------------
for n, c in (("textura-vida", (220, 50, 50, 70)), ("textura-mana", (50, 120, 230, 70))):
    im, d = lienzo(242, 22); borde(d, 242, 22)
    d.rectangle([2, 2, 242 * X - 3, 22 * X - 3], fill=c)
    texto(d, (121, 11), n + ".png · 484 x 44 (llena)", 9, centro=True)
    guardar(im, n)

# ---- 3. Anillo del minimapa 216 x 216 ------------------------------------
im, d = lienzo(216, 216); borde(d, 216, 216)
zona_circ(d, 108, 108, 160, "MAPA (transparente)", 13)
circ_guia(d, 108, 108, 214)
texto(d, (108, 200), "anillo-minimapa.png · 432 x 432", 10, AZUL, centro=True)
guardar(im, "anillo-minimapa")

# ---- 4. Botón de ataque 150 x 150 ----------------------------------------
im, d = lienzo(150, 150); borde(d, 150, 150)
circ_guia(d, 75, 75, 148)
circ_guia(d, 75, 75, 100, (40, 160, 255, 120))
texto(d, (75, 66), "ATAQUE", 16, centro=True)
texto(d, (75, 88), "300 x 300", 11, AZUL, centro=True)
guardar(im, "boton-ataque")

# ---- 5. Habilidades 72 x 72 (fondo y aro) --------------------------------
im, d = lienzo(72, 72); borde(d, 72, 72)
circ_guia(d, 36, 36, 70)
texto(d, (36, 30), "FONDO", 10, centro=True)
texto(d, (36, 46), "144x144", 8, AZUL, centro=True)
guardar(im, "fondo-habilidad")
im, d = lienzo(72, 72); borde(d, 72, 72)
zona_circ(d, 36, 36, 55, "ICONO", 9)
circ_guia(d, 36, 36, 70)
texto(d, (36, 68), "aro 144x144", 7, AZUL, centro=True)
guardar(im, "aro-habilidad")

# ---- 6. Botón Menú 150 x 48 y fondo del menú -----------------------------
im, d = lienzo(150, 48); borde(d, 150, 48)
zona_rect(d, 30, 12, 90, 24, "texto Menu", 10)
texto(d, (75, 42), "300 x 96", 8, AZUL, centro=True)
guardar(im, "boton-menu")
im, d = lienzo(120, 120); borde(d, 120, 120)
for v in (30, 90):
    d.line([(v * X, 0), (v * X, 120 * X)], fill=AZUL, width=2)
    d.line([(0, v * X), (120 * X, v * X)], fill=AZUL, width=2)
texto(d, (60, 60), "CENTRO", 11, centro=True)
texto(d, (15, 15), "esq.", 8, centro=True)
texto(d, (60, 108), "240x240 · cortes a 60", 7, AZUL, centro=True)
guardar(im, "fondo-menu")

# ---- 7. Accesos 66 x 66 --------------------------------------------------
for n in ("icono-personaje", "icono-habilidades", "icono-inventario", "icono-tienda"):
    im, d = lienzo(66, 66); borde(d, 66, 66)
    circ_guia(d, 33, 33, 64)
    texto(d, (33, 28), n.split("-")[1].upper(), 8, centro=True)
    texto(d, (33, 42), "132x132", 8, AZUL, centro=True)
    guardar(im, n)

# ---- 8. Chat y System 44 x 44 --------------------------------------------
for n in ("boton-chat", "boton-system"):
    im, d = lienzo(44, 44); borde(d, 44, 44)
    circ_guia(d, 22, 22, 42)
    texto(d, (22, 18), n.split("-")[1].upper(), 7, centro=True)
    texto(d, (22, 30), "88x88", 7, AZUL, centro=True)
    guardar(im, n)

# ---- 9. Joystick ----------------------------------------------------------
im, d = lienzo(124, 124); borde(d, 124, 124)
circ_guia(d, 62, 62, 122)
zona_circ(d, 62, 62, 52, "palanca", 9)
texto(d, (62, 112), "248 x 248", 9, AZUL, centro=True)
guardar(im, "joystick-base")
im, d = lienzo(52, 52); borde(d, 52, 52)
circ_guia(d, 26, 26, 50)
texto(d, (26, 26), "104x104", 8, AZUL, centro=True)
guardar(im, "joystick-palanca")

# ======================================================================
# 10. VENTANAS: inventario, personaje, Item Mall y habilidades
#  Las ventanas cambian de alto según su contenido, así que el marco se
#  corta en 9 trozos ("9-slice"): las 4 ESQUINAS (80x80 en el PNG) se
#  quedan tal cual; los 4 LADOS se estiran a lo largo; el CENTRO se estira
#  para llenar el fondo. Dibuja el marco completo en un cuadrado 480x480.
# ======================================================================
VERDE = (60, 220, 120, 255)
def marco_9(nombre, titulo, ancho_real):
    im, d = lienzo(240, 240); borde(d, 240, 240)
    for v in (40, 200):
        d.line([(v * X, 0), (v * X, 240 * X)], fill=AZUL, width=3)
        d.line([(0, v * X), (240 * X, v * X)], fill=AZUL, width=3)
    for cx, cy in ((20, 20), (220, 20), (20, 220), (220, 220)):
        texto(d, (cx, cy), "ESQ.", 9, VERDE, centro=True)
    texto(d, (120, 20), "← lado: se estira →", 9, centro=True)
    texto(d, (120, 220), "← lado: se estira →", 9, centro=True)
    texto(d, (20, 120), "lado", 9, centro=True)
    texto(d, (220, 120), "lado", 9, centro=True)
    zona_rect(d, 52, 52, 136, 136)
    texto(d, (120, 98), "FONDO", 15, centro=True)
    texto(d, (120, 118), "(se estira; aquí van", 9, centro=True)
    texto(d, (120, 132), "las casillas y textos)", 9, centro=True)
    texto(d, (120, 160), titulo, 12, AZUL, centro=True)
    texto(d, (120, 176), nombre + ".png · 480 x 480", 9, AZUL, centro=True)
    texto(d, (120, 190), "en el juego: %d de ancho" % ancho_real, 8, AZUL, centro=True)
    guardar(im, nombre)

marco_9("ventana-inventario", "INVENTARIO", 320)
marco_9("ventana-personaje", "PERSONAJE", 320)
marco_9("ventana-itemmall", "ITEM MALL", 396)
marco_9("ventana-habilidades", "HABILIDADES", 392)

# Barra del título (común a las 4 ventanas): 320 x 32 → PNG 640 x 64, se estira
im, d = lienzo(320, 32); borde(d, 320, 32)
zona_rect(d, 12, 6, 220, 20, "TÍTULO (lo escribe el juego)", 10)
zona_rect(d, 284, 2, 28, 28, "X", 10)
texto(d, (258, 16), "640x64", 8, AZUL, centro=True)
guardar(im, "titulo-ventana")

# Botón cerrar 32 x 32 → PNG 64 x 64
im, d = lienzo(32, 32); borde(d, 32, 32)
circ_guia(d, 16, 16, 30)
texto(d, (16, 12), "CERRAR", 6, centro=True)
texto(d, (16, 22), "64x64", 6, AZUL, centro=True)
guardar(im, "boton-cerrar")

# Pestañas 100 x 28 → PNG 200 x 56, normal y activa (se estiran)
for n, t in (("pestana", "PESTAÑA"), ("pestana-activa", "PESTAÑA ACTIVA")):
    im, d = lienzo(100, 28); borde(d, 100, 28)
    zona_rect(d, 10, 6, 80, 16, "texto", 8)
    texto(d, (50, 25), n + " 200x56", 6, AZUL, centro=True)
    guardar(im, n)

# Casilla de objeto / habilidad dentro de las ventanas 40 x 40 → PNG 80 x 80
im, d = lienzo(40, 40); borde(d, 40, 40)
zona_rect(d, 4, 4, 32, 32, "icono", 7)
texto(d, (20, 37), "80x80", 6, AZUL, centro=True)
guardar(im, "casilla")

# Botón de las ventanas (Comprar, Usar, +, etc.) 9 cortes: PNG 240 x 72, esquinas de 24
im, d = lienzo(120, 36); borde(d, 120, 36)
for v in (12, 108):
    d.line([(v * X, 0), (v * X, 36 * X)], fill=AZUL, width=2)
for v in (12, 24):
    d.line([(0, v * X), (120 * X, v * X)], fill=AZUL, width=2)
texto(d, (60, 18), "BOTÓN (texto del juego)", 8, centro=True)
texto(d, (60, 31), "240x72 · esquinas 24", 6, AZUL, centro=True)
guardar(im, "boton-ventana")

# ======================================================================
# 11. PANTALLA DE CARGA (una por mapa) — 2400 x 1080, JPG
#  Se ajusta a la pantalla recortando los lados que sobren: lo importante
#  (título y dibujo principal) dentro del rectángulo azul 16:9.
#  Abajo el juego pone la barra y el texto "Loading assets".
# ======================================================================
W, H = 2400, 1080
im = Image.new("RGBA", (W, H), (25, 22, 30, 255))
d = ImageDraw.Draw(im)
def t2(xy, s, tam, color=TXT):
    f = fuente(tam); b = d.textbbox((0, 0), s, font=f)
    x = xy[0] - (b[2] - b[0]) / 2; y = xy[1] - (b[3] - b[1]) / 2
    d.text((x + 2, y + 2), s, font=f, fill=(0, 0, 0, 255)); d.text((x, y), s, font=f, fill=color)
for x in range(0, W, 24):
    d.line([(x, 0), (x + 12, 0)], fill=MAG, width=4); d.line([(x, H - 2), (x + 12, H - 2)], fill=MAG, width=4)
# Zona segura 16:9 (se ve en TODAS las pantallas)
x0 = (W - 1920) // 2
d.rectangle([x0, 0, x0 + 1919, H - 1], outline=AZUL, width=6)
t2((x0 + 960, 40), "ZONA SEGURA 1920 x 1080 (16:9): esto se ve en todos los celulares", 30, AZUL)
t2((x0 / 2, 540), "puede", 30, AZUL); t2((x0 / 2, 580), "recortarse", 30, AZUL)
t2((W - x0 / 2, 540), "puede", 30, AZUL); t2((W - x0 / 2, 580), "recortarse", 30, AZUL)
# Sugerencia de título
d.rectangle([700, 250, 1700, 520], outline=VERDE, width=4)
t2((1200, 385), "EPIC ROAD + nombre del mapa (sugerencia)", 40, VERDE)
# Barra del juego
d.rectangle([380, 880, 2020, 1060], fill=ROJO, outline=ROJO_L, width=4)
t2((1200, 935), "LO PONE EL JUEGO: barra de carga", 34)
t2((1200, 1000), "y texto \"Loading assets 119/429\" (evita dibujar detalles aquí)", 28)
t2((1200, 820), "carga-jangan.jpg · 2400 x 1080 · JPG", 34, AZUL)
im.convert("RGB").save(os.path.join(AQUI, "plantilla-carga-mapa.jpg"), quality=88)
print("carga-mapa", im.size)
