/**
 * sistem_evento-ctf.js — Evento "Captura la Bandera" de Epic Road.
 *
 * Dos equipos (rojo y azul) en una arena cerrada (data/evento-ctf.json,
 * por defecto la aldea del desfiladero de Donwhang). Cada equipo defiende
 * su bandera y tiene que robar la del rival y llevarla a su propia base
 * mientras la suya sigue en casa. Gana quien llegue antes a N capturas o
 * quien lleve mas al acabar el tiempo.
 *
 * Fases: inactivo -> inscripcion -> jugando -> final -> inactivo.
 *
 * Como se engancha al resto del servidor (cambios minimos, todo opcional
 * con ?. para que el juego siga igual si este archivo no existe):
 *   - gameloop.js: combat.attack / oto-saldiri aceptan como objetivo a un
 *     jugador SI este modulo lo permite (pvpHedef); el dano entre jugadores
 *     lo aplica #pvpHasar y la muerte llega aqui (pvpOlum). Tocar una
 *     bandera del suelo llega a banderaTocar. respawn.request se ignora para
 *     los participantes (reaparecen solos en su base).
 *   - sistem_beceri.js: las habilidades contra enemigos aceptan el mismo
 *     objetivo (pvpHedef) y la muerte tambien llega a pvpOlum.
 *   - server.js chat.send: "/ctf ..." de los jugadores llega a chat().
 *   - gm.js: "/gm ctf ..." llega a gm().
 *   - Cliente: client/evento/ctf.js recibe las tramas 'son.ctf' (marcador,
 *     inscripcion, resultados) y le dice al juego a quien se puede atacar.
 *
 * El PvP SOLO existe dentro de la arena, entre participantes de equipos
 * distintos, mientras la partida esta en juego. Fuera de eso nada cambia.
 */
import fs from 'node:fs';
import path from 'node:path';
import { bacakDurdur } from './bacak.js';
import { yeniYigin } from './esya.js';

const EQUIPOS = ['rojo', 'azul'];
const NOMBRE_EQUIPO = { rojo: 'Rojo', azul: 'Azul' };
const BANDERA_ITEM = { rojo: 'sword01_bronze', azul: 'sword01_silver' };
const BANDERA_NOMBRE = { rojo: 'Bandera Roja', azul: 'Bandera Azul' };

/* El estado vive FUERA de kur(): el servidor vuelve a llamar kur() cuando
   cambian ajustes en el panel, y una partida en curso no debe perderse. */
const E = {
  fase: 'inactivo',
  finInscripcion: 0,
  finPartida: 0,
  finFinal: 0,
  jugadores: new Map(),        // charId -> participante
  puntos: { rojo: 0, azul: 0 },
  banderas: { rojo: null, azul: null },
  ganador: null,
  ultimoHorario: '',
  avisos: new Set(),
  ultimaDifusion: 0,
  inicioCombate: 0,            // fin de la preparacion (cuenta atras en las bases)
  feed: [],                    // momentos de la partida para el cliente (sonidos, carteles)
  seq: 0,
  primeraSangre: false,
  ultimoMinuto: false,
  mvp: null,
};
let RELOJ = null;

