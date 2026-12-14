// Utilidades comunes a todas las pantallas: fechas, formatos, navegación, arranque y avisos en pantalla.
import { db, usuario, modoLocal, local } from './almacen.js';
import { completarPerfil } from './perfil.js';

// ---------------------------------------------------------------- formato
export const $ = id => document.getElementById(id);
export const num = x => Math.round(x).toLocaleString('es-CL');
export const fmt = v => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('es-CL');
export const coma = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');
export const mayus = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------------------------------------------------------------- fechas (siempre la fecha local del teléfono)
const DIA = 86400000;
export const DIAS_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const DIAS_CORTO = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoyISO = () => iso(new Date());
export const aFecha = s => new Date(s + 'T12:00:00');
export const utc = s => new Date(s + 'T00:00:00Z');
export const sumarDias = (s, n) => iso(new Date(aFecha(s).getTime() + n * DIA));
export const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / DIA);
export const lunesDe = s => { const d = aFecha(s); return sumarDias(s, -((d.getDay() + 6) % 7)); };
export const diaSemana = s => aFecha(s).getDay();
export const fechaLarga = s => { const d = aFecha(s); return `${mayus(DIAS_LARGO[d.getDay()])} ${d.getDate()}`; };
export const fechaCorta = s => { const d = aFecha(s); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
export const horaAhora = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const aMin = t => { if (!t) return NaN; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
export const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
export function rangoSemana(lunes) {
  const dom = sumarDias(lunes, 6), a = aFecha(lunes), b = aFecha(dom);
  return a.getMonth() === b.getMonth() ? `lunes ${a.getDate()} a domingo ${b.getDate()}` : `lunes ${a.getDate()} de ${MESES[a.getMonth()]} a domingo ${b.getDate()} de ${MESES[b.getMonth()]}`;
}

// ---------------------------------------------------------------- navegación
// data-volver="pagina.html": vuelve atrás si se llegó desde dentro de la app; si se abrió directo, va a esa pantalla.
function vieneDeAdentro() {
  try {
    const r = document.referrer && new URL(document.referrer);
    return r && r.origin === location.origin && r.pathname !== location.pathname
      && !/configuracion|entrar|index\.html$|\/$/.test(r.pathname) && history.length > 1;
  } catch { return false; }
}
export function volver(destino) { if (vieneDeAdentro()) history.back(); else location.href = destino; }
document.addEventListener('click', e => {
  const a = e.target.closest('[data-volver]');
  if (!a) return;
  e.preventDefault(); e.stopPropagation(); volver(a.dataset.volver);
}, true);

// ---------------------------------------------------------------- mensajes en pantalla
export function aviso(texto, ms = 3200) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = texto; el.classList.add('visible');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('visible'), ms);
}
export async function intentar(fn, ok) {
  try { const r = await fn(); if (ok) aviso(ok); return r; }
  catch (e) { console.error(e); aviso(e.message || 'No se pudo guardar.'); throw e; }
}

// ---------------------------------------------------------------- arranque de cada pantalla
// Verifica la sesión y el perfil. Sin sesión va a entrar.html; sin configuración, a configuracion.html.
export async function arrancar({ necesitaPerfil = true } = {}) {
  registrarServiceWorker();
  const u = await usuario();
  if (!u) { location.replace('entrar.html'); return new Promise(() => { }); }
  let fila = null;
  try { fila = await db.uno('perfiles', { user_id: u.id }); } catch (e) { console.error(e); }
  const perfil = fila ? completarPerfil(fila.config, fila.nombre) : null;
  if (necesitaPerfil && (!perfil || !perfil.configurado)) { location.replace('configuracion.html'); return new Promise(() => { }); }
  document.documentElement.classList.toggle('modo-local', modoLocal);
  return { usuario: u, perfil };
}

export async function guardarPerfil(u, perfil) {
  return db.guardar('perfiles', { nombre: perfil.nombre || '', config: perfil, actualizado: new Date().toISOString() }, ['user_id']);
}

function registrarServiceWorker() {
  if (!('serviceWorker' in navigator) || location.hostname === 'localhost' && !local.get('ap:sw-dev')) return;
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('service worker', e));
}
