# Genera las imágenes de la piel del HUD (metal dorado con relieve, gemas, hierro).
# Uso:  python gen_piel.py <carpeta_salida>
# Todo se dibuja con campos de distancia + un mapa de alturas, que se ilumina
# (difusa + especular + reflejo de cielo) con una rampa de color por material.
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
rng = np.random.default_rng(11)

RAMPAS = {
    "oro":    [(0, (26, 16, 6)), (.28, (92, 60, 22)), (.52, (176, 126, 50)), (.72, (230, 192, 116)), (.9, (255, 238, 196)), (1, (255, 252, 236))],
    "oroosc": [(0, (16, 10, 4)), (.35, (64, 42, 16)), (.6, (130, 92, 38)), (.85, (196, 156, 86)), (1, (246, 222, 170))],
    "hierro": [(0, (6, 8, 11)), (.35, (26, 31, 39)), (.6, (54, 62, 74)), (.82, (108, 118, 134)), (1, (214, 222, 236))],
    "acero":  [(0, (20, 22, 26)), (.35, (70, 76, 86)), (.6, (140, 148, 160)), (.82, (205, 212, 222)), (1, (255, 255, 255))],
    "cuero":  [(0, (10, 7, 5)), (.4, (34, 22, 14)), (.7, (66, 44, 28)), (1, (120, 86, 58))],
    "esmeralda": [(0, (2, 22, 8)), (.4, (14, 96, 34)), (.7, (52, 186, 70)), (.9, (150, 240, 140)), (1, (236, 255, 230))],
    "rubi":   [(0, (30, 2, 4)), (.4, (112, 8, 18)), (.7, (214, 32, 52)), (.9, (255, 124, 134)), (1, (255, 232, 232))],
    "zafiro": [(0, (2, 8, 30)), (.4, (10, 42, 124)), (.7, (42, 114, 232)), (.9, (142, 202, 255)), (1, (236, 246, 255))],
}
L = np.array([-0.45, -0.62, 0.64]); L /= np.linalg.norm(L)
HV = L + np.array([0, 0, 1.0]); HV /= np.linalg.norm(HV)


def rampa(nombre, t):
    pts = RAMPAS[nombre]
    t = np.clip(t, 0, 1)
    xs = [p[0] for p in pts]
    return np.dstack([np.interp(t, xs, [p[1][c] for p in pts]) for c in range(3)]).astype(np.float32)


def malla(w, h):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return x + 0.5, y + 0.5