export function kur(ctx) {
  const { world, combat, frame, broadcast, log } = ctx;
  const CFG_YOLU = path.join(ctx.dataDir, 'evento-ctf.json');
  let cfgCache = null, cfgMtime = 0;

  function cfg() {
    try {
      const st = fs.statSync(CFG_YOLU);
      if (!cfgCache || st.mtimeMs !== cfgMtime) {
        cfgCache = JSON.parse(fs.readFileSync(CFG_YOLU, 'utf8'));
        cfgMtime = st.mtimeMs;
      }
    } catch (e) {
      if (!cfgCache) {
        log(`evento-ctf: no se pudo leer ${CFG_YOLU}: ${String(e?.message ?? e).slice(0, 120)}`);
        cfgCache = { activo: false };
      }
    }
    return cfgCache;
  }

  const ahora = () => Date.now();
  const zona = () => cfg().zona ?? 'donwhang_province';
  const vivo = (ws) => ws && ws.readyState === ws.OPEN && ws.isAuthed && ws.char;

  /* ------------------------------------------------------------ utilidades */
  function todosLosJugadores() {
    const out = [];
    for (const z of world.zoneState?.values?.() ?? []) for (const ws of z.players ?? []) if (vivo(ws)) out.push(ws);
    return out;
  }
  function linea(ws, texto) { ctx.hamDuyuru?.(ws, texto, 'line'); }
  function cartel(ws, texto) { ctx.hamDuyuru?.(ws, texto, 'banner'); }
  function aParticipantes(fn) { for (const p of E.jugadores.values()) if (vivo(p.ws)) fn(p.ws, p); }
  function aTodos(fn) { for (const ws of todosLosJugadores()) fn(ws); }

  /* Momento de la partida: el cliente lo muestra en grande y le pone sonido. */
  function momento(tipo, datos = {}) {
    E.feed.push({ ...datos, n: ++E.seq, tipo, t: ahora() });
    if (E.feed.length > 16) E.feed.splice(0, E.feed.length - 16);
  }

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function proximoHorario() {
    const t = ahora();
    let mejor = null;
    for (const h of cfg().horario ?? []) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(h?.hora ?? ''));
      if (!m) continue;
      for (let d = 0; d < 8; d++) {
        const f = new Date(t);
        f.setDate(f.getDate() + d);
        f.setHours(Number(m[1]), Number(m[2]), 0, 0);
        if (f.getTime() <= t) continue;
        if (Array.isArray(h.dias) && !h.dias.includes(f.getDay())) continue;
        if (!mejor || f.getTime() < mejor) mejor = f.getTime();
        break;
      }
    }
    return mejor;
  }
  function textoHorario() {
    return (cfg().horario ?? []).map((x) => {
      const dias = Array.isArray(x.dias) && x.dias.length ? x.dias.map((n) => DIAS[n]).join(', ') : 'todos los días';
      return `${dias} a las ${x.hora}`;
    }).join(' · ');
  }

  function participanteDe(ws) {
    const id = ws?.char?.id;
    if (id == null) return null;
    const p = E.jugadores.get(id);
    return p && p.ws === ws ? p : null;
  }
  function participantePorEntidad(entityId) {
    for (const p of E.jugadores.values()) if (p.ws?.entityId === entityId) return p;
    return null;
  }

  function dentro(x, z, margen = 0) {
    const l = cfg().limites;
    if (!l) return true;
    return x >= l.minX - margen && x <= l.maxX + margen && z >= l.minZ - margen && z <= l.maxZ + margen;
  }

  function base(eq) { return cfg().bases?.[eq] ?? { x: 0, z: 0 }; }

  function puntoBase(eq) {
    const b = base(eq);
    const ang = Math.random() * Math.PI * 2, r = 2 + Math.random() * 5;
    return { x: b.x + Math.cos(ang) * r, z: b.z + Math.sin(ang) * r };
  }

  function alturaEn(x, z, previa) {
    try { return ctx.zoneGroundY(zona(), x, z, previa) ?? 0; } catch { return 0; }
  }

  /* Teletransporte dentro de la misma zona (mismo patron que el respawn). */
  function isinla(ws, x, z) {
    const ch = ws.char;
    bacakDurdur(ch);
    ws.savas = null; ws.alma = null;
    ch.x = x; ch.z = z; ch.y = alturaEn(x, z, ch.y);
    const tp = { id: ws.entityId, x: +x.toFixed(2), z: +z.toFixed(2), y: +(ch.y ?? 0).toFixed(2) };
    frame(ws, 'entity.teleport', tp);
    broadcast(ws.zoneId, 'entity.teleport', tp, ws);
  }

  /* Lleva al jugador a (zonaDestino, x, z), cambiando de zona si hace falta. */
  function llevar(ws, zonaDestino, x, z, y) {
    if (ws.zoneId === zonaDestino) { isinla(ws, x, z); return true; }
    try { return !!ctx.bolgeGecisi?.(ws, zonaDestino, { x, z, y }); }
    catch (e) { log(`evento-ctf: cambio de zona fallido: ${String(e?.message ?? e).slice(0, 120)}`); return false; }
  }

  function curar(ws) {
    const ch = ws.char;
    const d = combat.turetilmis(ch);
    ch.hp = d.maxHp; ch.mp = d.maxMp;
    frame(ws, 'vitals.update', { hp: ch.hp, mp: ch.mp });
    broadcast(ws.zoneId, 'entity.hp', { id: ws.entityId, hp: ch.hp, maxHp: d.maxHp }, null);
  }

  function revivir(ws, x, z) {
    const ch = ws.char;
    const d = combat.turetilmis(ch);
    ch.dead = false;
    ch.safeUntil = Math.max(ch.safeUntil ?? 0, ahora() + 3000);
    ch.hp = d.maxHp; ch.mp = d.maxMp;
    if (x != null) isinla(ws, x, z);
    const s = { id: ws.entityId, ok: true, hp: ch.hp, mp: ch.mp };
    frame(ws, 'revive.result', s);
    broadcast(ws.zoneId, 'revive.result', s, ws);
    frame(ws, 'vitals.update', { hp: ch.hp, mp: ch.mp });
    broadcast(ws.zoneId, 'entity.hp', { id: ws.entityId, hp: ch.hp, maxHp: d.maxHp }, null);
  }

  /* -------------------------------------------------------------- banderas */
  function quitarEntidad(id) {
    if (id == null) return;
    const zn = zona();
    world.varlikSil(zn, id);
    broadcast(zn, 'state.delta', { rem: [id] }, null);
    for (const ws of world.zoneState?.get(zn)?.players ?? []) ws.gorunen?.delete?.(id);
  }

  function ponerBandera(eq, x, z) {
    const zn = zona();
    const id = world.yeniVarlikId();
    world.varlikEkle(zn, {
      id, kind: 'ground_item', modelKey: 'drop_equip_bundle_rare',
      name: BANDERA_NOMBRE[eq], itemId: BANDERA_ITEM[eq], qty: 1,
      x, z, y: alturaEn(x, z), ctf: eq,
    });
    return id;
  }

  function banderaABase(eq) {
    const b = E.banderas[eq];
    if (b?.entId != null) quitarEntidad(b.entId);
    const pb = base(eq);
    E.banderas[eq] = { estado: 'base', portador: null, x: pb.x, z: pb.z, entId: ponerBandera(eq, pb.x, pb.z), hasta: 0 };
  }

  function soltarBandera(eqBandera, x, z, motivo) {
    const b = E.banderas[eqBandera];
    if (!b || b.estado !== 'llevada') return;
    const portador = E.jugadores.get(b.portador);
    if (portador) portador.lleva = null;
    E.banderas[eqBandera] = {
      estado: 'suelo', portador: null, x, z,
      entId: ponerBandera(eqBandera, x, z),
      hasta: ahora() + (cfg().banderaRegresaSeg ?? 30) * 1000,
    };
    aParticipantes((ws) => linea(ws, `[Bandera] La ${BANDERA_NOMBRE[eqBandera].toLowerCase()} cayó al suelo${motivo ? ` (${motivo})` : ''}.`));
    momento('suelo', { bandera: eqBandera });
    difundir(true);
  }

  function tomarBandera(p, eqBandera) {
    const b = E.banderas[eqBandera];
    if (!b) return;
    if (b.entId != null) quitarEntidad(b.entId);
    E.banderas[eqBandera] = { estado: 'llevada', portador: p.charId, x: p.ws.char.x, z: p.ws.char.z, entId: null, hasta: 0 };
    p.lleva = eqBandera;
    momento('robo', { nombre: p.nombre, eq: p.equipo, bandera: eqBandera });
    difundir(true);
  }

  function devolverBandera(p, eqBandera) {
    banderaABase(eqBandera);
    p.devueltas = (p.devueltas ?? 0) + 1;
    aParticipantes((ws) => linea(ws, `[Bandera] ${p.nombre} devolvió la ${BANDERA_NOMBRE[eqBandera].toLowerCase()} a su base.`));
    momento('devuelta', { nombre: p.nombre, eq: p.equipo, bandera: eqBandera });
    difundir(true);
  }

  function capturar(p) {
    const rival = p.lleva;
    p.lleva = null;
    p.capturas += 1;
    E.puntos[p.equipo] += 1;
    banderaABase(rival);
    const premio = Math.max(0, Math.trunc(cfg().premios?.porCaptura ?? 0));
    if (premio > 0) darOro(p.ws, premio);
    aParticipantes((ws) => linea(ws, `[Evento] ¡${p.nombre} capturó la bandera! Rojo ${E.puntos.rojo} – ${E.puntos.azul} Azul`));
    momento('captura', { nombre: p.nombre, eq: p.equipo, puntos: { ...E.puntos } });
    const meta = cfg().capturasParaGanar ?? 3;
    if (E.puntos[p.equipo] === meta - 1 && meta > 1) momento('puntoPartido', { eq: p.equipo });
    difundir(true);
    if (E.puntos[p.equipo] >= meta) terminar(p.equipo);
  }

  /* --------------------------------------------------------------- premios */
  function darOro(ws, n) {
    if (!vivo(ws) || !(n > 0)) return;
    ws.char.gold = Math.max(0, Math.trunc((ws.char.gold ?? 0) + n));
    if (ctx.envanterPayload) frame(ws, 'inv.update', ctx.envanterPayload(ws.char));
  }

  function darObjetos(ws, lista) {
    if (!vivo(ws) || !Array.isArray(lista) || !lista.length) return [];
    const ch = ws.char;
    if (!Array.isArray(ch.bag)) return [];
    const dados = [];
    for (const o of lista) {
      const def = ctx.ITEMSTATS?.get?.(String(o?.id ?? ''));
      if (!def) { log(`evento-ctf: premio desconocido "${o?.id}"`); continue; }
      const hueco = ch.bag.indexOf(null);
      if (hueco < 0) { linea(ws, '[Evento] Tu bolsa está llena: un premio no cupo.'); break; }
      const adet = Math.max(1, Math.min(Math.trunc(o.cantidad ?? 1), def.stackMax ?? 1));
      ch.bag[hueco] = yeniYigin(def, adet, { plus: Math.max(0, Math.min(22, Math.trunc(o.plus ?? 0))) });
      dados.push(`${def.name ?? def.id}${adet > 1 ? ` x${adet}` : ''}`);
    }
    if (dados.length && ctx.envanterPayload) frame(ws, 'inv.update', ctx.envanterPayload(ch));
    return dados;
  }

  /* ---------------------------------------------------------------- fases */
  function abrirInscripcion(minutos, quien) {
    if (E.fase !== 'inactivo') return 'Ya hay un evento en marcha.';
    const c = cfg();
    limpiar();
    E.fase = 'inscripcion';
    E.finInscripcion = ahora() + Math.max(0.25, Number(minutos ?? c.inscripcionMin ?? 5)) * 60000;
    E.avisos = new Set();
    log(`evento-ctf: inscripción abierta${quien ? ` por ${quien}` : ''} (${minutos ?? c.inscripcionMin} min)`);
    const min = Math.max(1, Math.round((E.finInscripcion - ahora()) / 60000));
    aTodos((ws) => {
      cartel(ws, `Captura la Bandera: inscripción abierta (${min} min)`);
      linea(ws, `[Evento] Pulsa «Unirme», escribe /ctf en el chat o habla con el ${cfg().npcNombre ?? 'Oficial del Evento'} en Jangan.`);
    });
    difundir(true);
    return null;
  }

  function cancelar(motivo) {
    const habia = E.fase;
    if (habia === 'jugando' || habia === 'final') devolverATodos();
    aTodos((ws) => linea(ws, `[Evento] Captura la Bandera cancelado${motivo ? `: ${motivo}` : ''}.`));
    limpiar();
    difundir(true);
  }

  function comenzar() {
    const c = cfg();
    const vivos = [...E.jugadores.values()].filter((p) => vivo(p.ws));
    const minEq = Math.max(1, c.minJugadoresPorEquipo ?? 1);
    if (vivos.length < minEq * 2) {
      cancelar(`hacen falta al menos ${minEq * 2} jugadores (hubo ${vivos.length})`);
      return;
    }
    /* Equipos equilibrados: se barajan y se reparten alternando. */
    for (let i = vivos.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [vivos[i], vivos[j]] = [vivos[j], vivos[i]];
    }
    vivos.forEach((p, i) => { p.equipo = EQUIPOS[i % 2]; });
    E.jugadores = new Map(vivos.map((p) => [p.charId, p]));

    E.fase = 'jugando';
    E.puntos = { rojo: 0, azul: 0 };
    const prep = Math.max(0, Number(c.preparacionSeg ?? 10)) * 1000;
    E.inicioCombate = ahora() + prep;
    E.finPartida = E.inicioCombate + Math.max(1, Number(c.duracionMin ?? 15)) * 60000;
    E.ganador = null;
    E.feed = []; E.primeraSangre = false; E.ultimoMinuto = false; E.mvp = null;
    E.avisos = new Set();
    for (const eq of EQUIPOS) banderaABase(eq);

    const zn = zona();
    for (const p of vivos) {
      const ch = p.ws.char;
      p.vuelta = { zona: p.ws.zoneId, x: ch.x, z: ch.z, y: ch.y ?? 0 };
      p.capturas = 0; p.bajas = 0; p.muertes = 0; p.devueltas = 0; p.lleva = null; p.reviveEn = 0; p.racha = 0; p.mejorRacha = 0;
      const pt = puntoBase(p.equipo);
      if (ch.dead) { ch.dead = false; }
      llevar(p.ws, zn, pt.x, pt.z, alturaEn(pt.x, pt.z));
      curar(p.ws);
      linea(p.ws, `[Evento] Eres del equipo ${NOMBRE_EQUIPO[p.equipo]}. Roba la bandera rival y llévala a tu base mientras la tuya siga allí. Gana quien haga ${c.capturasParaGanar ?? 3} capturas.`);
    }
    momento('preparacion', { hasta: E.inicioCombate });
    for (const ws of todosLosJugadores()) if (!participanteDe(ws)) linea(ws, `[Evento] ¡Empieza Captura la Bandera! ${vivos.length} guerreros luchan en el ${c.nombreArena ?? 'arena'}.`);
    log(`evento-ctf: comienza con ${vivos.length} jugadores`);
    difundir(true);
  }

  function terminar(ganador) {
    if (E.fase !== 'jugando') return;
    const c = cfg();
    E.fase = 'final';
    E.ganador = ganador ?? (E.puntos.rojo > E.puntos.azul ? 'rojo' : E.puntos.azul > E.puntos.rojo ? 'azul' : 'empate');
    E.finFinal = ahora() + 12000;
    for (const eq of EQUIPOS) { const b = E.banderas[eq]; if (b?.entId != null) quitarEntidad(b.entId); }
    E.banderas = { rojo: null, azul: null };

    /* MVP: capturas valen mas que derribos; en empate, menos muertes. */
    const valor = (p) => p.capturas * 5 + (p.devueltas ?? 0) * 2 + p.bajas;
    const cand = [...E.jugadores.values()].filter((p) => vivo(p.ws) && valor(p) > 0)
      .sort((a, b) => valor(b) - valor(a) || a.muertes - b.muertes);
    const mvp = cand[0] ?? null;
    E.mvp = mvp ? { nombre: mvp.nombre, equipo: mvp.equipo, capturas: mvp.capturas, bajas: mvp.bajas } : null;

    for (const p of E.jugadores.values()) {
      if (!vivo(p.ws)) continue;
      const tipo = E.ganador === 'empate' ? 'empate' : (p.equipo === E.ganador ? 'ganador' : 'perdedor');
      const pr = c.premios?.[tipo] ?? {};
      const oro = Math.max(0, Math.trunc(pr.oro ?? 0));
      if (oro > 0) darOro(p.ws, oro);
      const objetos = darObjetos(p.ws, pr.objetos);
      let extra = null;
      if (p === mvp) {
        const oroMvp = Math.max(0, Math.trunc(c.premios?.mvp?.oro ?? 0));
        if (oroMvp > 0) { darOro(p.ws, oroMvp); extra = `${oroMvp.toLocaleString('es')} de oro por ser el MVP`; }
        extra = [extra, ...darObjetos(p.ws, c.premios?.mvp?.objetos)].filter(Boolean).join(', ') || null;
      }
      p.premio = [oro > 0 ? `${oro.toLocaleString('es')} de oro` : null, ...objetos, extra].filter(Boolean).join(', ');
      if (p.ws.char.dead) revivir(p.ws, null);
      if (p.premio) linea(p.ws, `[Evento] Premio: ${p.premio}.`);
    }
    momento('fin', { ganador: E.ganador, mvp: E.mvp?.nombre ?? null });
    const texto = E.ganador === 'empate' ? 'terminó en empate' : `lo ganó el equipo ${NOMBRE_EQUIPO[E.ganador]}`;
    const mvpTxt = E.mvp ? ` MVP: ${E.mvp.nombre}.` : '';
    for (const ws of todosLosJugadores()) if (!participanteDe(ws)) cartel(ws, `Captura la Bandera ${texto} (${E.puntos.rojo}–${E.puntos.azul}).${mvpTxt}`);
    log(`evento-ctf: fin, ganador=${E.ganador} ${E.puntos.rojo}-${E.puntos.azul}`);
    difundir(true);
  }

  function devolverATodos() {
    for (const p of E.jugadores.values()) {
      if (!vivo(p.ws) || !p.vuelta) continue;
      if (p.ws.char.dead) revivir(p.ws, null);
      llevar(p.ws, p.vuelta.zona, p.vuelta.x, p.vuelta.z, p.vuelta.y);
    }
  }

  function limpiar() {
    for (const eq of EQUIPOS) { const b = E.banderas[eq]; if (b?.entId != null) quitarEntidad(b.entId); }
    E.fase = 'inactivo';
    E.jugadores = new Map();
    E.puntos = { rojo: 0, azul: 0 };
    E.banderas = { rojo: null, azul: null };
    E.ganador = null;
    E.finInscripcion = E.finPartida = E.finFinal = 0;
    E.inicioCombate = 0;
    E.feed = []; E.primeraSangre = false; E.ultimoMinuto = false; E.mvp = null;
  }

  const enPreparacion = () => E.fase === 'jugando' && ahora() < E.inicioCombate;

  /* ------------------------------------------------------------------ PvP */
  function puedeAtacar(aws, hws) {
    if (E.fase !== 'jugando' || enPreparacion() || !aws || !hws || aws === hws) return false;
    const a = participanteDe(aws), h = participanteDe(hws);
    if (!a || !h || a.equipo === h.equipo) return false;
    const zn = zona();
    if (aws.zoneId !== zn || hws.zoneId !== zn) return false;
    if (aws.char.dead || hws.char.dead) return false;
    /* Proteccion al aparecer (la misma regla del juego: nadie ataca ni es
       atacado mientras dura). Tras reaparecer en la base son 3 s. */
    const t = ahora();
    if ((aws.char.safeUntil ?? 0) > t || (hws.char.safeUntil ?? 0) > t) return false;
    return dentro(aws.char.x, aws.char.z, 20) && dentro(hws.char.x, hws.char.z, 20);
  }

  /* Objetivo con la misma forma que un monstruo para el codigo de combate:
     x/z/hp leen y escriben el personaje real. */
  function vekil(hws) {
    const ch = hws.char;
    const BEC = ctx.sistemOrnegi?.('beceri');
    const der = BEC?.turetilmisMod?.(ch) ?? combat.turetilmis(ch);
    return {
      kind: 'player', pvp: true, ws: hws, id: hws.entityId,
      get x() { return ch.x; }, set x(v) { ch.x = v; },
      get z() { return ch.z; }, set z(v) { ch.z = v; },
      get y() { return ch.y ?? 0; }, set y(v) { ch.y = v; },
      get dead() { return !!ch.dead; }, set dead(_v) { /* la muerte la gestiona pvpOlum */ },
      get hp() { return ch.hp ?? der.maxHp; },
      set hp(v) {
        ch.hp = Math.max(0, Math.round(Number(v) || 0));
        hws.sonHasar = Date.now();
        frame(hws, 'vitals.update', { hp: ch.hp, mp: ch.mp ?? der.maxMp });
      },
      maxHp: der.maxHp, level: ch.level ?? 1, equip: ch.equip, derived: der,
      parryRatio: der.parryRatio,
    };
  }

  function pvpHedef(aws, entityId) {
    if (E.fase !== 'jugando') return null;
    const p = participantePorEntidad(Number(entityId));
    if (!p || !puedeAtacar(aws, p.ws)) return null;
    return vekil(p.ws);
  }

  function pvpOlum(vws, kws, aid) {
    if (!vivo(vws)) return;
    const ch = vws.char;
    if (ch.dead) return;
    ch.dead = true; ch.hp = 0;
    vws.savas = null; vws.alma = null;
    bacakDurdur(ch);
    const o = { id: vws.entityId, killerId: kws?.entityId, ...(aid != null ? { aid } : {}) };
    frame(vws, 'combat.death', o);
    broadcast(vws.zoneId, 'combat.death', o, vws);
    if (kws?.savas?.hedefId === vws.entityId) kws.savas = null;
    if (kws?.hedefId === vws.entityId) kws.hedefId = null;

    const v = participanteDe(vws), k = participanteDe(kws);
    if (v) {
      v.muertes += 1;
      v.reviveEn = ahora() + (cfg().reaparicionSeg ?? 6) * 1000;
      if (v.lleva) soltarBandera(v.lleva, ch.x, ch.z, `${v.nombre} fue derribado`);
      linea(vws, `[Evento] Reapareces en tu base en ${cfg().reaparicionSeg ?? 6} segundos.`);
    }
    const rachaRota = v?.racha ?? 0;
    if (v) v.racha = 0;
    if (k) {
      k.bajas += 1;
      k.racha = (k.racha ?? 0) + 1;
      k.mejorRacha = Math.max(k.mejorRacha ?? 0, k.racha);
    }
    if (v && k) {
      momento('baja', { k: k.nombre, keq: k.equipo, v: v.nombre, veq: v.equipo });
      if (!E.primeraSangre) { E.primeraSangre = true; momento('primeraSangre', { nombre: k.nombre, eq: k.equipo }); }
      if ([3, 5, 8, 12].includes(k.racha)) momento('racha', { nombre: k.nombre, eq: k.equipo, cant: k.racha });
      if (rachaRota >= 3) momento('cortaRacha', { nombre: k.nombre, eq: k.equipo, victima: v.nombre, cant: rachaRota });
    }
    difundir(true);
  }

  function bloqueaDirilis(ws) {
    const p = participanteDe(ws);
    return !!p && (E.fase === 'jugando' || E.fase === 'final');
  }

  /* Tocar una bandera del suelo (clic o recoger lo mas cercano). Devuelve
     true si la entidad era una bandera (asi gameloop no la mete en la bolsa). */
  function banderaTocar(ws, e) {
    if (!e?.ctf) return false;
    const p = participanteDe(ws);
    if (!p || E.fase !== 'jugando' || ws.char.dead) {
      linea(ws, '[Evento] Solo los participantes del evento pueden tocar las banderas.');
      return true;
    }
    tocar(p, e.ctf);
    return true;
  }

  function tocar(p, eq) {
    if (enPreparacion()) return;
    const b = E.banderas[eq];
    if (!b || b.estado === 'llevada') return;
    if (eq === p.equipo) {
      if (b.estado === 'suelo') devolverBandera(p, eq);
      return;
    }
    if (p.lleva) return;
    tomarBandera(p, eq);
  }

  /* ----------------------------------------------------------------- tick */
  function tik() {
    const c = cfg();
    const t = ahora();

    if (E.fase === 'inactivo') {
      if (c.activo === false) return;
      const d = new Date(t);
      const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
      const clave = `${d.toDateString()} ${hh}:${mm}`;
      if (E.ultimoHorario === clave) return;
      for (const h of c.horario ?? []) {
        if (h?.hora === `${hh}:${mm}` && (!Array.isArray(h.dias) || h.dias.includes(d.getDay()))) {
          E.ultimoHorario = clave;
          abrirInscripcion(null, 'horario');
          break;
        }
      }
      return;
    }

    if (E.fase === 'inscripcion') {
      for (const [id, p] of E.jugadores) if (!vivo(p.ws)) E.jugadores.delete(id);
      const falta = E.finInscripcion - t;
      for (const s of [180, 60, 30]) {
        if (falta <= s * 1000 && falta > (s - 5) * 1000 && !E.avisos.has(s)) {
          E.avisos.add(s);
          const txt = s >= 60 ? `${s / 60} min` : `${s} s`;
          aTodos((ws) => linea(ws, `[Evento] Captura la Bandera empieza en ${txt}. Inscritos: ${E.jugadores.size}. Escribe /ctf para unirte.`));
        }
      }
      if (falta <= 0) comenzar();
      else if (t - E.ultimaDifusion > 30000) difundir(true);
      return;
    }

    if (E.fase === 'final') {
      if (t >= E.finFinal) {
        devolverATodos();
        limpiar();
        difundir(true);
      }
      return;
    }

    /* ---- jugando ---- */
    const zn = zona();
    const rTomar = c.radioTomarBandera ?? 5, rCap = c.radioCaptura ?? 7;
    const prep = t < E.inicioCombate;
    if (!prep && E.inicioCombate && !E.avisos.has('inicio')) {
      E.avisos.add('inicio');
      momento('inicio');
      difundir(true);
    }
    if (!prep && !E.ultimoMinuto && E.finPartida - t <= 60000) {
      E.ultimoMinuto = true;
      momento('ultimoMinuto');
      difundir(true);
    }

    for (const [id, p] of E.jugadores) {
      const ws = p.ws;
      if (!vivo(ws)) {
        if (p.lleva) soltarBandera(p.lleva, p.ultimaX ?? base(p.equipo).x, p.ultimaZ ?? base(p.equipo).z, `${p.nombre} se desconectó`);
        E.jugadores.delete(id);
        aParticipantes((w) => linea(w, `[Evento] ${p.nombre} abandonó la partida.`));
        difundir(true);
        continue;
      }
      const ch = ws.char;
      if (ch.dead) {
        if (p.reviveEn && t >= p.reviveEn) {
          p.reviveEn = 0;
          const pt = puntoBase(p.equipo);
          if (ws.zoneId === zn) revivir(ws, pt.x, pt.z);
          else { revivir(ws, null); llevar(ws, zn, pt.x, pt.z, alturaEn(pt.x, pt.z)); }
        }
        continue;
      }
      if (ws.zoneId !== zn) {
        /* Uso un portal o el regreso a la ciudad: vuelve a su base. */
        const pt = puntoBase(p.equipo);
        if (p.lleva) soltarBandera(p.lleva, p.ultimaX ?? base(p.equipo).x, p.ultimaZ ?? base(p.equipo).z, `${p.nombre} salió de la arena`);
        llevar(ws, zn, pt.x, pt.z, alturaEn(pt.x, pt.z));
        continue;
      }
      if (!dentro(ch.x, ch.z, 12)) {
        const pt = puntoBase(p.equipo);
        isinla(ws, pt.x, pt.z);
        linea(ws, '[Evento] No puedes salir de la arena durante la partida.');
        continue;
      }
      p.ultimaX = ch.x; p.ultimaZ = ch.z;

      /* Preparacion: cada equipo espera en su base hasta la señal. */
      if (prep) {
        const bp = base(p.equipo);
        if (Math.hypot(bp.x - ch.x, bp.z - ch.z) > (c.radioPreparacion ?? 14)) {
          const pt = puntoBase(p.equipo);
          isinla(ws, pt.x, pt.z);
        }
        continue;
      }

      /* Banderas al alcance: robar, devolver o capturar. */
      for (const eq of EQUIPOS) {
        const b = E.banderas[eq];
        if (!b || b.estado === 'llevada') continue;
        if (Math.hypot(b.x - ch.x, b.z - ch.z) <= rTomar) tocar(p, eq);
      }
      if (p.lleva) {
        const propia = E.banderas[p.equipo];
        const bp = base(p.equipo);
        if (propia?.estado === 'base' && Math.hypot(bp.x - ch.x, bp.z - ch.z) <= rCap) {
          capturar(p);
          if (E.fase !== 'jugando') return;
        }
      }
    }

    /* Bandera olvidada en el suelo: vuelve sola a su base. */
    for (const eq of EQUIPOS) {
      const b = E.banderas[eq];
      if (b?.estado === 'suelo' && t >= b.hasta) {
        banderaABase(eq);
        aParticipantes((ws) => linea(ws, `[Bandera] La ${BANDERA_NOMBRE[eq].toLowerCase()} volvió sola a su base.`));
        difundir(true);
      }
    }

    /* Mirones fuera del evento: se les saca de la arena. */
    const sal = c.salidaEspectadores;
    for (const ws of world.zoneState?.get(zn)?.players ?? []) {
      if (!vivo(ws) || participanteDe(ws) || ws.char.dead) continue;
      if (dentro(ws.char.x, ws.char.z, 0) && sal) {
        isinla(ws, sal.x, sal.z);
        linea(ws, '[Evento] La arena está cerrada mientras dura Captura la Bandera.');
      }
    }

    const vivos = [...E.jugadores.values()];
    const porEquipo = (eq) => vivos.filter((p) => p.equipo === eq).length;
    if (!porEquipo('rojo') || !porEquipo('azul')) {
      terminar(porEquipo('rojo') ? 'rojo' : porEquipo('azul') ? 'azul' : 'empate');
      return;
    }
    if (t >= E.finPartida) { terminar(); return; }
    if (t - E.ultimaDifusion > 5000) difundir(true);
  }

  /* ------------------------------------------------ estado para el cliente */
  function estadoPara(ws) {
    const c = cfg();
    const yo = participanteDe(ws);
    const d = {
      fase: E.fase,
      arena: c.nombreArena ?? 'Arena',
      ahora: ahora(),
      meta: c.capturasParaGanar ?? 3,
      inscritos: E.jugadores.size,
      inscrito: !!yo,
      equipo: yo?.equipo ?? null,
      npcs: cfg().npcs ?? ['npc_ch_fortress_official'],
    };
    if (E.fase === 'inscripcion') d.fin = E.finInscripcion;
    if (E.fase === 'jugando') { d.fin = E.finPartida; d.inicio = E.inicioCombate; }
    if (E.fase === 'final') { d.fin = E.finFinal; d.ganador = E.ganador; d.premio = yo?.premio ?? ''; d.mvp = E.mvp; }
    if (yo && (E.fase === 'jugando' || E.fase === 'final')) { d.feed = E.feed.slice(-8); d.racha = yo.racha ?? 0; d.llevo = yo.lleva ?? null; d.muerto = !!yo.ws?.char?.dead; d.reviveEn = yo.reviveEn || 0; }
    if (E.fase === 'jugando' || E.fase === 'final') {
      d.puntos = { ...E.puntos };
      d.banderas = {};
      for (const eq of EQUIPOS) {
        const b = E.banderas[eq];
        d.banderas[eq] = b ? { estado: b.estado, portador: b.portador != null ? (E.jugadores.get(b.portador)?.nombre ?? null) : null } : null;
      }
      d.jugadores = [...E.jugadores.values()].map((p) => ({
        id: p.ws?.entityId, nombre: p.nombre, equipo: p.equipo,
        capturas: p.capturas, bajas: p.bajas, muertes: p.muertes,
        lleva: !!p.lleva, muerto: !!p.ws?.char?.dead,
      }));
    }
    return d;
  }

  function difundir(forzar) {
    E.ultimaDifusion = ahora();
    if (E.fase === 'jugando' || E.fase === 'final') {
      aParticipantes((ws) => frame(ws, 'son.ctf', estadoPara(ws)));
      /* Los demas solo necesitan saber que no hay inscripcion abierta. */
      if (forzar) for (const ws of todosLosJugadores()) if (!participanteDe(ws)) frame(ws, 'son.ctf', { fase: 'ocupado', arena: cfg().nombreArena });
      return;
    }
    aTodos((ws) => frame(ws, 'son.ctf', estadoPara(ws)));
  }

  /* --------------------------------------------------------------- comandos */
  function unirse(ws) {
    const c = cfg();
    if (E.fase !== 'inscripcion') {
      linea(ws, E.fase === 'inactivo' ? '[Evento] Ahora no hay inscripción abierta para Captura la Bandera.' : '[Evento] La partida ya empezó; espera a la próxima.');
      return;
    }
    if (participanteDe(ws)) { linea(ws, '[Evento] Ya estás inscrito. Escribe /ctf salir para borrarte.'); return; }
    if ((ws.char.level ?? 1) < (c.nivelMinimo ?? 1)) { linea(ws, `[Evento] Necesitas nivel ${c.nivelMinimo} para participar.`); return; }
    const maxTotal = Math.max(2, (c.maxJugadoresPorEquipo ?? 20) * 2);
    if (E.jugadores.size >= maxTotal) { linea(ws, '[Evento] El evento está lleno.'); return; }
    E.jugadores.set(ws.char.id, {
      ws, charId: ws.char.id, nombre: ws.char.name ?? `#${ws.char.id}`,
      equipo: null, capturas: 0, bajas: 0, muertes: 0, devueltas: 0, lleva: null, reviveEn: 0,
    });
    linea(ws, `[Evento] Inscrito en Captura la Bandera (${E.jugadores.size} ${E.jugadores.size === 1 ? "jugador" : "jugadores"}). Te llevaremos a la arena al empezar.`);
    difundir(true);
  }

  function salir(ws) {
    const p = participanteDe(ws);
    if (!p) { linea(ws, '[Evento] No estás inscrito.'); return; }
    if (E.fase !== 'inscripcion') { linea(ws, '[Evento] No puedes salir con la partida en marcha.'); return; }
    E.jugadores.delete(p.charId);
    linea(ws, '[Evento] Te has borrado de Captura la Bandera.');
    difundir(true);
  }

  function info(ws) {
    const c = cfg();
    if (E.fase === 'inactivo') {
      const h = (c.horario ?? []).map((x) => `${(x.dias ?? []).map((n) => ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][n]).join('/') || 'todos los días'} ${x.hora}`).join(', ');
      linea(ws, `[Evento] Captura la Bandera en ${c.nombreArena}. Próximas: ${h || 'sin horario'}.`);
      return;
    }
    if (E.fase === 'inscripcion') {
      const s = Math.max(0, Math.round((E.finInscripcion - ahora()) / 1000));
      linea(ws, `[Evento] Inscripción abierta: quedan ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}. Inscritos: ${E.jugadores.size}.`);
      return;
    }
    linea(ws, `[Evento] En juego: Rojo ${E.puntos.rojo} – ${E.puntos.azul} Azul.`);
  }

  /* Ventana del NPC del evento: todo lo que el jugador necesita saber. */
  function infoNpc(ws) {
    const c = cfg();
    const yo = participanteDe(ws);
    const pr = c.premios ?? {};
    const oro = (o) => Math.max(0, Math.trunc(o?.oro ?? 0));
    frame(ws, 'son.ctf.info', {
      fase: E.fase,
      ahora: ahora(),
      arena: c.nombreArena ?? 'Arena',
      npc: c.npcNombre ?? 'Oficial del Evento',
      activo: c.activo !== false,
      horario: textoHorario(),
      proximo: E.fase === 'inactivo' && c.activo !== false ? proximoHorario() : null,
      fin: E.fase === 'inscripcion' ? E.finInscripcion : E.fase === 'jugando' ? E.finPartida : E.fase === 'final' ? E.finFinal : null,
      inscritos: E.jugadores.size,
      inscrito: !!yo,
      puntos: E.fase === 'jugando' || E.fase === 'final' ? { ...E.puntos } : null,
      reglas: {
        meta: c.capturasParaGanar ?? 3,
        duracionMin: c.duracionMin ?? 15,
        inscripcionMin: c.inscripcionMin ?? 5,
        nivelMinimo: c.nivelMinimo ?? 1,
        minPorEquipo: c.minJugadoresPorEquipo ?? 1,
        maxPorEquipo: c.maxJugadoresPorEquipo ?? 20,
        reaparicionSeg: c.reaparicionSeg ?? 6,
      },
      premios: {
        ganador: oro(pr.ganador), perdedor: oro(pr.perdedor), empate: oro(pr.empate),
        porCaptura: Math.max(0, Math.trunc(pr.porCaptura ?? 0)), mvp: oro(pr.mvp),
        objetosGanador: (pr.ganador?.objetos ?? []).map((o) => {
          const def = ctx.ITEMSTATS?.get?.(String(o?.id ?? ''));
          return def ? `${def.name ?? def.id}${(o.cantidad ?? 1) > 1 ? ` x${o.cantidad}` : ''}` : null;
        }).filter(Boolean),
      },
    });
  }

  /* /ctf, /ctf salir, /ctf info (jugadores) */
  function chat(ws, metin) {
    if (!vivo(ws)) return true;
    const partes = String(metin).trim().split(/\s+/).slice(1);
    const sub = (partes[0] ?? '').toLowerCase();
    if (!sub || sub === 'unirme' || sub === 'unir' || sub === 'join') unirse(ws);
    else if (sub === 'salir' || sub === 'leave') salir(ws);
    else info(ws);
    return true;
  }

  /* /gm ctf iniciar [min] | ya | parar | estado */
  function gm(ws, args) {
    const sub = String(args?.[0] ?? 'estado').toLowerCase();
    if (sub === 'iniciar' || sub === 'abrir' || sub === 'start') {
      const err = abrirInscripcion(args?.[1] != null ? Number(args[1]) : null, ws?.char?.name);
      return err ? { ok: false, mesaj: err } : { ok: true, mesaj: 'Inscripción de Captura la Bandera abierta.' };
    }
    if (sub === 'ya' || sub === 'now') {
      if (E.fase !== 'inscripcion') return { ok: false, mesaj: 'Primero abre la inscripción: /gm ctf iniciar' };
      comenzar();
      return { ok: true, mesaj: E.fase === 'jugando' ? 'Partida iniciada.' : 'No había jugadores suficientes; se canceló.' };
    }
    if (sub === 'parar' || sub === 'stop' || sub === 'cancelar') {
      if (E.fase === 'inactivo') return { ok: false, mesaj: 'No hay evento en marcha.' };
      if (E.fase === 'jugando') { terminar(); return { ok: true, mesaj: 'Partida terminada; se reparten premios según el marcador.' }; }
      cancelar('lo canceló un GM');
      return { ok: true, mesaj: 'Evento cancelado.' };
    }
    const s = estadoPara(ws);
    return { ok: true, mesaj: `CTF fase=${s.fase} inscritos=${s.inscritos}${s.puntos ? ` rojo=${s.puntos.rojo} azul=${s.puntos.azul}` : ''}` };
  }

  /* ------------------------------------------------------- ciclo de vida */
  function cikis(ws) {
    const p = participanteDe(ws);
    if (!p) return;
    if (p.lleva) soltarBandera(p.lleva, ws.char.x, ws.char.z, `${p.nombre} se desconectó`);
    /* Que no vuelva a entrar dentro de la arena: se guarda su punto de origen. */
    if (p.vuelta && (E.fase === 'jugando' || E.fase === 'final')) {
      const ch = ws.char;
      ch.x = p.vuelta.x; ch.z = p.vuelta.z; ch.y = p.vuelta.y;
      if (p.vuelta.zona) ch.zone = p.vuelta.zona;
      if (ch.dead) { ch.dead = false; ch.hp = Math.max(1, ch.hp ?? 1); }
    }
    E.jugadores.delete(p.charId);
    difundir(true);
  }

  function mesaj(ws, t, d) {
    if (t === 'son.ctf.info') { if (vivo(ws)) infoNpc(ws); return true; }
    if (t === 'son.ctf.unirme') { if (vivo(ws)) { if (d?.salir) salir(ws); else unirse(ws); } return true; }
    /* zone.ready llega al entrar al juego y al cambiar de zona: se le manda
       el estado actual para que vea la inscripcion o el marcador. NO se
       consume (los demas modulos tambien lo necesitan). */
    if (t === 'zone.ready' && vivo(ws)) {
      setTimeout(() => {
        if (!vivo(ws)) return;
        if ((E.fase === 'jugando' || E.fase === 'final') && !participanteDe(ws)) frame(ws, 'son.ctf', { fase: 'ocupado', arena: cfg().nombreArena });
        else frame(ws, 'son.ctf', estadoPara(ws));
      }, 1500);
    }
    return false;
  }

  if (RELOJ) clearInterval(RELOJ);
  RELOJ = setInterval(() => {
    try { tik(); } catch (e) { log(`evento-ctf: error en tick: ${String(e?.stack ?? e).slice(0, 300)}`); }
  }, 500);
  RELOJ.unref?.();

  return {
    mesaj, cikis,
    pvpHedef, pvpOlum, banderaTocar, bloqueaDirilis,
    chat, gm,
    estado: () => ({ fase: E.fase, inscritos: E.jugadores.size, puntos: { ...E.puntos } }),
  };
}
