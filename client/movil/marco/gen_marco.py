"""Genera client/movil/marco/marco-personaje.svg (marco ornamentado del personaje).
Coordenadas en píxeles del juego: lienzo 480 x 200. Las piezas reales del
juego (retrato, nombre, nivel, barras) se colocan encima desde movil.css."""
import math, random, sys

W, H = 480, 200
CX, CY = 118, 96          # centro del medallón
R_OUT, R_BAND, R_IN, R_PORT = 84, 78, 64, 60

random.seed(7)
o = []
a = o.append

a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
a('''<defs>
 <linearGradient id="bz" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#fbe8b8"/><stop offset=".22" stop-color="#dcb574"/>
  <stop offset=".5" stop-color="#8d6532"/><stop offset=".78" stop-color="#d2a965"/>
  <stop offset="1" stop-color="#5d3f1a"/></linearGradient>
 <linearGradient id="bzh" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#f6dfa8"/><stop offset=".45" stop-color="#a87b3e"/>
  <stop offset=".7" stop-color="#e2c07e"/><stop offset="1" stop-color="#6a4a1f"/></linearGradient>
 <radialGradient id="bzr" cx=".4" cy=".3" r=".8">
  <stop offset="0" stop-color="#f3dca4"/><stop offset=".55" stop-color="#a47838"/>
  <stop offset="1" stop-color="#4e3414"/></radialGradient>
 <linearGradient id="slate" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#3b4755"/><stop offset=".5" stop-color="#27313c"/>
  <stop offset="1" stop-color="#171d25"/></linearGradient>
 <linearGradient id="namepl" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#2f3b4a"/><stop offset="1" stop-color="#18202a"/></linearGradient>
 <linearGradient id="lvlpl" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#5e4a2c"/><stop offset=".55" stop-color="#3a2d19"/>
  <stop offset="1" stop-color="#231a0e"/></linearGradient>
 <radialGradient id="band" cx=".5" cy=".5" r=".5">
  <stop offset=".75" stop-color="#1b2840"/><stop offset="1" stop-color="#0d1424"/></radialGradient>
 <radialGradient id="port" cx=".5" cy=".4" r=".6">
  <stop offset="0" stop-color="#2c3f66"/><stop offset="1" stop-color="#0b1222"/></radialGradient>
 <radialGradient id="gem" cx=".35" cy=".3" r=".75">
  <stop offset="0" stop-color="#ffd0d0"/><stop offset=".25" stop-color="#ff4a55"/>
  <stop offset=".7" stop-color="#a80f1c"/><stop offset="1" stop-color="#4a0309"/></radialGradient>
 <radialGradient id="sock" cx=".45" cy=".4" r=".7">
  <stop offset="0" stop-color="#3a2a16"/><stop offset="1" stop-color="#0e0904"/></radialGradient>
 <radialGradient id="rgem" cx=".35" cy=".3" r=".8">
  <stop offset="0" stop-color="#ffb0a8"/><stop offset=".5" stop-color="#e0262e"/><stop offset="1" stop-color="#5a040a"/></radialGradient>
 <radialGradient id="bgem" cx=".35" cy=".3" r=".8">
  <stop offset="0" stop-color="#bfe6ff"/><stop offset=".5" stop-color="#2f8fe8"/><stop offset="1" stop-color="#0a2a5e"/></radialGradient>
 <filter id="sh" x="-10%" y="-10%" width="120%" height="130%">
  <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".6"/></filter>
</defs>''')

def poly(pts):
    return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ' Z'

def marco(d, fill, ancho=2.2):
    """Contorno oscuro grueso + filo de bronce encima."""
    a(f'<path d="{d}" fill="{fill}" stroke="#1d1309" stroke-width="{ancho + 2.6}" stroke-linejoin="round"/>')
    a(f'<path d="{d}" fill="none" stroke="url(#bzh)" stroke-width="{ancho}" stroke-linejoin="round"/>')