def ruido(w, h, blur):
    n = rng.random((h, w)).astype(np.float32)
    im = Image.fromarray((n * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im, np.float32) / 255
    return (a - a.mean()) / (a.std() + 1e-6)


def d_circulo(x, y, cx, cy, r):
    return np.hypot(x - cx, y - cy) - r


def d_aro(x, y, cx, cy, r0, r1):
    d = np.hypot(x - cx, y - cy)
    return np.maximum(r0 - d, d - r1)


def d_rect(x, y, x0, y0, x1, y1, rad):
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    hx, hy = (x1 - x0) / 2 - rad, (y1 - y0) / 2 - rad
    qx, qy = np.abs(x - cx) - hx, np.abs(y - cy) - hy
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad


def d_rombo(x, y, cx, cy, rx, ry):
    return (np.abs(x - cx) / rx + np.abs(y - cy) / ry - 1) * min(rx, ry) * 0.7


class Lienzo:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.x, self.y = malla(w, h)
        self.rgba = np.zeros((h, w, 4), np.float32)
        self.grano = 0.65 * ruido(w, h, 0.7) + 0.35 * ruido(w, h, 2.5)

    def poner(self, d, ancho, mat, alto=1.0, extra=None, brillo=38, rug=0.06, opac=1.0, luz=1.0, ao=True):
        a = np.clip(0.5 - d, 0, 1) * opac
        t = np.clip(-d / ancho, 0, 1)
        h = np.sqrt(1 - (1 - t) ** 2) * alto * ancho
        if extra is not None:
            h = h + extra
        gy, gx = np.gradient(h)
        n = np.dstack([-gx, -gy, np.ones_like(h)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        dif = np.clip(n @ L, 0, 1)
        esp = np.clip(n @ HV, 0, 1) ** brillo
        cielo = 0.5 - 0.5 * n[..., 1]
        tt = (0.12 + 0.55 * dif + 0.33 * cielo) * luz * (1 + rug * self.grano)
        col = rampa(mat, tt) + esp[..., None] * np.array([255, 244, 214], np.float32) * 0.8
        if ao:
            col *= (0.5 + 0.5 * np.clip(t * 3, 0, 1))[..., None]
        self._sobre(np.clip(col, 0, 255), a)

    def plano(self, d, color, opac=1.0):
        a = np.clip(0.5 - d, 0, 1) * opac
        col = np.broadcast_to(np.array(color, np.float32), (self.h, self.w, 3))
        self._sobre(col, a)

    def capa_rgba(self, col, a):
        self._sobre(col, a)

    def gema(self, cx, cy, r, mat, engaste="oro"):
        self.poner(d_circulo(self.x, self.y, cx, cy, r + max(2, r * 0.28)), max(2, r * 0.25), engaste)
        dist = np.hypot(self.x - cx, self.y - cy)
        a = np.clip(r - dist + 0.5, 0, 1)
        z = np.sqrt(np.clip(1 - (dist / r) ** 2, 0, 1))
        nx, ny = (self.x - cx) / r, (self.y - cy) / r
        n = np.dstack([nx, ny, z + 1e-3])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        dif = np.clip(n @ L, 0, 1)
        esp = np.clip(n @ HV, 0, 1) ** 70
        fondo = np.clip(1 - dist / r, 0, 1)
        col = rampa(mat, 0.25 + 0.35 * dif + 0.45 * fondo * (0.6 + 0.4 * np.clip(ny + 0.3, 0, 1)))
        col += esp[..., None] * np.array([255, 255, 255], np.float32) * 1.2
        self._sobre(np.clip(col, 0, 255), a)

    def _sobre(self, col, a):
        a = a[..., None]
        base_a = self.rgba[..., 3:4]
        out_a = a + base_a * (1 - a)
        out_c = (col * a + self.rgba[..., :3] * base_a * (1 - a)) / np.maximum(out_a, 1e-6)
        self.rgba = np.dstack([out_c, out_a])

    def guardar(self, nombre, sombra=True, escala=None):
        rgba = self.rgba.copy()
        if sombra:
            al = Image.fromarray((rgba[..., 3] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(2, self.w / 90)))
            s = np.asarray(al, np.float32) / 255 * 0.65
            s = np.roll(s, int(self.h / 110) + 1, axis=0)
            base = np.zeros_like(rgba)
            base[..., 3] = s
            a = rgba[..., 3:4]
            oa = a + base[..., 3:4] * (1 - a)
            oc = (rgba[..., :3] * a) / np.maximum(oa, 1e-6)
            rgba = np.dstack([oc, oa])
        im = Image.fromarray(np.dstack([np.clip(rgba[..., :3], 0, 255), np.clip(rgba[..., 3] * 255, 0, 255)]).astype(np.uint8), "RGBA")
        if escala:
            im = im.resize(escala, Image.LANCZOS)
        im.save(f"{OUT}/{nombre}", optimize=True)
        print("ok", nombre, im.size)


def angulos(c, cx, cy, r, n, ang0=0.0):
    for i in range(n):
        a = ang0 + i * 2 * math.pi / n
        yield cx + r * math.cos(a), cy + r * math.sin(a), a


# ---------------------------------------------------------------- aro de habilidad
def aro_habilidad():
    S = 256; c = Lienzo(S, S); m = S / 2
    c.poner(d_aro(c.x, c.y, m, m, 103, 110), 3, "hierro", luz=0.9)
    surco = -1.6 * np.exp(-((np.hypot(c.x - m, c.y - m) - 118) ** 2) / 3.0)
    c.poner(d_aro(c.x, c.y, m, m, 108, 127), 9, "oro", extra=surco)
    for px, py, _ in angulos(c, m, m, 118, 4, math.pi / 4):
        c.poner(d_circulo(c.x, c.y, px, py, 4.5), 4, "oroosc", brillo=50)
    c.guardar("aro-habilidad.png", sombra=False)


def cristal_habilidad():
    S = 256; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m)
    a = np.clip(106 - dist, 0, 1) * (0.48 + 0.3 * (dist / 106) ** 2)
    col = rampa("hierro", 0.18 + 0.1 * (1 - c.y / S))
    c.capa_rgba(col, a)
    brillo = np.clip(1 - np.hypot((c.x - m) / 80, (c.y - 70) / 34), 0, 1) ** 1.6 * 0.16
    c.capa_rgba(np.full((S, S, 3), 255, np.float32), brillo * (dist < 104))
    c.guardar("cristal-habilidad.png", sombra=False)


# ---------------------------------------------------------------- botón de ataque
def aro_ataque():
    S = 512; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m)
    ang = np.arctan2(c.y - m, c.x - m)
    c.poner(d_aro(c.x, c.y, m, m, 196, 206), 4, "hierro", luz=0.9)
    surco = -3.0 * np.exp(-((dist - 226) ** 2) / 6.0)
    dientes = d_aro(c.x, c.y, m, m, 202, 246) + np.where(np.cos(ang * 24) > 0.55, -4.0, 0.0) * (dist > 240)
    c.poner(np.maximum(dientes, d_aro(c.x, c.y, m, m, 202, 252)), 14, "oro", extra=surco)
    for px, py, a in angulos(c, m, m, 226, 4, math.pi / 4):
        c.gema(px, py, 15, "rubi")
    for px, py, a in angulos(c, m, m, 226, 4, 0):
        c.poner(d_rombo(c.x, c.y, px, py, 9, 9), 5, "oroosc", brillo=50)
    c.guardar("aro-ataque.png", sombra=False)


def disco_ataque():
    S = 512; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m)
    estrias = 0.8 * np.sin(dist * 0.35) + 0.4 * ruido(S, S, 1.2)
    c.poner(d_circulo(c.x, c.y, m, m, 200), 60, "hierro", alto=0.25, extra=estrias, luz=0.62, opac=0.9, ao=False)
    c.guardar("disco-ataque.png", sombra=False)


