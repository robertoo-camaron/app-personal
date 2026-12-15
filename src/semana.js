// El menú de la semana de cada persona: se genera una vez por semana con su perfil, sus precios y su historial,
// y se guarda en la tabla menus. Lo que la persona hace durante la semana (cambiar un plato, marcar lo que comió,
// marcar la compra) va en menus.estado.
import { db, local } from './almacen.js';
import { generarSemana, evaluarReceta, gramosReceta, factores, porciones, precioKg, AJUSTES, clp, POOL, comeEn } from './lib/generador-menu.js';
import { adaptarRecetario, unirPerfiles } from './lib/adaptar-recetas.js';
import { contextoMenu, miembros } from './perfil.js';
import { lunesDe, hoyISO, sumarDias, utc, aFecha } from './comun.js';

let _datos;
export async function datosRecetario() {
  if (!_datos) _datos = (await import('./datos/recetas.json')).default;
  return _datos;
}

// ---------------------------------------------------------------- precios
// Prioridad por persona: lo que pagó (mientras ODEPA no se mueva más de 15 %) > ODEPA de su región y canal > estimado.
export async function precios(perfil, datos) {
  const manual = {}, origen = {};
  let fuente = [], propios = [];
  try { fuente = await db.listar('precios_fuente', { eq: { region: perfil.comida.region }, orden: 'semana', desc: true, limite: 2000 }); } catch (e) { console.warn('precios ODEPA', e); }
  try { propios = await db.listar('precios_usuario', { orden: 'fecha', desc: true, limite: 500 }); } catch (e) { console.warn('precios propios', e); }
  const ultimo = {};
  for (const f of fuente) { const k = f.ingrediente + '|' + f.fuente; if (!ultimo[k]) ultimo[k] = f; }
  const canal = perfil.comida.canal;
  for (const [nombre, info] of Object.entries(datos.precios)) {
    const feria = ultimo[nombre + '|odepa_feria'], sup = ultimo[nombre + '|odepa_super'];
    const deFeria = info.canal === 'feria' && canal !== 'super';
    const odepa = deFeria ? (feria || sup) : (sup || (canal !== 'super' ? feria : null));
    if (odepa) { manual[nombre] = odepa.clp_kg; origen[nombre] = { tipo: 'odepa', semana: odepa.semana }; }
  }
  const vistos = new Set();
  for (const p of propios) {
    if (vistos.has(p.ingrediente)) continue; vistos.add(p.ingrediente);
    const ahora = manual[p.ingrediente];
    if (p.odepa_al_corregir && ahora && Math.abs(ahora - p.odepa_al_corregir) > 0.15 * p.odepa_al_corregir) { origen[p.ingrediente] = { ...origen[p.ingrediente], cambio: p }; continue; }
    manual[p.ingrediente] = p.clp_kg; origen[p.ingrediente] = { tipo: 'propio', fecha: p.fecha };
  }
  const semanas = Object.values(origen).filter(o => o.tipo === 'odepa').map(o => o.semana).sort();
  return { manual, origen, odepaSemana: semanas[semanas.length - 1] || null };
}

// ---------------------------------------------------------------- recetario de la persona
export function perfilRecetario(perfil) {
  const ms = miembros(perfil);
  const u = unirPerfiles(ms.map(m => m.perfil || {}));
  u.equipo = perfil.comida.equipo || null;
  u.ninos = ms.some(m => m.nino);
  return u;
}
export function recetarioPersonal(perfil, datos) {
  const p = perfilRecetario(perfil);
  if (!p.alergias.length && !p.noMeGusta.length && !p.dietas.length && !p.equipo && !p.ninos) return { recetas: datos.recetas, excluidas: [] };
  return adaptarRecetario(datos.recetas, p, datos);
}

// Comidas del día en orden, con su nombre. La clave distingue las colaciones (colacion1, colacion2, colacion3).
export const NOMBRE_COMIDA = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', once: 'Once', cena: 'Cena', colacion: 'Colación' };
export function comidasPlanificadas(perfil) {
  const cs = perfil.comida.comidas?.length ? perfil.comida.comidas : ['desayuno', 'cena'];
  const n = perfil.comida.colaciones || 0, col = k => ({ clave: 'colacion' + k, tipo: 'colacion', nombre: n > 1 ? `Colación ${k}` : 'Colación' });
  const out = [];
  if (cs.includes('desayuno')) out.push({ clave: 'desayuno', tipo: 'desayuno', nombre: 'Desayuno' });
  if (n >= 1) out.push(col(1));
  if (cs.includes('almuerzo')) out.push({ clave: 'almuerzo', tipo: 'almuerzo', nombre: 'Almuerzo' });
  if (n >= 2) out.push(col(2));
  if (cs.includes('once')) out.push({ clave: 'once', tipo: 'once', nombre: 'Once' });
  if (cs.includes('cena')) out.push({ clave: 'cena', tipo: 'cena', nombre: 'Cena' });
  if (n >= 3) out.push(col(3));
  return out;
}