def rombo(x, y, rx, ry, fill, borde=True):
    d = poly([(x, y - ry), (x + rx, y), (x, y + ry), (x - rx, y)])
    if borde:
        a(f'<path d="{d}" fill="url(#bz)" stroke="#1d1309" stroke-width="1.2"/>')
        d2 = poly([(x, y - ry * .55), (x + rx * .55, y), (x, y + ry * .55), (x - rx * .55, y)])
        a(f'<path d="{d2}" fill="{fill}"/>')
    else:
        a(f'<path d="{d}" fill="{fill}" stroke="#1d1309" stroke-width="1"/>')

def voluta(x, y, s, flip=1, rot=0):
    """Pequeña espiral de filigrana."""
    d = (f'M0 0 C{6*flip} -2 {10*flip} -7 {7*flip} -11 C{4*flip} -14 {0} -11 {2*flip} -8 '
         f'C{3.5*flip} -6 {6*flip} -7 {5*flip} -9')
    a(f'<g transform="translate({x} {y}) rotate({rot}) scale({s})" fill="none" stroke-linecap="round">'
      f'<path d="{d}" stroke="#1d1309" stroke-width="3.2"/><path d="{d}" stroke="url(#bzh)" stroke-width="1.6"/></g>')

a('<g filter="url(#sh)">')

# ---- brazo curvo de las gemas (detrás) ----
RG = 92
angs = [208, 182, 156, 130, 104]
p0 = angs[0] + 8; p1 = angs[-1] - 6
x0, y0 = CX + RG * math.cos(math.radians(p0)), CY + RG * math.sin(math.radians(p0))
x1, y1 = CX + RG * math.cos(math.radians(p1)), CY + RG * math.sin(math.radians(p1))
arco = f'M{x0:.1f} {y0:.1f} A{RG} {RG} 0 0 0 {x1:.1f} {y1:.1f}'
a(f'<path d="{arco}" fill="none" stroke="#1d1309" stroke-width="19" stroke-linecap="round"/>')
a(f'<path d="{arco}" fill="none" stroke="url(#bzh)" stroke-width="15" stroke-linecap="round"/>')
a(f'<path d="{arco}" fill="none" stroke="#3b2a14" stroke-width="7" stroke-linecap="round" opacity=".55"/>')
# remaches pequeños en el brazo
for ang in [(angs[i] + angs[i+1]) / 2 for i in range(4)]:
    rx_ = CX + RG * math.cos(math.radians(ang)); ry_ = CY + RG * math.sin(math.radians(ang))
    a(f'<circle cx="{rx_:.1f}" cy="{ry_:.1f}" r="2.2" fill="url(#bzr)" stroke="#1d1309" stroke-width=".8"/>')

# ---- cuerpo: placa de nombre, placa de nivel y panel de barras ----
marco(poly([(186, 70), (466, 70), (476, 80), (476, 148), (466, 158), (194, 158), (186, 150)]), 'url(#slate)', 2.4)
# línea interior decorativa del panel
a(f'<path d="{poly([(194, 76), (462, 76), (470, 84), (470, 144), (462, 152), (198, 152), (194, 148)])}" '
  'fill="none" stroke="#8d6532" stroke-width=".8" opacity=".7"/>')
marco(poly([(190, 24), (352, 24), (364, 43), (352, 62), (190, 62)]), 'url(#namepl)', 2.2)
marco(poly([(372, 24), (466, 24), (476, 33), (476, 53), (466, 62), (372, 62), (382, 43)]), 'url(#lvlpl)', 2.2)
rombo(368, 43, 9, 13, '#cfd6de')            # unión nombre / nivel (rombo plateado)
# filo brillante superior de las placas
a('<path d="M196 27.5 L350 27.5" stroke="#9fb0c2" stroke-width=".8" opacity=".35"/>')

# ranuras de las barras (vida y maná) con remates de rombo
for (y0_, y1_, g) in [(80, 110, 'url(#rgem)'), (116, 146, 'url(#bgem)')]:
    marco(f'M210 {y0_} H456 Q460 {y0_} 460 {y0_+4} V{y1_-4} Q460 {y1_} 456 {y1_} H210 '
          f'Q206 {y1_} 206 {y1_-4} V{y0_+4} Q206 {y0_} 210 {y0_} Z', '#07090c', 1.6)
    ym = (y0_ + y1_) / 2
    rombo(204, ym, 8, 13, g)
    rombo(462, ym, 8, 13, g)

