# Epic Road — trabajar en equipo con GitHub

El servidor del juego corre **solo en la PC del dueño** del proyecto. Tu amigo **no instala nada**: cambia el código desde el navegador, lo sube a GitHub, y en menos de un minuto el servidor se actualiza solo. Él lo ve en su celular con la misma APK de siempre.

```
Amigo (navegador) ──sube cambios──► GitHub ──cada 30 s──► Tu PC (SERVIDOR-AUTO) ──► celulares (APK)
```

## Una sola vez: tú (dueño)

1. Crea una cuenta en <https://github.com> si no tienes.
2. Crea un repositorio **privado** vacío (sin README, sin .gitignore): botón **New repository**.
3. Pásale la dirección del repositorio a Claude para que conecte el proyecto y suba la primera versión. La primera vez, Windows abre una ventana para iniciar sesión en GitHub: inicia sesión tú.
4. Invita a tu amigo: en el repositorio, **Settings → Collaborators → Add people**, con su usuario de GitHub. Él acepta la invitación desde su correo.

## Cada vez que quieran trabajar: tú

1. Abre **`SERVIDOR-AUTO.bat`** en lugar de `BASLAT.bat`. Es el mismo servidor, pero además revisa GitHub cada 30 segundos y aplica los cambios nuevos.
2. Abre **`CLOUDFLARE.bat`** y pásale a tu amigo la dirección `https://….trycloudflare.com`. **Cambia cada vez que cierras CLOUDFLARE.bat**, así que pásasela de nuevo si lo reinicias.

Tu PC tiene que quedarse encendida con esas dos ventanas abiertas mientras él trabaja.

En la ventana de SERVIDOR-AUTO verás cada cambio que llega, con quién lo hizo y qué hizo:

- **Cambios del cliente** (`client/`: interfaz, estilos, capa móvil): se aplican sin reiniciar.
- **Cambios del servidor** (`server/`): el servidor se reinicia solo; los jugadores se desconectan unos segundos.
- Si el servidor se cae, se levanta solo a los 3 segundos.

## Tu amigo: editar sin instalar nada

1. Entra al repositorio en <https://github.com> (con su cuenta, ya invitado).
2. Pulsa la tecla **`.`** (punto). Se abre un editor de código completo en el navegador (github.dev).
3. Cambia los archivos que quiera.
4. En el icono de **Control de código fuente** (a la izquierda, el de las ramitas): escribe qué cambió y pulsa **Commit & Push**.
5. Espera unos 30 segundos y en el celular **cierra la app SON por completo y ábrela de nuevo**.

También puede trabajar con Claude en <https://claude.ai/code>, conectándolo a este repositorio: le pide los cambios en español y Claude los sube.

## Dónde está cada cosa

| Quiero cambiar… | Archivos |
|---|---|
| HUD y controles del celular | `client/movil/movil.css`, `client/movil/movil.js` |
| Imágenes propias del HUD | `client/movil/mis-imagenes/` (guía en `client/movil/plantillas-diseno/LEEME.md`) |
| Intro, login, selección y creación de personaje | `client/epic/epic.css`, `client/epic/epic.js` |
| Evento Captura la Bandera (pantallas) | `client/evento/ctf.js`, `client/evento/ctf.css` |
| Evento Captura la Bandera (reglas y premios) | `server/data/evento-ctf.json`, `server/sistem_evento-ctf.js` |
| Panel GM | `client/admin.html` |
| Datos del juego (objetos, monstruos, tiendas…) | `server/data/*.json` |

## Reglas para no pisarse

- **Avísense quién está cambiando qué.** Si los dos cambian el mismo archivo a la vez, uno de los dos tendrá que juntar las versiones.
- **No editen los dos a la vez `client/app/index-DzRqDn3Z.js`.** Es el juego compilado en un solo archivo enorme (20 MB): casi imposible de juntar a mano.
- **Cambios pequeños y frecuentes**, con un mensaje claro («Botón de ataque más grande», no «cambios»).
- **Si tú (dueño) cambias algo en tu PC, súbelo a GitHub.** Si tienes cambios sin subir en los mismos archivos que tu amigo, SERVIDOR-AUTO **no los pisa**: espera y avisa en su ventana hasta que subas lo tuyo.
- Cualquier cambio se puede deshacer: GitHub guarda el historial completo.

## Lo que no está en GitHub

No se suben, a propósito (ver `.gitignore`):

- `server/config.json` — la contraseña de tu base de datos. El modelo es `server/config.example.json`.
- Los respaldos `.bak` de la base de datos, la llave de firma de la APK y `mobile/`.
- Lo que se genera solo: `node_modules`, `.br`/`.gz`, registros y la compilación de Android.
- `respaldo-movil/`: las copias a mano de antes. El historial de Git las sustituye.

Los cambios de la base de datos (tablas, procedimientos) se guardan como scripts `.sql` en `DATABASE/QUERY/` para que viajen por GitHub; se aplican a mano en SQL Server.