// Calorías, proteína y costo de la porción de esta persona, servida como `comida` (las recetas están hechas
// para 2.250 kcal y 160 g al día; cada comida es una parte del día). Sin comida: la que esta persona come de ese tipo.
export function porcionDe(receta, perfil, datos, preciosManuales = {}, comida = null) {
  let yo = miembros(perfil)[0];
  if (!comida) comida = Object.keys(POOL).find(c => POOL[c] === receta.comida && comeEn(yo, c)) || receta.comida;
  if (!comeEn(yo, comida)) yo = comida === 'colacion' ? { ...yo, colaciones: 1 } : { ...yo, comidas: [comida] };
  const ctx = { precios: datos.precios, preciosManuales, hogar: { canal: perfil.comida.canal, miembros: [yo] } };
  const e = evaluarReceta(receta, ctx, 1, comida);
  return { kcal: Math.round(e.kcal), prot: Math.round(e.prot), costo: Math.round(e.costo / 10) * 10 };
}

// ---------------------------------------------------------------- historial y preferencias
async function historial(lunes) {
  const desde = sumarDias(lunes, -7 * 8);
  const xs = await db.listar('menus', { gte: { semana: desde }, lte: { semana: sumarDias(lunes, -7) } });
  const h = {};
  for (const m of xs) for (const d of (m.resultado?.dias || [])) {
    const cena = m.estado?.cambios?.[d.fecha + '|cena'] || d.cena;
    if (cena && d.cocina && (!h[cena] || utc(d.fecha) > h[cena])) h[cena] = utc(d.fecha);
    const alm = m.estado?.cambios?.[d.fecha + '|almuerzo'] || d.almuerzo;
    if (alm && !d.sobraAlmuerzo && (!h[alm] || utc(d.fecha) > h[alm])) h[alm] = utc(d.fecha);
  }
  return h;
}
export async function preferencias() {
  const xs = await db.listar('preferencias');
  return { encanta: xs.filter(x => x.tipo === 'encanta').map(x => x.receta_id), noMas: xs.filter(x => x.tipo === 'no_mas').map(x => x.receta_id), filas: xs };
}

// ---------------------------------------------------------------- la semana
export async function semana(perfil, { lunes = lunesDe(hoyISO()), forzar = false, decision = undefined } = {}) {
  const datos = await datosRecetario();
  let fila = forzar ? null : await db.uno('menus', { semana: lunes });
  const pr = await precios(perfil, datos);
  if (!fila || !fila.resultado) {
    const anterior = forzar ? await db.uno('menus', { semana: lunes }) : null;
    const [hist, pref] = await Promise.all([historial(lunes), preferencias()]);
    let ctx = contextoMenu(perfil, datos, lunes, { preciosManuales: pr.manual, preferencias: pref, historial: hist });
    const dec = decision !== undefined ? decision : anterior?.decision || null;
    if (dec?.tipo === 'bajar_proteina') ctx = { ...ctx, hogar: { ...ctx.hogar, miembros: ctx.hogar.miembros.map(m => ({ ...m, metaProt: m.metaProt * dec.f })) } };
    if (dec?.tipo === 'subir' && dec.monto) ctx.presupuesto = Math.max(ctx.presupuesto, dec.monto);
    const r = generarSemana(ctx, utc(lunes));
    delete r._m;
    const estado = anterior?.estado || { cambios: {}, comido: {}, compras: {} };
    fila = await db.guardar('menus', {
      semana: lunes, version: (anterior?.version || 0) + 1, presupuesto: ctx.presupuesto, resultado: r, estado,
      decision: dec, generado: new Date().toISOString()
    }, ['user_id', 'semana']);
  }
  return armar(fila, perfil, datos, pr);
}

