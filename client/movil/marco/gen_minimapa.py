"""Genera client/movil/marco/marco-minimapa.svg: anillo de bronce con runas
alrededor del minimapa (mismo estilo que el medallón del personaje).
Lienzo 216 x 216, centro 108. El hueco central (radio 80) es transparente:
ahí se ve el mapa (160 px de diámetro).
Uso:  python gen_minimapa.py marco-minimapa.svg"""
import math, random, sys

S = 216; C = S / 2
R_HOLE, R_IN, R_BAND, R_OUT = 80, 85, 97, 102
random.seed(11)
o = []; a = o.append

a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{S}" height="{S}">')
a('''<defs>
 <linearGradient id="bz" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#fbe8b8"/><stop offset=".22" stop-color="#dcb574"/>
  <stop offset=".5" stop-color="#8d6532"/><stop offset=".78" stop-color="#d2a965"/>
  <stop offset="1" stop-color="#5d3f1a"/></linearGradient>
 <linearGradient id="bzh" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#f6dfa8"/><stop offset=".45" stop-color="#a87b3e"/>
  <stop offset=".7" stop-color="#e2c07e"/><stop offset="1" stop-color="#6a4a1f"/></linearGradient>
 <radialGradient id="band" cx=".5" cy=".5" r=".5">
  <stop offset=".8" stop-color="#1b2840"/><stop offset="1" stop-color="#0d1424"/></radialGradient>
 <mask id="hueco"><rect width="100%" height="100%" fill="#fff"/>
  <circle cx="''' + f'{C}" cy="{C}" r="{R_HOLE}"' + ''' fill="#000"/></mask>
 <filter id="sh" x="-10%" y="-10%" width="120%" height="120%">
  <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000" flood-opacity=".6"/></filter>
</defs>''')

def poly(pts):
    return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ' Z'

def rombo(x, y, rx, ry, fill):
    a(f'<path d="{poly([(x, y-ry), (x+rx, y), (x, y+ry), (x-rx, y)])}" fill="url(#bz)" stroke="#1d1309" stroke-width="1.2"/>')
    a(f'<path d="{poly([(x, y-ry*.55), (x+rx*.55, y), (x, y+ry*.55), (x-rx*.55, y)])}" fill="{fill}"/>')

a('<g filter="url(#sh)" mask="url(#hueco)">')
a(f'<circle cx="{C}" cy="{C}" r="{R_OUT}" fill="url(#bz)" stroke="#1d1309" stroke-width="2.5"/>')
a(f'<circle cx="{C}" cy="{C}" r="{R_BAND}" fill="url(#band)" stroke="#1d1309" stroke-width="1.4"/>')
N = 30
for i in range(N):
    ang = 360 * i / N - 90
    if any(abs(((ang - c + 180) % 360) - 180) < 7 for c in (-90, 0, 90, 180)):
        continue                      # deja sitio a los rombos
    x = C + 91 * math.cos(math.radians(ang)); y = C + 91 * math.sin(math.radians(ang))
    pts = [(-2.6, -4), (2.6, -4), (-2.6, 0), (2.6, 0), (-2.6, 4), (2.6, 4), (0, -4), (0, 4), (0, 0)]
    segs = [((0, -4), (0, 4)) if random.random() < .6 else ((-2.6, -4), (-2.6, 4))]
    for _ in range(random.choice([1, 2, 2])):
        segs.append(tuple(random.sample(pts, 2)))
    d = ' '.join(f'M{p[0]} {p[1]} L{q[0]} {q[1]}' for p, q in segs)
    a(f'<path transform="translate({x:.1f} {y:.1f}) rotate({ang+90:.1f})" d="{d}" stroke="#9db4d8" '
      'stroke-width="1" stroke-linecap="round" fill="none" opacity=".85"/>')
a(f'<circle cx="{C}" cy="{C}" r="{(R_HOLE+R_IN)/2}" fill="none" stroke="#1d1309" stroke-width="{R_IN-R_HOLE+3}"/>')
a(f'<circle cx="{C}" cy="{C}" r="{(R_HOLE+R_IN)/2}" fill="none" stroke="url(#bzh)" stroke-width="{R_IN-R_HOLE}"/>')
a('</g>')
# rombos en los puntos cardinales (fuera de la máscara para que no se recorten)
rombo(C, C - 96, 6, 10, '#cfd6de')   # norte, plateado
rombo(C + 96, C, 6, 9, '#c9a060')
rombo(C, C + 96, 6, 9, '#c9a060')
rombo(C - 96, C, 6, 9, '#c9a060')
a('</svg>')
open(sys.argv[1], 'w', encoding='utf-8').write('\n'.join(o))
print('ok')
