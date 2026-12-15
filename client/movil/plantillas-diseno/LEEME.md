# Cómo diseñar tus propias imágenes del HUD (celular)

## La idea en 3 pasos
1. Abre la **plantilla** de la pieza que quieras cambiar (en esta carpeta, `plantilla-…png`).
2. Dibuja tu pieza **del mismo tamaño** en tu programa de diseño.
3. Expórtala como **PNG con fondo transparente** con el **nombre exacto** de la tabla.
   Guárdala en la carpeta **`client\movil\mis-imagenes\`**.

Eso es todo. El juego la detecta solo. En el celular, sal de la app y vuelve a entrar: no hace falta reiniciar el servidor ni reinstalar la APK.
Si borras tu imagen de `mis-imagenes`, esa pieza vuelve al diseño actual. Puedes cambiarlas **una por una**: las que no hayas hecho siguen como están.

## Programa recomendado
- **Photopea** (gratis, en el navegador: photopea.com) o **Photoshop**. Funcionan igual.
- **Canva** también sirve, pero exporta el PNG con **fondo transparente**, que es una opción de pago en Canva.

## Cómo usar la plantilla
1. Abre la plantilla. Ya tiene el tamaño correcto del lienzo.
2. Crea una **capa nueva debajo** de la plantilla y dibuja ahí tu pieza.
3. Al terminar, **oculta o borra la capa de la plantilla** y exporta en PNG.

Colores de las guías (no deben aparecer en tu imagen final):
- **Línea rosa punteada:** el borde del lienzo. Tu imagen mide exactamente eso.
- **Zonas rojas:** ahí el juego pone algo encima (retrato, nombre, barras, icono, mapa). Déjalas **vacías u oscuras**, sin dibujos importantes. En el minimapa esa zona debe quedar **transparente**.
- **Círculo azul:** el contorno del botón. Lo que quede fuera se ve, pero no responde al dedo.

## Tabla de piezas

| Pieza | Nombre del archivo | Tamaño (px) | Notas |
|---|---|---|---|
| Marco del personaje | `marco-personaje.png` | 960 × 400 | El juego pone encima el retrato, el nombre, el nivel, las barras y 2 maestrías (zonas rojas). |
| Relleno de la vida | `textura-vida.png` | 484 × 44 | La barra **llena**. Se va recortando por la derecha al perder vida. |
| Relleno del maná | `textura-mana.png` | 484 × 44 | Igual que la vida. |
| Anillo del minimapa | `anillo-minimapa.png` | 432 × 432 | El **círculo central de 320 px debe ser transparente**: ahí se ve el mapa. |
| Botón de ataque | `boton-ataque.png` | 300 × 300 | El botón entero: fondo y espada. |
| Fondo de habilidad | `fondo-habilidad.png` | 144 × 144 | Lo que se ve detrás del icono de cada habilidad (también en los huecos vacíos). |
| Aro de habilidad | `aro-habilidad.png` | 144 × 144 | Va **encima** del icono. El centro (zona roja) debe ser **transparente**, o tapará el icono. |
| Botón Menú | `boton-menu.png` | 300 × 96 | El juego escribe "Menu" encima, en el centro. |
| Fondo del menú abierto | `fondo-menu.png` | 240 × 240 | Se estira al tamaño del menú. Las **esquinas (60 × 60 px) no se deforman**; el borde y el centro sí se estiran. No pongas dibujos en el centro. |
| Acceso Personaje | `icono-personaje.png` | 132 × 132 | El botón entero, con su círculo y su dibujo. |
| Acceso Habilidades | `icono-habilidades.png` | 132 × 132 | Igual. |
| Acceso Inventario | `icono-inventario.png` | 132 × 132 | Igual. |
| Acceso Tienda | `icono-tienda.png` | 132 × 132 | Igual. |
| Botón del chat | `boton-chat.png` | 88 × 88 | Cuando el chat está oculto, el botón se ve más tenue. |
| Botón de System | `boton-system.png` | 88 × 88 | Igual. |
| Joystick (base) | `joystick-base.png` | 248 × 248 | Aparece donde pones el pulgar. |
| Joystick (palanca) | `joystick-palanca.png` | 104 × 104 | La bolita que se mueve. |

## Las ventanas: inventario, personaje, Item Mall y habilidades

Estas ventanas **cambian de alto** según lo que tengan dentro, así que su marco no puede ser una imagen fija: se corta en **9 trozos**.
- Las **4 esquinas** (80 × 80 en tu PNG) se quedan tal cual. Pon ahí los adornos.
- Los **4 lados** se estiran a lo largo. Que sean un borde que se pueda repetir, sin dibujos en medio.
- El **centro** se estira para hacer el fondo. Ahí el juego pone las casillas y los textos, así que hazlo liso o con una textura suave, oscuro y semitransparente.

Dibuja el marco completo en un cuadrado de 480 × 480. Las líneas azules de la plantilla marcan los cortes.

| Pieza | Archivo | Tamaño del PNG | Notas |
|---|---|---|---|
| Marco del inventario | `ventana-inventario.png` | 480 × 480 | En el juego mide 320 de ancho. |
| Marco del personaje | `ventana-personaje.png` | 480 × 480 | 320 de ancho. |
| Marco del Item Mall | `ventana-itemmall.png` | 480 × 480 | 396 de ancho. |
| Marco de habilidades | `ventana-habilidades.png` | 480 × 480 | 392 de ancho. |
| Barra del título | `titulo-ventana.png` | 640 × 64 | Común a las 4 ventanas. Se estira. El juego escribe el título a la izquierda y pone el botón cerrar a la derecha. |
| Botón cerrar | `boton-cerrar.png` | 64 × 64 | Dibuja tú la X. |
| Pestaña | `pestana.png` | 200 × 56 | Pestañas como Bag / Pet, Mall / Jade. Se estira. El juego escribe el texto. |
| Pestaña elegida | `pestana-activa.png` | 200 × 56 | La pestaña abierta en ese momento. |
| Casilla | `casilla.png` | 80 × 80 | El hueco de cada objeto o habilidad. El icono va encima, así que deja el centro limpio. |
| Botón de ventana | `boton-ventana.png` | 240 × 72 | Botones como Comprar o Usar. También va en 9 trozos, con esquinas de 24. El juego escribe el texto. |

Si quieres usar **el mismo marco en las 4 ventanas**, guarda la misma imagen con los 4 nombres.

## Pantalla de carga de cada mapa

Cuando entras a un mapa o viajas a otro, el juego muestra tu imagen a pantalla completa, con la barra de carga encima, abajo. No se dibujan luces ni textos del juego: tu imagen debe traer el título **EPIC ROAD**.

- **Tamaño:** 2400 × 1080 en **JPG**. Es una foto a pantalla completa y no necesita transparencia. Intenta que pese menos de 600 KB.
- **Plantilla:** `plantilla-carga-mapa.jpg`.
  - **Rectángulo azul:** lo que se ve en **todos** los celulares. Pon ahí el título y lo importante, porque en pantallas más cuadradas se recortan los lados.
  - **Zona roja de abajo:** ahí el juego pone la barra y el texto «Loading assets». Que sea una parte tranquila y algo oscura de tu dibujo.

| Mapa | Archivo |
|---|---|
| Jangan | `carga-jangan.jpg` |
| Donwhang | `carga-donwhang.jpg` |
| Constantinopla | `carga-constantinople.jpg` |
| Hotan | `carga-hotan.jpg` |
| Samarkand | `carga-samarkand.jpg` |
| Cualquier mapa sin imagen propia | `carga-general.jpg` |

También vale en PNG, con el mismo nombre y `.png`. Si no hay imagen del mapa ni `carga-general.jpg`, se ve la pantalla de carga de siempre.

**¿Por qué son el doble?** El juego dibuja el HUD a 720 píxeles de alto, pero la pantalla de un celular tiene muchos más. Con el doble de tamaño tu dibujo se ve nítido y no borroso.

## Consejos para que se vea profesional
- **Transparencia:** si quieres que algo se vea semitransparente, hazlo en tu diseño (opacidad de la capa) antes de exportar.
- **Contraste:** lo que va encima de la escena del juego necesita un borde o una sombra oscura suave para leerse sobre cualquier fondo.
- **Formato:** siempre **PNG**. No uses JPG: no tiene transparencia.
- **Nombre:** en minúsculas, exactamente como en la tabla. `Boton-Ataque.PNG` o `boton ataque.png` no funcionan.
- **Peso:** intenta que cada imagen pese menos de 300 KB para que cargue rápido.

## Si cambias de servidor (VPS)
Copia también la carpeta `client\movil\mis-imagenes\` al servidor nuevo.

## Volver a crear las plantillas
Si se borran, ejecuta en esta carpeta:
```
python gen_plantillas.py
```
