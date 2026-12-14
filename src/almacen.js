// Acceso a datos. Con Supabase configurado usa la base de datos (cada persona ve solo lo suyo, por RLS);
// sin Supabase, guarda en este teléfono (modo local). Las lecturas quedan en caché para abrir sin conexión.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const modoLocal = !SUPABASE_URL || !SUPABASE_KEY;
export const supa = modoLocal ? null : createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ap-sesion' }
});

const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  del(k) { try { localStorage.removeItem(k); } catch { } }
};
export const local = LS;

// ---------------------------------------------------------------- sesión
let _usuario;
export async function usuario() {
  if (_usuario !== undefined) return _usuario;
  if (modoLocal) return (_usuario = { id: 'local', email: null });
  const { data } = await supa.auth.getSession();
  return (_usuario = data.session?.user || null);
}
export async function enviarCodigo(email) {
  const { error } = await supa.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}
export async function verificarCodigo(email, token) {
  const { data, error } = await supa.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
  _usuario = data.user;
  return data.user;
}
export async function salir() {
  if (!modoLocal) await supa.auth.signOut();
  Object.keys(localStorage).filter(k => k.startsWith('ap:')).forEach(k => localStorage.removeItem(k));
  _usuario = undefined;
}

// ---------------------------------------------------------------- consultas
// q = { eq: {col: valor}, gte: {col: valor}, lte: {col: valor}, orden: 'col', desc: true, limite: n }
function aplicarLocal(filas, q = {}) {
  let xs = filas.filter(f => Object.entries(q.eq || {}).every(([k, v]) => f[k] === v)
    && Object.entries(q.gte || {}).every(([k, v]) => f[k] >= v)
    && Object.entries(q.lte || {}).every(([k, v]) => f[k] <= v));
  if (q.orden) xs = [...xs].sort((a, b) => (a[q.orden] > b[q.orden] ? 1 : a[q.orden] < b[q.orden] ? -1 : 0) * (q.desc ? -1 : 1));
  if (q.limite) xs = xs.slice(0, q.limite);
  return xs;
}
function consulta(tabla, q = {}) {
  let r = supa.from(tabla).select('*');
  for (const [k, v] of Object.entries(q.eq || {})) r = v === null ? r.is(k, null) : r.eq(k, v);
  for (const [k, v] of Object.entries(q.gte || {})) r = r.gte(k, v);
  for (const [k, v] of Object.entries(q.lte || {})) r = r.lte(k, v);
  if (q.orden) r = r.order(q.orden, { ascending: !q.desc });
  if (q.limite) r = r.limit(q.limite);
  return r;
}
const tablaLocal = t => LS.get('ap:t:' + t, []);
const guardarLocal = (t, filas) => LS.set('ap:t:' + t, filas);
const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const coincide = (f, eq) => Object.entries(eq).every(([k, v]) => f[k] === v);

export class SinConexion extends Error { constructor() { super('Sin conexión: no se pudo guardar. Inténtalo de nuevo cuando tengas internet.'); } }
const esRed = e => e instanceof TypeError || /fetch|network|Failed/i.test(e?.message || '');

export const db = {
  async listar(tabla, q = {}) {
    if (modoLocal) return aplicarLocal(tablaLocal(tabla), q);
    const clave = 'ap:c:' + tabla + JSON.stringify(q);
    try {
      const { data, error } = await consulta(tabla, q);
      if (error) throw error;
      LS.set(clave, data);
      return data;
    } catch (e) {
      const c = LS.get(clave);
      if (c && esRed(e)) return c;
      throw e;
    }
  },
  async uno(tabla, eq) {
    const xs = await this.listar(tabla, { eq, limite: 1 });
    return xs[0] || null;
  },
  async insertar(tabla, fila) {
    const u = await usuario();
    if (modoLocal) {
      const f = { id: nuevoId(), user_id: u.id, creado: new Date().toISOString(), ...fila };
      guardarLocal(tabla, [...tablaLocal(tabla), f]); return f;
    }
    try {
      const { data, error } = await supa.from(tabla).insert({ user_id: u.id, ...fila }).select().single();
      if (error) throw error; return data;
    } catch (e) { throw esRed(e) ? new SinConexion() : e; }
  },
  async actualizar(tabla, eq, cambios) {
    if (modoLocal) { guardarLocal(tabla, tablaLocal(tabla).map(f => coincide(f, eq) ? { ...f, ...cambios } : f)); return; }
    try {
      let r = supa.from(tabla).update(cambios);
      for (const [k, v] of Object.entries(eq)) r = r.eq(k, v);
      const { error } = await r; if (error) throw error;
    } catch (e) { throw esRed(e) ? new SinConexion() : e; }
  },
  async borrar(tabla, eq) {
    if (modoLocal) { guardarLocal(tabla, tablaLocal(tabla).filter(f => !coincide(f, eq))); return; }
    try {
      let r = supa.from(tabla).delete();
      for (const [k, v] of Object.entries(eq)) r = r.eq(k, v);
      const { error } = await r; if (error) throw error;
    } catch (e) { throw esRed(e) ? new SinConexion() : e; }
  },
  // Inserta o reemplaza según las columnas únicas "claves" (además de user_id).
  async guardar(tabla, fila, claves) {
    const u = await usuario();
    const completa = { user_id: u.id, ...fila };
    if (modoLocal) {
      const xs = tablaLocal(tabla), eq = Object.fromEntries(claves.map(k => [k, completa[k]]));
      const i = xs.findIndex(f => coincide(f, eq));
      if (i >= 0) xs[i] = { ...xs[i], ...completa }; else xs.push({ id: nuevoId(), creado: new Date().toISOString(), ...completa });
      guardarLocal(tabla, xs); return i >= 0 ? xs[i] : xs[xs.length - 1];
    }
    try {
      const { data, error } = await supa.from(tabla).upsert(completa, { onConflict: claves.join(',') }).select().single();
      if (error) throw error; return data;
    } catch (e) { throw esRed(e) ? new SinConexion() : e; }
  },
  async rpc(fn, args) {
    if (modoLocal) return null;
    const { data, error } = await supa.rpc(fn, args);
    if (error) throw error; return data;
  }
};
