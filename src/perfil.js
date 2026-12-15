// Perfil de cada persona: todas sus variables (cuerpo, metas, comida, finanzas, sueño, avisos) y cómo se
// convierten en el contexto del generador de menú. Todo lo personal sale de aquí; nada queda fijo en el código.

export const PERFIL_BASE = {
  configurado: false,
  nombre: '',
  cuerpo: { edad: null, estatura: null, peso: null, sexo: null, objetivo: null, actividad: 'normal' },
  metas: { kcal: null, prot: null, manual: false },
  comida: {
    canal: 'ambos', supermercados: [], adultos: 1, ninos: 0, comidas: ['desayuno', 'cena'], colaciones: 0,
    diasCocina: [1, 3, 5, 0], lote: true, equipo: null, estilos: [], alergias: [], noMeGusta: [], dietas: [],
    despensa: { semana: null, items: [] }, cenaAntes: '20:00', presupuesto: null, region: 'Metropolitana'
  },
  finanzas: { presupuesto: null, ahorroPct: 0, colchonPct: 5, gastos: [] },
  habitos: [],
  sueno: { activo: true, ocupacion: '', acostarse: '01:00', despertar: '08:30', modoDormir: false },
  avisos: { activos: false, max: 3, silencio: ['23:00', '09:00'], cena: true, cierreCocina: true },
  creatina: false
};

const clonar = o => JSON.parse(JSON.stringify(o));
function mezclar(base, x) {
  if (x == null) return clonar(base);
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return x;
  const out = { ...clonar(base) };
  for (const k of Object.keys(x)) out[k] = k in base ? mezclar(base[k], x[k]) : x[k];
  return out;
}
export function completarPerfil(config, nombre) {
  const p = mezclar(PERFIL_BASE, config || {});
  if (nombre && !p.nombre) p.nombre = nombre;
  if (!p.metas.manual || !p.metas.kcal) Object.assign(p.metas, calcularMetas(p.cuerpo) || {});
  return p;
}

// ---------------------------------------------------------------- metas de calorías y proteína
// Mifflin-St Jeor × actividad, más o menos según el objetivo. Proteína en g por kg de peso
// (1,8 si se busca cambiar el cuerpo, 1,4 para mantener), con tope de 2,2 g por kg de peso "de referencia"
// para personas con mucho peso (se usa el peso que da un IMC de 27 como máximo).
export const OBJETIVOS = {
  musculo: { t: 'Ganar músculo y bajar grasa', kcal: -400, gkg: 1.8 },
  bajar: { t: 'Bajar de peso', kcal: -500, gkg: 1.8 },
  subir: { t: 'Subir de peso', kcal: +300, gkg: 1.8 },
  mantener: { t: 'Mantenerme', kcal: 0, gkg: 1.4 }
};
export const ACTIVIDAD = { baja: ['Poca', 'Trabajo sentado y casi sin ejercicio', 1.3], normal: ['Normal', 'Camino y hago algo de ejercicio', 1.45], alta: ['Alta', 'Ejercicio casi todos los días o trabajo físico', 1.65] };

export function calcularMetas(c) {
  if (!c || !c.peso || !c.estatura || !c.edad || !c.objetivo) return null;
  const sexo = c.sexo === 'mujer' ? -161 : c.sexo === 'hombre' ? 5 : -78;
  const mb = 10 * c.peso + 6.25 * c.estatura - 5 * c.edad + sexo;
  const o = OBJETIVOS[c.objetivo] || OBJETIVOS.mantener;
  const fact = (ACTIVIDAD[c.actividad] || ACTIVIDAD.normal)[2];
  const piso = c.sexo === 'mujer' ? 1300 : 1500;
  const kcal = Math.max(piso, Math.round((mb * fact + o.kcal) / 50) * 50);
  const pesoRef = Math.min(c.peso, 27 * (c.estatura / 100) ** 2);
  const prot = Math.round(Math.min(pesoRef * o.gkg, kcal * 0.35 / 4) / 5) * 5;
  return { kcal, prot };
}

