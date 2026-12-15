// adaptar-recetas.js
// Adapta el recetario a cada persona u hogar: alergias, lo que no le gusta, dieta y equipo de cocina.
// Una receta no desaparece si se puede arreglar: se cambia el ingrediente por otro que dé la misma proteína
// (o el mismo peso, si es una versión sin lactosa o sin gluten), y solo se descarta cuando el ingrediente
// es el corazón del plato (huevos revueltos para alguien sin huevo, merluza para alguien sin pescado).
// Sin dependencias: corre en la PWA y en Node. Usa las claves que agrega etiquetar.py a recetas.json.
//
// perfil = {
//   alergias:   ['huevo','gluten',...]        // ids de data.restricciones.alergias
//   noMeGusta:  ['cebolla','picante',...]     // ids de data.restricciones.no_me_gusta
//   dietas:     ['vegetariana','sin_lactosa'] // ids de data.restricciones.dietas
//   equipo:     ['cocina','horno','microondas','freidora de aire','olla a presión','juguera'] // null = no lo dijo, se asume todo
//   ninos:      true                          // hay niños en el hogar: se saca el picante de la olla común
// }
// Para un hogar con varias personas se usa la unión de los perfiles (lo que no puede comer uno no entra a la olla común).

const ROLES_OMITIBLES = new Set(['acompanamiento', 'refuerzo', 'sabor', 'verdura']);

export function unirPerfiles(perfiles) {
  const u = { alergias: [], noMeGusta: [], dietas: [], equipo: null, ninos: false };
  for (const p of perfiles) {
    u.alergias.push(...(p.alergias || [])); u.noMeGusta.push(...(p.noMeGusta || [])); u.dietas.push(...(p.dietas || []));
    if (p.equipo) u.equipo = p.equipo; // el equipo es del hogar
    u.ninos = u.ninos || !!p.ninos;
  }
  return u;
}