def espada():
    S = 512; c = Lienzo(S, S); m = S / 2
    # Hoja con nervio central (sección de diamante)
    mk = Image.new("L", (S * 4, S * 4), 0)
    ImageDraw.Draw(mk).polygon([(m * 4, 36 * 4), (284 * 4, 100 * 4), (282 * 4, 334 * 4), (230 * 4, 334 * 4), (228 * 4, 100 * 4)], fill=255)
    a = np.asarray(mk.resize((S, S), Image.LANCZOS), np.float32) / 255
    medio = np.clip(np.where(c.y < 100, (c.y - 36) / 64 * 28, 27), 1, 28)
    h = np.clip(1 - np.abs(c.x - m) / medio, 0, 1) * 12 * a
    gy, gx = np.gradient(h)
    n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    dif = np.clip(n @ L, 0, 1); esp = np.clip(n @ HV, 0, 1) ** 30
    col = rampa("acero", 0.2 + 0.55 * dif + 0.3 * (1 - c.y / S) + 0.03 * c.grano) + esp[..., None] * 240
    c.capa_rgba(np.clip(col, 0, 255), a)
    # Guarda, empuñadura y pomo
    guarda = np.minimum(d_rect(c.x, c.y, 168, 330, 344, 356, 10), d_circulo(c.x, c.y, 168, 343, 16))
    guarda = np.minimum(guarda, d_circulo(c.x, c.y, 344, 343, 16))
    c.poner(guarda, 10, "oro")
    c.gema(m, 343, 11, "rubi")
    venda = 1.6 * np.sin((c.y + c.x * 0.6) * 0.42)
    c.poner(d_rect(c.x, c.y, 240, 356, 272, 440, 6), 10, "cuero", extra=venda, brillo=12)
    c.poner(d_circulo(c.x, c.y, m, 460, 22), 14, "oro")
    c.gema(m, 460, 9, "rubi")
    im = Image.fromarray(np.dstack([np.clip(c.rgba[..., :3], 0, 255), c.rgba[..., 3] * 255]).astype(np.uint8), "RGBA")
    im = im.rotate(-45, resample=Image.BICUBIC, center=(m, m))
    c.rgba = np.asarray(im, np.float32); c.rgba[..., 3] /= 255
    c.guardar("espada.png")


# ---------------------------------------------------------------- botón redondo
def aro_boton():
    S = 192; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m)
    c.poner(d_circulo(c.x, c.y, m, m, 78), 40, "cuero", alto=0.2, extra=0.18 * ruido(S, S, 1.4), luz=0.62, opac=0.9, ao=False)
    c.poner(d_aro(c.x, c.y, m, m, 74, 80), 3, "hierro", luz=0.9)
    surco = -1.2 * np.exp(-((dist - 87) ** 2) / 2.5)
    c.poner(d_aro(c.x, c.y, m, m, 78, 94), 7, "oro", extra=surco)
    c.guardar("aro-boton.png")


