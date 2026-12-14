// generador-menu.js
// Implementación de referencia del menú semanal que se adapta al presupuesto.
// Sin dependencias: corre en el navegador (la PWA) y en Node para pruebas.
// La lógica está explicada en arquitectura-menu.md, sección 4.

import { adaptarRecetario, unirPerfiles, variedad } from './adaptar-recetas.js';

// ---------------------------------------------------------------- ajustes
export const AJUSTES = {
  reserva: 0.03,              // 3 % del presupuesto se deja libre por si los precios suben; si no alcanza, se usa
  ventanaDura: 7,             // una cena no vuelve antes de 7 días (regla dura en modo normal)
  ventanaIdeal: 21,           // lo ideal: 21 días (se paga con puntos de agrado, no es obligatorio)
  toleranciaProteina: 0.98,   // el promedio semanal de proteína debe llegar al 98 % de la meta
  minDiasPorReceta: { 'higado-encebollado': 14 }, // recetas que piden más espacio (pasar a columna de la tabla recetas)
  carasPorSemana: 1,          // recetas caras: como mucho 1 a la semana
  factorCara: 1.35,           // cara = cuesta más de 1,35 veces la mediana de su comida
  desayunoMaxSemana: 2,       // un mismo desayuno, como mucho 2 veces a la semana
  sobrecostoSuper: 1.25,      // si no compras en feria, lo de feria cuesta ~25 % más (estimación hasta tener ODEPA por canal)
  pisoProteinaGkg: 1.4,       // nunca proponer menos de 1,4 g de proteína por kg (ISSN, Jäger 2017)
  repartoComidas: { desayuno: 0.43, cena: 0.57 }, // reparto de calorías cuando se planifican 2 comidas
  kcalReferencia: 2250,       // las porciones del recetario están hechas para 2.250 kcal al día
  protReferencia: 160,        // y 160 g de proteína al día
  // fase B: en qué se gasta lo que sobra del presupuesto (puntos de agrado)
  pescadoSemana: 2,           // Guías Alimentarias (Minsal): pescado 2 veces por semana
  legumbresSemana: 2,         // Guías Alimentarias (Minsal): legumbres 2 veces por semana
  puntosGuia: 1,              // puntos por cada cena que acerca a esas metas
  puntosTemporadaCorta: 0.75, // un plato que solo existe unos meses (pastel de choclo, porotos granados) vale más en su época
  puntosEstilo: 0.5,          // por cada estilo elegido en la configuración que la receta cumple
  puntosVariedadBase: 0.2     // por cada base distinta en las cenas de la semana (papa, arroz, fideos, pan...)
};

export const PROTEICOS = new Set([
  'leche descremada', 'leche en polvo descremada', 'yogur natural', 'huevo', 'pechuga de pollo',
  'trutro entero', 'carne molida 10%', 'posta', 'hígado de vacuno', 'pulpa de cerdo', 'merluza',
  'jurel en lata', 'atún al agua', 'quesillo', 'queso mantecoso', 'jamón de pavo', 'lentejas',
  'porotos', 'garbanzos', 'porotos granados', 'soya texturizada',
  // reemplazos para alergias y dietas (adaptar-recetas.js)
  'leche sin lactosa', 'leche en polvo sin lactosa', 'bebida de soya', 'yogur sin lactosa', 'yogur de soya',
  'quesillo sin lactosa', 'queso mantecoso sin lactosa'
]);
const BASE_DE_RELLENO = { Papa: 'papa', Arroz: 'arroz', Pan: 'marraqueta', Avena: 'avena', Fideos: 'tallarines', 'Sémola': 'sémola' };

