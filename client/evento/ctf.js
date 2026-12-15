/* Epic Road — interfaz del evento "Captura la Bandera".
 *
 * El servidor manda tramas 'son.ctf' (estado) y 'son.ctf.info' (ventana del
 * NPC) por la misma conexion del juego; el juego las ignora. Aqui:
 *   - se observan envolviendo window.WebSocket ANTES de que arranque el
 *     juego (este script va antes del paquete en index.html);
 *   - se pinta: inscripcion, ventana del NPC, cuenta atras, marcador,
 *     momentos grandes (robo, captura, rachas...), feed de bajas y resultado;
 *   - suena: musica de guerra (evento/musica/), cuernos y tambores
 *     sintetizados con WebAudio (no necesitan archivos);
 *   - se le dice al juego a quien se puede atacar (window.__SON_PVP__) y
 *     que NPC abre la ventana del evento (window.__SON_NPC_EVENTO__).
 */
(function () {
  "use strict";
  if (window.__SON_CTF__) return;
  window.__SON_CTF__ = true;

  var Nativo = window.WebSocket;
  if (!Nativo) return;
  var socket = null;
  var estado = { fase: "inactivo" };
  var desfase = 0;
  var rivales = new Set();
  var npcs = new Set(["npc_ch_fortress_official"]);
  var minimizado = false;
  var listaAbierta = false;
  var raiz = null, capaFx = null, feedEl = null, ventana = null;
  var reloj = null;
  var ultimoMomento = -1;
  var infoNpc = null;

  var MUSICA = { batalla: "/evento/musica/batalla.mp3", victoria: "/evento/musica/victoria.wav" };

  /* ---------------------------------------------------------- conexion */
  function SonWS(url, protocolos) {
    var ws = protocolos === undefined ? new Nativo(url) : new Nativo(url, protocolos);
    socket = ws;
    ws.addEventListener("message", function (ev) {
      if (typeof ev.data !== "string" || ev.data.indexOf("son.ctf") === -1) return;
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      var lista = m && m.t ? [m] : (m && Array.isArray(m.d) ? m.d : []);
      lista.forEach(function (x) {
        if (!x) return;
        if (x.t === "son.ctf") recibir(x.d);
        else if (x.t === "son.ctf.info") abrirVentana(x.d);
      });
    });
    ws.addEventListener("close", function () {
      if (socket === ws) { socket = null; recibir({ fase: "inactivo" }); cerrarVentana(); }
    });
    return ws;
  }
  SonWS.prototype = Nativo.prototype;
  ["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach(function (k) { SonWS[k] = Nativo[k]; });
  window.WebSocket = SonWS;

  function enviar(t, d) {
    if (!socket || socket.readyState !== 1) return false;
    socket.send(JSON.stringify({ t: t, d: d || {} }));
    return true;
  }

  /* Lo consulta el juego (parche en el paquete) al tocar un NPC. */
  window.__SON_NPC_EVENTO__ = function (id) { return !!id && npcs.has(id); };
  window.__SON_ABRIR_EVENTO__ = function () {
    sonido.desbloquear();
    abrirVentana(null);
    enviar("son.ctf.info");
  };

  /* ---------------------------------------------------------- utilidades */
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function mmss(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function ahoraSrv() { return Date.now() + desfase; }
  function restante() { return (estado.fin || 0) - ahoraSrv(); }
  function oro(n) { return Number(n || 0).toLocaleString("es-MX"); }

  var NOMBRE = { rojo: "Rojo", azul: "Azul" };
  var BANDERA = { rojo: "bandera roja", azul: "bandera azul" };
  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

  function bandera(eq, est) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "ctf-flag ctf-flag-" + eq + " ctf-flag-" + (est || "base"));
    svg.setAttribute("aria-hidden", "true");
    var asta = document.createElementNS(ns, "path");
    asta.setAttribute("d", "M5 2.5v19");
    asta.setAttribute("class", "ctf-asta");
    var tela = document.createElementNS(ns, "path");
    tela.setAttribute("d", "M5.8 3.5c3.6-1.6 6.2 1.6 10.3 0.2l2.4-0.8-1.6 5.3 1.6 5.2c-4.1 1.6-6.7-1.6-10.3 0l-2.4 0.6z");
    tela.setAttribute("class", "ctf-tela");
    svg.appendChild(asta);
    svg.appendChild(tela);
    return svg;
  }

  function cuando(ts) {
    if (!ts) return "";
    var f = new Date(ts - desfase), hoy = new Date();
    var hora = f.getHours() + ":" + String(f.getMinutes()).padStart(2, "0");
    var dias = Math.round((new Date(f.getFullYear(), f.getMonth(), f.getDate()) - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
    if (dias === 0) return "hoy a las " + hora;
    if (dias === 1) return "mañana a las " + hora;
    return "el " + DIAS[f.getDay()] + " a las " + hora;
  }

  /* -------------------------------------------------------------- sonido */
  var sonido = (function () {
    var ac = null;
    function ajustes() {
      try {
        var c = JSON.parse(localStorage.getItem("mmo.settings.v1") || "{}");
        var s = c.state || c;
        return {
          master: typeof s.masterVolume === "number" ? s.masterVolume : 0.7,
          sfx: typeof s.sfxVolume === "number" ? s.sfxVolume : 1,
          musica: typeof s.musicVolume === "number" ? s.musicVolume : 1,
        };
      } catch (e) { return { master: 0.7, sfx: 1, musica: 1 }; }
    }
    function ctx() {
      if (!ac) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ac = new C();
      }
      if (ac.state === "suspended") ac.resume().catch(function () {});
      return ac;
    }
    function salida(vol) {
      var a = ctx();
      if (!a) return null;
      var aj = ajustes();
      var g = a.createGain();
      g.gain.value = Math.max(0, aj.master * aj.sfx * vol);
      g.connect(a.destination);
      return g;
    }
    /* Cuerno de guerra: sierras graves que suben de tono, filtradas. */
    function cuerno(dur, nota) {
      var a = ctx(), out = salida(0.5);
      if (!a || !out) return;
      var t = a.currentTime, f0 = nota || 110;
      var filtro = a.createBiquadFilter();
      filtro.type = "lowpass"; filtro.frequency.value = 900; filtro.Q.value = 2;
      var env = a.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(1, t + 0.25);
      env.gain.setValueAtTime(1, t + Math.max(0.3, dur - 0.4));
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      filtro.connect(env); env.connect(out);
      [1, 1.005, 2].forEach(function (m, i) {
        var o = a.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(f0 * m * 0.94, t);
        o.frequency.linearRampToValueAtTime(f0 * m, t + 0.35);
        var g = a.createGain(); g.gain.value = i === 2 ? 0.25 : 0.5;
        o.connect(g); g.connect(filtro);
        o.start(t); o.stop(t + dur + 0.05);
      });
    }
    /* Tambor: golpe grave + ruido corto. */
    function tambor(vol, tono) {
      var a = ctx(), out = salida(vol || 0.8);
      if (!a || !out) return;
      var t = a.currentTime;
      var o = a.createOscillator(), g = a.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(tono || 120, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.35);
      g.gain.setValueAtTime(1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.5);
      var n = a.createBufferSource(), b = a.createBuffer(1, Math.floor(a.sampleRate * 0.12), a.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      n.buffer = b;
      var gn = a.createGain(); gn.gain.value = 0.35;
      var bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900;
      n.connect(bp); bp.connect(gn); gn.connect(out); n.start(t);
    }
    /* Fanfarria corta (captura propia / victoria). */
    function fanfarria(notas, paso) {
      var a = ctx(), out = salida(0.35);
      if (!a || !out) return;
      var t0 = a.currentTime;
      notas.forEach(function (f, i) {
        var t = t0 + i * (paso || 0.14);
        var largo = i === notas.length - 1 ? 0.9 : 0.18;
        [1, 2].forEach(function (m) {
          var o = a.createOscillator(), g = a.createGain();
          o.type = m === 1 ? "square" : "triangle";
          o.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(m === 1 ? 0.5 : 0.25, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + largo);
          o.connect(g); g.connect(out); o.start(t); o.stop(t + largo + 0.05);
        });
      });
    }
    /* Alarma: tu bandera esta en peligro. */
    function alarma() {
      var a = ctx(), out = salida(0.3);
      if (!a || !out) return;
      var t = a.currentTime;
      for (var i = 0; i < 4; i++) {
        var o = a.createOscillator(), g = a.createGain();
        o.type = "square";
        o.frequency.value = i % 2 ? 440 : 587;
        g.gain.setValueAtTime(0.0001, t + i * 0.18);
        g.gain.exponentialRampToValueAtTime(0.6, t + i * 0.18 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.16);
        o.connect(g); g.connect(out); o.start(t + i * 0.18); o.stop(t + i * 0.18 + 0.18);
      }
    }
    /* Musica de guerra (archivo). La de la zona baja mientras suena. */
    var pista = null, nombrePista = "", objetivo = 0, fundido = null;
    function volMusica() { var aj = ajustes(); return Math.max(0, Math.min(1, aj.master * aj.musica * 0.6)); }
    function bajarZona(si) {
      window.__SON_MUSICA_MUL__ = si ? 0.08 : 1;
      try { window.__SON_MUSICA_REFRESH__ && window.__SON_MUSICA_REFRESH__(); } catch (e) {}
    }
    function fundir() {
      clearInterval(fundido);
      fundido = setInterval(function () {
        if (!pista) return clearInterval(fundido);
        var d = objetivo - pista.volume;
        if (Math.abs(d) < 0.03) {
          pista.volume = objetivo;
          if (objetivo === 0) { pista.pause(); pista = null; nombrePista = ""; bajarZona(false); }
          return clearInterval(fundido);
        }
        pista.volume = Math.max(0, Math.min(1, pista.volume + Math.sign(d) * 0.03));
      }, 60);
    }
    function musica(nombre, bucle) {
      if (nombrePista === nombre && pista) { objetivo = volMusica(); fundir(); return; }
      if (pista) { try { pista.pause(); } catch (e) {} }
      nombrePista = nombre;
      var p = new Audio(MUSICA[nombre]);
      pista = p;
      p.loop = !!bucle;
      p.volume = 0;
      p.addEventListener("error", function () {
        /* Sin archivo de musica: queda la musica del juego y los efectos. */
        if (pista === p) { pista = null; nombrePista = ""; bajarZona(false); }
      });
      p.addEventListener("ended", function () {
        if (pista !== p || p.loop) return;
        pista = null; nombrePista = ""; bajarZona(false);
      });
      objetivo = volMusica();
      bajarZona(true);
      p.play().then(fundir).catch(function () {
        addEventListener("pointerdown", function () { if (pista === p) p.play().then(fundir).catch(function () {}); }, { once: true, capture: true });
      });
    }
    function callar() { if (!pista) { bajarZona(false); return; } objetivo = 0; fundir(); }
    function ritmo(r) { if (pista) pista.playbackRate = r; }
    return {
      cuerno: cuerno, tambor: tambor, fanfarria: fanfarria, alarma: alarma,
      musica: musica, callar: callar, ritmo: ritmo,
      sonando: function () { return nombrePista; },
      desbloquear: function () { ctx(); },
    };
  })();
  addEventListener("pointerdown", function () { sonido.desbloquear(); }, { once: true, capture: true });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) sonido.callar();
    else actualizarMusica();
  });

  /* ------------------------------------------------------------ estado */
  function recibir(d) {
    if (!d || typeof d !== "object") return;
    if (typeof d.ahora === "number") desfase = d.ahora - Date.now();
    if (Array.isArray(d.npcs) && d.npcs.length) npcs = new Set(d.npcs);
    var antes = estado;
    estado = d;
    if (d.fase !== "inscripcion") minimizado = false;
    if (d.fase === "inscripcion" && antes.fase !== "inscripcion") minimizado = false;
    calcularRivales();
    procesarMomentos();
    actualizarMusica(antes);
    pintar();
    if (ventana && infoNpc && antes.fase !== d.fase) enviar("son.ctf.info");
  }

  function calcularRivales() {
    rivales = new Set();
    if (estado.fase === "jugando" && estado.inscrito && Array.isArray(estado.jugadores)) {
      estado.jugadores.forEach(function (j) { if (j.equipo !== estado.equipo && j.id != null) rivales.add(j.id); });
    }
    window.__SON_PVP__ = rivales.size ? function (id) { return rivales.has(id); } : undefined;
  }

  function actualizarMusica(antes) {
    if (document.hidden) return;
    var f = estado.fase;
    if (estado.inscrito && f === "jugando") {
      sonido.musica("batalla", true);
      sonido.ritmo(restante() <= 60000 ? 1.07 : 1);
    } else if (estado.inscrito && f === "final") {
      if (antes && antes.fase === "jugando") {
        sonido.callar();
        if (estado.ganador === estado.equipo) {
          setTimeout(function () { sonido.musica("victoria", false); }, 400);
          sonido.fanfarria([392, 523, 659, 784], 0.16);
        } else if (estado.ganador === "empate") sonido.cuerno(1.6, 98);
        else sonido.cuerno(2.2, 82);
      }
    } else if (sonido.sonando()) sonido.callar();
  }

  /* -------------------------------------------- momentos de la partida */
  function procesarMomentos() {
    var feed = Array.isArray(estado.feed) ? estado.feed : [];
    if (!estado.inscrito || (estado.fase !== "jugando" && estado.fase !== "final")) { ultimoMomento = -1; return; }
    if (ultimoMomento < 0) {
      /* Primera vez que vemos esta partida (recien llegado o recarga):
         solo se reproduce la preparacion; lo demas ya paso. */
      feed.forEach(function (m) { if (m.tipo === "preparacion" && ahoraSrv() < (estado.inicio || 0)) mostrarMomento(m); });
      ultimoMomento = feed.length ? feed[feed.length - 1].n : 0;
      return;
    }
    feed.forEach(function (m) {
      if (m.n <= ultimoMomento) return;
      ultimoMomento = m.n;
      mostrarMomento(m);
    });
  }

  var colaAnuncios = [], anuncioActivo = false;
  function anunciar(titulo, sub, clase, fx) {
    colaAnuncios.push({ titulo: titulo, sub: sub, clase: clase, fx: fx });
    if (colaAnuncios.length > 3) colaAnuncios.splice(0, colaAnuncios.length - 3);
    if (!anuncioActivo) siguienteAnuncio();
  }
  function siguienteAnuncio() {
    var a = colaAnuncios.shift();
    if (!a) { anuncioActivo = false; return; }
    anuncioActivo = true;
    asegurarCapas();
    try { if (a.fx) a.fx(); } catch (e) {}
    var n = el("div", "ctf-anuncio " + (a.clase || ""));
    n.setAttribute("role", "alert");
    n.appendChild(el("div", "ctf-anuncio-titulo", a.titulo));
    if (a.sub) n.appendChild(el("div", "ctf-anuncio-sub", a.sub));
    capaFx.appendChild(n);
    setTimeout(function () { n.classList.add("ctf-sale"); }, 1900);
    setTimeout(function () { n.remove(); siguienteAnuncio(); }, 2300);
  }

  function mostrarMomento(m) {
    var mio = estado.equipo;
    var esMio = m.eq === mio;
    var cls = m.eq ? "ctf-de-" + m.eq : "";
    var marcador = function () { var p = m.puntos || estado.puntos || {}; return "Rojo " + (p.rojo || 0) + " – " + (p.azul || 0) + " Azul"; };
    switch (m.tipo) {
      case "preparacion": cuentaAtras(m.hasta || estado.inicio); break;
      case "inicio":
        anunciar("¡A la batalla!", "Roba la " + BANDERA[mio === "rojo" ? "azul" : "rojo"] + " y tráela a tu base", "ctf-grande", function () { sonido.cuerno(2.4, 110); sonido.tambor(1); });
        break;
      case "robo":
        if (m.bandera === mio) {
          anunciar("¡Robaron tu bandera!", m.nombre + " la lleva. ¡Detenlo!", "ctf-peligro", sonido.alarma);
          destello("rojo");
        } else anunciar(m.nombre + " tiene la bandera", esMio ? "¡Escóltalo hasta la base!" : "", cls, function () { sonido.tambor(0.7, 150); });
        break;
      case "captura":
        if (esMio) { anunciar("¡Captura!", m.nombre + " · " + marcador(), "ctf-grande " + cls, function () { sonido.fanfarria([523, 659, 784, 1046], 0.12); }); destello("oro"); }
        else anunciar("El rival capturó", m.nombre + " · " + marcador(), "ctf-peligro", function () { sonido.cuerno(1.4, 87); });
        break;
      case "suelo":
        anunciar("La " + BANDERA[m.bandera] + " cayó", m.bandera === mio ? "¡Tócala para devolverla!" : "¡Recógela!", "ctf-de-" + m.bandera, function () { sonido.tambor(0.6, 90); });
        break;
      case "devuelta":
        if (esMio) anunciar("Bandera a salvo", m.nombre + " la devolvió a la base", cls, function () { sonido.tambor(0.6, 140); });
        break;
      case "primeraSangre":
        anunciar("¡Primera sangre!", m.nombre, "ctf-grande " + cls, function () { sonido.tambor(1, 70); sonido.cuerno(0.9, 147); });
        break;
      case "racha":
        var t = m.cant >= 12 ? "¡Dios de la guerra!" : m.cant >= 8 ? "¡Leyenda de la arena!" : m.cant >= 5 ? "¡Imparable!" : "¡Racha de " + m.cant + "!";
        anunciar(t, m.nombre + " · " + m.cant + " derribos seguidos", "ctf-grande " + cls, function () { sonido.tambor(1, 60); setTimeout(function () { sonido.tambor(1, 60); }, 180); });
        break;
      case "cortaRacha":
        anunciar("¡Racha cortada!", m.nombre + " cortó la racha de " + m.victima + " (" + m.cant + ")", cls, function () { sonido.tambor(0.9, 80); });
        break;
      case "puntoPartido":
        anunciar("¡Punto de partido!", esMio ? "Una captura más y ganan" : "El rival está a una captura de ganar", esMio ? "ctf-grande " + cls : "ctf-peligro", function () { sonido.cuerno(1.2, esMio ? 131 : 98); });
        break;
      case "ultimoMinuto":
        anunciar("¡Último minuto!", marcador(), "ctf-grande", function () { sonido.tambor(1); sonido.ritmo(1.07); });
        break;
      case "baja":
        apuntarBaja(m);
        break;
    }
  }

  function destello(color) {
    if (!document.body) return;
    var d = el("div", "ctf-destello ctf-destello-" + color);
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 900);
  }

  var ticCuenta = null;
  function cuentaAtras(hasta) {
    if (!hasta || !document.body) return;
    asegurarCapas();
    clearInterval(ticCuenta);
    var viejo = document.getElementById("ctf-cuenta");
    if (viejo) viejo.remove();
    var c = el("div");
    c.id = "ctf-cuenta";
    c.setAttribute("aria-live", "assertive");
    var num = el("div", "ctf-cuenta-num");
    c.appendChild(num);
    c.appendChild(el("div", "ctf-cuenta-sub", "Equipo " + (NOMBRE[estado.equipo] || "") + " · prepárate en tu base"));
    capaFx.appendChild(c);
    sonido.cuerno(2.6, 98);
    var ultimo = null;
    ticCuenta = setInterval(function () {
      var s = Math.ceil(((hasta || 0) - ahoraSrv()) / 1000);
      if (s <= 0 || estado.fase !== "jugando") { clearInterval(ticCuenta); c.remove(); return; }
      if (s !== ultimo) {
        ultimo = s;
        num.textContent = String(s);
        num.classList.remove("ctf-late"); void num.offsetWidth; num.classList.add("ctf-late");
        if (s <= 5) sonido.tambor(s <= 3 ? 1 : 0.6, s <= 3 ? 110 : 90);
      }
    }, 100);
  }

  function apuntarBaja(m) {
    asegurarCapas();
    var fila = el("div", "ctf-baja");
    fila.appendChild(el("span", "ctf-n-" + m.keq, m.k));
    var x = el("span", "ctf-espadas", "⚔");
    x.setAttribute("aria-label", "derribó a");
    fila.appendChild(x);
    fila.appendChild(el("span", "ctf-n-" + m.veq, m.v));
    feedEl.prepend(fila);
    while (feedEl.children.length > 5) feedEl.lastChild.remove();
    setTimeout(function () { fila.classList.add("ctf-sale"); }, 6000);
    setTimeout(function () { fila.remove(); }, 6500);
  }

  /* ------------------------------------------------------------ dibujo */
  function asegurarCapas() {
    if (!document.body) return;
    if (!capaFx || !document.body.contains(capaFx)) {
      capaFx = el("div"); capaFx.id = "ctf-fx";
      document.body.appendChild(capaFx);
    }
    if (!feedEl || !document.body.contains(feedEl)) {
      feedEl = el("div"); feedEl.id = "ctf-feed";
      feedEl.setAttribute("aria-live", "polite");
      document.body.appendChild(feedEl);
    }
  }

  function asegurarRaiz() {
    if (raiz && document.body.contains(raiz)) return raiz;
    raiz = el("div");
    raiz.id = "ctf";
    raiz.setAttribute("role", "status");
    raiz.setAttribute("aria-live", "polite");
    document.body.appendChild(raiz);
    return raiz;
  }

  function pintar() {
    if (!document.body) { document.addEventListener("DOMContentLoaded", pintar, { once: true }); return; }
    var r = asegurarRaiz();
    asegurarCapas();
    r.textContent = "";
    var f = estado.fase;
    var jugando = f === "jugando" && !!estado.inscrito;
    document.documentElement.classList.toggle("ctf-activo", jugando);
    document.documentElement.classList.toggle("ctf-llevo", jugando && !!estado.llevo);
    clearInterval(reloj); reloj = null;

    if (f === "inscripcion") pintarInscripcion(r);
    else if (jugando) pintarMarcador(r);
    else if (f === "final" && estado.inscrito) pintarFinal(r);
    else { r.className = ""; return; }

    reloj = setInterval(tictac, 500);
  }

  function tictac() {
    if (!raiz) return;
    var t = raiz.querySelectorAll("[data-reloj]");
    for (var i = 0; i < t.length; i++) t[i].textContent = mmss(restante());
    var rv = raiz.querySelector("[data-revive]");
    if (rv) rv.textContent = Math.max(0, Math.ceil(((estado.reviveEn || 0) - ahoraSrv()) / 1000));
    raiz.classList.toggle("ctf-ultimo", estado.fase === "jugando" && restante() <= 60000);
  }

  function pintarInscripcion(r) {
    r.className = "ctf-modo-inscripcion";
    if (minimizado) {
      var pill = el("button", "ctf-pildora");
      pill.type = "button";
      pill.appendChild(bandera("rojo"));
      var t = el("span", null, mmss(restante()));
      t.setAttribute("data-reloj", "");
      pill.appendChild(t);
      pill.setAttribute("aria-label", "Mostrar inscripción de Captura la Bandera");
      pill.onclick = function () { minimizado = false; pintar(); };
      r.appendChild(pill);
      return;
    }
    var card = el("section", "ctf-tarjeta");
    var cab = el("header", "ctf-cab");
    var flags = el("div", "ctf-par");
    flags.appendChild(bandera("rojo"));
    flags.appendChild(bandera("azul"));
    cab.appendChild(flags);
    cab.appendChild(el("h2", "ctf-titulo", "Captura la Bandera"));
    var cerrar = el("button", "ctf-x", "×");
    cerrar.type = "button";
    cerrar.setAttribute("aria-label", "Minimizar");
    cerrar.onclick = function () { minimizado = true; pintar(); };
    cab.appendChild(cerrar);
    card.appendChild(cab);

    var info = el("p", "ctf-info");
    info.appendChild(document.createTextNode((estado.arena || "Arena") + " · empieza en "));
    var rel = el("b", null, mmss(restante()));
    rel.setAttribute("data-reloj", "");
    info.appendChild(rel);
    card.appendChild(info);
    card.appendChild(el("p", "ctf-sub", (estado.inscritos || 0) + (estado.inscritos === 1 ? " guerrero inscrito" : " guerreros inscritos") +
      " · gana quien haga " + (estado.meta || 3) + " capturas"));

    var acciones = el("div", "ctf-acciones");
    if (estado.inscrito) {
      acciones.appendChild(el("span", "ctf-ok", "Estás inscrito"));
      var salir = el("button", "ctf-btn ctf-btn-sec", "Salir");
      salir.type = "button";
      salir.onclick = function () { enviar("son.ctf.unirme", { salir: true }); };
      acciones.appendChild(salir);
    } else {
      var unir = el("button", "ctf-btn", "Unirme");
      unir.type = "button";
      unir.onclick = function () { sonido.desbloquear(); enviar("son.ctf.unirme"); };
      acciones.appendChild(unir);
    }
    card.appendChild(acciones);
    r.appendChild(card);
  }

  function pintarMarcador(r) {
    r.className = "ctf-modo-juego ctf-equipo-" + (estado.equipo || "") + (restante() <= 60000 ? " ctf-ultimo" : "");
    var p = estado.puntos || { rojo: 0, azul: 0 };
    var b = estado.banderas || {};

    var marc = el("button", "ctf-marcador");
    marc.type = "button";
    marc.setAttribute("aria-label", "Marcador: Rojo " + p.rojo + ", Azul " + p.azul + ". Toca para ver jugadores");
    marc.onclick = function () { listaAbierta = !listaAbierta; pintar(); };

    ["rojo", "azul"].forEach(function (eq, i) {
      var lado = el("span", "ctf-lado ctf-lado-" + eq + (estado.equipo === eq ? " ctf-mio" : ""));
      var bf = b[eq] || {};
      lado.appendChild(bandera(eq, bf.estado));
      lado.appendChild(el("span", "ctf-num", String(p[eq] || 0)));
      if (i === 0) {
        marc.appendChild(lado);
        var centro = el("span", "ctf-centro");
        var t = el("span", "ctf-reloj", mmss(restante()));
        t.setAttribute("data-reloj", "");
        centro.appendChild(t);
        centro.appendChild(el("span", "ctf-meta", "a " + (estado.meta || 3)));
        marc.appendChild(centro);
      } else marc.appendChild(lado);
    });
    r.appendChild(marc);

    if (estado.llevo) {
      r.appendChild(el("div", "ctf-llevas", "¡Llevas la " + BANDERA[estado.llevo] + "! Corre a tu base"));
    } else if (estado.muerto) {
      var rev = el("div", "ctf-revive");
      rev.appendChild(document.createTextNode("Reapareces en "));
      var s = el("b", null, String(Math.max(0, Math.ceil(((estado.reviveEn || 0) - ahoraSrv()) / 1000))));
      s.setAttribute("data-revive", "");
      rev.appendChild(s);
      rev.appendChild(document.createTextNode(" s"));
      r.appendChild(rev);
    }

    var avisos = [];
    ["rojo", "azul"].forEach(function (eq) {
      var bf = b[eq];
      if (!bf) return;
      if (bf.estado === "llevada" && bf.portador) avisos.push({ eq: eq, txt: bf.portador + " lleva la " + BANDERA[eq] });
      else if (bf.estado === "suelo") avisos.push({ eq: eq, txt: "La " + BANDERA[eq] + " está en el suelo" });
    });
    if (avisos.length) {
      var av = el("div", "ctf-avisos");
      avisos.forEach(function (a) { av.appendChild(el("span", "ctf-aviso ctf-aviso-" + a.eq, a.txt)); });
      r.appendChild(av);
    }
    if (estado.equipo) r.appendChild(el("div", "ctf-tu", "Tu equipo: " + NOMBRE[estado.equipo] + (estado.racha >= 2 ? " · racha de " + estado.racha : "")));
    if (listaAbierta) r.appendChild(tablaJugadores());
  }

  function tablaJugadores() {
    var cont = el("div", "ctf-lista");
    ["rojo", "azul"].forEach(function (eq) {
      var col = el("div", "ctf-col ctf-col-" + eq);
      col.appendChild(el("h3", null, NOMBRE[eq]));
      var tabla = el("table");
      var cab = el("tr");
      ["Jugador", "Cap.", "Bajas"].forEach(function (h) { cab.appendChild(el("th", null, h)); });
      tabla.appendChild(cab);
      (estado.jugadores || []).filter(function (j) { return j.equipo === eq; })
        .sort(function (a, b) { return (b.capturas - a.capturas) || (b.bajas - a.bajas); })
        .forEach(function (j) {
          var tr = el("tr", j.muerto ? "ctf-muerto" : null);
          var td = el("td", null, j.nombre);
          if (estado.mvp && estado.mvp.nombre === j.nombre) td.appendChild(el("span", "ctf-mvp-chip", "MVP"));
          if (j.lleva) td.appendChild(bandera(eq === "rojo" ? "azul" : "rojo", "llevada"));
          tr.appendChild(td);
          tr.appendChild(el("td", null, String(j.capturas || 0)));
          tr.appendChild(el("td", null, String(j.bajas || 0)));
          tabla.appendChild(tr);
        });
      col.appendChild(tabla);
      cont.appendChild(col);
    });
    return cont;
  }

  function pintarFinal(r) {
    r.className = "ctf-modo-final";
    var g = estado.ganador;
    var mio = estado.equipo;
    var titulo = g === "empate" ? "Empate" : (g === mio ? "Victoria" : "Derrota");
    var card = el("section", "ctf-final ctf-final-" + (g === "empate" ? "empate" : g === mio ? "gana" : "pierde"));
    card.setAttribute("aria-label", "Resultado de Captura la Bandera");
    card.appendChild(el("h2", "ctf-final-titulo", titulo));
    var p = estado.puntos || { rojo: 0, azul: 0 };
    var res = el("div", "ctf-final-res");
    var rojo = el("span", "ctf-lado-rojo"); rojo.appendChild(bandera("rojo")); rojo.appendChild(el("b", null, String(p.rojo)));
    var azul = el("span", "ctf-lado-azul"); azul.appendChild(el("b", null, String(p.azul))); azul.appendChild(bandera("azul"));
    res.appendChild(rojo); res.appendChild(el("i", null, "–")); res.appendChild(azul);
    card.appendChild(res);
    if (estado.mvp) {
      var mvp = el("p", "ctf-final-mvp");
      mvp.appendChild(el("span", "ctf-mvp-chip", "MVP"));
      mvp.appendChild(document.createTextNode(" " + estado.mvp.nombre + " · " + estado.mvp.capturas + " capturas, " + estado.mvp.bajas + " derribos"));
      card.appendChild(mvp);
    }
    if (estado.premio) card.appendChild(el("p", "ctf-premio", "Premio: " + estado.premio));
    card.appendChild(tablaJugadores());
    var vuelta = el("p", "ctf-vuelta");
    vuelta.appendChild(document.createTextNode("Vuelves a tu sitio en "));
    var t = el("b", null, mmss(restante()));
    t.setAttribute("data-reloj", "");
    vuelta.appendChild(t);
    card.appendChild(vuelta);
    r.appendChild(card);
  }

  /* ---------------------------------------------- ventana del NPC */
  var relojVentana = null;
  function cerrarVentana() {
    clearInterval(relojVentana);
    if (ventana) ventana.remove();
    ventana = null; infoNpc = null;
  }
  document.addEventListener("keydown", function (e) { if (ventana && e.key === "Escape") cerrarVentana(); });

  function abrirVentana(d) {
    if (!document.body) return;
    if (d === null) {
      if (!ventana) { infoNpc = null; construirVentana(); }
      return;
    }
    if (!ventana) return;            // respuesta tardia con la ventana ya cerrada
    infoNpc = d;
    if (typeof d.ahora === "number") desfase = d.ahora - Date.now();
    construirVentana();
  }

  function construirVentana() {
    var nueva = !ventana;
    if (nueva) {
      ventana = el("div", "ctf-ventana-fondo");
      ventana.addEventListener("pointerdown", function (e) { if (e.target === ventana) cerrarVentana(); });
      document.body.appendChild(ventana);
    }
    var scrollPrevio = ventana.firstChild ? ventana.firstChild.scrollTop : 0;
    ventana.textContent = "";
    var d = infoNpc;
    var v = el("section", "ctf-ventana" + (nueva ? " ctf-abre" : ""));
    v.setAttribute("role", "dialog");
    v.setAttribute("aria-modal", "true");
    v.setAttribute("aria-labelledby", "ctf-ventana-titulo");

    var cab = el("header", "ctf-v-cab");
    var par = el("div", "ctf-par ctf-par-grande");
    par.appendChild(bandera("rojo")); par.appendChild(bandera("azul"));
    cab.appendChild(par);
    var tt = el("div", "ctf-v-tt");
    var h = el("h2", "ctf-v-titulo", "Captura la Bandera");
    h.id = "ctf-ventana-titulo";
    tt.appendChild(h);
    tt.appendChild(el("p", "ctf-v-npc", (d && d.npc) || "Oficial del Evento"));
    cab.appendChild(tt);
    var x = el("button", "ctf-x", "×");
    x.type = "button"; x.setAttribute("aria-label", "Cerrar");
    x.onclick = cerrarVentana;
    cab.appendChild(x);
    v.appendChild(cab);

    if (!d) {
      v.appendChild(el("p", "ctf-v-cargando", "Consultando al oficial…"));
      ventana.appendChild(v);
      return;
    }

    v.appendChild(el("p", "ctf-v-cita", "«Dos estandartes, un desfiladero y ninguna piedad. Trae la bandera enemiga a tu campamento y tu nombre se cantará en Jangan.»"));

    /* Estado actual */
    var est = el("div", "ctf-v-estado ctf-v-" + d.fase);
    var linea1 = el("p", "ctf-v-estado-txt");
    var linea2 = el("p", "ctf-v-estado-sub");
    if (d.fase === "inscripcion") {
      linea1.appendChild(document.createTextNode("Inscripción abierta · empieza en "));
      var rb = el("b", null, mmss((d.fin || 0) - ahoraSrv())); rb.setAttribute("data-vreloj", "");
      linea1.appendChild(rb);
      linea2.textContent = (d.inscritos || 0) + (d.inscritos === 1 ? " guerrero inscrito" : " guerreros inscritos");
    } else if (d.fase === "jugando") {
      linea1.textContent = "Batalla en curso · Rojo " + d.puntos.rojo + " – " + d.puntos.azul + " Azul";
      linea2.textContent = "La inscripción está cerrada hasta la próxima batalla.";
    } else if (d.fase === "final") {
      linea1.textContent = "La batalla acaba de terminar · Rojo " + d.puntos.rojo + " – " + d.puntos.azul + " Azul";
      linea2.textContent = "Los guerreros regresan del frente.";
    } else if (!d.activo) {
      linea1.textContent = "No hay batallas programadas.";
      linea2.textContent = "Un GM puede convocar una en cualquier momento.";
    } else {
      linea1.textContent = d.proximo ? "Próxima batalla: " + cuando(d.proximo) : "Sin fecha programada";
      linea2.textContent = d.horario ? "Se convoca cada " + d.horario + "." : "";
    }
    est.appendChild(linea1);
    if (linea2.textContent) est.appendChild(linea2);
    v.appendChild(est);

    /* Reglas y premios */
    var cuerpo = el("div", "ctf-v-cuerpo");
    var reglas = el("div", "ctf-v-bloque");
    reglas.appendChild(el("h3", null, "Cómo se gana"));
    var ul = el("ul");
    var R = d.reglas || {};
    [
      "Dos equipos, Rojo y Azul, repartidos al azar.",
      "Roba la bandera rival y llévala a tu base mientras la tuya siga allí.",
      "Gana quien haga " + R.meta + " capturas o lleve más en " + R.duracionMin + " minutos.",
      "Si caes, sueltas la bandera y reapareces en tu base en " + R.reaparicionSeg + " s.",
      "Toca tu bandera caída para devolverla a casa.",
    ].forEach(function (t) { ul.appendChild(el("li", null, t)); });
    reglas.appendChild(ul);
    reglas.appendChild(el("p", "ctf-v-nota", "Arena: " + d.arena + " · nivel mínimo " + R.nivelMinimo + " · hasta " + (R.maxPorEquipo * 2) + " guerreros"));
    cuerpo.appendChild(reglas);

    var P = d.premios || {};
    var prem = el("div", "ctf-v-bloque");
    prem.appendChild(el("h3", null, "Botín"));
    var tabla = el("dl", "ctf-v-premios");
    [["Equipo ganador", P.ganador, P.objetosGanador && P.objetosGanador.length ? " + " + P.objetosGanador.join(", ") : ""],
     ["Por cada captura", P.porCaptura, ""],
     ["MVP de la batalla", P.mvp, ""],
     ["Empate", P.empate, ""],
     ["Equipo perdedor", P.perdedor, ""]].forEach(function (f) {
      if (!(f[1] > 0) && !f[2]) return;
      tabla.appendChild(el("dt", null, f[0]));
      tabla.appendChild(el("dd", null, oro(f[1]) + " de oro" + f[2]));
    });
    prem.appendChild(tabla);
    cuerpo.appendChild(prem);
    v.appendChild(cuerpo);

    /* Acciones */
    var acc = el("div", "ctf-v-acciones");
    if (d.fase === "inscripcion") {
      if (d.inscrito) {
        acc.appendChild(el("span", "ctf-ok", "Estás inscrito. Te llevaremos al frente."));
        var s = el("button", "ctf-btn ctf-btn-sec", "Borrarme");
        s.type = "button";
        s.onclick = function () { enviar("son.ctf.unirme", { salir: true }); setTimeout(function () { enviar("son.ctf.info"); }, 250); };
        acc.appendChild(s);
      } else {
        var u = el("button", "ctf-btn ctf-btn-grande", "Inscribirme");
        u.type = "button";
        u.onclick = function () { sonido.desbloquear(); sonido.tambor(0.7, 120); enviar("son.ctf.unirme"); setTimeout(function () { enviar("son.ctf.info"); }, 250); };
        acc.appendChild(u);
      }
    } else {
      var c = el("button", "ctf-btn ctf-btn-sec", "Entendido");
      c.type = "button";
      c.onclick = cerrarVentana;
      acc.appendChild(c);
    }
    v.appendChild(acc);
    ventana.appendChild(v);
    v.scrollTop = scrollPrevio;

    clearInterval(relojVentana);
    relojVentana = setInterval(function () {
      var r = ventana && ventana.querySelector("[data-vreloj]");
      if (r && infoNpc) r.textContent = mmss((infoNpc.fin || 0) - ahoraSrv());
    }, 500);
    if (nueva) {
      var foco = v.querySelector(".ctf-btn") || x;
      try { foco.focus({ preventScroll: true }); } catch (e) {}
    }
  }
})();