# ---------------------------------------------------------------- placa (9 cortes)
def placa():
    S = 160; c = Lienzo(S, S)
    fondo = d_rect(c.x, c.y, 8, 8, S - 8, S - 8, 10)
    c.poner(fondo, 30, "hierro", alto=0.15, extra=0.12 * ruido(S, S, 2.0), luz=0.42, opac=0.94, ao=False)
    marco = np.maximum(d_rect(c.x, c.y, 4, 4, S - 4, S - 4, 12), -d_rect(c.x, c.y, 15, 15, S - 15, S - 15, 6))
    c.poner(marco, 6, "oro")
    for px, py in [(14, 14), (S - 14, 14), (14, S - 14), (S - 14, S - 14)]:
        c.poner(d_rombo(c.x, c.y, px, py, 12, 12), 5, "oro", brillo=46)
        c.gema(px, py, 4.2, "rubi")
    c.guardar("placa.png", sombra=False)


# ---------------------------------------------------------------- anillo del minimapa
def aro_minimapa():
    S = 512; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m)
    ang = np.arctan2(c.y - m, c.x - m)
    c.poner(d_aro(c.x, c.y, m, m, 186, 196), 4, "hierro", luz=0.9)
    marcas = -2.2 * (np.cos(ang * 36) > 0.86) * (np.abs(dist - 218) < 8)
    surco = -2.6 * np.exp(-((dist - 232) ** 2) / 5.0)
    c.poner(d_aro(c.x, c.y, m, m, 192, 244), 14, "oro", extra=marcas + surco)
    c.poner(d_aro(c.x, c.y, m, m, 242, 252), 4, "hierro")
    for px, py, a in angulos(c, m, m, 218, 4, -math.pi / 2):
        if abs(a + math.pi / 2) < 1e-3:
            tri = np.maximum(d_rombo(c.x, c.y, px, py - 4, 16, 26), c.y - (py + 14))
            c.poner(tri, 6, "oro", brillo=50)
            c.gema(px, py - 6, 7, "rubi")
        else:
            c.gema(px, py, 9, "zafiro")
    c.guardar("aro-minimapa.png", sombra=False)


# ---------------------------------------------------------------- marco del personaje
def marco_personaje():
    W, H = 960, 400; c = Lienzo(W, H)
    mx, my = 236, 192
    # Banda en arco con 5 engastes, a la izquierda del medallón
    dist = np.hypot(c.x - mx, c.y - my)
    ang = np.degrees(np.arctan2(c.y - my, c.x - mx)) % 360
    banda = np.maximum(d_aro(c.x, c.y, mx, my, 172, 194), np.maximum(96 - ang, ang - 216) * 3)
    c.poner(banda, 7, "oro")
    # Placa de fondo de las barras
    c.poner(d_rect(c.x, c.y, 360, 146, 936, 306, 18), 10, "oro")
    c.poner(d_rect(c.x, c.y, 372, 158, 924, 294, 12), 40, "hierro", alto=0.12, extra=0.12 * ruido(W, H, 2.0), luz=0.45, opac=0.92, ao=False)
    for y0 in (160, 232):
        c.poner(d_rect(c.x, c.y, 414, y0, 918, y0 + 60, 8), 6, "oro")
        c.plano(d_rect(c.x, c.y, 424, y0 + 8, 908, y0 + 52, 4), (6, 6, 8), opac=0.94)
    # Placa del nombre y del nivel
    c.poner(d_rect(c.x, c.y, 392, 40, 956, 132, 14), 8, "oro")
    c.poner(d_rect(c.x, c.y, 402, 50, 946, 122, 10), 30, "hierro", alto=0.12, extra=0.1 * ruido(W, H, 2.0), luz=0.42, opac=0.94, ao=False)
    c.poner(d_rect(c.x, c.y, 760, 52, 944, 120, 10), 10, "oroosc", luz=0.85)
    c.poner(d_rect(c.x, c.y, 772, 62, 932, 110, 8), 20, "hierro", alto=0.1, luz=0.45, opac=0.9, ao=False)
    # Medallón: aro grueso con dientes y punta coronada
    c.poner(np.maximum(d_rombo(c.x, c.y, mx, my - 168, 30, 46), c.y - (my - 140)), 10, "oro")
    c.gema(mx, my - 176, 10, "rubi")
    dientes = np.where(np.cos(np.arctan2(c.y - my, c.x - mx) * 28) > 0.5, -3.0, 0.0) * (dist > 152)
    surco = -2.4 * np.exp(-((dist - 140) ** 2) / 6.0)
    c.poner(d_aro(c.x, c.y, mx, my, 118, 160), 14, "oro", extra=surco + dientes)
    c.poner(d_aro(c.x, c.y, mx, my, 113, 122), 4, "hierro", luz=0.9)
    # Engastes: 2 rubíes, 2 huecos de maestría, 1 zafiro
    for i, a in enumerate([208, 182, 156, 130, 104]):
        px = mx + 183 * math.cos(math.radians(a)); py = my + 183 * math.sin(math.radians(a))
        if i in (2, 3):
            c.poner(d_circulo(c.x, c.y, px, py, 23), 7, "oro")
            c.plano(d_circulo(c.x, c.y, px, py, 17), (8, 8, 10), opac=0.95)
        else:
            c.gema(px, py, 15, "rubi" if i < 2 else "zafiro")
    c.guardar("marco-personaje.png")