// ---------------------------------------------------------------- precios
// precioKg(ingrediente, hogar) = el precio que vale para este hogar.
// Prioridad: corrección manual reciente > ODEPA de la región y canal > estimación del recetario.
export function precioKg(nombre, ctx) {
  const manual = ctx.preciosManuales?.[nombre];
  if (manual) return manual;
  const base = ctx.precios[nombre];
  if (!base) throw new Error('Sin precio para ' + nombre);
  const canal = ctx.hogar.canal; // 'feria' | 'ambos' | 'super'
  if (base.canal === 'feria' && canal === 'super') return base.clp_kg * AJUSTES.sobrecostoSuper;
  return base.clp_kg;
}

// Factor de porciones: cuánto de la receta comen todos los del hogar en esa comida.
// La receta está hecha para la meta de referencia (2.250 kcal al día en dos comidas).
export function porciones(comida, hogar) {
  return hogar.miembros
    .filter(m => m.comidas.includes(comida))
    .reduce((t, m) => t + m.metaKcal / AJUSTES.kcalReferencia, 0);
}

// Cada persona tiene su objetivo: alguien que mantiene come menos proteína por caloría que Nicolás,
// y alguien que sube de peso, más base. Por eso la parte proteica de la olla se escala por la meta de
// proteína y el resto (base, verduras, aceite) por las calorías que no vienen de la proteína.
export function factores(comida, hogar) {
  const ms = hogar.miembros.filter(m => m.comidas.includes(comida));
  const restoRef = AJUSTES.kcalReferencia - 4 * AJUSTES.protReferencia;
  return {
    prot: ms.reduce((t, m) => t + (m.metaProt ?? AJUSTES.protReferencia * m.metaKcal / AJUSTES.kcalReferencia) / AJUSTES.protReferencia, 0),
    resto: ms.reduce((t, m) => t + Math.max(0.3, (m.metaKcal - 4 * (m.metaProt ?? 0.0711 * m.metaKcal)) / restoRef), 0)
  };
}

// Gramos de cada ingrediente para una porción de referencia, con la proteína opcionalmente reducida
// (factor f sobre los ingredientes proteicos; las calorías que se pierden se reponen con la base barata del plato).
// Con fac (factores del hogar) devuelve los gramos para todo el hogar; sin fac, para una porción de referencia.
export function gramosReceta(r, ctx, f = 1, fac = { prot: 1, resto: 1 }) {
  const out = []; let kcalPerdidas = 0;
  for (const i of r.ingredientes) {
    if (i.nombre === 'condimentos') continue;
    const prot = PROTEICOS.has(i.nombre);
    const g = prot ? i.g * f : i.g;
    kcalPerdidas += (i.g - g) * ctx.precios[i.nombre].kcal_100g / 100;
    out.push({ nombre: i.nombre, g: g * (prot ? fac.prot : fac.resto) });
  }
  if (kcalPerdidas > 0) {
    const base = BASE_DE_RELLENO[r.piezas.grupo_base] || 'arroz';
    out.push({ nombre: base, g: kcalPerdidas / ctx.precios[base].kcal_100g * 100 * fac.resto });
  }
  return out;
}

// Costo, kcal y proteína de una receta para todo el hogar.
export function evaluarReceta(r, ctx, f = 1) {
  const p = porciones(r.comida, ctx.hogar);
  let costo = 60 * p, kcal = 0, prot = 0; // 60 = condimentos por porción
  for (const { nombre, g } of gramosReceta(r, ctx, f, factores(r.comida, ctx.hogar))) {
    const info = ctx.precios[nombre];
    costo += g * precioKg(nombre, ctx) / 1000;
    kcal += g * info.kcal_100g / 100;
    prot += g * info.prot_100g / 100;
  }
  return { costo, kcal, prot, porciones: p };
}

