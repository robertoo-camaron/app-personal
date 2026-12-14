// Cálculos que comparten el inicio y cada zona.
import { db } from './almacen.js';
import { repartoSemana } from './perfil.js';
import { toca, vecesMeta } from './habitos.js';
import { sumarDias, lunesDe, hoyISO } from './comun.js';

// ---------------------------------------------------------------- finanzas de una semana (lunes a domingo)
export async function finanzasSemana(perfil, lunes = lunesDe(hoyISO())) {
  const movs = await db.listar('movimientos', { gte: { fecha: lunes }, lte: { fecha: sumarDias(lunes, 6) }, orden: 'creado' });
  const extras = movs.filter(m => m.tipo === 'ingreso').reduce((t, m) => t + m.monto, 0);
  const r = repartoSemana(perfil);
  const pctAhorro = (perfil.finanzas.ahorroPct || 0) / 100;
  const separadoExtra = Math.round(extras * pctAhorro);
  const ingresos = r.ingresos + extras;
  const separado = r.ahorro + r.colchon + separadoExtra;
  const disponible = ingresos - separado;
  const gastos = movs.filter(m => m.tipo === 'gasto');
  const gastado = gastos.reduce((t, m) => t + m.monto, 0);
  return { ...r, movs, gastos, extras, ingresos, separado, separadoExtra, disponible, gastado, queda: disponible - gastado };
}

// ---------------------------------------------------------------- hábitos de un día
export async function habitosDelDia(fecha = hoyISO()) {
  const [hs, hechos] = await Promise.all([
    db.listar('habitos', { eq: { activo: true }, orden: 'orden' }),
    db.listar('habitos_hechos', { gte: { fecha: sumarDias(fecha, -62) }, lte: { fecha } })
  ]);
  const porHabito = {};
  for (const h of hechos) (porHabito[h.habito_id] ??= []).push(h);
  const lista = hs.map(h => {
    const xs = (porHabito[h.id] || []).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
    const hoy = xs.find(x => x.fecha === fecha);
    const ultimo = xs.find(x => x.fecha < fecha)?.fecha || null;
    const meta = vecesMeta(h.frecuencia);
    return { ...h, toca: toca(h.frecuencia, fecha, hoy ? fecha : ultimo), veces: hoy?.veces || 0, meta, hecho: (hoy?.veces || 0) >= meta, registro: hoy, historial: xs };
  }).filter(h => h.toca);
  return lista;
}

// ---------------------------------------------------------------- sueño
export async function suenoReciente(dias = 14) {
  return db.listar('sueno', { gte: { fecha: sumarDias(hoyISO(), -dias) }, orden: 'fecha' });
}