# ---------------------------------------------------------------- líquido de las barras
def liquido(nombre, mat, base):
    W, H = 256, 44; x, y = malla(W, H)
    v = y / H
    t = 0.85 - 0.6 * v
    ondas = 0.08 * np.sin(x / W * 2 * math.pi * 3 + v * 6) + 0.05 * np.sin(x / W * 2 * math.pi * 7 - v * 9)
    col = rampa(mat, t + ondas)
    brillo = np.clip(1 - np.abs(v - 0.22) / 0.12, 0, 1) ** 2 * 120
    col += brillo[..., None]
    # Burbujas (repetibles en horizontal)
    for _ in range(14):
        bx = rng.random() * W; by = H * (0.35 + 0.5 * rng.random()); br = 1.5 + rng.random() * 2.5
        d = np.minimum(np.hypot(x - bx, y - by), np.hypot(x - bx - W, y - by))
        d = np.minimum(d, np.hypot(x - bx + W, y - by))
        col += (np.clip(1 - np.abs(d - br) / 0.9, 0, 1) * 90)[..., None]
    im = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), "RGB")
    im.save(f"{OUT}/{nombre}", optimize=True)
    print("ok", nombre, im.size)



# ---------------------------------------------------------------- estilo de la imagen de referencia
def espada_capa(c, cx, cy, largo, ancho, rot, tinte="acero"):
    """Dibuja una espada en un lienzo aparte y la pega girada."""
    S = c.w; t = Lienzo(S, S); m = S / 2
    mk = Image.new("L", (S * 2, S * 2), 0)
    top = m - largo * 0.55; base = m + largo * 0.2
    ImageDraw.Draw(mk).polygon([(m * 2, top * 2), ((m + ancho) * 2, (top + ancho * 2.2) * 2), ((m + ancho) * 2, base * 2), ((m - ancho) * 2, base * 2), ((m - ancho) * 2, (top + ancho * 2.2) * 2)], fill=255)
    a = np.asarray(mk.resize((S, S), Image.LANCZOS), np.float32) / 255
    h = np.clip(1 - np.abs(t.x - m) / ancho, 0, 1) * ancho * 0.45 * a
    gy, gx = np.gradient(h)
    n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    col = rampa(tinte, 0.25 + 0.55 * np.clip(n @ L, 0, 1) + 0.25 * (1 - t.y / S)) + (np.clip(n @ HV, 0, 1) ** 30)[..., None] * 240
    t.capa_rgba(np.clip(col, 0, 255), a)
    g = largo * 0.11
    t.poner(np.minimum(d_rect(t.x, t.y, m - ancho * 3.2, base, m + ancho * 3.2, base + g, g / 2), 1e9), g * 0.5, "oro")
    t.poner(d_rect(t.x, t.y, m - ancho * 0.6, base + g, m + ancho * 0.6, base + g + largo * 0.25, ancho * 0.3), ancho * 0.5, "cuero", extra=1.2 * np.sin(t.y * 0.5), brillo=12)
    t.poner(d_circulo(t.x, t.y, m, base + g + largo * 0.27, ancho * 0.85), ancho * 0.6, "oro")
    im = Image.fromarray(np.dstack([np.clip(t.rgba[..., :3], 0, 255), t.rgba[..., 3] * 255]).astype(np.uint8), "RGBA").rotate(rot, resample=Image.BICUBIC, center=(m, m))
    im = im.transform(im.size, Image.AFFINE, (1, 0, m - cx, 0, 1, m - cy), resample=Image.BICUBIC)
    r = np.asarray(im, np.float32)
    c.capa_rgba(r[..., :3], r[..., 3] / 255)


