/* =========================================================================
   EPIC ROAD — capa cinematográfica de las pantallas fuera del juego
   (intro, carga, login, raza, creación y selección de personaje).

   No toca la lógica: solo añade capas visuales y una escena 3D de fondo.
   - Escena de fondo: el palacio de Jangan con los modelos reales del juego
     (epic/escena/escena.json + suelo.jpg, horneados con los datos de la zona).
   - En selección/creación la escena se monta DENTRO de la vista previa del
     personaje del juego (gancho window.__EPIC_ESCENA__ del bundle), así el
     personaje queda de pie en la plaza, en tiempo real.
   - En login/raza se dibuja con su propio motor (window.__EPIC_BJS__).
   - La pantalla de carga usa la última imagen de esa escena (localStorage).
   En el juego (HUD visible) todo esto se apaga.
   ========================================================================= */
(() => {
  "use strict";
  const html = document.documentElement;
  html.classList.add("epic");
  const MOVIL = html.classList.contains("son-movil") ||
    /Android|iPhone|iPad|SONAlmacen/i.test(navigator.userAgent) ||
    /[?&]movil=1/.test(location.search);
  if (MOVIL) html.classList.add("epic-movil");
  const TITULO = "Epic Road";
  const CLAVE_PORTADA = "epic.portada.v1";

  /* ---------------- Título de la pestaña ---------------- */
  const fijarTitulo = () => { if (document.title !== TITULO) document.title = TITULO; };
  fijarTitulo();
  document.addEventListener("DOMContentLoaded", () => {
    fijarTitulo();
    const t = document.querySelector("title");
    if (t) new MutationObserver(fijarTitulo).observe(t, { childList: true, characterData: true, subtree: true });
  });

  /* ---------------- Portada (última imagen de la escena) ---------------- */
  const ponerPortada = (url) => {
    if (url) html.style.setProperty("--epic-portada", `url("${url}")`);
  };
  try { ponerPortada(localStorage.getItem(CLAVE_PORTADA)); } catch (_) {}

  /* ---------------- ¿En qué pantalla estamos? ---------------- */
  let pantalla = "";
  const PANTALLAS = ["login", "raza", "crear", "sel"];
  const detectar = () => {
    const carga = document.querySelector(".loading-screen.show");
    const juego = !carga && !!document.querySelector(".hud-root");
    let p = "otra";
    if (juego) p = "juego";
    else if (document.querySelector(".race-select-panel")) p = "raza";
    else if (document.querySelector(".creation-selectors")) p = "crear";
    else if (document.querySelector(".char-list, .char-select-panel")) p = "sel";
    else if (document.querySelector(".center-screen input[type=password]")) p = "login";
    html.classList.toggle("epic-juego", juego);
    html.classList.toggle("epic-pre", !juego);
    html.classList.toggle("epic-cargando", !!carga);
    for (const n of PANTALLAS) html.classList.toggle("epic-p-" + n, p === n);
    if (p !== pantalla) { pantalla = p; alCambiar(p, !!carga); }
    else fondo.revisar(p, !!carga);
    if (carga) imagenCarga.revisar(carga);
  };

  /* ---------------- Pantalla de carga: TU imagen por mapa ----------------
     movil/mis-imagenes/carga-<mapa>.jpg (jangan, donwhang, constantinople,
     hotan, samarkand). Si no hay del mapa, carga-general.jpg o carga-mapa.jpg. Si no hay
     ninguna, queda la pantalla cinematográfica de siempre. */
  const imagenCarga = (() => {
    const existe = new Map(); // nombre -> Promise<url|null>
    let actual = "";
    const probar = (nombre) => {
      if (!existe.has(nombre)) {
        existe.set(nombre, (async () => {
          for (const ext of ["jpg", "png"]) {
            const url = "/movil/mis-imagenes/carga-" + nombre + "." + ext;
            try {
              const r = await fetch(url, { method: "HEAD", cache: "no-store" });
              const tipo = r.headers.get("content-type") || "";
              if (r.ok && tipo.startsWith("image/")) {
                const v = r.headers.get("etag") || "1";
                const u = url + "?v=" + encodeURIComponent(v);
                const img = new Image(); img.src = u; // precarga
                return u;
              }
            } catch (_) {}
          }
          return null;
        })());
      }
      return existe.get(nombre);
    };
    // Al abrir la app se preguntan todas, para que estén listas a tiempo
    for (const n of ["general", "mapa", "jangan", "donwhang", "constantinople", "hotan", "samarkand"]) probar(n);
    return {
      async revisar(pantallaCarga) {
        const lab = pantallaCarga.querySelector(".loading-label");
        const nombre = (lab ? lab.textContent : "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .toLowerCase().replace(/[^a-z0-9]+/g, "");
        if (nombre === actual) return;
        actual = nombre;
        const url = (nombre && await probar(nombre)) || await probar("general") || await probar("mapa");
        if (actual !== nombre) return;
        if (url) {
          html.style.setProperty("--epic-carga", 'url("' + url + '")');
          html.classList.add("epic-carga-imagen");
        } else {
          html.classList.remove("epic-carga-imagen");
        }
      },
    };
  })();

  /* ---------------- Capas fijas (cielo, niebla, brasas, viñeta) ---------------- */
  let capaFondo, lienzoBrasas, lienzoFondo3d;
  const crearCapas = () => {
    capaFondo = document.createElement("div");
    capaFondo.id = "epic-fondo";
    capaFondo.innerHTML =
      '<div class="epic-cielo"></div><div class="epic-sol"></div>' +
      '<canvas id="epic-fondo-3d"></canvas>' +
      '<div class="epic-rayos"></div><div class="epic-niebla n1"></div><div class="epic-niebla n2"></div>';
    document.body.prepend(capaFondo);
    lienzoFondo3d = capaFondo.querySelector("#epic-fondo-3d");

    const fx = document.createElement("div");
    fx.id = "epic-fx";
    fx.innerHTML = '<canvas id="epic-brasas"></canvas><div class="epic-vineta"></div><div class="epic-grano"></div>';
    document.body.appendChild(fx);
    lienzoBrasas = fx.querySelector("#epic-brasas");
    brasas.iniciar();
  };

  /* ---------------- Brasas / chispas que suben ---------------- */
  const brasas = (() => {
    let ctx, w = 0, h = 0, parts = [], raf = 0, ultimo = 0, ultimoLimpio = false;
    const N = MOVIL ? 26 : 60;
    const nueva = (inicio) => ({
      x: Math.random() * w,
      y: inicio ? Math.random() * h : h + 10,
      r: 0.4 + Math.random() * 1.1,
      vy: 14 + Math.random() * 38,
      vx: -6 + Math.random() * 12,
      fase: Math.random() * 6.28,
      vida: 0.55 + Math.random() * 0.45,
    });
    const medir = () => {
      const esc = MOVIL ? 0.5 : 0.75;
      w = Math.round(innerWidth * esc); h = Math.round(innerHeight * esc);
      lienzoBrasas.width = w; lienzoBrasas.height = h;
    };
    const paso = (t) => {
      raf = requestAnimationFrame(paso);
      const dt = Math.min(0.05, (t - (ultimo || t)) / 1000); ultimo = t;
      if (!html.classList.contains("epic-pre") || html.classList.contains("epic-cargando") || document.hidden) {
        if (ultimoLimpio !== true) { ctx.clearRect(0, 0, w, h); ultimoLimpio = true; }
        return;
      }
      ultimoLimpio = false;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        p.y -= p.vy * dt; p.fase += dt * 1.7;
        p.x += (p.vx + Math.sin(p.fase) * 9) * dt;
        if (p.y < -10) Object.assign(p, nueva(false));
        const alto = 1 - p.y / h;
        const a = Math.max(0, Math.min(1, p.vida * (0.35 + 0.65 * Math.sin(p.fase * 0.9) ** 2) * (1 - alto * 0.6)));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.6);
        g.addColorStop(0, `rgba(255,214,140,${a})`);
        g.addColorStop(0.35, `rgba(255,140,40,${a * 0.55})`);
        g.addColorStop(1, "rgba(255,80,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.6, 0, 6.283); ctx.fill();
      }
    };
    return {
      iniciar() {
        // En el celular no hay luces que suben: consumen batería y se ven lentas
        if (MOVIL) { lienzoBrasas.style.display = "none"; return; }
        ctx = lienzoBrasas.getContext("2d");
        medir(); parts = Array.from({ length: N }, () => nueva(true));
        addEventListener("resize", medir);
        raf = requestAnimationFrame(paso);
      },
    };
  })();

  /* ---------------- Constructor de la escena (palacio de Jangan) ---------------- */
  let datosEscena = null;
  const cargarDatos = () => datosEscena ||= fetch("/epic/escena/escena.json").then((r) => r.json());

  async function construirEscena(B, scene, { cerca = false } = {}) {
    const d = await cargarDatos();
    if (scene.isDisposed) return;
    const { medio: M, paso: P, n, alturas } = d;

    scene.fogMode = 3; // lineal
    scene.fogStart = cerca ? 34 : 70;
    scene.fogEnd = cerca ? 150 : 230;
    scene.fogColor = new B.Color3(0.36, 0.27, 0.22);
    scene.ambientColor = new B.Color3(0.35, 0.3, 0.28);

    // Sol bajo y cálido (atardecer) + relleno frío
    const sol = new B.DirectionalLight("epic_sol", new B.Vector3(0.55, -0.55, 0.62), scene);
    sol.diffuse = new B.Color3(1.0, 0.78, 0.52);
    sol.specular = new B.Color3(0.45, 0.35, 0.25);
    sol.intensity = 1.25;
    for (const l of scene.lights) {
      if (l !== sol && l.getClassName && l.getClassName() === "HemisphericLight") {
        l.intensity = 0.62;
        l.diffuse = new B.Color3(0.74, 0.76, 0.92);
        l.groundColor = new B.Color3(0.32, 0.24, 0.2);
      }
    }

    // Suelo: malla con el relieve real y la textura horneada del juego
    const suelo = B.MeshBuilder.CreateGround("epic_suelo", { width: 2 * M, height: 2 * M, subdivisions: n - 1, updatable: true }, scene);
    const pos = suelo.getVerticesData("position");
    const uv = suelo.getVerticesData("uv");
    const altura = (x, z) => {
      const gx = Math.max(0, Math.min(n - 1.001, (x + M) / P));
      const gz = Math.max(0, Math.min(n - 1.001, (z + M) / P));
      const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
      const a = alturas[j * n + i], b = alturas[j * n + i + 1];
      const c = alturas[(j + 1) * n + i], e = alturas[(j + 1) * n + i + 1];
      return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + e * fx) * fz;
    };
    for (let k = 0; k < pos.length / 3; k++) {
      const x = pos[k * 3], z = pos[k * 3 + 2];
      pos[k * 3 + 1] = altura(x, z) - 0.02;
      uv[k * 2] = (x + M) / (2 * M);
      uv[k * 2 + 1] = (z + M) / (2 * M);
    }
    suelo.updateVerticesData("position", pos);
    suelo.updateVerticesData("uv", uv);
    const ms = new B.StandardMaterial("epic_suelo_m", scene);
    const tex = new B.Texture(MOVIL ? "/epic/escena/suelo-1k.jpg" : "/epic/escena/suelo.jpg", scene);
    tex.anisotropicFilteringLevel = MOVIL ? 2 : 8;
    ms.diffuseTexture = tex;
    ms.emissiveTexture = tex;
    ms.emissiveColor = new B.Color3(0.72, 0.6, 0.52);
    ms.disableLighting = true;
    ms.specularColor = new B.Color3(0, 0, 0);
    suelo.material = ms;
    suelo.isPickable = false;
    suelo.freezeWorldMatrix();

    // Horizonte: un suelo enorme y oscuro que se funde con la niebla
    const lejos = B.MeshBuilder.CreateGround("epic_horizonte", { width: 3000, height: 3000 }, scene);
    lejos.position.y = -0.6;
    const ml = new B.StandardMaterial("epic_horizonte_m", scene);
    ml.diffuseColor = new B.Color3(0.2, 0.2, 0.13);
    ml.emissiveColor = new B.Color3(0.13, 0.12, 0.08);
    ml.specularColor = new B.Color3(0, 0, 0);
    ml.disableLighting = true;
    lejos.material = ml;
    lejos.isPickable = false;
    lejos.freezeWorldMatrix();

    // Objetos reales de la zona, agrupados por modelo
    const grupos = new Map();
    for (const o of d.objetos) {
      if (MOVIL && /^env_(flw|group_grs)/.test(o.m) && Math.hypot(o.x, o.z) > 30) continue;
      if (!grupos.has(o.m)) grupos.set(o.m, []);
      grupos.get(o.m).push(o);
    }
    const lista = [...grupos.entries()];
    // Primero lo grande (edificios), al final la hierba
    lista.sort((a, b) => (/^(bld|wall)/.test(b[0]) ? 1 : 0) - (/^(bld|wall)/.test(a[0]) ? 1 : 0));
    let i = 0;
    const trabajador = async () => {
      while (i < lista.length) {
        const [modelo, usos] = lista[i++];
        let cont;
        try { cont = await B.load(`/assets/models/static/${modelo}.glb`, scene); }
        catch (e) { console.warn("[epic] modelo", modelo, e); continue; }
        if (scene.isDisposed) return;
        for (const o of usos) {
          const nodo = new B.TransformNode("epic_" + modelo, scene);
          nodo.position.set(o.x, o.y, o.z);
          nodo.rotation.y = o.r;
          nodo.scaling.set(o.s[0], o.s[1], o.s[2]);
          const inst = cont.instantiateModelsToScene((nm) => "epic_" + nm, false, { doNotInstantiate: false });
          for (const r of inst.rootNodes) r.parent = nodo;
          for (const g of inst.animationGroups) g.start(true);
          nodo.computeWorldMatrix(true);
          for (const r of inst.rootNodes) for (const m of r.getChildMeshes(false)) {
            m.isPickable = false;
            if (!inst.animationGroups.length) m.freezeWorldMatrix();
          }
        }
      }
    };
    await Promise.all(Array.from({ length: MOVIL ? 3 : 6 }, trabajador));
  }

  /* ---------------- Imagen de portada para la pantalla de carga ---------------- */
  const capturarPortada = (lienzo, scene) => {
    try {
      if (scene && !scene.isDisposed) scene.render();
      const W = Math.min(1280, lienzo.width), H = Math.round(W * lienzo.height / lienzo.width);
      if (!W || !H) return;
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d");
      const cielo = g.createLinearGradient(0, 0, 0, H);
      cielo.addColorStop(0, "#1b1d2e"); cielo.addColorStop(0.45, "#6a4636"); cielo.addColorStop(0.62, "#c08455"); cielo.addColorStop(1, "#3a2c22");
      g.fillStyle = cielo; g.fillRect(0, 0, W, H);
      g.drawImage(lienzo, 0, 0, W, H);
      const url = c.toDataURL("image/jpeg", 0.78);
      if (url.length < 50000) return; // imagen vacía
      ponerPortada(url);
      try { localStorage.setItem(CLAVE_PORTADA, url); } catch (_) {}
    } catch (e) { /* sin portada */ }
  };

  /* ---------------- Gancho: vista previa del personaje (selección/creación) ---------------- */
  window.__EPIC_ESCENA__ = (ctx) => {
    const { engine, scene, camera, canvas } = ctx;
    canvas.classList.add("epic-lienzo");
    scene.clearColor = new ctx.Color4(0, 0, 0, 0);
    const nivel = MOVIL ? 1.35 : 1 / Math.min(window.devicePixelRatio || 1, 1.5);
    engine.setHardwareScalingLevel(nivel);
    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(canvas);
    scene.__epicRO = ro;
    requestAnimationFrame(() => engine.resize());

    // Cámara cinematográfica: un leve balanceo y respiración
    const base = { a: camera.alpha, b: camera.beta, r: camera.radius };
    camera.fov = 0.72;
    camera.minZ = 0.1; camera.maxZ = 2000;
    let t = 0, zoom = 1, desp = 1;
    scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.1, engine.getDeltaTime() / 1000);
      t += dt;
      // Selección: distancia fija con el personaje entero, casi al centro
      // (ZOOM_SEL: más grande = cámara más lejos)
      const sel = html.classList.contains("epic-p-sel");
      const ZOOM_SEL = 1.2;
      const crear = html.classList.contains("epic-p-crear");
      zoom = sel || crear ? ZOOM_SEL : 1; desp = sel ? 0.3 : 1;
      camera.alpha = base.a + Math.sin(t * 0.11) * (sel ? 0.08 : 0.2);
      camera.beta = base.b + 0.05 + Math.sin(t * 0.07) * 0.035 - (zoom - 1) * 0.06;
      camera.radius = (base.r + 0.35 + Math.sin(t * 0.09) * 0.3) * zoom;
      const pc = !MOVIL && innerWidth / innerHeight > 1.2;
      camera.targetScreenOffset.x = (MOVIL ? 1.6 : pc ? 1.3 : 0) * desp * zoom; // + = personaje a la derecha
      camera.targetScreenOffset.y = -0.12 * zoom;
    });

    const B = { ...ctx, ...(window.__EPIC_BJS__ ? window.__EPIC_BJS__() : {}) };
    construirEscena(B, scene, { cerca: true })
      .then(() => setTimeout(() => capturarPortada(canvas, scene), 1800))
      .catch((e) => console.warn("[epic] escena", e));
    scene.__epicLienzo = canvas;
    html.classList.add("epic-escena-viva");
  };
  window.__EPIC_ESCENA_FIN__ = (scene) => {
    if (scene.__epicLienzo) capturarPortada(scene.__epicLienzo, scene);
    scene.__epicRO?.disconnect();
    html.classList.remove("epic-escena-viva");
  };

  /* ---------------- Fondo 3D propio (login y raza) ---------------- */
  const fondo = (() => {
    let engine = null, scene = null, preparando = false;
    const quiere = (p, carga) => (p === "login" || p === "raza" || p === "otra") && !carga;
    const encender = () => {
      if (engine || preparando || !window.__EPIC_BJS__) return;
      preparando = true;
      const B = window.__EPIC_BJS__();
      try {
        engine = new B.Engine(lienzoFondo3d, true, { alpha: true, adaptToDeviceRatio: false, powerPreference: "high-performance" });
      } catch (e) { preparando = false; return; }
      engine.setHardwareScalingLevel(MOVIL ? 1.5 : 1 / Math.min(window.devicePixelRatio || 1, 1.25));
      scene = new B.Scene(engine);
      scene.clearColor = new B.Color4(0, 0, 0, 0);
      new B.HemisphericLight("epic_hemi", new B.Vector3(0.2, 1, 0.1), scene);
      // Plano general del palacio: un dron que avanza despacio
      const cam = new B.ArcRotateCamera("epic_cam", -Math.PI / 2, 1.4, 88, new B.Vector3(0, 9, 46), scene);
      cam.fov = 0.82; cam.minZ = 0.5; cam.maxZ = 3000;
      let t = 0;
      scene.onBeforeRenderObservable.add(() => {
        t += engine.getDeltaTime() / 1000;
        cam.alpha = -Math.PI / 2 + Math.sin(t * 0.04) * 0.38;
        cam.beta = 1.40 + Math.sin(t * 0.055) * 0.04;
        cam.radius = 84 + Math.sin(t * 0.05) * 9;
      });
      addEventListener("resize", redim);
      construirEscena(B, scene, { cerca: false }).then(() => {
        preparando = false;
        if (!scene) return;
        engine.runRenderLoop(() => { if (!document.hidden) scene.render(); });
        html.classList.add("epic-fondo-listo");
        if (!localStorage.getItem(CLAVE_PORTADA)) setTimeout(() => scene && capturarPortada(lienzoFondo3d, scene), 1500);
      }).catch(() => { preparando = false; });
    };
    const redim = () => engine && engine.resize();
    const apagar = () => {
      if (!engine) return;
      html.classList.remove("epic-fondo-listo");
      removeEventListener("resize", redim);
      const e = engine, s = scene;
      engine = null; scene = null;
      e.stopRenderLoop();
      setTimeout(() => { try { s.dispose(); e.dispose(); } catch (_) {} }, 50);
    };
    return {
      revisar(p, carga) { quiere(p, carga) ? encender() : apagar(); },
    };
  })();

  /* ---------------- Música de fondo (login, raza, selección y creación) ----------------
     Tema propio de Epic Road: "Fantasy Orchestral Theme" de Joth (CC0),
     ver epic/musica/LICENCIA.txt. Para cambiarla, reemplaza ese MP3. */
  const MUSICA_EN = ["login", "sel", "raza", "crear"];
  const musica = (() => {
    const PISTA = "/epic/musica/tema-epic-road.mp3";
    let audio = null, objetivo = 0, raf = 0;
    const volumen = () => {
      try {
        const c = JSON.parse(localStorage.getItem("mmo.settings.v1") || "{}");
        const s = c.state || c;
        const m = typeof s.masterVolume === "number" ? s.masterVolume : 0.7;
        const mu = typeof s.musicVolume === "number" ? s.musicVolume : 1;
        return Math.max(0, Math.min(1, m * mu * 0.55));
      } catch (_) { return 0.4; }
    };
    const fundido = () => {
      clearInterval(raf);
      raf = setInterval(() => {
        if (!audio) return clearInterval(raf);
        const d = objetivo - audio.volume;
        if (Math.abs(d) < 0.02) {
          audio.volume = objetivo;
          if (objetivo === 0) audio.pause();
          return clearInterval(raf);
        }
        audio.volume = Math.max(0, Math.min(1, audio.volume + Math.sign(d) * 0.02));
      }, 50);
    };
    const intentar = () => {
      if (!audio || objetivo === 0) return;
      audio.play().then(fundido).catch(() => {
        // El navegador pide un toque antes de sonar: se reintenta al primer toque
        addEventListener("pointerdown", intentar, { once: true, capture: true });
      });
    };
    return {
      sonar() {
        if (!audio) { audio = new Audio(PISTA); audio.loop = true; audio.volume = 0; audio.preload = "auto"; }
        objetivo = volumen();
        if (audio.paused) intentar(); else fundido();
      },
      callar() { if (!audio) return; objetivo = 0; fundido(); },
      estado() { return audio ? { sonando: !audio.paused, volumen: +audio.volume.toFixed(2), t: +audio.currentTime.toFixed(1) } : null; },
    };
  })();
  window.__EPIC_MUSICA__ = () => musica.estado();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) musica.callar();
    else if (MUSICA_EN.includes(pantalla)) musica.sonar();
  });

  const alCambiar = (p, carga) => {
    if (p !== "sel") html.classList.remove("epic-elegido");
    if (MUSICA_EN.includes(p)) musica.sonar(); else musica.callar();
    fondo.revisar(p, carga);
  };
  // Selección: al tocar un personaje se acerca y aparecen su nombre, Jugar y Borrar
  document.addEventListener("click", (e) => {
    if (html.classList.contains("epic-p-sel") && e.target.closest && e.target.closest(".char-card"))
      html.classList.add("epic-elegido");
  }, true);

  /* ---------------- Intro cinematográfica (una vez por sesión) ---------------- */
  const intro = () => {
    let visto = false;
    try { visto = sessionStorage.getItem("epic.intro") === "1"; sessionStorage.setItem("epic.intro", "1"); } catch (_) {}
    if (visto || /[?&]nointro=1/.test(location.search)) return;
    const el = document.createElement("div");
    el.id = "epic-intro";
    const letras = [..."EPIC ROAD"].map((c, i) =>
      c === " " ? '<span class="esp"> </span>' : `<span style="--i:${i}">${c}</span>`).join("");
    el.innerHTML =
      '<div class="franja arriba"></div><div class="franja abajo"></div>' +
      '<div class="destello"></div>' +
      `<div class="bloque"><div class="pre">UNA LEYENDA DE LA RUTA DE LA SEDA</div>` +
      `<h1 class="titulo">${letras}</h1><div class="linea"></div>` +
      `<div class="lema">Forja tu leyenda</div></div>` +
      '<div class="saltar">Toca para continuar</div>';
    document.body.appendChild(el);
    let cerrado = false;
    const cerrar = () => {
      if (cerrado) return; cerrado = true;
      el.classList.add("fuera");
      setTimeout(() => el.remove(), 1100);
    };
    el.addEventListener("pointerdown", cerrar);
    setTimeout(cerrar, 5200);
  };

  /* ---------------- Botones con el teclado abierto (celular) ----------------
     Al tocar un botón con un campo de texto activo, el teclado se cerraba al
     apoyar el dedo, la pantalla se movía y el toque terminaba fuera del botón
     (por eso «Crear» no respondía). Ahora el teclado no se cierra hasta que el
     botón recibe el toque completo. */
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest && e.target.closest(".center-screen button");
    const a = document.activeElement;
    if (!b || !a || a === b || !/^(INPUT|TEXTAREA)$/.test(a.tagName) || a.type === "checkbox") return;
    e.preventDefault();
    b.__epicCampo = a;
  }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".center-screen button");
    if (!b || !b.__epicCampo) return;
    const a = b.__epicCampo; b.__epicCampo = null;
    setTimeout(() => a.blur(), 0);
  }, true);

  /* ---------------- Arranque ---------------- */
  const arrancar = () => {
    crearCapas();
    intro();
    detectar();
    setInterval(detectar, 350);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);
  else arrancar();
})();