// ---------------------------------------------------------------- estructura de la semana
// Días de cocina: una receta en lote cubre su día y los días siguientes sin cocina (máx. 2 días en total).
export function bloquesDeCena(fechas, diasCocina) {
  const bloques = [];
  fechas.forEach((f, k) => {
    const dow = f.getUTCDay();
    if (diasCocina.includes(dow) || bloques.length === 0) bloques.push({ fechas: [f] });
    else bloques[bloques.length - 1].fechas.push(f);
  });
  // un bloque de 3 o más días se parte: nadie quiere la misma cena 3 noches seguidas
  return bloques.flatMap(b => {
    const out = [];
    for (let k = 0; k < b.fechas.length; k += 2) out.push({ fechas: b.fechas.slice(k, k + 2) });
    return out;
  });
}

const DIA = 86400000;
const mesDe = f => f.getUTCMonth() + 1;
const diasEntre = (a, b) => Math.round((b - a) / DIA);

// ---------------------------------------------------------------- candidatos
function candidatos(comida, fecha, ctx, ventana) {
  const { preferencias: pref } = ctx;
  return ctx.recetas.filter(r => {
    if (r.comida !== comida) return false;
    if (!r.meses.includes(mesDe(fecha))) return false;                       // temporada
    if (pref.noMas.includes(r.id)) return false;                              // "no más"
    if (r.ingredientes.some(i => pref.evitar.includes(i.nombre))) return false; // alergias y "no me gusta"
    if (comida === 'cena' && ventana > 0) {
      const ult = ctx.historial[r.id];
      const v = Math.max(ventana, ventana > 0 ? (AJUSTES.minDiasPorReceta[r.id] || 0) : 0);
      if (ult && diasEntre(ult, fecha) < v) return false;                     // no vuelve tan pronto
    }
    return true;
  });
}

// Puntos de agrado de una receta en una fecha (más es mejor). El costo no entra aquí.
function agrado(r, fecha, ctx) {
  let s = 0;
  if (ctx.preferencias.encanta.includes(r.id)) s += 3;
  const ult = ctx.historial[r.id];
  if (r.comida === 'cena') {
    if (!ult) s += 1;
    else {
      const d = diasEntre(ult, fecha);
      if (d < 14) s -= 3; else if (d < AJUSTES.ventanaIdeal) s -= 1.5; else if (d >= 42) s += 1;
    }
  }
  const estilos = ctx.preferencias.estilos || [];
  s += AJUSTES.puntosEstilo * (r.estilos || []).filter(e => estilos.includes(e)).length;
  if (r.meses && r.meses.length <= 5) s += AJUSTES.puntosTemporadaCorta;
  const enCasa = r.ingredientes.filter(i => (ctx.despensa[i.nombre] || 0) >= i.g * 0.5).length;
  s += Math.min(1, enCasa * 0.5);
  return s;
}

function puntajeMenu(m, ctx) {
  let s = 0;
  for (const x of [...m.cenas, ...m.desayunos]) s += x.agrado;
  s += 0.5 * new Set(m.cenas.map(x => x.receta.piezas.grupo_proteina)).size;
  s += 0.3 * new Set(m.cenas.map(x => x.receta.piezas.grupo_tecnica)).size;
  s += 0.3 * new Set(m.desayunos.map(x => x.receta.id)).size;
  // lo que el presupuesto extra compra aunque no haya historial: las metas semanales de las Guías Alimentarias
  // y más variedad de bases. Sin esto, con $35.000 o $45.000 salía el mismo menú.
  const veces = g => m.cenas.filter(x => x.receta.piezas.grupo_proteina === g).reduce((t, x) => t + x.bloque.fechas.length, 0);
  s += AJUSTES.puntosGuia * Math.min(AJUSTES.pescadoSemana, veces('Pescado'));
  s += AJUSTES.puntosGuia * Math.min(AJUSTES.legumbresSemana, veces('Legumbres'));
  s += AJUSTES.puntosVariedadBase * new Set(m.cenas.map(x => x.receta.piezas.grupo_base)).size;
  return s;
}