def nucleo_ataque():
    S = 512; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m) / 200
    col = rampa("zafiro", 0.95 - 0.55 * dist + 0.08 * np.clip(1 - np.hypot((c.x - m + 50) / 120, (c.y - m + 70) / 80), 0, 1))
    c.capa_rgba(col, np.clip((1 - dist) * 200, 0, 1))
    brillo = np.clip(1 - dist, 0, 1) ** 3 * 0.55
    c.capa_rgba(np.full((S, S, 3), 255, np.float32), brillo)
    espada_capa(c, m, m + 10, 300, 15, 45)
    espada_capa(c, m, m + 10, 300, 15, -45)
    # destellos
    for ang, ln in [(0, 70), (90, 46), (45, 30), (135, 30)]:
        a = math.radians(ang)
        d = np.abs((c.x - m - 60) * math.sin(a) - (c.y - m + 80) * math.cos(a))
        lo = np.abs((c.x - m - 60) * math.cos(a) + (c.y - m + 80) * math.sin(a))
        c.capa_rgba(np.full((S, S, 3), 255, np.float32), np.clip(1 - d / 2.2, 0, 1) * np.clip(1 - lo / ln, 0, 1))
    c.guardar("nucleo-ataque.png", sombra=False)


def aro_retrato():
    S = 256; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m)
    c.poner(d_aro(c.x, c.y, m, m, 99, 106), 3, "hierro", luz=0.9)
    surco = -1.8 * np.exp(-((dist - 115) ** 2) / 4.0)
    c.poner(d_aro(c.x, c.y, m, m, 103, 124), 10, "oro", extra=surco)
    c.guardar("aro-retrato.png")


def placa_nivel():
    W, H = 200, 84; c = Lienzo(W, H)
    forma = np.maximum(d_rect(c.x, c.y, 18, 10, W - 18, H - 10, 8), -9e9)
    forma = np.minimum(forma, d_rombo(c.x, c.y, 16, H / 2, 16, 26))
    forma = np.minimum(forma, d_rombo(c.x, c.y, W - 16, H / 2, 16, 26))
    c.poner(forma, 8, "oro")
    c.poner(d_rect(c.x, c.y, 28, 18, W - 28, H - 18, 5), 14, "rubi", alto=0.25, luz=0.55, brillo=20, ao=False)
    c.guardar("placa-nivel.png")


def remate():
    W, H = 128, 96; c = Lienzo(W, H)
    forma = np.minimum(d_rombo(c.x, c.y, 54, H / 2, 46, 40), d_rect(c.x, c.y, 54, H / 2 - 10, W, H / 2 + 10, 4))
    c.poner(forma, 9, "oro")
    c.gema(52, H / 2, 13, "rubi")
    c.guardar("remate-objetivo.png")


def joystick():
    S = 320; c = Lienzo(S, S); m = S / 2
    dist = np.hypot(c.x - m, c.y - m)
    c.capa_rgba(np.full((S, S, 3), 12, np.float32), np.clip(150 - dist, 0, 1) * 0.28)
    c.poner(d_aro(c.x, c.y, m, m, 144, 152), 4, "acero", luz=0.8, opac=0.55)
    for px, py, a in angulos(c, m, m, 122, 4, -math.pi / 2):
        ux, uy = math.cos(a), math.sin(a)
        rel_x, rel_y = c.x - px, c.y - py
        along = rel_x * ux + rel_y * uy; perp = np.abs(-rel_x * uy + rel_y * ux)
        tri = np.maximum(-along - 9, perp - (9 - along) * 0.9)
        tri = np.maximum(tri, along - 9)
        c.plano(tri, (235, 235, 235), opac=0.55)
    c.guardar("joystick-base.png", sombra=False)
    S = 160; c = Lienzo(S, S); m = S / 2
    c.poner(d_circulo(c.x, c.y, m, m, 64), 40, "acero", alto=0.6, luz=0.85, opac=0.8)
    c.poner(d_aro(c.x, c.y, m, m, 60, 66), 3, "hierro", opac=0.8)
    c.guardar("joystick-palanca.png")


aro_habilidad(); cristal_habilidad(); aro_ataque(); disco_ataque(); espada()
aro_boton(); placa(); aro_minimapa(); marco_personaje()
liquido("liquido-vida.png", "esmeralda", None); liquido("liquido-objetivo.png", "rubi", None); liquido("liquido-mana.png", "zafiro", None)

nucleo_ataque(); aro_retrato(); placa_nivel(); remate(); joystick()