function armar(fila, perfil, datos, pr) {
  const { recetas } = recetarioPersonal(perfil, datos);
  const R = Object.fromEntries(recetas.map(r => [r.id, r]));
  const original = Object.fromEntries(datos.recetas.map(r => [r.id, r]));
  const receta = id => R[id] || original[id];
  const estado = fila.estado || { cambios: {}, comido: {}, compras: {} };
  ['cambios', 'comido', 'compras'].forEach(k => estado[k] = estado[k] || {});
  const plan = comidasPlanificadas(perfil);
  const dias = (fila.resultado.dias || []).map(d => {
    const out = { ...d, platos: [] };
    for (const c of ['desayuno', 'almuerzo', 'once', 'cena']) out[c] = null;
    for (const c of plan) {
      const k = c.tipo === 'colacion' ? +c.clave.slice(8) - 1 : -1;
      const original = k >= 0 ? (d.colaciones || [])[k] : d[c.clave];
      const id = estado.cambios[d.fecha + '|' + c.clave] || original;
      if (!id) continue;
      const cambiada = !!estado.cambios[d.fecha + '|' + c.clave];
      const sobra = !cambiada && (c.clave === 'cena' ? !!d.sobra : c.clave === 'almuerzo' ? !!d.sobraAlmuerzo : false);
      out[c.clave] = id;
      out.platos.push({ ...c, id, sobra, cambiada });
    }
    out.sobra = !!out.platos.find(p => p.clave === 'cena')?.sobra;
    out.sobraAlmuerzo = !!out.platos.find(p => p.clave === 'almuerzo')?.sobra;
    out.cambiada = out.platos.some(p => p.cambiada);
    return out;
  });
  const sem = { fila, resultado: fila.resultado, estado, dias, receta, recetas, precios: pr, datos,
    porcion: (r, comida) => porcionDe(r, perfil, datos, pr.manual, comida) };
  Object.assign(sem, listaActual(sem, perfil));
  return sem;
}

// Lista de compras con los cambios que hizo la persona (misma cuenta que listaDeCompras del generador).
export function listaActual(sem, perfil) {
  const lunes = sem.fila.semana;
  const ctx = contextoMenu(perfil, sem.datos, lunes, { preciosManuales: sem.precios.manual });
  const f = sem.fila.decision?.tipo === 'bajar_proteina' ? sem.fila.decision.f : 1;
  const tot = {}; let porc = 0;
  for (const d of sem.dias) for (const p of d.platos) {
    const r = sem.receta(p.id);
    if (!r) continue;
    if (p.tipo !== 'colacion') porc += porciones(p.tipo, ctx.hogar);
    for (const i of gramosReceta(r, ctx, f, factores(p.tipo, ctx.hogar))) tot[i.nombre] = (tot[i.nombre] || 0) + i.g;
  }
  const lista = Object.entries(tot).map(([nombre, g]) => {
    const enCasa = Math.min(g, ctx.despensa[nombre] || 0), comprar = g - enCasa;
    const info = ctx.precios[nombre] || { canal: 'súper' };
    const canal = info.canal === 'feria' && perfil.comida.canal !== 'super' ? 'feria' : 'súper';
    let kg; try { kg = precioKg(nombre, ctx); } catch { kg = 0; }
    return { nombre, g: Math.round(g), enCasa: Math.round(enCasa), comprar: Math.round(comprar), canal, clpKg: Math.round(kg), precio: Math.round(comprar * kg / 1000) };
  }).filter(x => x.comprar > 0).sort((a, b) => a.canal.localeCompare(b.canal) || b.precio - a.precio);
  const condimentos = Math.round(60 * porc);
  return { lista, condimentos, costo: lista.reduce((t, x) => t + x.precio, 0) + condimentos };
}

export async function guardarEstado(sem) {
  await db.actualizar('menus', { id: sem.fila.id }, { estado: sem.estado });
}

// Cambios del perfil que obligan a rehacer el menú de la semana (desde hoy en adelante se respeta lo ya comido).
export function firmaMenu(p) {
  return JSON.stringify([p.metas.kcal, p.metas.prot, p.comida.canal, p.comida.adultos, p.comida.ninos, p.comida.comidas, p.comida.colaciones || 0, p.comida.diasCocina,
    p.comida.equipo, p.comida.estilos, p.comida.alergias, p.comida.noMeGusta, p.comida.dietas, p.comida.presupuesto, p.comida.despensa]);
}
export { clp, AJUSTES };