# volutas de filigrana en las esquinas
voluta(470, 156, 1.0, -1, 0)
voluta(472, 30, .9, -1, 180)
voluta(196, 160, .9, 1, 0)
voluta(354, 66, .75, -1, 0)
voluta(380, 66, .75, 1, 0)

# ---- medallón ----
a(f'<circle cx="{CX}" cy="{CY}" r="{R_OUT}" fill="url(#bz)" stroke="#1d1309" stroke-width="2.5"/>')
a(f'<circle cx="{CX}" cy="{CY}" r="{R_OUT-3}" fill="none" stroke="#5d3f1a" stroke-width="1"/>')
a(f'<circle cx="{CX}" cy="{CY}" r="{R_BAND}" fill="url(#band)" stroke="#1d1309" stroke-width="1.5"/>')
# runas: trazos al azar en cajitas de 6x9, repartidas en el anillo
N = 26
for i in range(N):
    ang = 360 * i / N - 90
    rx_ = CX + 71 * math.cos(math.radians(ang)); ry_ = CY + 71 * math.sin(math.radians(ang))
    segs = []
    pts = [(-3, -4.5), (3, -4.5), (-3, 0), (3, 0), (-3, 4.5), (3, 4.5), (0, -4.5), (0, 4.5), (0, 0)]
    segs.append(((0, -4.5), (0, 4.5)) if random.random() < .6 else ((-3, -4.5), (-3, 4.5)))
    for _ in range(random.choice([1, 2, 2])):
        p, q = random.sample(pts, 2)
        segs.append((p, q))
    d = ' '.join(f'M{p[0]} {p[1]} L{q[0]} {q[1]}' for p, q in segs)
    a(f'<path transform="translate({rx_:.1f} {ry_:.1f}) rotate({ang+90:.1f})" d="{d}" '
      'stroke="#9db4d8" stroke-width="1.1" stroke-linecap="round" fill="none" opacity=".85"/>')
a(f'<circle cx="{CX}" cy="{CY}" r="{R_IN}" fill="url(#port)" stroke="#1d1309" stroke-width="5.5"/>')
a(f'<circle cx="{CX}" cy="{CY}" r="{R_IN}" fill="none" stroke="url(#bzh)" stroke-width="3.2"/>')
# remates del medallón: punta superior grande y rombos en los otros puntos cardinales
a(f'<path d="{poly([(CX, CY-R_OUT-12), (CX+10, CY-R_OUT+2), (CX, CY-R_OUT+10), (CX-10, CY-R_OUT+2)])}" '
  'fill="url(#bz)" stroke="#1d1309" stroke-width="1.4"/>')
voluta(CX - 6, CY - R_OUT + 4, .9, -1, -20)
voluta(CX + 6, CY - R_OUT + 4, .9, 1, 20)
rombo(CX, CY - R_OUT + 1, 3.2, 4.5, '#cfd6de', False)
rombo(CX + R_OUT, CY, 6, 9, '#cfd6de')
rombo(CX, CY + R_OUT, 7, 6, '#cfd6de')

# ---- engastes de gemas ----
for i, ang in enumerate(angs):
    gx = CX + RG * math.cos(math.radians(ang)); gy = CY + RG * math.sin(math.radians(ang))
    a(f'<circle cx="{gx:.1f}" cy="{gy:.1f}" r="12.5" fill="url(#bzr)" stroke="#1d1309" stroke-width="1.6"/>')
    if i < 2:
        a(f'<circle cx="{gx:.1f}" cy="{gy:.1f}" r="8.6" fill="url(#gem)" stroke="#2a0306" stroke-width="1"/>')
        a(f'<ellipse cx="{gx-2.6:.1f}" cy="{gy-3:.1f}" rx="2.6" ry="1.7" fill="#fff" opacity=".75"/>')
    else:
        a(f'<circle cx="{gx:.1f}" cy="{gy:.1f}" r="8.6" fill="url(#sock)" stroke="#2a1b0a" stroke-width="1"/>')
    print(f'gema {i+1}: centro ({gx:.1f}, {gy:.1f})', file=sys.stderr)

a('</g></svg>')
open(sys.argv[1], 'w', encoding='utf-8').write('\n'.join(o))
print('ok', file=sys.stderr)
