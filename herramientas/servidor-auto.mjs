/**
 * Epic Road - servidor con actualización automática desde GitHub.
 *
 * Arranca el servidor del juego (server/server.js) y cada pocos segundos
 * mira si hay cambios nuevos en GitHub. Si los hay:
 *   - los descarga (solo si se pueden aplicar sin pisar nada tuyo);
 *   - si cambió server/package.json, instala dependencias;
 *   - si cambió algo de client/, regenera los .br/.gz;
 *   - si cambió algo de server/, reinicia el servidor.
 * Si el servidor se cae, lo vuelve a levantar.
 *
 * Uso:  node herramientas/servidor-auto.mjs   (o SERVIDOR-AUTO.bat)
 * Opciones (variables de entorno):
 *   EPIC_INTERVALO=30     segundos entre revisiones de GitHub
 *   EPIC_RAMA=main        rama que se sigue
 *   EPIC_COMANDO="node server.js"   comando del servidor (para pruebas)
 */
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = path.join(RAIZ, 'server');
const INTERVALO = Math.max(5, Number(process.env.EPIC_INTERVALO) || 30) * 1000;
const RAMA = process.env.EPIC_RAMA || 'main';
const COMANDO = (process.env.EPIC_COMANDO || 'node server.js').split(' ');

const hora = () => new Date().toLocaleTimeString('es-MX', { hour12: false });
const log = (m) => console.log(`\x1b[36m[auto ${hora()}]\x1b[0m ${m}`);
const aviso = (m) => console.log(`\x1b[33m[auto ${hora()}]\x1b[0m ${m}`);

function git(...args) {
  return execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

/* ---------- servidor del juego ---------- */
let hijo = null;
let reiniciando = false;
let parando = false;

function arrancar() {
  log('Iniciando el servidor del juego...');
  hijo = spawn(COMANDO[0], COMANDO.slice(1), { cwd: SERVER, stdio: 'inherit' });
  hijo.on('exit', (codigo) => {
    hijo = null;
    if (parando || reiniciando) return;
    aviso(`El servidor se detuvo (código ${codigo}). Lo levanto de nuevo en 3 s...`);
    setTimeout(() => { if (!hijo && !parando) arrancar(); }, 3000);
  });
}

function detener() {
  return new Promise((ok) => {
    if (!hijo) return ok();
    hijo.once('exit', () => ok());
    hijo.kill();
    setTimeout(() => { try { hijo?.kill('SIGKILL'); } catch {} }, 8000);
  });
}

async function reiniciar() {
  reiniciando = true;
  log('Reiniciando el servidor para aplicar los cambios...');
  await detener();
  reiniciando = false;
  arrancar();
}

/* ---------- revisión de GitHub ---------- */
let tieneRemoto = false;
try { tieneRemoto = git('remote').split(/\s+/).includes('origin'); } catch {}

let ocupado = false;
let avisadoPara = '';   // no repetir el mismo aviso de choque
async function revisar() {
  if (ocupado || !tieneRemoto) return;
  ocupado = true;
  try {
    try { git('fetch', '--quiet', 'origin', RAMA); }
    catch { aviso('No pude conectar con GitHub; lo intento en la próxima revisión.'); return; }

    const antes = git('rev-parse', 'HEAD');
    const remoto = git('rev-parse', `origin/${RAMA}`);
    if (antes === remoto) return;
    // ¿GitHub tiene algo que aquí no hay?
    const faltan = Number(git('rev-list', '--count', `HEAD..origin/${RAMA}`));
    if (!faltan) return;

    try { git('merge', '--ff-only', '--quiet', `origin/${RAMA}`); }
    catch {
      if (avisadoPara === remoto) return;
      avisadoPara = remoto;
      aviso('Hay cambios nuevos en GitHub, pero no los puedo aplicar solo: en esta PC hay');
      aviso('cambios sin subir que tocan los mismos archivos, o versiones distintas.');
      aviso('Sube primero tus cambios (o pide a Claude que junte las dos versiones).');
      return;
    }

    const cambios = git('diff', '--name-only', antes, 'HEAD').split('\n').filter(Boolean);
    const autores = git('log', '--format=%an: %s', `${antes}..HEAD`).split('\n').filter(Boolean);
    log(`Descargados ${faltan} cambio(s) de GitHub (${cambios.length} archivo(s)):`);
    for (const a of autores.slice(0, 8)) log(`   • ${a}`);

    if (cambios.some((f) => /^server\/package(-lock)?\.json$/.test(f))) {
      log('Instalando dependencias nuevas del servidor...');
      try { execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: SERVER, stdio: 'inherit', shell: true }); }
      catch { aviso('npm install falló; revisa el mensaje de arriba.'); }
    }
    if (cambios.some((f) => f.startsWith('client/'))) {
      log('Preparando los archivos del cliente (comprimidos)...');
      try { execFileSync(process.execPath, ['gen_sikistir.mjs'], { cwd: SERVER, stdio: 'ignore' }); }
      catch { aviso('No se pudieron regenerar los comprimidos; el servidor usará los originales.'); }
    }
    if (cambios.some((f) => f.startsWith('server/'))) await reiniciar();
    else log('Cambios aplicados sin reiniciar. En el celular: cierra y abre la app para verlos.');
  } catch (e) {
    aviso(`Error revisando GitHub: ${e.message.split('\n')[0]}`);
  } finally {
    ocupado = false;
  }
}

/* ---------- inicio ---------- */
console.log('');
log('Epic Road - servidor con actualización automática');
if (tieneRemoto) log(`Revisando GitHub (rama ${RAMA}) cada ${INTERVALO / 1000} s.`);
else aviso('Este proyecto aún no está conectado a GitHub: el servidor funciona, pero sin actualizarse solo.');
console.log('');

arrancar();
if (tieneRemoto) {
  setTimeout(revisar, 2000);
  setInterval(revisar, INTERVALO);
}

const salir = async () => { parando = true; await detener(); process.exit(0); };
process.on('SIGINT', salir);
process.on('SIGTERM', salir);
