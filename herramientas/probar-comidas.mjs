import { readFileSync } from 'node:fs';
import { generarSemana, AJUSTES } from '../src/lib/generador-menu.js';
const datos = JSON.parse(readFileSync(new URL('../src/datos/recetas.json', import.meta.url), 'utf8'));
const base = (comidas, colaciones = 0, extra = {}) => ({ datos, recetas: datos.recetas, precios: datos.precios, preciosManuales: {},
  hogar: { canal: 'ambos', miembros: [{ nombre: 'N', pesoKg: 90, metaKcal: 2250, metaProt: 160, comidas, colaciones, perfil: extra.perfil || {} }], diasCocina: [1, 3, 5, 0], equipo: null },
  presupuesto: extra.presupuesto || 35000, preferencias: { encanta: [], noMas: [], evitar: [], estilos: [] }, despensa: {}, historial: {} });
const nombre = id => id ? datos.recetas.find(r => r.id === id).nombre.split(' con ')[0] : '-';
for (const [cs, col, ex] of [[['desayuno', 'cena'], 0], [['desayuno', 'almuerzo', 'once', 'cena'], 0], [['desayuno', 'almuerzo', 'once', 'cena'], 2, { presupuesto: 40000 }], [['almuerzo', 'cena'], 1], [['desayuno', 'cena'], 2, { perfil: { alergias: ['lacteos'] } }]]) {
  const t = Date.now();
  const r = generarSemana(base(cs, col, ex), new Date('2026-12-14T00:00:00Z'));
  console.log(`\n== ${cs.join('+')} + ${col} col ${JSON.stringify(ex || {})}: modo ${r.modo}, costo ${r.costo}, prot/día ${r.protDia} (meta ${Math.round(r.metaProtDia)}), ${Date.now() - t} ms`);
  for (const d of r.dias.slice(0, 3)) console.log(d.fecha, '|', nombre(d.desayuno), '|', nombre(d.almuerzo), d.sobraAlmuerzo ? '(sobra)' : '', '|', nombre(d.once), '|', nombre(d.cena), d.sobra ? '(sobra)' : '', '|', d.colaciones.map(nombre).join(', '));
  if (r.avisos.length) console.log('avisos:', r.avisos);
}