// ---------------------------------------------------------------- reglas del menú
function cenasValidas(cenas, opciones) {
  const ids = new Set(); let caras = 0;
  for (let k = 0; k < cenas.length; k++) {
    const c = cenas[k];
    if (!c) continue;
    if (c.bloque.fechas.length > 1 && !c.receta.lote) return false;
    if (ids.has(c.receta.id) && !opciones.permitirRepetir) return false;
    ids.add(c.receta.id);
    if (c.cara) caras++;
    const prev = cenas[k - 1];
    if (prev && prev.receta.piezas.grupo_proteina === c.receta.piezas.grupo_proteina) return false;
  }
  return caras <= AJUSTES.carasPorSemana;
}
function desayunosValidos(ds, opciones = {}) {
  const n = {}, max = opciones.desayunoMax ?? AJUSTES.desayunoMaxSemana;
  for (let k = 0; k < ds.length; k++) {
    const d = ds[k]; if (!d) continue;
    n[d.receta.id] = (n[d.receta.id] || 0) + 1;
    if (n[d.receta.id] > max) return false;
    if (max <= AJUSTES.desayunoMaxSemana && ds[k - 1] && ds[k - 1].receta.id === d.receta.id) return false;
  }
  return true;
}

// ---------------------------------------------------------------- fase A: el menú más barato que cumple las reglas
function opcionesPorSlot(ctx, fechas, bloques, ventana, fProteina) {
  const evalCache = new Map();
  const ev = r => { if (!evalCache.has(r.id)) evalCache.set(r.id, evaluarReceta(r, ctx, fProteina)); return evalCache.get(r.id); };
  const medianas = {};
  for (const comida of ['desayuno', 'cena']) {
    const cs = ctx.recetas.filter(r => r.comida === comida).map(r => evaluarReceta(r, ctx).costo / porciones(comida, ctx.hogar)).sort((a, b) => a - b);
    medianas[comida] = cs[Math.floor(cs.length / 2)];
  }
  const item = (r, extra) => {
    const e = ev(r);
    const dias = extra.bloque ? extra.bloque.fechas.length : 1;
    return { receta: r, ...extra, costo: e.costo * dias, kcal: e.kcal, prot: e.prot,
      cara: e.costo / e.porciones > medianas[r.comida] * AJUSTES.factorCara,
      agrado: agrado(r, extra.bloque ? extra.bloque.fechas[0] : extra.fecha, ctx) };
  };
  const cenas = bloques.map(b => candidatos('cena', b.fechas[0], ctx, ventana).map(r => item(r, { bloque: b })).sort((a, b) => a.costo - b.costo));
  const desayunos = fechas.map(f => candidatos('desayuno', f, ctx, 0).map(r => item(r, { fecha: f })).sort((a, b) => a.costo - b.costo));
  return { cenas, desayunos };
}

function masBarato(slots, valido, opciones) {
  // búsqueda en profundidad con poda por costo: con 30 cenas y 4 a 5 bloques es instantánea
  let mejor = null, mejorCosto = Infinity;
  const actual = [];
  const minRest = slots.map((_, k) => slots.slice(k).reduce((t, s) => t + (s[0]?.costo ?? Infinity), 0));
  (function dfs(k, costo) {
    if (costo + (minRest[k] || 0) >= mejorCosto) return;
    if (k === slots.length) { mejor = [...actual]; mejorCosto = costo; return; }
    for (const op of slots[k]) {
      if (costo + op.costo + (minRest[k + 1] || 0) >= mejorCosto) break;
      actual[k] = op;
      if (valido(actual.slice(0, k + 1), opciones)) dfs(k + 1, costo + op.costo);
    }
    actual.length = k;
  })(0, 0);
  return mejor;
}