export function etiquetasProhibidas(perfil, data) {
  const t = new Set();
  const R = data.restricciones;
  for (const a of perfil.alergias || []) (R.alergias[a] || [a]).forEach(x => t.add(x));
  for (const a of perfil.noMeGusta || []) (R.no_me_gusta[a] || [a]).forEach(x => t.add(x));
  for (const a of perfil.dietas || []) (R.dietas[a] || [a]).forEach(x => t.add(x));
  if (perfil.ninos) t.add('picante');
  return t;
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function limpiarTitulo(nombre, alias) {
  let n = nombre;
  for (const a of alias) {
    const re = new RegExp(`(,\\s*|\\s+y\\s+|\\s+con\\s+)${esc(a)}\\b`, 'i');
    const m = n.match(re);
    if (m) {
      n = n.replace(re, '');
      // "con plátano, maní y huevos" sin huevos queda "con plátano y maní"
      if (/\sy\s/.test(m[1]) && !/\sy\s[^,]*$/.test(n)) n = n.replace(/,\s*([^,]+)$/, ' y $1');
      break;
    }
  }
  return n.replace(/\s+con\s*$/, '').replace(/\s+y\s*$/, '').replace(/,\s*y\s+/, ' y ').replace(/\s{2,}/g, ' ').trim();
}
function cambiarTitulo(nombre, alias, nuevo) {
  if (new RegExp(`\\b${esc(nuevo)}\\b`, 'i').test(nombre)) return limpiarTitulo(nombre, alias); // ya lo nombra: no repetir
  for (const a of alias) {
    const re = new RegExp(`\\b${esc(a)}\\b`, 'i');
    if (re.test(nombre)) return nombre.replace(re, nuevo);
  }
  return nombre;
}

export function evaluar(ingredientes, data) {
  let kcal = 0, prot = 0, costo = 60;
  for (const i of ingredientes) {
    if (i.nombre === 'condimentos') continue;
    const p = data.precios[i.nombre];
    kcal += i.g * p.kcal_100g / 100; prot += i.g * p.prot_100g / 100; costo += i.g * p.clp_kg / 1000;
  }
  return { kcal: Math.round(kcal), prot: Math.round(prot), costo: Math.round(costo / 10) * 10 };
}

function equipoFalta(r, perfil) {
  if (!perfil.equipo) return null;
  const tiene = new Set(perfil.equipo);
  for (const e of r.equipo || []) {
    if (tiene.has(e)) continue;
    const alt = (r.equipo_alternativo || {})[e];
    if (alt && tiene.has(alt)) continue;
    return e;
  }
  return null;
}

// Devuelve { ok:true, receta } con la receta adaptada (o la misma si no hubo cambios), o { ok:false, motivo }.
export function adaptarReceta(r, perfil, data, prohibidas = etiquetasProhibidas(perfil, data)) {
  const falta = equipoFalta(r, perfil);
  if (falta) return { ok: false, receta: r, motivo: `necesita ${falta}` };
  const tags = n => data.etiquetas_ingredientes[n] || [];
  const choca = n => tags(n).some(t => prohibidas.has(t));
  const cambios = [], ing = [];
  let nombre = r.nombre;
  const alias = n => (data.nombres_en_titulo[n] || [n]);
  for (const i of r.ingredientes) {
    if (i.nombre === 'condimentos') {
      let m = i.medida;
      if (prohibidas.has('picante')) m = m.replace(/,?\s*(merkén|ají verde si te gusta|ají)/g, '').replace(/^,\s*/, '');
      ing.push(m === i.medida ? i : { ...i, medida: m });
      continue;
    }
    if (!choca(i.nombre)) { ing.push(i); continue; }
    const sub = (data.sustituciones[i.nombre] || []).find(s => s.roles.includes(i.rol) && !choca(s.por) && (!s.comidas || s.comidas.includes(r.comida === 'colacion' ? 'desayuno' : r.comida)));
    if (sub) {
      const pd = data.precios[i.nombre], pn = data.precios[sub.por];
      const g = Math.round(sub.modo === 'proteina' && pn.prot_100g > 0 ? i.g * pd.prot_100g / pn.prot_100g : i.g);
      ing.push({ ...i, nombre: sub.por, g, medida: `${g} g, en vez de ${i.nombre}${sub.nota ? ', ' + sub.nota : ''}`, canal: pn.canal, reemplaza: i.nombre });
      cambios.push({ tipo: 'cambio', de: i.nombre, a: sub.por, g });
      if (sub.nombre) nombre = cambiarTitulo(nombre, alias(i.nombre), sub.nombre);
      else if (data.nombres_en_titulo[i.nombre]) nombre = limpiarTitulo(nombre, alias(i.nombre)); // ya no está a la vista: sale del título
      continue;
    }
    if (ROLES_OMITIBLES.has(i.rol)) {
      cambios.push({ tipo: 'sin', de: i.nombre });
      nombre = limpiarTitulo(nombre, alias(i.nombre));
      continue;
    }
    return { ok: false, receta: r, motivo: `lleva ${i.nombre} y no se puede cambiar sin que deje de ser el mismo plato` };
  }
  if (!cambios.length && ing.every((x, k) => x === r.ingredientes[k])) return { ok: true, receta: r };
  // si el reemplazo ya estaba en la receta, se suman los gramos
  const junt = [];
  for (const i of ing) {
    const ya = junt.find(x => x.nombre === i.nombre && i.nombre !== 'condimentos');
    if (ya) { ya.g += i.g; ya.medida = `${ya.g} g en total`; } else junt.push({ ...i });
  }
  const v = evaluar(junt, data);
  // si el cambio le quita demasiada proteína, ya no cumple su papel en el menú
  if (v.prot < r.prot * 0.75) return { ok: false, receta: r, motivo: `sin ${cambios.filter(c => c.tipo === 'sin').map(c => c.de).join(' ni ')} pierde mucha proteína (${v.prot} g en vez de ${r.prot} g)` };
  return { ok: true, receta: { ...r, nombre, ingredientes: junt, ...v, adaptada: true, cambios, original: { nombre: r.nombre, kcal: r.kcal, prot: r.prot, costo: r.costo } } };
}

// Adapta todo el recetario. Devuelve las recetas que quedan (adaptadas) y las que salen, con el motivo.
export function adaptarRecetario(recetas, perfil, data) {
  const prohibidas = etiquetasProhibidas(perfil, data);
  const out = [], excluidas = [];
  for (const r of recetas) {
    const a = adaptarReceta(r, perfil, data, prohibidas);
    if (a.ok) out.push(a.receta); else excluidas.push({ id: r.id, nombre: r.nombre, comida: r.comida, motivo: a.motivo });
  }
  return { recetas: out, excluidas };
}

// Cuántas recetas quedan por comida en un mes, y cuántas baratas. Sirve para el aviso de variedad.
// Con 4 días de cocina a la semana, 12 cenas distintas permiten no repetir en 3 semanas.
export function variedad(recetas, mes, { cenasMeta = 12, desayunosMeta = 7, baratoCena = 3200, baratoDesayuno = 2500 } = {}) {
  const enMes = recetas.filter(r => (r.meses || []).includes(mes));
  const c = enMes.filter(r => r.comida === 'cena'), d = enMes.filter(r => r.comida === 'desayuno');
  const cb = c.filter(r => r.costo <= baratoCena).length, db = d.filter(r => r.costo <= baratoDesayuno).length;
  const avisos = [];
  if (cb < cenasMeta) {
    const semanas = Math.max(1, Math.floor(cb / 4));
    avisos.push(cb < 4
      ? `Con lo que no comes quedan solo ${cb} cenas económicas este mes: el menú va a repetir cenas varias veces por semana o va a necesitar más presupuesto.`
      : `Con lo que no comes quedan ${cb} cenas económicas este mes, así que algunas vuelven cada ${semanas === 1 ? 'semana' : semanas + ' semanas'} en vez de cada tres.`);
  }
  if (d.length < desayunosMeta) avisos.push(d.length === 1 ? 'Queda un solo desayuno que puedes comer: se repite toda la semana. Conviene agregar desayunos propios.' : `Quedan ${d.length} desayunos que puedes comer: algunos se repiten durante la semana.`);
  return { cenas: c.length, cenasBaratas: cb, desayunos: d.length, desayunosBaratos: db, avisos };
}
