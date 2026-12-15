/* ==========================================================================
   SON · Capa móvil (versión 2: HUD original)
   --------------------------------------------------------------------------
   Script clásico que se carga ANTES del bundle del juego (ver index.html).
   No modifica la lógica del juego. Solo en móvil:

   1. Pantalla completa sin bandas negras: el juego mantiene su alto de 720
      píxeles (el HUD original queda donde siempre), pero el ancho se ajusta
      a la forma de la pantalla del teléfono (window.__SON_VP__).
   2. Marca en <html> en qué pantalla estamos (inicio o juego) para que
      /movil/movil.css agrande y adapte login, raza, creación y selección.
   3. Teclado del móvil: al escribir en el login, el formulario sube para que
      el teclado no lo tape.
   4. Botón «atrás» de Android = tecla Escape del juego (lo usa la APK).
   5. Toques sobre la escena 3D (no tapa el HUD: solo actúa si el dedo
      empieza sobre el mundo):
        · mitad izquierda + arrastrar → joystick casi invisible (caminar),
        · mitad derecha  + arrastrar → girar la cámara (como el botón
          derecho del ratón en el PC),
        · toque corto en cualquier lado → lo de siempre (ir / atacar).

   Activación: pantalla táctil, APK (Capacitor) o ?movil=1.
   Desactivar en un dispositivo: abrir el juego con ?movil=0.
   ========================================================================== */