function construir(ctx, fechas, bloques, ventana, fProteina, opciones = {}) {
  opciones = { ...opciones, desayunoMax: ctx._desayunoMax };
  const s = opcionesPorSlot(ctx, fechas, bloques, ventana, fProteina);
  const cenas = masBarato(s.cenas, cenasValidas, opciones);
  const desayunos = masBarato(s.desayunos, desayunosValidos, opciones);
  if (!cenas || !desayunos) return null;
  const m = { cenas, desayunos, slots: s, opciones, f: fProteina };
  asegurarProteina(m, ctx, fechas.length, fProteina);
  return m;
}

// Si alguien no come alguna de las comidas planificadas, su meta del menú es solo la parte de esas comidas.
const partePlanificada = x => Math.min(1, (x.comidas || ['desayuno', 'cena']).reduce((t, c) => t + (AJUSTES.repartoComidas[c] || 0), 0)) || 1;
const metaProteina = ctx => ctx.hogar.miembros.reduce((t, x) => t + x.metaProt * partePlanificada(x), 0);
const cumpleProteina = (m, ctx, n, f = 1) => promedioProt(m, n) >= metaProteina(ctx) * AJUSTES.toleranciaProteina * f;
const valido = (tipo, lista, opciones) => tipo === 'cenas' ? cenasValidas(lista, opciones) : desayunosValidos(lista, opciones);

// Si el menú más barato no llega a la meta de proteína, se cambian platos por otros con más proteína,
// eligiendo siempre el cambio que cuesta menos por gramo ganado.
function asegurarProteina(m, ctx, n, fProteina) {
  for (let vuelta = 0; vuelta < 30 && !cumpleProteina(m, ctx, n, fProteina); vuelta++) {
    let mejor = null;
    for (const tipo of ['cenas', 'desayunos']) m[tipo].forEach((actual, k) => {
      const dias = tipo === 'cenas' ? actual.bloque.fechas.length : 1;
      for (const op of m.slots[tipo][k]) {
        const dProt = (op.prot - actual.prot) * dias, dCosto = op.costo - actual.costo;
        if (dProt <= 0) continue;
        const prueba = [...m[tipo]]; prueba[k] = op;
        if (!valido(tipo, prueba, m.opciones)) continue;
        const r = Math.max(dCosto, 0) / dProt;
        if (!mejor || r < mejor.r) mejor = { tipo, k, op, r };
      }
    });
    if (!mejor) break;
    m[mejor.tipo] = [...m[mejor.tipo]]; m[mejor.tipo][mejor.k] = mejor.op;
  }
}

// Lo que de verdad sale del bolsillo: la lista de compras (ya descontado lo que hay en casa) más condimentos.
export function costoMenu(m, ctx) {
  const lista = listaDeCompras(m, ctx).reduce((t, x) => t + x.precio, 0);
  const porc = m.cenas.reduce((t, c) => t + porciones('cena', ctx.hogar) * c.bloque.fechas.length, 0) + m.desayunos.length * porciones('desayuno', ctx.hogar);
  return lista + 60 * porc;
}

// ---------------------------------------------------------------- fase B: gastar lo que sobra en agrado
function mejorar(m, tope, ctx, n) {
  const exigirProteina = cumpleProteina(m, ctx, n);
  for (let vuelta = 0; vuelta < 200; vuelta++) {
    const base = puntajeMenu(m, ctx), costo = costoMenu(m, ctx);
    let mejor = null;
    for (const tipo of ['cenas', 'desayunos']) {
      m[tipo].forEach((actual, k) => {
        for (const op of m.slots[tipo][k]) {
          if (op.receta.id === actual.receta.id) continue;
          const prueba = [...m[tipo]]; prueba[k] = op;
          if (!valido(tipo, prueba, m.opciones)) continue;
          const candidato = { ...m, [tipo]: prueba };
          const ganancia = puntajeMenu(candidato, ctx) - base;
          if (ganancia <= 0.01) continue;
          if (exigirProteina && !cumpleProteina(candidato, ctx, n)) continue;
          const extra = costoMenu(candidato, ctx) - costo;
          if (costo + extra > tope) continue;
          const razon = extra <= 0 ? Infinity : ganancia / extra; // agrado por peso
          if (!mejor || razon > mejor.razon || (razon === mejor.razon && ganancia > mejor.ganancia))
            mejor = { tipo, k, op, razon, ganancia };
        }
      });
    }
    if (!mejor) break;
    m[mejor.tipo] = [...m[mejor.tipo]]; m[mejor.tipo][mejor.k] = mejor.op;
  }
  return m;
}