// ---------------------------------------------------------------- opciones de la configuración
// Etiquetas de la pantalla → ids del recetario (recetas.json: restricciones, estilos, equipo).
export const ALERGIAS = [['mani', 'Maní'], ['frutos_secos', 'Frutos secos'], ['huevo', 'Huevo'], ['gluten', 'Gluten'], ['lacteos', 'Lácteos'], ['soya', 'Soya'], ['mariscos', 'Mariscos'], ['pescado', 'Pescado'], ['sesamo', 'Sésamo']];
export const DIETAS = [['vegetariana', 'Vegetariana'], ['sin_lactosa', 'Sin lactosa'], ['sin_cerdo', 'Sin cerdo'], ['sin_carne_roja', 'Sin carne roja'], ['sin_visceras', 'Sin vísceras']];
export const NO_ME_GUSTA = [['betarraga', 'Betarraga'], ['champinones', 'Champiñones'], ['pimenton', 'Pimentón'], ['cebolla', 'Cebolla'], ['cilantro', 'Cilantro'], ['palta', 'Palta'], ['atun', 'Atún'], ['brocoli', 'Brócoli'], ['berenjena', 'Berenjena'], ['picante', 'Picante'], ['mariscos', 'Mariscos'], ['cerdo', 'Cerdo'], ['coliflor', 'Coliflor'], ['aceitunas', 'Aceitunas']];
export const ESTILOS = [['rapida', 'Rápida', 'Lista en 20 minutos'], ['una_olla', 'Una sola olla', 'Poca loza'], ['alta_proteina', 'Alta en proteína', 'Para ganar músculo'], ['casera_chilena', 'Casera chilena', 'Porotos, cazuela, charquicán'], ['liviana', 'Liviana', 'Más verduras'], ['economica', 'Económica', 'Legumbres, huevo, arroz']];
export const EQUIPO = [['cocina', 'Cocina a gas o eléctrica'], ['microondas', 'Microondas'], ['horno', 'Horno'], ['freidora de aire', 'Freidora de aire'], ['olla a presión', 'Olla a presión'], ['juguera', 'Juguera']];
export const CANALES = [['feria', 'Feria', 'Lo más barato, precio de referencia ODEPA'], ['ambos', 'Feria y supermercado', 'Verduras en la feria, el resto en el súper'], ['super', 'Supermercado', 'Todo en un mismo lugar']];
export const SUPERMERCADOS = ['Lider', 'Jumbo', 'Santa Isabel', 'Unimarc', 'Tottus', 'Acuenta'];
// "Tengo en casa": etiqueta → ingrediente del recetario y cuánto se asume que hay (g).
export const DESPENSA = { Arroz: ['arroz', 1000], Huevos: ['huevo', 330], Avena: ['avena', 800], Lentejas: ['lentejas', 1000], Porotos: ['porotos', 1000], Fideos: ['tallarines', 400], Aceite: ['aceite', 900], Leche: ['leche descremada', 1000], Pollo: ['pechuga de pollo', 500], Papas: ['papa', 1000], Tomates: ['tomate', 500], Cebolla: ['cebolla', 500], Pan: ['marraqueta', 300] };

// Otras personas que comen de la misma olla sin cuenta propia (porción media de un adulto, niños media porción).
const OTRO_ADULTO = { pesoKg: 70, metaKcal: 2000, metaProt: 90 };
const NINO = { pesoKg: 30, metaKcal: 1400, metaProt: 40, nino: true, edad: 8 };

export function miembros(p) {
  const comidas = p.comida.comidas.length ? p.comida.comidas : ['desayuno', 'cena'];
  const colaciones = p.comida.colaciones || 0;
  const yo = { nombre: p.nombre || 'Tú', pesoKg: p.cuerpo.peso || 70, metaKcal: p.metas.kcal || 2000, metaProt: p.metas.prot || 100, comidas, colaciones,
    perfil: { alergias: p.comida.alergias, noMeGusta: p.comida.noMeGusta, dietas: p.comida.dietas } };
  const xs = [yo];
  for (let k = 1; k < (p.comida.adultos || 1); k++) xs.push({ nombre: `Adulto ${k + 1}`, ...OTRO_ADULTO, comidas, colaciones, perfil: {} });
  for (let k = 0; k < (p.comida.ninos || 0); k++) xs.push({ nombre: `Niño ${k + 1}`, ...NINO, comidas, colaciones, perfil: {} });
  return xs;
}

// Contexto del generador (ver lib/generador-menu.js). extras = { precios, preciosManuales, preferencias, historial }
export function contextoMenu(p, datos, lunes, extras = {}) {
  const despensa = {};
  if (p.comida.despensa?.semana === lunes)
    for (const etiqueta of p.comida.despensa.items || []) { const d = DESPENSA[etiqueta]; if (d) despensa[d[0]] = d[1]; }
  return {
    datos, recetas: datos.recetas, precios: extras.precios || datos.precios, preciosManuales: extras.preciosManuales || {},
    hogar: { canal: p.comida.canal, miembros: miembros(p), diasCocina: p.comida.diasCocina.length ? p.comida.diasCocina : [0, 1, 2, 3, 4, 5, 6], equipo: p.comida.equipo },
    presupuesto: presupuestoComida(p),
    preferencias: { encanta: extras.preferencias?.encanta || [], noMas: extras.preferencias?.noMas || [], evitar: [], estilos: p.comida.estilos },
    despensa, historial: extras.historial || {}
  };
}

// Comida sugerida: ~$25.000 por porción completa a la semana (un niño cuenta media) hasta que la persona la fije.
export const porcionesHogar = p => Math.max(1, (p.comida.adultos || 1) + (p.comida.ninos || 0) * 0.5);
export const presupuestoComida = p => p.comida.presupuesto || Math.round(porcionesHogar(p) * 35000 / 1000) * 1000;

// Reparto de la semana en finanzas: ahorro, colchón, comida, gastos fijos y lo libre.
export function repartoSemana(p, ingresos = p.finanzas.presupuesto || 0) {
  const ahorro = Math.round(ingresos * (p.finanzas.ahorroPct || 0) / 100 / 1000) * 1000;
  const colchon = Math.round(ingresos * (p.finanzas.colchonPct ?? 5) / 100 / 1000) * 1000;
  const comida = presupuestoComida(p);
  const partes = [{ id: 'comida', n: 'Comida', plan: comida }, ...(p.finanzas.gastos || []).map(g => ({ id: g.id || g.n.toLowerCase(), n: g.n, plan: g.monto || 0 }))];
  const usado = ahorro + colchon + partes.reduce((t, x) => t + x.plan, 0);
  if (ingresos - usado > 0) partes.push({ id: 'otros', n: 'Otros', plan: ingresos - usado });
  return { ingresos, ahorro, colchon, partes, libre: ingresos - usado };
}
