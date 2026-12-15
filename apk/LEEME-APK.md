# SON en Android: APK + adaptación móvil

## Arquitectura elegida (y por qué)

**APK ligera de Capacitor que abre el juego desde tu servidor, más una capa móvil dentro del propio juego.**

- La APK pesa unos pocos MB. Contiene solo un lanzador (pantalla «JUGAR» con la dirección del servidor) y ajustes nativos:
  - pantalla completa inmersiva y uso del notch;
  - horizontal fija;
  - pantalla siempre encendida;
  - botón «atrás» que cierra ventanas del juego;
  - aceleración por hardware.
- El juego (código y 1,4 GB de recursos) se descarga del servidor. Se guarda en el móvil con el sistema que ya tiene el juego (service worker + manifest sha256): tras la primera partida, los recursos cargan desde el teléfono.
- **Cada vez que actualizas el servidor, todos los móviles se actualizan solos.** No hay que recompilar ni reinstalar la APK.
- La capa móvil (`client/movil/`) solo actúa en el celular:
  - **Pantalla completa** sin bandas negras. El HUD es el **original**, un poco más transparente.
  - **Login, registro, raza, creación y selección de personaje** ocupan toda la pantalla, con botones y textos grandes. Al escribir, la pantalla sube para que el teclado no tape el campo.
  - **Mitad izquierda de la escena:** si arrastras el dedo, aparece el joystick (casi invisible) y el personaje camina.
  - **Mitad derecha de la escena:** si arrastras el dedo, **gira la cámara**.
  - **Toque corto:** funciona como siempre (ir o atacar).
  - El tema «Velo», que no te gustó, está guardado en `respaldo-movil/tema-velo-descartado/`.

## Qué quedó instalado (sin permisos de administrador)

| Herramienta | Dónde |
|---|---|
| JDK 21 (Microsoft OpenJDK) | `C:\Users\krat0z\android-dev\jdk-21` |
| Android SDK (platform 36, build-tools 36, platform-tools/adb) | `C:\Users\krat0z\android-dev\sdk` |
| Capacitor 9.2 | `apk\node_modules` |
| Gradle | se descarga solo en `C:\Users\krat0z\.gradle` |

No necesitas Android Studio. Si algún día quieres el editor visual, instálalo y abre la carpeta `apk\android`.

## 1. Requisito del servidor: HTTPS

El juego usa service worker y Cache Storage, que **solo funcionan en HTTPS** (o en `localhost`). Elige una opción:

- **Para probar ya:** tu `NGROK.bat`. Te da una dirección `https://xxxx.ngrok-free.app`; esa es la que se escribe en la app.
- **Para jugar de verdad:** un dominio propio con certificado (por ejemplo Caddy o nginx con Let's Encrypt delante del puerto 3000). Así la dirección no cambia.

Con `http://192.168.x.x:3000` en la red local el juego **no** podría guardar recursos. Por eso se recomienda HTTPS.

## 2. Compilar la APK

```powershell
cd "C:\Users\krat0z\Desktop\titatium game\apk"
$env:JAVA_HOME="C:\Users\krat0z\android-dev\jdk-21"; $env:ANDROID_HOME="C:\Users\krat0z\android-dev\sdk"
npx cap sync android
python empaquetar_recursos.py
cd android; .\gradlew.bat assembleDebug
```

`empaquetar_recursos.py` mete los recursos del juego (`client\assets`, unos 1,3 GB) **dentro de la APK**, en `android\app\paquete\r\`. La APK pesa entonces alrededor de 1 GB, pero el celular ya no tiene que descargar nada. Si un recurso cambia en el servidor (otra huella sha256), la app descarga solo ese. Vuelve a ejecutar el script antes de compilar cuando cambien muchos recursos.

El resultado queda en `apk\android\app\build\outputs\apk\debug\app-debug.apk`.

Solo hay que recompilar si cambias el lanzador (`apk\www`) o la parte nativa. Los cambios del juego o del HUD van en el servidor.

## 3. Instalar en el teléfono

Elige una de estas dos vías:

- **Por cable:**
  1. Activa «Opciones de desarrollador → Depuración USB» en el móvil.
  2. Ejecuta:
     ```powershell
     & "C:\Users\krat0z\android-dev\sdk\platform-tools\adb.exe" install -r "C:\Users\krat0z\Desktop\titatium game\apk\android\app\build\outputs\apk\debug\app-debug.apk"
     ```
- **Sin cable:** copia `app-debug.apk` al móvil (Drive, WhatsApp, USB), ábrelo y permite «instalar apps desconocidas».

Al abrirla, escribe la dirección HTTPS de tu servidor y pulsa **JUGAR**. La recuerda para las siguientes veces. Para cambiarla, usa «Cambiar servidor».

## 4. Ajustes útiles

- **Calidad gráfica:** el juego dibuja a 720 px de alto, como en el PC. Si va lento, baja «3D render scale» en las opciones del juego.
- **Desactivar la capa móvil en un dispositivo:** abre el juego con `?movil=0`. Con `?movil=1` se fuerza, por ejemplo para probarla en el PC.
- **Depurar en el móvil:** abre `chrome://inspect` en el PC con el teléfono conectado por USB.

## 5. Archivos que se tocaron del juego

| Archivo | Cambio |
|---|---|
| `client/index.html` | `viewport-fit=cover` y carga de `/movil/movil.css` y `/movil/movil.js` |
| `client/app/index-DzRqDn3Z.js` | **un único cambio:** `YZ=[…]` → `YZ=window.__SON_VP__\|\|[…]` (la lista de resoluciones; en escritorio no cambia nada) |
| `client/movil/movil.css` | nuevo: pantallas de inicio a pantalla completa y transparencia del HUD |
| `client/movil/movil.js` | nuevo: pantalla completa, joystick, giro de cámara y teclado |

Copias originales: `respaldo-movil\client\`. Para deshacer todo, copia esos archivos encima y ejecuta `node server\gen_sikistir.mjs`.

**Importante:** si recompilas el cliente (un `index-*.js` nuevo), vuelve a aplicar el cambio de `YZ=` y la carga de `/movil/` en `index.html`, y luego ejecuta `node server\gen_sikistir.mjs`.

## Publicar en Google Play (más adelante)

Hace falta una APK/AAB **firmada en modo release**: un keystore propio y `gradlew bundleRelease`. Google puede pedir que la app aporte algo más que una web. El lanzador, el modo inmersivo y los controles nativos ayudan, pero no está garantizado.