// ---------------------------------------------------------------- lista de compras
export function listaDeCompras(m, ctx) {
  const tot = {};
  const sumar = (r, veces) => {
    for (const i of gramosReceta(r, ctx, m.f ?? 1, factores(r.comida, ctx.hogar))) tot[i.nombre] = (tot[i.nombre] || 0) + i.g * veces;
  };
  m.cenas.forEach(c => sumar(c.receta, c.bloque.fechas.length));
  m.desayunos.forEach(d => sumar(d.receta, 1));
  return Object.entries(tot).map(([nombre, g]) => {
    const enCasa = Math.min(g, ctx.despensa[nombre] || 0);
    const comprar = g - enCasa;
    const info = ctx.precios[nombre];
    const canal = info.canal === 'feria' && ctx.hogar.canal !== 'super' ? 'feria' : 'súper';
    return { nombre, g: Math.round(g), enCasa: Math.round(enCasa), comprar: Math.round(comprar), canal,
      precio: Math.round(comprar * precioKg(nombre, ctx) / 1000) };
  }).filter(x => x.comprar > 0).sort((a, b) => a.canal.localeCompare(b.canal) || b.precio - a.precio);
}

// ---------------------------------------------------------------- punto de entrada
// ctx: { recetas, precios, preciosManuales, hogar:{canal, miembros:[{nombre, pesoKg, metaKcal, metaProt, comidas}], diasCocina:[0..6]},
//        presupuesto, preferencias:{encanta, noMas, evitar}, despensa:{nombre:g}, historial:{recetaId: Date} }
// ---------------------------------------------------------------- perfil del hogar
// Alergias, lo que no le gusta, dietas y equipo de cada persona (miembro.perfil, hogar.equipo).
// El recetario se adapta una vez por semana: los ingredientes se cambian por otros con la misma proteína
// y solo salen las recetas que no tienen arreglo. Necesita ctx.datos (recetas.json completo).
export function prepararContexto(ctx, lunes) {
  const ms = ctx.hogar.miembros;
  const perfil = unirPerfiles(ms.map(m => m.perfil || {}));
  perfil.equipo = ctx.hogar.equipo || null;
  perfil.ninos = perfil.ninos || ms.some(m => m.nino || (m.edad != null && m.edad < 12));
  const hay = perfil.alergias.length || perfil.noMeGusta.length || perfil.dietas.length || perfil.equipo || perfil.ninos;
  const mes = lunes.getUTCMonth() + 1;
  if (!hay) return { ctx, avisos: [], excluidas: [] };
  if (!ctx.datos) throw new Error('Para adaptar el recetario hace falta ctx.datos (recetas.json completo)');
  const { recetas, excluidas } = adaptarRecetario(ctx.recetas, perfil, ctx.datos);
  const v = variedad(recetas, mes);
  const nDes = recetas.filter(r => r.comida === 'desayuno' && r.meses.includes(mes)).length;
  return { ctx: { ...ctx, recetas, _desayunoMax: nDes < 4 ? 7 : undefined }, avisos: v.avisos, excluidas, variedad: v };
}