(() => {
  "use strict";
  const ls = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  };
  const q = new URLSearchParams(location.search);
  if (q.has("movil")) ls("son.movil", q.get("movil") === "0" ? "0" : "1");
  const pref = ls("son.movil");
  const tactil = (window.matchMedia && matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window;
  const enApk = !!window.Capacitor || /SONMovil/.test(navigator.userAgent);
  if (pref === "0" || (pref !== "1" && !tactil && !enApk)) return;

  const html = document.documentElement;
  html.classList.add("son-movil");
  // En el celular, los efectos de habilidades se preparan en segundo plano
  // después de entrar al mundo (no retienen la pantalla "Loading assets").
  window.__SON_FX_FONDO__ = true;
  // Texturas del suelo a 256 px en el celular (4 veces menos trabajo y memoria).
  window.__SON_TILE__ = 256;

  /* APK con almacén nativo (marca SONAlmacen): la app de Android guarda y
     entrega los recursos /assets/* desde su memoria interna, verificados por
     sha256. El almacén del navegador (service worker + CacheStorage) era muy
     lento en el celular, así que en esa APK se apaga:
       - no se registra el service worker (el juego sigue "solo red", y la red
         la atiende la app),
       - se borra la copia antigua "game-assets" (libera hasta 1,4 GB),
       - la caché "game-assets" pasa a ser vacía y sin escritura, para que el
         actualizador no duplique nada en el navegador. */
  if (/SONAlmacen\//.test(navigator.userAgent)) {
    window.__SON_ALMACEN__ = true;
    const sw = navigator.serviceWorker;
    if (sw) {
      try { sw.register = () => Promise.reject(new Error("SON: almacén nativo")); } catch (_) {}
      sw.getRegistrations().then((regs) => {
        if (!regs.length) return;
        Promise.all(regs.map((r) => r.unregister())).then(() => {
          // Si la página aún la controla el service worker, recargar una vez.
          if (sw.controller && !sessionStorage.getItem("son.sinSW")) {
            sessionStorage.setItem("son.sinSW", "1");
            location.reload();
          }
        });
      }).catch(() => {});
    }
    if (window.caches) {
      const abrirReal = caches.open.bind(caches);
      caches.delete("game-assets").catch(() => {});
      const vacia = {
        match: () => Promise.resolve(undefined),
        matchAll: () => Promise.resolve([]),
        keys: () => Promise.resolve([]),
        put: () => Promise.resolve(),
        add: () => Promise.resolve(),
        addAll: () => Promise.resolve(),
        delete: () => Promise.resolve(false),
      };
      caches.open = (nombre) => (nombre === "game-assets" ? Promise.resolve(vacia) : abrirReal(nombre));
    }
  }


  /* ---------------- 1. Pantalla completa, alto original 720 ---------------- */
  const ALTO = 720;
  const vp = [{ w: 1280, h: ALTO }];
  const ajustar = () => {
    const w = innerWidth || 1, h = innerHeight || 1;
    vp[0].h = ALTO;
    // Nunca más estrecho que el diseño original (1280): en vertical o en
    // tabletas 4:3 se mantiene 1280 y el juego centra como siempre.
    vp[0].w = Math.max(1280, Math.round((ALTO * w) / h));
  };
  ajustar();
  window.__SON_VP__ = vp;
  addEventListener("resize", ajustar); // antes que el del juego

  /* ---------------- 1b. Gráficos ligeros para el móvil ----------------
     El motor 3D multiplica la resolución por la densidad de la pantalla
     (≈3 en un teléfono): dibujaba unos 10 millones de píxeles por imagen.
     Aquí el juego ve densidad 1, así dibuja a su resolución lógica
     (≈1600×720), unas 9 veces menos trabajo para la tarjeta gráfica.
     Para probar otro valor: localStorage "son.dpr" = 1.25, 1.5…            */
  const dprReal = window.devicePixelRatio || 1;
  const dprPedido = parseFloat(ls("son.dpr"));
  const dprJuego = Math.min(dprReal, dprPedido > 0 ? dprPedido : 1);
  try {
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: () => dprJuego });
  } catch (e) {}

  /* Una sola vez: sombras ligeras, sin filtro de suavizado extra y distancia
     de visión media. Después se respeta lo que el jugador elija en Opciones. */
  if (ls("son.graficosMovil") !== "1") {
    let s = null;
    try { s = JSON.parse(ls("mmo.settings.v1") || "null"); } catch (e) {}
    if (!s || typeof s !== "object") s = { presetIndex: 0 };
    s.v = Math.max(15, s.v || 0);
    s.fxFidelity = false;   // sombras 256 en vez de 4096
    s.imgEnhance = false;   // sin FXAA/MSAA extra
    s.viewDistanceIdx = 2;  // 3500 de 7500
    ls("mmo.settings.v1", JSON.stringify(s));
    ls("son.graficosMovil", "1");
  }

  /* ---------------- 4. Atrás = Escape ---------------- */
  window.__SON_ATRAS__ = () => {
    for (const tipo of ["keydown", "keyup"]) {
      window.dispatchEvent(new KeyboardEvent(tipo, { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    }
  };

  /* ---------------- 2. ¿Inicio o juego? ---------------- */
  // En cuanto existe el HUD (aunque la pantalla de carga aún se esté
  // desvaneciendo) ya se aplica el diseño móvil: así nunca se ve el HUD viejo.
  const vigilar = () => {
    const enJuego = !!document.querySelector(".hud-root .char-frame");
    html.classList.toggle("son-enjuego", enJuego);
    html.classList.toggle("son-inicio", !enJuego);
  };
  setInterval(vigilar, 600);
  (document.body ? Promise.resolve() : new Promise((ok) => addEventListener("DOMContentLoaded", ok)))
    .then(() => {
      let pend = false;
      new MutationObserver(() => {
        if (pend) return; pend = true;
        requestAnimationFrame(() => { pend = false; vigilar(); });
      }).observe(document.body, { childList: true, subtree: true });
    });

  /* Botones para ocultar/mostrar el chat y el panel System.
     Se recuerdan entre partidas y siguen al panel aunque se mueva. */
  const botonOcultar = (clase, panelSel, clave, icono, orden) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "son-ocultar";
    b.dataset.cual = orden === 0 ? "chat" : "system";
    const pintar = () => {
      const oculto = html.classList.contains(clase);
      b.textContent = oculto ? icono : "✕";
      b.title = oculto ? "Mostrar" : "Ocultar";
    };
    if (localStorage.getItem(clave) === "1") html.classList.add(clase);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      const oculto = html.classList.toggle(clase);
      try { localStorage.setItem(clave, oculto ? "1" : "0"); } catch (_) {}
      pintar();
    });
    // Dos círculos fijos abajo a la izquierda: chat (0) y System (1).
    const colocar = () => {
      b.style.left = (14 + orden * 56) + "px";
      b.style.top = "auto";
      b.style.bottom = "26px";
    };
    pintar();
    (document.body ? Promise.resolve() : new Promise((ok) => addEventListener("DOMContentLoaded", ok)))
      .then(() => document.body.appendChild(b));
    setInterval(colocar, 500);
  };
  botonOcultar("son-chat-oculto", ".hud-root .chat-panel", "son.chatOculto", "💬", 0);
  botonOcultar("son-sys-oculto", ".hud-root .system-panel", "son.sysOculto", "ℹ", 1);

  /* Que la pantalla del juego no se desplace al tocar un botón del HUD:
     al recibir el foco, el navegador "acercaba" el botón desplazando los
     contenedores del juego (se movía todo). Se devuelven a su sitio al
     instante. Los paneles con lista (chat, ventanas) no se tocan. */
  const FIJOS = ".viewport-stage, .viewport-box, .hud-root, .bottom-bar, .slot-row, .bar-tray";
  document.addEventListener("scroll", (e) => {
    const t = e.target;
    if (!html.classList.contains("son-enjuego")) return;
    if (t === document || t === document.documentElement || t === document.body) {
      if (scrollX || scrollY) scrollTo(0, 0);
      return;
    }
    if (t && t.matches && t.matches(FIJOS) && (t.scrollTop || t.scrollLeft)) {
      t.scrollTop = 0; t.scrollLeft = 0;
    }
  }, true);
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (html.classList.contains("son-enjuego") && t && t.closest &&
        t.closest(".bottom-bar .bar-slot, .bar-cluster .k-menubtn, .bar-cluster .menu-toggle")) {
      t.blur();
    }
  });

  /* Pantallas de inicio: si el panel no cabe (pantallas casi cuadradas),
     se reduce lo justo para que quepa entero. Nunca se agranda. */
  const encajarInicio = () => {
    if (!html.classList.contains("son-inicio")) return;
    for (const p of document.querySelectorAll(".center-screen > .panel")) {
      const hijos = [...p.children];
      hijos.forEach((h) => (h.style.zoom = ""));
      const z = Math.min(1, p.clientWidth / (p.scrollWidth || 1), p.clientHeight / (p.scrollHeight || 1));
      if (z < 0.995)
        hijos.forEach((h) => {
          const base = parseFloat(getComputedStyle(h).zoom) || 1; // zoom propio del CSS
          h.style.zoom = (base * z * 0.98).toFixed(3);
        });
    }
  };
  setInterval(encajarInicio, 500);

  /* ---------------- 5. Joystick y cámara ---------------- */
  const lienzo = () => document.querySelector(".viewport-box > div > canvas") || document.querySelector(".viewport-box canvas");
  const pe = (tipo, x, y, extra) =>
    new PointerEvent(tipo, { bubbles: true, cancelable: true, clientX: x, clientY: y, isPrimary: true, ...extra });
  const tocar = (x, y) => {
    const c = lienzo();
    if (!c) return;
    const o = { pointerId: 31, pointerType: "touch", button: 0, buttons: 1 };
    c.dispatchEvent(pe("pointerdown", x, y, o));
    c.dispatchEvent(pe("pointerup", x, y, { ...o, buttons: 0 }));
  };
  const UMBRAL = 12; // px que hay que arrastrar para que no sea un toque
  const R = 50; // recorrido del joystick
  const SENS_CAM = 1.6; // sensibilidad de giro con el dedo

  const joy = document.createElement("div");
  joy.id = "son-joy";
  joy.innerHTML = '<div id="son-joy-pomo"></div>';
  const montarJoy = () => document.body && !joy.isConnected && document.body.appendChild(joy);

  let dedo = null; // { id, modo: 'espera'|'joy'|'cam', x0, y0, ... }
  let timerJoy = 0;
  const pasoJoy = () => {
    if (!dedo || dedo.modo !== "joy") return;
    const m = Math.hypot(dedo.dx, dedo.dy) / R;
    if (m < 0.25) return;
    const c = lienzo();
    if (!c) return;
    const r = c.getBoundingClientRect();
    const px = r.left + r.width * 0.5, py = r.top + r.height * 0.56; // pies del personaje
    const d = r.height * (0.12 + 0.16 * Math.min(1, m));
    tocar(px + (dedo.dx / (m * R)) * d, py + (dedo.dy / (m * R)) * d * 0.8);
  };

  const enEscena = (e) => {
    const c = lienzo();
    return c && e.target === c && html.classList.contains("son-enjuego");
  };
  const valido = (e) => e.isTrusted || window.__SON_PRUEBA__ === true;

  addEventListener("pointerdown", (e) => {
    if (!valido(e) || e.pointerType !== "touch" || e.pointerId === 31) return;
    if (dedo || !enEscena(e)) return;
    // Retenemos el toque hasta saber si es toque corto o arrastre.
    e.stopImmediatePropagation();
    e.preventDefault();
    dedo = { id: e.pointerId, modo: "espera", x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY,
             izq: e.clientX < innerWidth * 0.5, dx: 0, dy: 0, cx: 0, cy: 0 };
  }, true);

  addEventListener("pointermove", (e) => {
    if (!dedo || e.pointerId !== dedo.id || !valido(e)) return;
    e.stopImmediatePropagation();
    const mx = e.clientX - dedo.x0, my = e.clientY - dedo.y0;
    if (dedo.modo === "espera" && Math.hypot(mx, my) > UMBRAL) {
      if (dedo.izq) {
        dedo.modo = "joy";
        montarJoy();
        joy.style.left = dedo.x0 + "px";
        joy.style.top = dedo.y0 + "px";
        joy.classList.add("activo");
        timerJoy = setInterval(pasoJoy, 170);
      } else {
        dedo.modo = "cam";
        const c = lienzo();
        dedo.cx = dedo.x0; dedo.cy = dedo.y0;
        if (c) c.dispatchEvent(pe("pointerdown", dedo.cx, dedo.cy, { pointerId: 32, pointerType: "mouse", button: 2, buttons: 2 }));
      }
    }
    if (dedo.modo === "joy") {
      let x = mx, y = my;
      const m = Math.hypot(x, y);
      if (m > R) { x = (x / m) * R; y = (y / m) * R; }
      const antes = Math.hypot(dedo.dx, dedo.dy) / R;
      dedo.dx = x; dedo.dy = y;
      joy.firstChild.style.transform = `translate(${x}px, ${y}px)`;
      if (antes < 0.25 && m / R >= 0.25) pasoJoy();
    } else if (dedo.modo === "cam") {
      dedo.cx += (e.clientX - dedo.lx) * SENS_CAM;
      dedo.cy += (e.clientY - dedo.ly) * SENS_CAM;
      window.dispatchEvent(pe("pointermove", dedo.cx, dedo.cy, { pointerId: 32, pointerType: "mouse", button: -1, buttons: 2 }));
    }
    dedo.lx = e.clientX; dedo.ly = e.clientY;
  }, true);

  const soltar = (e) => {
    if (!dedo || e.pointerId !== dedo.id || !valido(e)) return;
    e.stopImmediatePropagation();
    const d = dedo;
    dedo = null;
    if (d.modo === "espera") {
      if (e.type === "pointerup") tocar(d.x0, d.y0); // toque corto normal
    } else if (d.modo === "joy") {
      clearInterval(timerJoy);
      joy.classList.remove("activo");
      joy.firstChild.style.transform = "";
      joy.style.left = ""; joy.style.top = ""; // vuelve a su sitio de reposo (abajo a la izquierda)
      // Frenar: un toque muy corto delante del personaje.
      const m = Math.hypot(d.dx, d.dy);
      const c = lienzo();
      if (c && m / R >= 0.25) {
        const r = c.getBoundingClientRect();
        const k = r.height * 0.035;
        tocar(r.left + r.width * 0.5 + (d.dx / m) * k, r.top + r.height * 0.56 + (d.dy / m) * k * 0.8);
      }
    } else if (d.modo === "cam") {
      window.dispatchEvent(pe("pointerup", d.cx, d.cy, { pointerId: 32, pointerType: "mouse", button: 2, buttons: 0 }));
    }
  };
  addEventListener("pointerup", soltar, true);
  addEventListener("pointercancel", soltar, true);

  /* ---------------- 5b. Botón de ataque básico (hueco M vacío) ----------------
     Si el hueco M no tiene nada asignado, tocarlo hace el ataque básico al
     objetivo seleccionado; si no hay objetivo, primero elige el más cercano.
     Con una habilidad u objeto en M, funciona como siempre. */
  addEventListener("click", (e) => {
    const m = e.target && e.target.closest && e.target.closest(".bottom-bar .bar-slot-m");
    if (!m || m.querySelector("img") || !html.classList.contains("son-enjuego")) return;
    if (typeof window.__SON_ATACAR__ === "function") window.__SON_ATACAR__();
  }, true);

  /* ---------------- 3. Teclado ---------------- */
  const esCampo = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA");
  // En horizontal el teclado tapa más de media pantalla: en las pantallas de
  // inicio se sube el contenido hasta que el campo quede arriba.
  const pantalla = () => document.querySelector(".center-screen");
  const bajar = () => {
    html.classList.remove("son-teclado");
    const c = pantalla();
    if (c) c.style.translate = "";
  };
  document.addEventListener("focusin", (e) => {
    if (!esCampo(e.target) || e.target.type === "checkbox") return;
    html.classList.add("son-teclado");
    const c = pantalla();
    if (!c || !html.classList.contains("son-inicio")) return;
    c.style.translate = "";
    const r = e.target.getBoundingClientRect();
    const limite = innerHeight * 0.38; // zona visible sobre el teclado
    if (r.bottom > limite) {
      const caja = document.querySelector(".viewport-box");
      const s = caja ? caja.getBoundingClientRect().height / ALTO : 1;
      const subir = (r.top - 12) / (s || 1);
      c.style.translate = `0 ${-Math.round(subir)}px`;
    }
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => { if (!esCampo(document.activeElement)) bajar(); }, 150);
  });

  /* ---------------- 6. Estilo al día sin reiniciar ----------------
     Android deja la app abierta en segundo plano y al volver no recarga
     la página. Cada vez que la app vuelve al frente (y cada 2 min) se
     pregunta al servidor si movil.css cambió (ETag); si cambió, solo se
     recarga la hoja de estilo. El juego y la conexión no se tocan. */
  let etagCss = null;
  async function revisarEstilo() {
    try {
      const r = await fetch("/movil/movil.css", { method: "HEAD", cache: "no-store" });
      const et = r.headers.get("etag") || r.headers.get("last-modified");
      if (!et) return;
      if (etagCss && et !== etagCss) {
        const link = document.querySelector('link[rel="stylesheet"][href*="/movil/movil.css"]');
        if (link) link.href = "/movil/movil.css?v=" + Date.now();
      }
      etagCss = et;
    } catch (_) { /* sin red: se reintenta luego */ }
  }
  /* ---------------- 7. Tus imágenes (movil/mis-imagenes/) ----------------
     Por cada pieza del HUD se pregunta si existe su PNG en la carpeta
     movil/mis-imagenes/. Si existe, se marca <html class="mi-NOMBRE"> y se
     pasa la imagen en la variable --mi-NOMBRE (con su versión, para que al
     reemplazarla se vea la nueva). Si no existe, queda el diseño actual. */
  const MIS_PIEZAS = [
    "marco-personaje", "textura-vida", "textura-mana",
    "anillo-minimapa", "boton-ataque", "fondo-habilidad", "aro-habilidad",
    "boton-menu", "fondo-menu",
    "icono-personaje", "icono-habilidades", "icono-inventario", "icono-tienda",
    "boton-chat", "boton-system", "joystick-base", "joystick-palanca",
    "ventana-inventario", "ventana-personaje", "ventana-itemmall", "ventana-habilidades",
    "titulo-ventana", "boton-cerrar", "pestana", "pestana-activa", "casilla", "boton-ventana",
  ];
  const misVersion = {};
  async function revisarMisImagenes() {
    await Promise.all(MIS_PIEZAS.map(async (n) => {
      const url = "/movil/mis-imagenes/" + n + ".png";
      let v = null;
      try {
        const r = await fetch(url, { method: "HEAD", cache: "no-store" });
        const tipo = r.headers.get("content-type") || "";
        if (r.ok && tipo.startsWith("image/")) v = r.headers.get("etag") || r.headers.get("last-modified") || "1";
      } catch (_) { return; } // sin red: se deja como esté
      if (v === misVersion[n]) return;
      misVersion[n] = v;
      if (v) {
        // Se descarga ya, para que esté lista antes de que aparezca el HUD
        const img = new Image(); img.src = url + "?v=" + encodeURIComponent(v);
        (window.__SON_PRECARGA__ = window.__SON_PRECARGA__ || []).push(img);
        html.style.setProperty("--mi-" + n, 'url("' + url + "?v=" + encodeURIComponent(v) + '")');
        html.classList.add("mi-" + n);
      } else {
        html.classList.remove("mi-" + n);
        html.style.removeProperty("--mi-" + n);
      }
    }));
  }

  const revisarTodo = () => { revisarEstilo(); revisarMisImagenes(); };
  revisarTodo();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) revisarTodo(); });
  setInterval(revisarTodo, 120000);

})();