export function generarSemana(ctxOriginal, lunes) {
  const prep = prepararContexto(ctxOriginal, lunes);
  const res = generarSemanaAdaptada(prep.ctx, lunes);
  // aviso de variedad real: cenas que vuelven antes de las 3 semanas ideales (por presupuesto o restricciones)
  const pronto = (res.dias || []).filter(d => d.cocina && ctxOriginal.historial[d.cena]
    && diasEntre(ctxOriginal.historial[d.cena], new Date(d.fecha + 'T00:00:00Z')) >= AJUSTES.ventanaDura
    && diasEntre(ctxOriginal.historial[d.cena], new Date(d.fecha + 'T00:00:00Z')) < AJUSTES.ventanaIdeal);
  if (pronto.length) {
    const n = id => (prep.ctx.recetas.find(r => r.id === id)?.nombre || id).split(' con ')[0].toLowerCase();
    res.avisos.push(`Esta semana vuelve${pronto.length > 1 ? 'n' : ''} antes de tres semanas: ${pronto.map(d => n(d.cena)).join(', ')}. Con lo que no comes y este presupuesto no hay más cenas baratas para rotar.`);
  }
  res.avisos = [...prep.avisos, ...res.avisos];
  res.recetasFuera = prep.excluidas;
  if (prep.variedad) res.variedad = prep.variedad;
  return res;
}

function generarSemanaAdaptada(ctx, lunes) {
  const fechas = Array.from({ length: 7 }, (_, k) => new Date(lunes.getTime() + k * DIA));
  const mes = lunes.getUTCMonth() + 1;
  const disp = c => ctx.recetas.filter(r => r.comida === c && r.meses.includes(mes)).length;
  if (disp('cena') < 2 || disp('desayuno') < 1)
    return { modo: 'sin_recetas', costo: 0, presupuesto: ctx.presupuesto, libre: ctx.presupuesto, costoMinimo: 0, protDia: 0,
      metaProtDia: ctx.hogar.miembros.reduce((t, x) => t + x.metaProt, 0), dias: [], lista: [],
      avisos: ['Con estas alergias y gustos el recetario no alcanza para armar una semana. Agrega recetas propias o revisa las restricciones.'] };
  const n = fechas.length;
  const bloques = bloquesDeCena(fechas, ctx.hogar.diasCocina);
  const tope = ctx.presupuesto * (1 - AJUSTES.reserva);
  const extra = { metaProtDia: metaProteina(ctx) };
  const listo = (m, f) => m && cumpleProteina(m, ctx, n, f);

  // 1. el menú más barato con todas las reglas; si cabe, lo que sobra se gasta en agrado
  const m = construir(ctx, fechas, bloques, AJUSTES.ventanaDura, 1);
  const costoNormal = listo(m) ? costoMenu(m, ctx) : Infinity;
  // la reserva solo frena los gustos extra: si el menú mínimo cabe en el presupuesto, es un menú normal
  if (costoNormal <= ctx.presupuesto)
    return resultado('normal', mejorar(m, Math.max(tope, costoNormal), ctx, n), ctx, fechas, { ...extra, costoMin: costoNormal });

  // 2. no cabe: primero se toca la variedad, nunca la meta
  const avisos = [];
  const rep = construir(ctx, fechas, bloques, 0, 1, { permitirRepetir: true });
  const costoRep = listo(rep) ? costoMenu(rep, ctx) : Infinity;
  const costoMin = Math.min(costoNormal, costoRep);
  if (costoRep <= ctx.presupuesto) {
    const final = mejorar(rep, Math.max(tope, costoRep), ctx, n);
    const nombres = id => ctx.recetas.find(r => r.id === id).nombre.split(' con ')[0].toLowerCase();
    const ids = final.cenas.map(c => c.receta.id);
    const dobles = [...new Set(ids.filter((id, k) => ids.indexOf(id) !== k))];
    const vuelven = [...new Set(ids)].filter(id => ctx.historial[id] && diasEntre(ctx.historial[id], fechas[0]) < AJUSTES.ventanaDura);
    if (dobles.length) avisos.push(`Para entrar en el presupuesto, esta semana se repite: ${dobles.map(nombres).join(', ')}.`);
    if (vuelven.length) avisos.push(`Para entrar en el presupuesto, vuelve de la semana pasada: ${vuelven.map(nombres).join(', ')}.`);
    return resultado('ajustado', final, ctx, fechas, { ...extra, costoMin, avisos });
  }

  // 3. ni así: la app no decide sola. Calcula las salidas con números y las muestra.
  const minimo = costoRep <= costoNormal ? rep : m;
  const piso = ctx.hogar.miembros.reduce((t, x) => t + x.pesoKg * AJUSTES.pisoProteinaGkg, 0);
  const salidas = [{ tipo: 'subir', monto: redondear(costoMin),
    texto: `Subir la comida a ${clp(redondear(costoMin))} a la semana y mantener la meta.` }];
  let enPiso = null;
  for (let f = 0.95; f >= 0.3; f -= 0.05) {
    const x = construir(ctx, fechas, bloques, 0, f, { permitirRepetir: true });
    if (!x) continue;
    const c = costoMenu(x, ctx), p = promedioProt(x, n);
    if (p < piso) break;
    enPiso = { c, p };
    if (c <= ctx.presupuesto) {
      const kcalTot = ctx.hogar.miembros.reduce((t, x) => t + x.metaKcal, 0);
      const porPersona = ctx.hogar.miembros.map(x => `${x.nombre} ${Math.round(p * x.metaKcal / kcalTot)} g`).join(', ');
      salidas.push({ tipo: 'bajar_proteina', protDia: Math.round(p), f,
        texto: `Mantener ${clp(ctx.presupuesto)} y bajar la proteína esta semana (${porPersona} al día).` });
      break;
    }
  }
  if (!salidas.some(x => x.tipo === 'bajar_proteina') && enPiso)
    salidas.push({ tipo: 'minimo', monto: redondear(enPiso.c), protDia: Math.round(enPiso.p),
      texto: `Ni bajando la proteína al mínimo recomendado (${Math.round(piso)} g) alcanza: eso cuesta ${clp(redondear(enPiso.c))}.` });
  salidas.push({ tipo: 'pasarse', monto: redondear(costoMin),
    texto: `Usar igual el menú más barato que cumple la meta y pasarse ${clp(redondear(costoMin) - ctx.presupuesto)} esta semana.` });
  return { ...resultado('sin_alcance', minimo, ctx, fechas, { ...extra, costoMin }), salidas, piso: Math.round(piso) };
}

function promedioProt(m, n) {
  let p = 0;
  m.cenas.forEach(c => p += c.prot * c.bloque.fechas.length);
  m.desayunos.forEach(d => p += d.prot);
  return p / n;
}
function resultado(modo, m, ctx, fechas, extra) {
  const costo = costoMenu(m, ctx);
  return {
    modo, costo: Math.round(costo), presupuesto: ctx.presupuesto, libre: Math.round(ctx.presupuesto - costo),
    costoMinimo: Math.round(extra.costoMin), protDia: Math.round(promedioProt(m, fechas.length)), metaProtDia: extra.metaProtDia,
    avisos: extra.avisos || [],
    dias: fechas.map((f, k) => {
      const cena = m.cenas.find(c => c.bloque.fechas.some(x => +x === +f));
      return { fecha: f.toISOString().slice(0, 10), desayuno: m.desayunos[k].receta.id,
        cena: cena.receta.id, cocina: +cena.bloque.fechas[0] === +f, sobra: +cena.bloque.fechas[0] !== +f };
    }),
    lista: listaDeCompras(m, ctx), _m: m
  };
}
export const clp = n => '$' + Math.round(n).toLocaleString('es-CL');
const redondear = n => Math.ceil(n / 500) * 500;

// Después de usar una semana, se anota en el historial (en la app: tabla menu_items).
export function registrarHistorial(ctx, res) {
  for (const d of res.dias) if (!d.sobra) ctx.historial[d.cena] = new Date(d.fecha + 'T00:00:00Z');
}
